import type { ImportantEvent, WeatherCondition } from '../types/finance';

export type CelebrationTheme = 'birthday' | 'wedding' | 'love';

export interface ActiveCelebration {
  event: ImportantEvent;
  theme: CelebrationTheme;
  milestoneYears?: number;
  isPreview?: boolean;
}

export function resolveCelebrationTheme(evt: ImportantEvent): CelebrationTheme | null {
  if (evt.category === 'birthday') return 'birthday';
  if (evt.category === 'anniversary') {
    const text = `${evt.title} ${evt.note || ''}`.toLowerCase();
    if (
      text.includes('cưới') ||
      text.includes('cuoi') ||
      text.includes('wedding') ||
      text.includes('kết hôn') ||
      text.includes('ket hon')
    ) {
      return 'wedding';
    }
    return 'love';
  }
  return null;
}

export type TimeOfDay = 'day' | 'sunset' | 'night';
export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter';
export type SeasonPref = 'auto' | SeasonType;

export function resolveTimeOfDay(pref: 'auto' | TimeOfDay): TimeOfDay {
  if (pref !== 'auto') return pref;
  const hour = new Date().getHours();
  if (hour >= 19 || hour < 6) return 'night';
  if (hour >= 17 && hour < 19) return 'sunset';
  return 'day';
}

export function resolveSeasonForMonth(monthIndex: number): SeasonType {
  if (monthIndex >= 0 && monthIndex <= 2) return 'spring'; // Tháng 1-3: Xuân
  if (monthIndex >= 3 && monthIndex <= 6) return 'summer'; // Tháng 4-7: Hạ
  if (monthIndex >= 7 && monthIndex <= 9) return 'autumn'; // Tháng 8-10: Thu
  return 'winter'; // Tháng 11-12: Đông
}

export const SEASON_VISUALS: Record<
  SeasonType,
  {
    season: SeasonType;
    label: string;
    emoji: string;
    groundColor: string;
    earthColor: string;
    pathColor: string;
    skyDay: { bg: string; fog: string };
    skySunset: { bg: string; fog: string };
    skyNight: { bg: string; fog: string };
    particleColor: string;
    particleCount: number;
    lightingMood: 'sunny' | 'warm' | 'cool' | 'pink';
  }
> = {
  spring: {
    season: 'spring',
    label: 'Mùa Xuân',
    emoji: '🌸',
    groundColor: '#86efac',
    earthColor: '#c2410c',
    pathColor: '#fef3c7',
    skyDay: { bg: '#e0f2fe', fog: '#fce7f3' },
    skySunset: { bg: '#fbcfe8', fog: '#fed7aa' },
    skyNight: { bg: '#131b31', fog: '#1e293b' },
    particleColor: '#fda4af',
    particleCount: 44,
    lightingMood: 'pink',
  },
  summer: {
    season: 'summer',
    label: 'Mùa Hạ',
    emoji: '☀️',
    groundColor: '#4ade80',
    earthColor: '#b45309',
    pathColor: '#fef9c3',
    skyDay: { bg: '#bae6fd', fog: '#e0f2fe' },
    skySunset: { bg: '#fdba74', fog: '#fecdd3' },
    skyNight: { bg: '#0c162c', fog: '#172554' },
    particleColor: '#fde047',
    particleCount: 34,
    lightingMood: 'warm',
  },
  autumn: {
    season: 'autumn',
    label: 'Mùa Thu',
    emoji: '🍂',
    groundColor: '#bef264',
    earthColor: '#9a3412',
    pathColor: '#fed7aa',
    skyDay: { bg: '#fef3c7', fog: '#fde68a' },
    skySunset: { bg: '#fb923c', fog: '#fed7aa' },
    skyNight: { bg: '#1c1917', fog: '#292524' },
    particleColor: '#f59e0b',
    particleCount: 48,
    lightingMood: 'warm',
  },
  winter: {
    season: 'winter',
    label: 'Mùa Đông',
    emoji: '❄️',
    groundColor: '#e2e8f0',
    earthColor: '#64748b',
    pathColor: '#f8fafc',
    skyDay: { bg: '#dbeafe', fog: '#e2e8f0' },
    skySunset: { bg: '#cbd5e1', fog: '#e2e8f0' },
    skyNight: { bg: '#0b1120', fog: '#1e293b' },
    particleColor: '#ffffff',
    particleCount: 72,
    lightingMood: 'cool',
  },
};

