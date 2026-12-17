import type {
  AssetItem,
  DebtItem,
  DreamGoal,
  GoldPriceQuote,
  ImportantEvent,
  MaintenanceItem,
  MemberId,
  PaymentMethod,
  RecurringTemplate,
  Transaction,
  TransactionType,
  WeatherCityKey,
  WeatherData,
  ZoneId,
} from '../types/finance';

export interface NeonFamilyPayload {
  id: string;
  family_code: string;
  family_name: string;
  monthly_budget: number;
  member_names?: Partial<Record<MemberId, string>>;
  recurring_templates?: RecurringTemplate[];
  dream_goal?: DreamGoal | null;
  debt_items?: DebtItem[];
  asset_items?: AssetItem[];
  maintenance_items?: MaintenanceItem[];
  important_events?: ImportantEvent[];
}

export async function checkNeonCloud(): Promise<{ cloud: boolean; inviteRequired: boolean }> {
  try {
    const res = await fetch('/api/health', { cache: 'no-store' });
    if (!res.ok) return { cloud: false, inviteRequired: false };
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) return { cloud: false, inviteRequired: false };
    const data = (await res.json()) as { cloud?: boolean; inviteRequired?: boolean };
    return { cloud: Boolean(data.cloud), inviteRequired: Boolean(data.inviteRequired) };
  } catch {
    return { cloud: false, inviteRequired: false };
  }
}

async function parseJson<T>(res: Response): Promise<T> {
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Lỗi kết nối máy chủ.');
  }
  return data;
}

export async function neonCreateFamily(input: {
  code: string;
  name: string;
  pin: string;
  invite_code?: string;
  budget: number;
  member_names: Record<MemberId, string>;
  recurring_templates: RecurringTemplate[];
}) {
  const res = await fetch('/api/family', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'create', ...input }),
  });
  return parseJson<{ token: string; family: NeonFamilyPayload; transactions: Transaction[] }>(res);
}

export async function neonJoinFamily(code: string, pin: string) {
  const res = await fetch('/api/family', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'join', code, pin }),
  });
  return parseJson<{ token: string; family: NeonFamilyPayload; transactions: Transaction[] }>(res);
}

export async function neonFetchFamily(token: string) {
  const res = await fetch('/api/family', {
    method: 'GET',
    headers: { 'x-family-token': token },
    cache: 'no-store',
  });
  return parseJson<{ family: NeonFamilyPayload; transactions: Transaction[] }>(res);
}

export async function neonUpdateFamily(
  token: string,
  patch: {
    family_name?: string;
    monthly_budget?: number;
    member_names?: Record<MemberId, string>;
    recurring_templates?: RecurringTemplate[];
    dream_goal?: DreamGoal;
    debt_items?: DebtItem[];
    asset_items?: AssetItem[];
    maintenance_items?: MaintenanceItem[];
    important_events?: ImportantEvent[];
  }
) {
  const res = await fetch('/api/family', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'x-family-token': token,
    },
    body: JSON.stringify(patch),
  });
  return parseJson<{ ok: boolean }>(res);
}

export async function neonAddTransaction(
  token: string,
  input: {
    tx_type: TransactionType;
    payment_method: PaymentMethod;
    member_id: MemberId;
    zone: ZoneId | 'income';
    category: string;
    amount: number;
    note: string;
    spent_at?: string;
  }
) {
  const res = await fetch('/api/transactions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-family-token': token,
    },
    body: JSON.stringify(input),
  });
  return parseJson<{ transaction: Transaction }>(res);
}

export async function neonUpdateTransaction(
  token: string,
  id: string,
  input: {
    tx_type: TransactionType;
    payment_method: PaymentMethod;
    member_id: MemberId;
    zone: ZoneId | 'income';
    category: string;
    amount: number;
    note: string;
    spent_at?: string;
  }
) {
  const res = await fetch('/api/transactions', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'x-family-token': token,
    },
    body: JSON.stringify({ id, ...input }),
  });
  return parseJson<{ transaction: Transaction }>(res);
}

export async function neonDeleteTransaction(token: string, id: string) {
  const res = await fetch(`/api/transactions?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: { 'x-family-token': token },
  });
  return parseJson<{ ok: boolean }>(res);
}

export async function fetchGoldPrices(forceSync = false): Promise<{
  ok: boolean;
  synced?: boolean;
  fallback?: boolean;
  warning?: string;
  updated_at: string | null;
  prices: GoldPriceQuote[];
}> {
  const res = await fetch('/api/gold-prices', {
    method: forceSync ? 'POST' : 'GET',
    cache: 'no-store',
  });
  return parseJson<{
    ok: boolean;
    synced?: boolean;
    fallback?: boolean;
    warning?: string;
    updated_at: string | null;
    prices: GoldPriceQuote[];
  }>(res);
}

export async function fetchWeather(
  city?: WeatherCityKey,
  forceSync = false
): Promise<{
  ok: boolean;
  synced?: boolean;
  fallback?: boolean;
  warning?: string;
  weather: WeatherData;
}> {
  const qs = city ? `?city=${encodeURIComponent(city)}` : '';
  const res = await fetch(`/api/weather${qs}`, {
    method: forceSync ? 'POST' : 'GET',
    headers: forceSync ? { 'Content-Type': 'application/json' } : undefined,
    body: forceSync && city ? JSON.stringify({ city }) : undefined,
    cache: 'no-store',
  });
  return parseJson<{
    ok: boolean;
    synced?: boolean;
    fallback?: boolean;
    warning?: string;
    weather: WeatherData;
  }>(res);
}
