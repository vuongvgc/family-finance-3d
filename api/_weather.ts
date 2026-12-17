import { ensureSchema, getDatabaseUrl, getSql } from './_db.js';
import type { PushPayload } from './_push.js';

export type WeatherCondition =
  | 'clear'
  | 'partly_cloudy'
  | 'cloudy'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'heavy_rain'
  | 'thunderstorm';

export interface WeatherCityPreset {
  key: string;
  name: string;
  shortName: string;
  latitude: number;
  longitude: number;
}

export interface WeatherLocationInput {
  city?: string | null;
  lat?: number | null;
  lon?: number | null;
  name?: string | null;
}

export interface StoredFamilyWeatherLocation {
  mode?: 'preset' | 'gps';
  key?: string;
  name?: string;
  shortName?: string;
  latitude?: number;
  longitude?: number;
}

export const WEATHER_CITY_PRESETS: Record<string, WeatherCityPreset> = {
  hcm: {
    key: 'hcm',
    name: 'TP. Hồ Chí Minh',
    shortName: 'TP.HCM',
    latitude: 10.8231,
    longitude: 106.6297,
  },
  hanoi: {
    key: 'hanoi',
    name: 'Hà Nội',
    shortName: 'Hà Nội',
    latitude: 21.0285,
    longitude: 105.8542,
  },
  danang: {
    key: 'danang',
    name: 'Đà Nẵng',
    shortName: 'Đà Nẵng',
    latitude: 16.0544,
    longitude: 108.2022,
  },
  cantho: {
    key: 'cantho',
    name: 'Cần Thơ',
    shortName: 'Cần Thơ',
    latitude: 10.0452,
    longitude: 105.7469,
  },
  haiphong: {
    key: 'haiphong',
    name: 'Hải Phòng',
    shortName: 'Hải Phòng',
    latitude: 20.8449,
    longitude: 106.6881,
  },
  dalat: {
    key: 'dalat',
    name: 'Đà Lạt',
    shortName: 'Đà Lạt',
    latitude: 11.9404,
    longitude: 108.4583,
  },
  nhatrang: {
    key: 'nhatrang',
    name: 'Nha Trang',
    shortName: 'Nha Trang',
    latitude: 12.2388,
    longitude: 109.1967,
  },
  hue: {
    key: 'hue',
    name: 'Huế',
    shortName: 'Huế',
    latitude: 16.4637,
    longitude: 107.5909,
  },
};

export interface WeatherRow {
  location_key: string;
  location_name: string;
  latitude: number;
  longitude: number;
  temperature: number;
  apparent_temperature: number;
  humidity: number;
  wind_speed: number;
  weather_code: number;
  condition: WeatherCondition;
  description: string;
  is_day: boolean;
  temp_min: number;
  temp_max: number;
  rain_chance: number;
  uv_index: number;
  source: string;
  updated_at: string;
}

export function resolveCityPreset(rawCity?: string | null): WeatherCityPreset {
  const envDefault = (process.env.WEATHER_CITY || 'hcm').trim().toLowerCase();
  const key = (rawCity || envDefault || 'hcm').trim().toLowerCase();
  return WEATHER_CITY_PRESETS[key] || WEATHER_CITY_PRESETS[envDefault] || WEATHER_CITY_PRESETS.hcm;
}

export async function reverseGeocodeVietnamese(
  latitude: number,
  longitude: number
): Promise<{ name: string; shortName: string }> {
  try {
    const url = new URL('https://api.bigdatacloud.net/data/reverse-geocode-client');
    url.searchParams.set('latitude', String(latitude));
    url.searchParams.set('longitude', String(longitude));
    url.searchParams.set('localityLanguage', 'vi');

    const res = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        locality?: string;
        city?: string;
        principalSubdivision?: string;
      };
      const locality = (data.locality || '').trim();
      const city = (data.city || '').trim();
      const province = (data.principalSubdivision || '').trim();

      const parts: string[] = [];
      if (locality) parts.push(locality);
      if (city && city !== locality) parts.push(city);
      else if (province && province !== locality) parts.push(province);

      if (parts.length > 0) {
        const fullName = parts.slice(0, 2).join(', ');
        const shortName = (locality || city || province).replace(/^Thành phố\s+/i, 'TP. ');
        return { name: fullName, shortName };
      }
    }
  } catch {
    // Fallback to coordinate label below
  }
  const fallbackLabel = `${latitude.toFixed(2)}°N, ${longitude.toFixed(2)}°E`;
  return { name: `Vị trí của bạn (${fallbackLabel})`, shortName: 'Vị trí hiện tại' };
}