export function getSkyColors(
  time: TimeOfDay,
  isOvercast = false,
  weatherCondition?: WeatherCondition,
  season?: SeasonType
) {
  const sVis = season ? SEASON_VISUALS[season] : null;
  if (time === 'night') {
    if (weatherCondition === 'thunderstorm' || weatherCondition === 'heavy_rain') {
      return { bg: '#090d1a', fog: '#111827' };
    }
    return sVis ? sVis.skyNight : { bg: '#0f172a', fog: '#1e293b' };
  }
  if (time === 'sunset') {
    if (
      weatherCondition === 'rain' ||
      weatherCondition === 'heavy_rain' ||
      weatherCondition === 'thunderstorm'
    ) {
      return { bg: '#cbd5e1', fog: '#94a3b8' };
    }
    return sVis ? sVis.skySunset : { bg: '#fed7aa', fog: '#fecdd3' };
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
  return sVis ? sVis.skyDay : { bg: '#dbeafe', fog: '#dbeafe' };
}

export interface SeasonMeta {
  id: string;
  season: SeasonType;
  badge: string;
  groundColor: string;
  earthColor: string;
  pathColor: string;
  particleColor: string;
  particleCount: number;
  lightingMood: 'sunny' | 'warm' | 'cool' | 'pink';
}

export function getSeasonMeta(monthIndex: number, seasonOverride: SeasonPref = 'auto'): SeasonMeta {
  const season = seasonOverride === 'auto' ? resolveSeasonForMonth(monthIndex) : seasonOverride;
  const vis = SEASON_VISUALS[season];

  // If user manually selected a season preview, show that season cleanly
  if (seasonOverride !== 'auto') {
    return {
      id: `season_${season}`,
      season,
      badge: `${vis.emoji} ${vis.label}`,
      groundColor: vis.groundColor,
      earthColor: vis.earthColor,
      pathColor: vis.pathColor,
      particleColor: vis.particleColor,
      particleCount: vis.particleCount,
      lightingMood: vis.lightingMood,
    };
  }

  let id = `season_${season}`;
  let badge = `${vis.emoji} ${vis.label}`;

  switch (monthIndex) {
    case 0:
    case 1:
      id = 'tet';
      badge = '🌸 Xuân · Tết Nguyên Đán';
      break;
    case 2:
      id = 'march';
      badge = '💐 Xuân · Mùng 8/3';
      break;
    case 3:
      id = 'april';
      badge = '☀️ Hạ · Lễ 30/4';
      break;
    case 4:
      id = 'summer';
      badge = '☀️ Mùa Hạ';
      break;
    case 5:
      id = 'summer';
      badge = '🎈 Hạ · Thiếu nhi 1/6';
      break;
    case 6:
      id = 'summer_peak';
      badge = '☀️ Mùa Hạ rực nắng';
      break;
    case 7:
      id = 'autumn_early';
      badge = '🍂 Mùa Thu dịu mát';
      break;
    case 8:
      id = 'september';
      badge = '🍂 Thu · 2/9 & Trung Thu';
      break;
    case 9:
      id = 'october';
      badge = '🍂 Thu · 20/10 & Halloween';
      break;
    case 10:
      id = 'november';
      badge = '❄️ Đầu Đông · 20/11';
      break;
    case 11:
      id = 'christmas';
      badge = '❄️ Đông · Giáng Sinh';
      break;
  }

  return {
    id,
    season,
    badge,
    groundColor: monthIndex === 11 ? '#f1f5f9' : vis.groundColor,
    earthColor: vis.earthColor,
    pathColor: vis.pathColor,
    particleColor: vis.particleColor,
    particleCount: vis.particleCount,
    lightingMood: vis.lightingMood,
  };
}
