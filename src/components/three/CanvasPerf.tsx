import { useEffect, useState } from 'react';
import { AdaptiveDpr, AdaptiveEvents, PerformanceMonitor } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { IS_MOBILE_DEVICE } from '../../lib/devicePerf';

interface CanvasPerfProps {
  ecoMode?: boolean;
  paused?: boolean;
}

/**
 * Drop-in performance governor inside <Canvas>:
 * - Monitors real-time FPS and dynamically lowers DPR to 1.0 if a phone heats up or drops frames
 * - When ecoMode is enabled (frameloop="demand"), drives a steady 30 FPS invalidation loop
 * - Throttles raycasting during touch camera drags (<AdaptiveEvents />)
 */
export function CanvasPerf({ ecoMode = false, paused = false }: CanvasPerfProps) {
  const setDpr = useThree((s) => s.setDpr);
  const invalidate = useThree((s) => s.invalidate);
  const [degraded, setDegraded] = useState(false);

  useEffect(() => {
    if (ecoMode) {
      setDpr(1);
    } else {
      setDpr(Math.min(window.devicePixelRatio || 1, IS_MOBILE_DEVICE ? 1.5 : 2));
    }
  }, [ecoMode, setDpr]);

  // Steady 30 FPS cap when Eco Mode is active (cuts GPU & battery usage in half while keeping smooth motion!)
  useEffect(() => {
    if (!ecoMode || paused) return;
    let rafId = 0;
    let lastTime = 0;
    const interval = 1000 / 30;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (now - lastTime >= interval) {
        lastTime = now - ((now - lastTime) % interval);
        invalidate();
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [ecoMode, paused, invalidate]);

  return (
    <>
      <PerformanceMonitor
        ms={350}
        iterations={4}
        onDecline={() => {
          if (!degraded) {
            setDegraded(true);
            setDpr(1);
          }
        }}
        onIncline={() => {
          if (degraded && !IS_MOBILE_DEVICE && !ecoMode) {
            setDegraded(false);
            setDpr(Math.min(window.devicePixelRatio || 1, 1.75));
          }
        }}
      />
      <AdaptiveDpr />
      <AdaptiveEvents />
    </>
  );
}