export async function resolveWeatherTarget(
  input?: string | WeatherLocationInput | StoredFamilyWeatherLocation | null
): Promise<WeatherCityPreset> {
  if (!input) {
    return resolveCityPreset();
  }
  if (typeof input === 'string') {
    return resolveCityPreset(input);
  }

  const lat =
    'latitude' in input && typeof input.latitude === 'number'
      ? input.latitude
      : 'lat' in input && typeof input.lat === 'number'
        ? input.lat
        : NaN;
  const lon =
    'longitude' in input && typeof input.longitude === 'number'
      ? input.longitude
      : 'lon' in input && typeof input.lon === 'number'
        ? input.lon
        : NaN;

  const isPresetKey =
    'key' in input && typeof input.key === 'string' && WEATHER_CITY_PRESETS[input.key];
  if (isPresetKey && (!('mode' in input) || input.mode === 'preset')) {
    return WEATHER_CITY_PRESETS[input.key!];
  }

  if (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  ) {
    // Round to ~1.1km grid so DB cache deduplicates minor GPS jitter
    const roundedLat = Math.round(lat * 100) / 100;
    const roundedLon = Math.round(lon * 100) / 100;
    const key = `gps:${roundedLat.toFixed(2)},${roundedLon.toFixed(2)}`;
    const providedName = (input.name || '').trim();
    if (providedName) {
      const providedShort =
        'shortName' in input && typeof input.shortName === 'string' && input.shortName.trim()
          ? input.shortName.trim()
          : providedName.split(',')[0].trim();
      return {
        key,
        name: providedName,
        shortName: providedShort,
        latitude: roundedLat,
        longitude: roundedLon,
      };
    }
    const geo = await reverseGeocodeVietnamese(roundedLat, roundedLon);
    return {
      key,
      name: geo.name,
      shortName: geo.shortName,
      latitude: roundedLat,
      longitude: roundedLon,
    };
  }

  const cityKey =
    'city' in input && typeof input.city === 'string'
      ? input.city
      : 'key' in input && typeof input.key === 'string'
        ? input.key
        : undefined;
  return resolveCityPreset(cityKey);
}

export function mapWmoWeatherCode(
  code: number,
  isDay: boolean
): { condition: WeatherCondition; description: string; emoji: string } {
  if (code === 0) {
    return {
      condition: 'clear',
      description: isDay ? 'Trời nắng đẹp' : 'Trời quang đãng',
      emoji: isDay ? '☀️' : '🌙',
    };
  }
  if (code === 1 || code === 2) {
    return {
      condition: 'partly_cloudy',
      description: isDay ? 'Nắng nhẹ, ít mây' : 'Ít mây',
      emoji: isDay ? '🌤️' : '☁️',
    };
  }
  if (code === 3) {
    return {
      condition: 'cloudy',
      description: 'Nhiều mây, trời râm',
      emoji: '☁️',
    };
  }
  if (code === 45 || code === 48) {
    return {
      condition: 'fog',
      description: 'Có sương mù nhẹ',
      emoji: '🌫️',
    };
  }
  if ((code >= 51 && code <= 57) || code === 80) {
    return {
      condition: 'drizzle',
      description: 'Mưa phùn / Mưa rào nhẹ',
      emoji: '🌦️',
    };
  }
  if ((code >= 61 && code <= 63) || code === 81) {
    return {
      condition: 'rain',
      description: 'Có mưa vừa',
      emoji: '🌧️',
    };
  }
  if ((code >= 65 && code <= 67) || code === 82) {
    return {
      condition: 'heavy_rain',
      description: 'Mưa to',
      emoji: '⛈️',
    };
  }
  if (code >= 95 && code <= 99) {
    return {
      condition: 'thunderstorm',
      description: 'Mưa dông có sấm sét',
      emoji: '⛈️',
    };
  }
  return {
    condition: 'partly_cloudy',
    description: 'Thời tiết ôn hòa',
    emoji: isDay ? '⛅' : '☁️',
  };
}

