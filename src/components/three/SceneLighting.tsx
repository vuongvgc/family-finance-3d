import { Environment, Lightformer, Sparkles } from '@react-three/drei';

interface SceneLightingProps {
  mood?: 'sunny' | 'warm' | 'cool' | 'overcast' | 'pink';
  sparkles?: boolean;
}

export function SceneLighting({ mood = 'sunny', sparkles = true }: SceneLightingProps) {
  const isOvercast = mood === 'overcast';
  const sunColor =
    mood === 'warm'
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
      {/* 100% Offline Procedural Studio Environment for crisp reflections & soft bounce light */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={isOvercast ? 1.0 : 1.8}
          color={sunColor}
          position={[0, 8, 2]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[14, 14, 1]}
        />
        <Lightformer
          form="circle"
          intensity={1.2}
          color="#bae6fd"
          position={[-8, 4, -6]}
          scale={8}
        />
        <Lightformer
          form="circle"
          intensity={1.1}
          color="#fde68a"
          position={[8, 4, 6]}
          scale={6}
        />
        <Lightformer
          form="ring"
          intensity={0.7}
          color="#ffffff"
          position={[0, -5, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          scale={12}
        />
      </Environment>

      <hemisphereLight args={['#ffffff', '#cbd5e1', isOvercast ? 0.65 : 0.85]} />

      <directionalLight
        position={[7, 12, 7]}
        intensity={isOvercast ? 0.9 : 1.55}
        color={sunColor}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-camera-left={-8}
        shadow-camera-right={8}
        shadow-camera-top={8}
        shadow-camera-bottom={-8}
      />

      <directionalLight position={[-6, 5, -5]} intensity={0.45} color="#bae6fd" />

      {sparkles && !isOvercast && (
        <Sparkles
          count={28}
          scale={[9, 4, 9]}
          position={[0, 1.8, 0]}
          size={2.2}
          speed={0.35}
          opacity={0.45}
          color="#fef08a"
        />
      )}
    </>
  );
}
