import { useEffect, useRef } from 'react';
import { Environment, Lightformer, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import {
  ENV_RESOLUTION,
  IS_MOBILE_DEVICE,
  PARTICLE_SCALE,
  SHADOW_MAP_SIZE,
} from '../../lib/devicePerf';
import { getSkyColors, resolveTimeOfDay, type TimeOfDay } from '../../lib/worldMeta';

export { getSkyColors, resolveTimeOfDay, type TimeOfDay };

interface SceneLightingProps {
  mood?: 'sunny' | 'warm' | 'cool' | 'overcast' | 'pink';
  timeOfDay?: TimeOfDay;
  sparkles?: boolean;
  ecoMode?: boolean;
  sceneKey?: string;
}

export function SceneLighting({
  mood = 'sunny',
  timeOfDay = 'day',
  sparkles = true,
  ecoMode = false,
  sceneKey = 'default',
}: SceneLightingProps) {
  const dirLightRef = useRef<THREE.DirectionalLight>(null);
  const isOvercast = mood === 'overcast';
  const isNight = timeOfDay === 'night';
  const isSunset = timeOfDay === 'sunset';

  // Freeze directional shadow map updates in Eco Mode (renders once per scene/time switch -> ~40% fewer draw calls!)
  useEffect(() => {
    const light = dirLightRef.current;
    if (!light) return;
    light.shadow.autoUpdate = !ecoMode;
    if (ecoMode) {
      light.shadow.needsUpdate = true;
      const timer = setTimeout(() => {
        if (dirLightRef.current) {
          dirLightRef.current.shadow.needsUpdate = true;
        }
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [ecoMode, mood, timeOfDay, sceneKey]);

  const sunColor = isNight
    ? '#93c5fd'
    : isSunset
      ? '#fb923c'
      : mood === 'warm'
        ? '#ffedd5'
        : mood === 'pink'
          ? '#fce7f3'
          : mood === 'cool'
            ? '#e0f2fe'
            : isOvercast
              ? '#cbd5e1'
              : '#fffbeb';

  return (
    <>
      <Environment resolution={ENV_RESOLUTION} frames={1}>
        <Lightformer
          form="rect"
          intensity={isNight ? 0.55 : isOvercast ? 1.0 : 1.8}
          color={sunColor}
          position={[0, 8, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[14, 14, 1]}
        />
        <Lightformer
          form="circle"
          intensity={isNight ? 0.45 : 1.2}
          color={isNight ? '#818cf8' : '#bae6fd'}
          position={[-8, 4, -6]}
          scale={8}
        />
        <Lightformer
          form="circle"
          intensity={isNight ? 0.8 : 1.1}
          color={isNight ? '#fbbf24' : '#fde68a'}
          position={[8, 4, 6]}
          scale={6}
        />
        <Lightformer
          form="ring"
          intensity={isNight ? 0.25 : 0.7}
          color="#ffffff"
          position={[0, -5, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={12}
        />
      </Environment>

      <hemisphereLight
        args={[
          isNight ? '#6366f1' : '#ffffff',
          isNight ? '#1e293b' : '#cbd5e1',
          isNight ? 0.6 : isOvercast ? 0.65 : 0.85,
        ]}
      />

      <directionalLight
        ref={dirLightRef}
        position={isSunset ? [10, 6, 5] : [7, 12, 7]}
        intensity={isNight ? 0.7 : isOvercast ? 0.9 : 1.55}
        color={sunColor}
        castShadow
        shadow-mapSize={[SHADOW_MAP_SIZE, SHADOW_MAP_SIZE]}
        shadow-bias={-0.0004}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />

      {/* Consolidated warm cozy night glow (cuts 4 pointLight shader loops down to 1 on mobile!) */}
      {isNight && (
        <>
          <pointLight position={[0, 2.2, 0.2]} intensity={2.6} distance={9.5} color="#fde047" />
          {!IS_MOBILE_DEVICE && (
            <pointLight position={[2.4, 1.8, -0.6]} intensity={1.6} distance={5.5} color="#f472b6" />
          )}
        </>
      )}

      {!isNight && !IS_MOBILE_DEVICE && (
        <directionalLight position={[-6, 5, -5]} intensity={0.45} color="#bae6fd" />
      )}

      {sparkles && !isOvercast && !ecoMode && (
        <Sparkles
          count={Math.max(10, Math.round((isNight ? 48 : 24) * PARTICLE_SCALE))}
          scale={[10, 4.5, 10]}
          position={[0, 2.0, 0]}
          size={isNight ? 3.2 : 2.2}
          speed={0.35}
          opacity={isNight ? 0.75 : 0.45}
          color={isNight ? '#fde047' : '#fef08a'}
        />
      )}
    </>
  );
}
