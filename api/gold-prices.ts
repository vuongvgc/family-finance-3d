import type { VercelRequest, VercelResponse } from '@vercel/node';
import { ensureSchema, getDatabaseUrl, getSql } from './_db.js';

export interface GoldPriceRow {
  type_code: string;
  name: string;
  buy_price: number; // VNĐ / lượng (10 chỉ)
  sell_price: number; // VNĐ / lượng (10 chỉ)
  change_buy: number;
  change_sell: number;
  source: string;
  updated_at: string;
}

const GOLD_LABELS: Record<string, string> = {
  SJL1L10: 'Vàng miếng SJC',
  SJ9999: 'Nhẫn trơn SJC 9999',
  DOHNL: 'DOJI Hà Nội',
  DOHCML: 'DOJI TP.HCM',
  PQHNVM: 'PNJ 9999',
  BT9999NTT: 'Bảo Tín Minh Châu 9999',
};

const TRACKED_CODES = new Set(Object.keys(GOLD_LABELS));

/**
 * Normalize domestic VN gold price to VNĐ / lượng (10 chỉ).
 * Different upstream APIs may return:
 * - Full VNĐ / lượng (e.g. 88_000_000 .. 200_000_000)
 * - Full VNĐ / chỉ (e.g. 8_800_000 .. 20_000_000) -> multiply by 10
 * - Thousands of VNĐ / lượng (e.g. 88_000 .. 200_000) -> multiply by 1000
 */
function normalizeVndPerLuong(raw: unknown): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return 0;
  if (n >= 20_000_000) return Math.round(n);
  if (n >= 2_000_000) return Math.round(n * 10);
  if (n >= 20_000) return Math.round(n * 1_000);
  return Math.round(n);
}

function normalizeChangeVnd(raw: unknown, buyRaw: unknown): number {
  const c = Number(raw);
  if (!Number.isFinite(c) || c === 0) return 0;
  const b = Number(buyRaw);
  if (Number.isFinite(b) && b > 0 && b < 2_000_000 && b >= 20_000) {
    return Math.round(c * 1_000);
  }
  if (Number.isFinite(b) && b >= 2_000_000 && b < 20_000_000) {
    return Math.round(c * 10);
  }
  return Math.round(c);
}

