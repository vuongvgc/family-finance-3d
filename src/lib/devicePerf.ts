import { useEffect, useState } from 'react';

/**
 * Detects mobile / coarse-pointer / low-core devices once at startup
 * so 3D scenes automatically tune DPR, shadows, environment & particles.
 */
export const IS_MOBILE_DEVICE =
  typeof window !== 'undefined' &&
  (window.matchMedia?.('(pointer: coarse)').matches ||
    window.innerWidth < 768 ||
    (typeof navigator !== 'undefined' &&
      navigator.hardwareConcurrency !== undefined &&
      navigator.hardwareConcurrency <= 4));

/** Cap Retina DPR to 1.5 on phones (saves ~44% GPU fill-rate vs DPR 2.0 with crisp visuals) */
export const OPTIMAL_DPR: [number, number] = IS_MOBILE_DEVICE ? [1, 1.5] : [1, 2];

/** Shadow map resolution: 512px on mobile vs 1024px on desktop (4x faster shadow pass) */
export const SHADOW_MAP_SIZE = IS_MOBILE_DEVICE ? 512 : 1024;

/** Baked IBL environment resolution (frames=1): 64px on mobile vs 128px on desktop */
export const ENV_RESOLUTION = IS_MOBILE_DEVICE ? 64 : 128;

/** Particle multiplier for Sparkles, Stars, Rain & Fireworks */
export const PARTICLE_SCALE = IS_MOBILE_DEVICE ? 0.5 : 1;

/** Shared WebGL context attributes tuned for mobile tile GPUs */
export const OPTIMAL_GL_CONFIG = {
  powerPreference: 'high-performance' as const,
  antialias: true,
  stencil: false,
  depth: true,
};

/**
 * Returns false when browser tab / PWA is backgrounded so WebGL frameloop pauses completely.
 */
export function usePageVisible(): boolean {
  const [visible, setVisible] = useState(() =>
    typeof document === 'undefined' ? true : document.visibilityState === 'visible'
  );

  useEffect(() => {
    const handleVisibility = () => {
      setVisible(document.visibilityState === 'visible');
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  return visible;
}
