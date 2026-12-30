import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';

export function getDatabaseUrl(): string | null {
  return process.env.DATABASE_URL || process.env.POSTGRES_URL || null;
}

export function isInviteCodeRequired(): boolean {
  return Boolean(process.env.ADMIN_INVITE_CODE?.trim());
}

export function hashIp(ip: string): string {
  return crypto.createHash('sha256').update(ip || 'unknown').digest('hex').slice(0, 32);
}

export function getSql() {
  const url = getDatabaseUrl();
  if (!url) {
    throw new Error('DATABASE_URL chưa được cấu hình trên Vercel.');
  }
  return neon(url);
}

let schemaInitialized = false;

export async function ensureSchema() {
  if (schemaInitialized) return;
  const sql = getSql();

  await sql`
    create table if not exists families (
      id text primary key,
      family_code text not null unique,
      family_name text not null,
      pin_hash text not null,
      monthly_budget bigint not null default 25000000,
      member_names jsonb not null default '{}'::jsonb,
      recurring_templates jsonb not null default '[]'::jsonb,
      failed_attempts int not null default 0,
      locked_until timestamptz,
      created_at timestamptz not null default now()
    )
  `;

  await sql`
    alter table families
      add column if not exists failed_attempts int not null default 0,
      add column if not exists locked_until timestamptz,
      add column if not exists dream_goal jsonb not null default '{"title":"Chuyến đi chơi cả nhà","target":15000000}'::jsonb,
      add column if not exists debt_items jsonb not null default '[]'::jsonb,
      add column if not exists asset_items jsonb not null default '[]'::jsonb,
      add column if not exists maintenance_items jsonb not null default '[]'::jsonb,
      add column if not exists important_events jsonb not null default '[]'::jsonb,
      add column if not exists weather_location jsonb,
      add column if not exists monthly_closings jsonb not null default '{}'::jsonb,
      add column if not exists tet_plans jsonb not null default '{}'::jsonb
  `;

  await sql`
    create table if not exists transactions (
      id text primary key,
      family_id text not null references families(id) on delete cascade,
      tx_type text not null default 'expense',
      payment_method text not null default 'cash',
      member_id text not null,
      zone text not null,
      category text not null,
      amount bigint not null,
      note text not null default '',
      tet_year int,
      spent_at timestamptz not null default now(),
      created_at timestamptz not null default now()
    )
  `;

  await sql`
    alter table transactions
      add column if not exists tet_year int
  `;

  await sql`
    create index if not exists idx_transactions_family_spent
      on transactions (family_id, spent_at desc)
  `;

  // Auto-migrate legacy daily/entertainment transactions to the new 'daily' zone (idempotent)
  await sql`
    update transactions
    set zone = 'daily'
    where tx_type = 'expense'
      and category in ('daily_meals', 'daily_entertainment', 'friends_hangout', 'travel_dining', 'health_care')
      and zone <> 'daily'
  `;

  await sql`
    create table if not exists registration_logs (
      id text primary key,
      ip_hash text not null,
      created_at timestamptz not null default now()
    )
  `;

  await sql`
    create index if not exists idx_registration_logs_ip_time
      on registration_logs (ip_hash, created_at desc)
  `;

  await sql`
    create table if not exists push_subscriptions (
      id text primary key,
      family_id text not null references families(id) on delete cascade,
      member_id text not null default 'all',
      endpoint text not null unique,
      p256dh text not null,
      auth text not null,
      remind_if_logged boolean not null default false,
      budget_alerts boolean not null default true,
      ai_digest boolean not null default true,
      weather_alerts boolean not null default true,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )
  `;

  await sql`
    alter table push_subscriptions
      add column if not exists budget_alerts boolean not null default true,
      add column if not exists ai_digest boolean not null default true,
      add column if not exists weather_alerts boolean not null default true
  `;

  await sql`
    create index if not exists idx_push_subscriptions_family
      on push_subscriptions (family_id)
  `;

  await sql`
    create table if not exists push_alert_logs (
      id text primary key,
      family_id text not null references families(id) on delete cascade,
      alert_key text not null,
      created_at timestamptz not null default now(),
      unique (family_id, alert_key)
    )
  `;

  await sql`
    create table if not exists gold_prices (
      type_code text primary key,
      name text not null,
      buy_price bigint not null,
      sell_price bigint not null,
      change_buy bigint not null default 0,
      change_sell bigint not null default 0,
      source text not null default 'vang.today',
      updated_at timestamptz not null default now()
    )
  `;

  await sql`
    create table if not exists weather_cache (
      location_key text primary key,
      location_name text not null,
      latitude double precision not null,
      longitude double precision not null,
      temperature real not null,
      apparent_temperature real not null,
      humidity int not null default 0,
      wind_speed real not null default 0,
      weather_code int not null default 0,
      condition text not null default 'clear',
      description text not null default '',
      is_day boolean not null default true,
      temp_min real not null default 0,
      temp_max real not null default 0,
      rain_chance int not null default 0,
      uv_index real not null default 0,
      source text not null default 'open-meteo',
      updated_at timestamptz not null default now()
    )
  `;

  schemaInitialized = true;
}

export function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin.trim(), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPin(pin: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(pin.trim(), salt, 32);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(new Uint8Array(derived), new Uint8Array(storedBuf));
}

function getSigningSecret(): string {
  return (
    process.env.FAMILY_AUTH_SECRET ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    'dev-fallback-secret'
  );
}

export function signFamilyToken(familyId: string): string {
  const payload = Buffer.from(JSON.stringify({ fid: familyId })).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyFamilyToken(token: string | undefined): string | null {
  if (!token) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (
    sigBuf.length !== expBuf.length ||
    !crypto.timingSafeEqual(new Uint8Array(sigBuf), new Uint8Array(expBuf))
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      fid?: string;
    };
    return parsed.fid ?? null;
  } catch {
    return null;
  }
}