async function fetchFromVangToday(): Promise<GoldPriceRow[]> {
  const res = await fetch('https://www.vang.today/api/prices', {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'FamilyFinance3D/1.0',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`vang.today HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    data?: Array<Record<string, unknown>>;
    prices?: Record<string, Record<string, unknown>>;
  };

  const nowIso = new Date().toISOString();
  const rows: GoldPriceRow[] = [];

  // Format 1: { data: [{ type_code, buy, sell, change_buy, change_sell, name? }] }
  if (Array.isArray(json.data)) {
    for (const item of json.data) {
      const code = String(item.type_code || item.code || '').trim().toUpperCase();
      if (!code || !TRACKED_CODES.has(code)) continue;
      const buy = normalizeVndPerLuong(item.buy ?? item.buy_price);
      const sell = normalizeVndPerLuong(item.sell ?? item.sell_price);
      if (buy <= 0) continue;
      rows.push({
        type_code: code,
        name: GOLD_LABELS[code] || String(item.name || code),
        buy_price: buy,
        sell_price: sell > 0 ? sell : buy,
        change_buy: normalizeChangeVnd(item.change_buy, item.buy ?? item.buy_price),
        change_sell: normalizeChangeVnd(item.change_sell, item.sell ?? item.sell_price),
        source: 'vang.today',
        updated_at: nowIso,
      });
    }
  }

  // Format 2: { prices: { SJL1L10: { name, buy, sell, change_buy, change_sell } } }
  if (rows.length === 0 && json.prices && typeof json.prices === 'object') {
    for (const [rawCode, item] of Object.entries(json.prices)) {
      const code = rawCode.trim().toUpperCase();
      if (!TRACKED_CODES.has(code) || !item || typeof item !== 'object') continue;
      const buy = normalizeVndPerLuong(item.buy ?? item.buy_price);
      const sell = normalizeVndPerLuong(item.sell ?? item.sell_price);
      if (buy <= 0) continue;
      rows.push({
        type_code: code,
        name: GOLD_LABELS[code] || String(item.name || code),
        buy_price: buy,
        sell_price: sell > 0 ? sell : buy,
        change_buy: normalizeChangeVnd(item.change_buy, item.buy ?? item.buy_price),
        change_sell: normalizeChangeVnd(item.change_sell, item.sell ?? item.sell_price),
        source: 'vang.today',
        updated_at: nowIso,
      });
    }
  }

  return rows;
}

async function fetchFromVnAppMob(): Promise<GoldPriceRow[]> {
  const nowIso = new Date().toISOString();
  const rows: GoldPriceRow[] = [];

  try {
    const sjcRes = await fetch('https://api.vnappmob.com/api/v2/gold/sjc', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (sjcRes.ok) {
      const sjcJson = (await sjcRes.json()) as {
        results?: Array<Record<string, unknown>>;
      };
      const first = sjcJson.results?.[0];
      if (first) {
        const buy1l = normalizeVndPerLuong(first.buy_1l);
        const sell1l = normalizeVndPerLuong(first.sell_1l);
        if (buy1l > 0) {
          rows.push({
            type_code: 'SJL1L10',
            name: GOLD_LABELS.SJL1L10,
            buy_price: buy1l,
            sell_price: sell1l > 0 ? sell1l : buy1l,
            change_buy: 0,
            change_sell: 0,
            source: 'vnappmob',
            updated_at: nowIso,
          });
        }
        const buyNhan = normalizeVndPerLuong(first.buy_nhan1c);
        const sellNhan = normalizeVndPerLuong(first.sell_nhan1c);
        if (buyNhan > 0) {
          rows.push({
            type_code: 'SJ9999',
            name: GOLD_LABELS.SJ9999,
            buy_price: buyNhan,
            sell_price: sellNhan > 0 ? sellNhan : buyNhan,
            change_buy: 0,
            change_sell: 0,
            source: 'vnappmob',
            updated_at: nowIso,
          });
        }
      }
    }
  } catch {
    // ignore fallback sub-error
  }

  try {
    const dojiRes = await fetch('https://api.vnappmob.com/api/v2/gold/doji', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (dojiRes.ok) {
      const dojiJson = (await dojiRes.json()) as {
        results?: Array<Record<string, unknown>>;
      };
      const first = dojiJson.results?.[0];
      if (first) {
        const buyHn = normalizeVndPerLuong(first.buy_hn);
        const sellHn = normalizeVndPerLuong(first.sell_hn);
        if (buyHn > 0) {
          rows.push({
            type_code: 'DOHNL',
            name: GOLD_LABELS.DOHNL,
            buy_price: buyHn,
            sell_price: sellHn > 0 ? sellHn : buyHn,
            change_buy: 0,
            change_sell: 0,
            source: 'vnappmob',
            updated_at: nowIso,
          });
        }
        const buyHcm = normalizeVndPerLuong(first.buy_hcm);
        const sellHcm = normalizeVndPerLuong(first.sell_hcm);
        if (buyHcm > 0) {
          rows.push({
            type_code: 'DOHCML',
            name: GOLD_LABELS.DOHCML,
            buy_price: buyHcm,
            sell_price: sellHcm > 0 ? sellHcm : buyHcm,
            change_buy: 0,
            change_sell: 0,
            source: 'vnappmob',
            updated_at: nowIso,
          });
        }
      }
    }
  } catch {
    // ignore fallback sub-error
  }

  try {
    const pnjRes = await fetch('https://api.vnappmob.com/api/v2/gold/pnj', {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(7000),
    });
    if (pnjRes.ok) {
      const pnjJson = (await pnjRes.json()) as {
        results?: Array<Record<string, unknown>>;
      };
      const first = pnjJson.results?.[0];
      if (first) {
        const buyPnj = normalizeVndPerLuong(first.buy_hcm ?? first.buy_hn);
        const sellPnj = normalizeVndPerLuong(first.sell_hcm ?? first.sell_hn);
        if (buyPnj > 0) {
          rows.push({
            type_code: 'PQHNVM',
            name: GOLD_LABELS.PQHNVM,
            buy_price: buyPnj,
            sell_price: sellPnj > 0 ? sellPnj : buyPnj,
            change_buy: 0,
            change_sell: 0,
            source: 'vnappmob',
            updated_at: nowIso,
          });
        }
      }
    }
  } catch {
    // ignore fallback sub-error
  }

  return rows;
}

async function fetchUpstreamGoldPrices(): Promise<GoldPriceRow[]> {
  try {
    const primary = await fetchFromVangToday();
    if (primary.length > 0) return primary;
  } catch (err) {
    console.warn('[api/gold-prices] vang.today failed, trying fallback:', err);
  }

  const fallback = await fetchFromVnAppMob();
  if (fallback.length > 0) return fallback;

  throw new Error('Không thể lấy dữ liệu giá vàng từ nguồn bên ngoài.');
}

async function saveGoldPricesToDb(rows: GoldPriceRow[]): Promise<void> {
  if (!getDatabaseUrl() || rows.length === 0) return;
  await ensureSchema();
  const sql = getSql();
  for (const r of rows) {
    await sql`
      insert into gold_prices (type_code, name, buy_price, sell_price, change_buy, change_sell, source, updated_at)
      values (${r.type_code}, ${r.name}, ${r.buy_price}, ${r.sell_price}, ${r.change_buy}, ${r.change_sell}, ${r.source}, ${r.updated_at})
      on conflict (type_code) do update set
        name = excluded.name,
        buy_price = excluded.buy_price,
        sell_price = excluded.sell_price,
        change_buy = excluded.change_buy,
        change_sell = excluded.change_sell,
        source = excluded.source,
        updated_at = excluded.updated_at
    `;
  }
}

async function readGoldPricesFromDb(): Promise<GoldPriceRow[]> {
  if (!getDatabaseUrl()) return [];
  await ensureSchema();
  const sql = getSql();
  const dbRows = await sql`
    select type_code, name, buy_price, sell_price, change_buy, change_sell, source, updated_at
    from gold_prices
    order by type_code asc
  `;
  return dbRows.map((r) => ({
    type_code: String(r.type_code),
    name: String(r.name),
    buy_price: Number(r.buy_price),
    sell_price: Number(r.sell_price),
    change_buy: Number(r.change_buy || 0),
    change_sell: Number(r.change_sell || 0),
    source: String(r.source || 'vang.today'),
    updated_at: new Date(String(r.updated_at)).toISOString(),
  }));
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const isCronSync = req.method === 'GET' && req.query.sync === '1';
  const isManualSync = req.method === 'POST';

  // Protect scheduled cron endpoint if CRON_SECRET is configured
  if (isCronSync) {
    const cronSecret = (process.env.CRON_SECRET || '').trim();
    if (cronSecret) {
      const authHeader = req.headers.authorization || '';
      if (authHeader !== `Bearer ${cronSecret}`) {
        return res.status(401).json({ error: 'Unauthorized cron request' });
      }
    }
  }

  try {
    const cached = await readGoldPricesFromDb().catch(() => [] as GoldPriceRow[]);
    const latestUpdatedMs = cached.reduce((max, r) => {
      const t = new Date(r.updated_at).getTime();
      return Number.isFinite(t) && t > max ? t : max;
    }, 0);

    const ageMs = latestUpdatedMs > 0 ? Date.now() - latestUpdatedMs : Infinity;
    const isStale = ageMs > 20 * 60 * 60 * 1000; // > 20 hours
    const isWithinCooldown = isManualSync && ageMs < 60 * 1000; // 60s anti-spam cooldown

    const shouldSync =
      isCronSync ||
      (isManualSync && !isWithinCooldown) ||
      cached.length === 0 ||
      isStale;

    if (shouldSync) {
      try {
        const fresh = await fetchUpstreamGoldPrices();
        await saveGoldPricesToDb(fresh).catch((dbErr) => {
          console.error('[api/gold-prices] DB save failed:', dbErr);
        });
        const merged = getDatabaseUrl()
          ? await readGoldPricesFromDb().catch(() => fresh)
          : fresh;
        const updatedAt = merged[0]?.updated_at || new Date().toISOString();
        return res.status(200).json({
          ok: true,
          synced: true,
          count: merged.length,
          updated_at: updatedAt,
          prices: merged,
        });
      } catch (fetchErr) {
        // Graceful fallback to cached DB prices if upstream is temporarily unavailable
        if (cached.length > 0) {
          return res.status(200).json({
            ok: true,
            synced: false,
            fallback: true,
            warning:
              fetchErr instanceof Error
                ? fetchErr.message
                : 'Đang dùng giá vàng lưu gần nhất.',
            count: cached.length,
            updated_at: new Date(latestUpdatedMs).toISOString(),
            prices: cached,
          });
        }
        return res.status(502).json({
          ok: false,
          error:
            fetchErr instanceof Error
              ? fetchErr.message
              : 'Không thể lấy giá vàng lúc này.',
        });
      }
    }

    return res.status(200).json({
      ok: true,
      synced: false,
      count: cached.length,
      updated_at: latestUpdatedMs > 0 ? new Date(latestUpdatedMs).toISOString() : null,
      prices: cached,
    });
  } catch (err) {
    console.error('[api/gold-prices]', err);
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Lỗi máy chủ khi xử lý giá vàng.',
    });
  }
}
