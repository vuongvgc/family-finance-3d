import { Environment, Lightformer, Sparkles } from '@react-three/drei';

export type TimeOfDay = 'day' | 'sunset' | 'night';

export function resolveTimeOfDay(pref: 'auto' | TimeOfDay): TimeOfDay {
  if (pref !== 'auto') return pref;
  const hour = new Date().getHours();
  if (hour >= 19 || hour < 6) return 'night';
  if (hour >= 17 && hour < 19) return 'sunset';
  return 'day';
}

export function getSkyColors(time: TimeOfDay, isOvercast = false) {
  if (time === 'night') return { bg: '#0f172a', fog: '#1e293b' };
  if (time === 'sunset') return { bg: '#fed7aa', fog: '#fecdd3' };
  if (isOvercast) return { bg: '#e2e8f0', fog: '#e2e8f0' };
  return { bg: '#dbeafe', fog: '#dbeafe' };
}

interface SceneLightingProps {
  mood?: 'sunny' | 'warm' | 'cool' | 'overcast' | 'pink';
  timeOfDay?: TimeOfDay;
  sparkles?: boolean;
}

export function SceneLighting({
  mood = 'sunny',
  timeOfDay = 'day',
  sparkles = true,
}: SceneLightingProps) {
  const isOvercast = mood === 'overcast';
  const isNight = timeOfDay === 'night';
  const isSunset = timeOfDay === 'sunset';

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
      <Environment resolution={256} frames={1}>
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
          isNight ? 0.5 : isOvercast ? 0.65 : 0.85,
        ]}
      />

      <directionalLight
        position={isSunset ? [10, 6, 5] : [7, 12, 7]}
        intensity={isNight ? 0.65 : isOvercast ? 0.9 : 1.55}
        color={sunColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />

      {/* Warm cozy lamp glow across the island at night */}
      {isNight && (
        <>
          <pointLight position={[-0.7, 1.8, -0.5]} intensity={2.4} distance={6} color="#fde047" />
          <pointLight position={[2.4, 1.8, -0.6]} intensity={2.0} distance={5} color="#f472b6" />
          <pointLight position={[-3.2, 1.8, -0.4]} intensity={1.8} distance={5} color="#818cf8" />
          <pointLight position={[1.8, 1.0, 2.2]} intensity={1.6} distance={4.5} color="#fef08a" />
        </>
      )}

      {!isNight && (
        <directionalLight position={[-6, 5, -5]} intensity={0.45} color="#bae6fd" />
      )}

      {sparkles && !isOvercast && (
        <Sparkles
          count={isNight ? 55 : 28}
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
