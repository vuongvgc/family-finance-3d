import type { WeatherCondition } from '../types/finance';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export function resolveTimeOfDay(pref: 'auto' | TimeOfDay): TimeOfDay {
  if (pref !== 'auto') return pref;
  const hour = new Date().getHours();
  if (hour >= 19 || hour < 6) return 'night';
  if (hour >= 17 && hour < 19) return 'sunset';
  return 'day';
}

export function getSkyColors(
  time: TimeOfDay,
  isOvercast = false,
  weatherCondition?: WeatherCondition
) {
  if (time === 'night') {
    if (weatherCondition === 'thunderstorm' || weatherCondition === 'heavy_rain') {
      return { bg: '#090d1a', fog: '#111827' };
    }
    return { bg: '#0f172a', fog: '#1e293b' };
  }
  if (time === 'sunset') {
    if (
      weatherCondition === 'rain' ||
      weatherCondition === 'heavy_rain' ||
      weatherCondition === 'thunderstorm'
    ) {
      return { bg: '#cbd5e1', fog: '#94a3b8' };
    }
    return { bg: '#fed7aa', fog: '#fecdd3' };
  }
  if (weatherCondition === 'thunderstorm' || weatherCondition === 'heavy_rain') {
    return { bg: '#94a3b8', fog: '#cbd5e1' };
  }
  if (weatherCondition === 'rain' || weatherCondition === 'drizzle' || weatherCondition === 'fog') {
    return { bg: '#cbd5e1', fog: '#e2e8f0' };
  }
  if (isOvercast || weatherCondition === 'cloudy') {
    return { bg: '#e2e8f0', fog: '#e2e8f0' };
  }
  return { bg: '#dbeafe', fog: '#dbeafe' };
}

export interface SeasonMeta {
  id: string;
  badge: string;
  groundColor: string;
  particleColor: string;
  particleCount: number;
}

export function getSeasonMeta(monthIndex: number): SeasonMeta {
  switch (monthIndex) {
    case 0:
    case 1:
      return {
        id: 'tet',
        badge: '🌸 Tết Nguyên Đán',
        groundColor: '#86efac',
        particleColor: '#fda4af',
        particleCount: 45,
      };
    case 2:
      return {
        id: 'march',
        badge: '💐 Mùng 8/3',
        groundColor: '#86efac',
        particleColor: '#f9a8d4',
        particleCount: 35,
      };
    case 3:
      return {
        id: 'april',
        badge: '🇻🇳 Lễ 30/4',
        groundColor: '#86efac',
        particleColor: '#fde047',
        particleCount: 30,
      };
    case 4:
    case 5:
      return {
        id: 'summer',
        badge: monthIndex === 5 ? '🎈 Quốc tế Thiếu nhi 1/6' : '☀️ Mùa Hè',
        groundColor: '#4ade80',
        particleColor: '#fef08a',
        particleCount: 28,
      };
    case 8:
      return {
        id: 'september',
        badge: '🇻🇳 2/9 & 🏮 Trung Thu',
        groundColor: '#86efac',
        particleColor: '#fde047',
        particleCount: 48,
      };
    case 9:
      return {
        id: 'october',
        badge: '🌹 20/10 & 🎃 Halloween',
        groundColor: '#a3e635',
        particleColor: '#fb923c',
        particleCount: 36,
      };
    case 10:
      return {
        id: 'november',
        badge: '🍂 Mùa Thu & 20/11',
        groundColor: '#bef264',
        particleColor: '#f59e0b',
        particleCount: 45,
      };
    case 11:
      return {
        id: 'christmas',
        badge: '🎄 Giáng Sinh',
        groundColor: '#f1f5f9',
        particleColor: '#ffffff',
        particleCount: 80,
      };
    default:
      return {
        id: 'normal',
        badge: '🌿 Đảo Gia Đình',
        groundColor: '#86efac',
        particleColor: '#fef08a',
        particleCount: 24,
      };
  }
}
