import { useState } from 'react';
import { AdaptiveDpr, AdaptiveEvents, PerformanceMonitor } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { IS_MOBILE_DEVICE } from '../../lib/devicePerf';

/**
 * Drop-in performance governor inside <Canvas>:
 * - Monitors real-time FPS and dynamically lowers DPR to 1.0 if a phone heats up or drops frames
 * - Throttles raycasting during touch camera drags (<AdaptiveEvents />)
 */
export function CanvasPerf() {
  const setDpr = useThree((s) => s.setDpr);
  const [degraded, setDegraded] = useState(false);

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
          if (degraded && !IS_MOBILE_DEVICE) {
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