export async function fetchUpstreamWeather(preset: WeatherCityPreset): Promise<WeatherRow> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(preset.latitude));
  url.searchParams.set('longitude', String(preset.longitude));
  url.searchParams.set(
    'current',
    'temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,wind_speed_10m'
  );
  url.searchParams.set(
    'daily',
    'temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max'
  );
  url.searchParams.set('timezone', 'Asia/Ho_Chi_Minh');
  url.searchParams.set('forecast_days', '1');

  const res = await fetch(url.toString(), {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'FamilyFinance3D/1.0',
    },
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    throw new Error(`Open-Meteo HTTP ${res.status}`);
  }

  const json = (await res.json()) as {
    current?: {
      temperature_2m?: number;
      apparent_temperature?: number;
      relative_humidity_2m?: number;
      is_day?: number;
      weather_code?: number;
      wind_speed_10m?: number;
    };
    daily?: {
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
      precipitation_probability_max?: number[];
      uv_index_max?: number[];
    };
  };

  if (!json.current || typeof json.current.temperature_2m !== 'number') {
    throw new Error('Dữ liệu thời tiết từ Open-Meteo không hợp lệ.');
  }

  const isDay = json.current.is_day !== 0;
  const weatherCode = Number(json.current.weather_code ?? 0);
  const mapped = mapWmoWeatherCode(weatherCode, isDay);
  const temp = Math.round(json.current.temperature_2m * 10) / 10;
  const apparent = Math.round(Number(json.current.apparent_temperature ?? temp) * 10) / 10;
  const tempMin = Math.round(Number(json.daily?.temperature_2m_min?.[0] ?? temp) * 10) / 10;
  const tempMax = Math.round(Number(json.daily?.temperature_2m_max?.[0] ?? temp) * 10) / 10;
  const rainChance = Math.max(
    0,
    Math.min(100, Math.round(Number(json.daily?.precipitation_probability_max?.[0] ?? 0)))
  );
  const uvIndex = Math.round(Number(json.daily?.uv_index_max?.[0] ?? 0) * 10) / 10;

  return {
    location_key: preset.key,
    location_name: preset.name,
    latitude: preset.latitude,
    longitude: preset.longitude,
    temperature: temp,
    apparent_temperature: apparent,
    humidity: Math.round(Number(json.current.relative_humidity_2m ?? 0)),
    wind_speed: Math.round(Number(json.current.wind_speed_10m ?? 0) * 10) / 10,
    weather_code: weatherCode,
    condition: mapped.condition,
    description: mapped.description,
    is_day: isDay,
    temp_min: tempMin,
    temp_max: tempMax,
    rain_chance: rainChance,
    uv_index: uvIndex,
    source: 'open-meteo',
    updated_at: new Date().toISOString(),
  };
}

export async function saveWeatherToDb(row: WeatherRow): Promise<void> {
  if (!getDatabaseUrl()) return;
  await ensureSchema();
  const sql = getSql();
  await sql`
    insert into weather_cache (
      location_key, location_name, latitude, longitude,
      temperature, apparent_temperature, humidity, wind_speed,
      weather_code, condition, description, is_day,
      temp_min, temp_max, rain_chance, uv_index, source, updated_at
    )
    values (
      ${row.location_key}, ${row.location_name}, ${row.latitude}, ${row.longitude},
      ${row.temperature}, ${row.apparent_temperature}, ${row.humidity}, ${row.wind_speed},
      ${row.weather_code}, ${row.condition}, ${row.description}, ${row.is_day},
      ${row.temp_min}, ${row.temp_max}, ${row.rain_chance}, ${row.uv_index},
      ${row.source}, ${row.updated_at}
    )
    on conflict (location_key) do update set
      location_name = excluded.location_name,
      latitude = excluded.latitude,
      longitude = excluded.longitude,
      temperature = excluded.temperature,
      apparent_temperature = excluded.apparent_temperature,
      humidity = excluded.humidity,
      wind_speed = excluded.wind_speed,
      weather_code = excluded.weather_code,
      condition = excluded.condition,
      description = excluded.description,
      is_day = excluded.is_day,
      temp_min = excluded.temp_min,
      temp_max = excluded.temp_max,
      rain_chance = excluded.rain_chance,
      uv_index = excluded.uv_index,
      source = excluded.source,
      updated_at = excluded.updated_at
  `;
}

export async function readWeatherFromDb(locationKey: string): Promise<WeatherRow | null> {
  if (!getDatabaseUrl()) return null;
  await ensureSchema();
  const sql = getSql();
  const rows = await sql`
    select
      location_key, location_name, latitude, longitude,
      temperature, apparent_temperature, humidity, wind_speed,
      weather_code, condition, description, is_day,
      temp_min, temp_max, rain_chance, uv_index, source, updated_at
    from weather_cache
    where location_key = ${locationKey}
    limit 1
  `;
  const r = rows[0];
  if (!r) return null;
  return {
    location_key: String(r.location_key),
    location_name: String(r.location_name),
    latitude: Number(r.latitude),
    longitude: Number(r.longitude),
    temperature: Number(r.temperature),
    apparent_temperature: Number(r.apparent_temperature),
    humidity: Number(r.humidity || 0),
    wind_speed: Number(r.wind_speed || 0),
    weather_code: Number(r.weather_code || 0),
    condition: String(r.condition || 'clear') as WeatherCondition,
    description: String(r.description || ''),
    is_day: Boolean(r.is_day),
    temp_min: Number(r.temp_min || 0),
    temp_max: Number(r.temp_max || 0),
    rain_chance: Number(r.rain_chance || 0),
    uv_index: Number(r.uv_index || 0),
    source: String(r.source || 'open-meteo'),
    updated_at: new Date(String(r.updated_at)).toISOString(),
  };
}

export async function getOrSyncWeather(
  targetInput?: string | WeatherLocationInput | StoredFamilyWeatherLocation | null,
  options?: { forceSync?: boolean; isManual?: boolean }
): Promise<{
  weather: WeatherRow;
  synced: boolean;
  fallback?: boolean;
  warning?: string;
}> {
  const preset = await resolveWeatherTarget(targetInput);
  const cached = await readWeatherFromDb(preset.key).catch(() => null);
  const ageMs = cached ? Date.now() - new Date(cached.updated_at).getTime() : Infinity;
  const isStale = ageMs > 30 * 60 * 1000; // 30 minutes for real-time weather
  const isWithinCooldown = Boolean(options?.isManual) && ageMs < 60 * 1000; // 60s anti-spam

  const shouldSync =
    Boolean(options?.forceSync) ||
    (Boolean(options?.isManual) && !isWithinCooldown) ||
    !cached ||
    isStale;

  if (shouldSync) {
    try {
      const fresh = await fetchUpstreamWeather(preset);
      await saveWeatherToDb(fresh).catch((dbErr) => {
        console.error('[api/_weather] DB save failed:', dbErr);
      });
      return { weather: fresh, synced: true };
    } catch (err) {
      if (cached) {
        return {
          weather: cached,
          synced: false,
          fallback: true,
          warning:
            err instanceof Error ? err.message : 'Đang dùng dữ liệu thời tiết lưu gần nhất.',
        };
      }
      throw err;
    }
  }

  // If caller passed a fresher display name for the same GPS grid cell, reflect it
  const weatherOut =
    preset.name && cached.location_name !== preset.name
      ? { ...cached, location_name: preset.name }
      : cached;
  return { weather: weatherOut, synced: false };
}

export function buildWeatherPushPayload(weather: WeatherRow): PushPayload {
  const mapped = mapWmoWeatherCode(weather.weather_code, true);
  const curTemp = Math.round(weather.temperature);
  const minTemp = Math.round(weather.temp_min);
  const maxTemp = Math.round(weather.temp_max);

  let advice = 'Chúc cả nhà ngày mới nhiều năng lượng!';
  if (
    weather.condition === 'thunderstorm' ||
    weather.condition === 'heavy_rain' ||
    weather.rain_chance >= 65
  ) {
    advice = 'Khả năng mưa cao, nhớ mang áo mưa/dù khi ra đường nhé! ☔';
  } else if (
    weather.condition === 'rain' ||
    weather.condition === 'drizzle' ||
    weather.rain_chance >= 40
  ) {
    advice = 'Có thể có mưa rào, nên mang theo dù cho yên tâm nhé! 🌂';
  } else if (maxTemp >= 35 || weather.uv_index >= 8) {
    advice = 'Trời nắng gắt (UV cao), nhớ chống nắng & uống đủ nước! 🧴';
  } else if (minTemp <= 20) {
    advice = 'Trời se lạnh, nhớ mặc thêm áo khoác mỏng cho Winie nhé! 🧥';
  }

  const title = `${mapped.emoji} Thời tiết 6h — ${weather.location_name}`;
  const body = `Hiện ${curTemp}°C (${weather.description}). Hôm nay ${minTemp}°–${maxTemp}°C, mưa ${weather.rain_chance}%. ${advice}`;

  return {
    title,
    body,
    url: '/?weather=1',
    tag: `weather-morning-${weather.location_key}`,
  };
}
