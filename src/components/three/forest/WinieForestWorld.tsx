import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Float, OrbitControls, RoundedBox, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { ArrowLeft, BookOpen, Headphones, Moon, RotateCcw, Sun, Volume2 } from 'lucide-react';
import { FAMILY_MEMBERS } from '../../../types/finance';
import { useFinanceStore } from '../../../store/useFinanceStore';
import { ChibiCharacter } from '../ChibiCharacter';
import { GlbModel } from '../GlbModel';
import { SceneLighting } from '../SceneLighting';
import { ResponsiveFov } from '../ResponsiveFov';
import { CanvasPerf } from '../CanvasPerf';
import { Fireworks3D } from '../Fireworks3D';
import {
  ChimneySmoke,
  ForestStreamAndBridge,
  HoppingWhiteRabbit,
  ProminentFriendlyWolf,
  WoodsmanHunter,
} from './ForestCharacters';
import { OPTIMAL_DPR, OPTIMAL_GL_CONFIG, PARTICLE_SCALE, usePageVisible } from '../../../lib/devicePerf';
import { playCoinSound, playSparkleSound } from '../../../lib/soundEffects';
import {
  playBirdChirp,
  playWaterBloop,
  playWolfPlayful,
  speakForestVocab,
  speakSingle,
  stopForestSpeech,
  type ForestLang,
} from '../../../lib/forestSpeech';

export interface VocabItem {
  key: string;
  emoji: string;
  vi: string;
  en: string;
  colorClass: string;
}

const VOCAB_CATALOG: Record<string, VocabItem> = {
  butterfly: {
    key: 'butterfly',
    emoji: '🦋',
    vi: 'Con Bướm',
    en: 'Butterfly',
    colorClass: 'bg-sky-50 border-sky-200 text-sky-900',
  },
  yellow_flower: {
    key: 'yellow_flower',
    emoji: '🌼',
    vi: 'Bông Hoa Vàng',
    en: 'Yellow Flower',
    colorClass: 'bg-amber-50 border-amber-200 text-amber-900',
  },
  red_flower: {
    key: 'red_flower',
    emoji: '🌺',
    vi: 'Bông Hoa Đỏ',
    en: 'Red Flower',
    colorClass: 'bg-rose-50 border-rose-200 text-rose-900',
  },
  mushroom: {
    key: 'mushroom',
    emoji: '🍄',
    vi: 'Cây Nấm Đỏ',
    en: 'Red Mushroom',
    colorClass: 'bg-red-50 border-red-200 text-red-900',
  },
  apple: {
    key: 'apple',
    emoji: '🍎',
    vi: 'Quả Táo Đỏ',
    en: 'Red Apple',
    colorClass: 'bg-red-50 border-red-200 text-red-900',
  },
  bird: {
    key: 'bird',
    emoji: '🐦',
    vi: 'Con Chim Sẻ',
    en: 'Little Bird',
    colorClass: 'bg-cyan-50 border-cyan-200 text-cyan-900',
  },
  rabbit: {
    key: 'rabbit',
    emoji: '🐇',
    vi: 'Con Thỏ Trắng',
    en: 'White Rabbit',
    colorClass: 'bg-pink-50 border-pink-200 text-pink-900',
  },
  fish: {
    key: 'fish',
    emoji: '🐟',
    vi: 'Con Cá Vàng',
    en: 'Golden Fish',
    colorClass: 'bg-sky-50 border-sky-200 text-sky-900',
  },
  pine_tree: {
    key: 'pine_tree',
    emoji: '🌲',
    vi: 'Cây Thông',
    en: 'Pine Tree',
    colorClass: 'bg-emerald-50 border-emerald-200 text-emerald-900',
  },
  wolf: {
    key: 'wolf',
    emoji: '🐺',
    vi: 'Chú Sói Xám',
    en: 'Friendly Wolf',
    colorClass: 'bg-slate-100 border-slate-300 text-slate-900',
  },
  woodsman: {
    key: 'woodsman',
    emoji: '🪓',
    vi: 'Bác Thợ Săn',
    en: 'Kind Woodsman',
    colorClass: 'bg-emerald-50 border-emerald-300 text-emerald-900',
  },
  sun: {
    key: 'sun',
    emoji: '☀️',
    vi: 'Ông Mặt Trời',
    en: 'The Sun',
    colorClass: 'bg-yellow-50 border-yellow-200 text-yellow-900',
  },
  grandma: {
    key: 'grandma',
    emoji: '🏡',
    vi: 'Nhà Bà Ngoại',
    en: "Grandma's House",
    colorClass: 'bg-purple-50 border-purple-200 text-purple-900',
  },
};

const QUIZ_KEYS = [
  'butterfly',
  'rabbit',
  'fish',
  'mushroom',
  'bird',
  'wolf',
  'woodsman',
  'grandma',
];
const COUNT_VI = ['Một', 'Hai', 'Ba', 'Bốn', 'Năm'];
const COUNT_EN = ['One', 'Two', 'Three', 'Four', 'Five'];

const APPLE_SPOTS: [number, number, number][] = [
  [-2.0, 0.24, 3.8],
  [2.3, 0.24, 2.5],
  [-3.2, 0.24, -0.2],
  [2.6, 0.24, -2.6],
  [-1.6, 0.24, -3.5],
];

const STORY_SCENES: {
  pos: [number, number];
  caption: string;
  viSpeech: string;
  shooWolf?: boolean;
  celebrate?: boolean;
}[] = [
  {
    pos: [0, 4.6],
    caption: '📖 Cảnh 1/4: Winie quàng khăn đỏ mang táo đi thăm Bà Ngoại...',
    viSpeech: 'Ngày xửa ngày xưa, cô bé Winie quàng khăn đỏ mang giỏ táo thơm đi thăm Bà Ngoại.',
  },
  {
    pos: [-1.4, 2.2],
    caption: '📖 Cảnh 2/4: Qua vườn hoa vàng gặp Thỏ Trắng và Đàn Cá bơi...',
    viSpeech: 'Đi qua vườn hoa vàng và cây cầu gỗ, Winie gặp bạn Thỏ Trắng và đàn cá vàng đang bơi.',
  },
  {
    pos: [0.0, -1.2],
    caption: '📖 Cảnh 3/4: Chú Sói Xám ra trêu, Bác Thợ Săn liền đuổi Sói đi!',
    viSpeech: 'Chợt chú Sói Xám ló ra trêu! May quá có Bác Thợ Săn hiền lành ra đuổi Sói chạy tọt vào bụi cây!',
    shooWolf: true,
  },
  {
    pos: [0, -4.3],
    caption: '📖 Cảnh 4/4: Winie tới Nhà Bà Ngoại an toàn! Hoan hô! 🎉',
    viSpeech: 'Cuối cùng Winie đã tới nhà Bà Ngoại an toàn! Bà Ngoại ôm Winie khen con thật dũng cảm! Hoan hô!',
    celebrate: true,
  },
];

const WINIE_MEMBER = FAMILY_MEMBERS.find((m) => m.id === 'winie')!;
const NGOAI_MEMBER = FAMILY_MEMBERS.find((m) => m.id === 'ngoai')!;

/** Animated 3D Butterfly fluttering in a figure-8 path */
function FlutteringButterfly({
  center,
  color,
  phase = 0,
  onTap,
}: {
  center: [number, number, number];
  color: string;
  phase?: number;
  onTap: (pos: [number, number, number]) => void;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const leftWing = useRef<THREE.Mesh>(null);
  const rightWing = useRef<THREE.Mesh>(null);
  const boostUntil = useRef(0);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime() + phase;
    const isBoost = clock.getElapsedTime() < boostUntil.current;
    if (groupRef.current) {
      const rx = 1.2;
      const rz = 0.8;
      const x = center[0] + Math.sin(t * 0.9) * rx;
      const z = center[2] + Math.sin(t * 1.8) * rz;
      const y = center[1] + Math.sin(t * 2.5) * 0.22 + (isBoost ? 0.55 : 0);
      groupRef.current.position.set(x, y, z);
      groupRef.current.rotation.y = Math.atan2(Math.cos(t * 0.9) * rx, Math.cos(t * 1.8) * rz * 2);
    }
    const flap = Math.sin(t * (isBoost ? 28 : 16)) * 0.72;
    if (leftWing.current) leftWing.current.rotation.z = flap;
    if (rightWing.current) rightWing.current.rotation.z = -flap;
  });

  return (
    <group
      ref={groupRef}
      position={center}
      onClick={(e) => {
        e.stopPropagation();
        boostUntil.current = performance.now() / 1000 + 1.2;
        onTap([center[0], 0, center[2]]);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <mesh>
        <capsuleGeometry args={[0.03, 0.14, 4, 6]} />
        <meshStandardMaterial color="#1e293b" />
      </mesh>
      <mesh ref={leftWing} position={[-0.14, 0.02, 0]} scale={[1.3, 0.1, 1.0]}>
        <sphereGeometry args={[0.14, 8, 8]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} />
      </mesh>
      <mesh ref={rightWing} position={[0.14, 0.02, 0]} scale={[1.3, 0.1, 1.0]}>
        <sphereGeometry args={[0.14, 8, 8]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
}

/** Cute Little Blue Bird perched on a wooden log */
function ForestBird({
  position,
  onTap,
}: {
  position: [number, number, number];
  onTap: () => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const hopUntil = useRef(0);

  useFrame(({ clock }) => {
    if (!ref.current) return;
    const t = clock.getElapsedTime();
    const hop = t < hopUntil.current ? Math.abs(Math.sin(t * 18)) * 0.35 : Math.abs(Math.sin(t * 3)) * 0.03;
    ref.current.position.y = position[1] + hop;
  });

  return (
    <group
      ref={ref}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        hopUntil.current = performance.now() / 1000 + 0.9;
        playBirdChirp();
        onTap();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <mesh castShadow>
        <sphereGeometry args={[0.2, 12, 12]} />
        <meshStandardMaterial color="#38bdf8" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.18, 0.12]}>
        <sphereGeometry args={[0.13, 12, 12]} />
        <meshStandardMaterial color="#0ea5e9" roughness={0.45} />
      </mesh>
      <mesh position={[0, 0.17, 0.26]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.045, 0.1, 6]} />
        <meshStandardMaterial color="#facc15" />
      </mesh>
      <mesh position={[-0.055, 0.21, 0.22]}>
        <sphereGeometry args={[0.022, 6, 6]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.055, 0.21, 0.22]}>
        <sphereGeometry args={[0.022, 6, 6]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
    </group>
  );
}

/** Interactive Collectible Red Apple along the trail */
function CollectibleApple({
  position,
  collected,
  onCollect,
}: {
  position: [number, number, number];
  collected: boolean;
  onCollect: () => void;
}) {
  if (collected) return null;
  return (
    <Float speed={2.5} floatIntensity={0.14} rotationIntensity={0.3}>
      <group
        position={position}
        onClick={(e) => {
          e.stopPropagation();
          onCollect();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <mesh castShadow>
          <sphereGeometry args={[0.22, 14, 14]} />
          <meshStandardMaterial color="#ef4444" emissive="#dc2626" emissiveIntensity={0.2} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.23, 0]}>
          <cylinderGeometry args={[0.02, 0.025, 0.1, 6]} />
          <meshStandardMaterial color="#78350f" />
        </mesh>
        <mesh position={[0.07, 0.24, 0]} rotation={[0, 0, -0.6]} scale={[1.3, 0.4, 0.8]}>
          <sphereGeometry args={[0.06, 6, 6]} />
          <meshStandardMaterial color="#22c55e" />
        </mesh>
      </group>
    </Float>
  );
}

/** Interactive Bouncy Kenney Nature Prop */
function InteractiveNatureProp({
  url,
  position,
  targetSize,
  rotation = [0, 0, 0],
  onTap,
}: {
  url: string;
  position: [number, number, number];
  targetSize: number;
  rotation?: [number, number, number];
  onTap: () => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const bounceUntil = useRef(0);

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    if (t < bounceUntil.current) {
      const s = 1 + Math.sin(t * 22) * 0.14;
      g.scale.set(s, 1 / Math.sqrt(s), s);
    } else if (Math.abs(g.scale.x - 1) > 0.002) {
      g.scale.setScalar(THREE.MathUtils.lerp(g.scale.x, 1, 0.18));
    }
  });

  return (
    <group
      position={position}
      rotation={rotation}
      onClick={(e) => {
        e.stopPropagation();
        bounceUntil.current = performance.now() / 1000 + 0.55;
        onTap();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <group ref={ref}>
        <Suspense fallback={null}>
          <GlbModel url={url} targetSize={targetSize} />
        </Suspense>
      </group>
    </group>
  );
}

/** Tap-to-Walk Winie Controller + Smart Follow Camera + Desktop WASD/Arrow keys */
function WalkingWinieRig({
  targetPos,
  winiePosRef,
  speechText,
  onArrive,
}: {
  targetPos: [number, number];
  winiePosRef: React.MutableRefObject<THREE.Vector3>;
  speechText: string | null;
  onArrive: () => void;
}) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const winieGroupRef = useRef<THREE.Group>(null);
  const rippleRef = useRef<THREE.Mesh>(null);
  const [actionState, setActionState] = useState<'idle' | 'walk' | 'cheer'>('idle');
  const cheerUntil = useRef(0);
  const arrivedRef = useRef(true);
  const keysRef = useRef<Record<string, boolean>>({});
  const { camera } = useThree();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = true;
    };
    const up = (e: KeyboardEvent) => {
      keysRef.current[e.key.toLowerCase()] = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    arrivedRef.current = false;
  }, [targetPos]);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const cur = winiePosRef.current;
    const keys = keysRef.current;

    let dx = 0;
    let dz = 0;
    let usingKeys = false;

    if (keys['arrowup'] || keys['w']) {
      dz -= 1;
      usingKeys = true;
    }
    if (keys['arrowdown'] || keys['s']) {
      dz += 1;
      usingKeys = true;
    }
    if (keys['arrowleft'] || keys['a']) {
      dx -= 1;
      usingKeys = true;
    }
    if (keys['arrowright'] || keys['d']) {
      dx += 1;
      usingKeys = true;
    }

    const speed = 3.6;
    let isMoving = false;

    if (usingKeys) {
      const len = Math.hypot(dx, dz) || 1;
      cur.x = THREE.MathUtils.clamp(cur.x + (dx / len) * speed * dt, -7.8, 7.8);
      cur.z = THREE.MathUtils.clamp(cur.z + (dz / len) * speed * dt, -6.5, 7.5);
      if (winieGroupRef.current) {
        const targetRot = Math.atan2(dx, dz);
        winieGroupRef.current.rotation.y = THREE.MathUtils.lerp(
          winieGroupRef.current.rotation.y,
          targetRot,
          0.18
        );
      }
      isMoving = true;
      arrivedRef.current = true;
    } else if (!arrivedRef.current) {
      const tx = targetPos[0] - cur.x;
      const tz = targetPos[1] - cur.z;
      const dist = Math.hypot(tx, tz);
      if (dist > 0.16) {
        const step = Math.min(dist, speed * dt);
        cur.x += (tx / dist) * step;
        cur.z += (tz / dist) * step;
        if (winieGroupRef.current) {
          const targetRot = Math.atan2(tx, tz);
          let diff = targetRot - winieGroupRef.current.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          winieGroupRef.current.rotation.y += diff * 0.2;
        }
        isMoving = true;
      } else {
        arrivedRef.current = true;
        cheerUntil.current = clock.getElapsedTime() + 1.0;
        onArrive();
      }
    }

    if (winieGroupRef.current) {
      // Gently step up slightly when walking across the wooden bridge (z near 0.75, |x| < 1.1)
      const onBridge = Math.abs(cur.z - 0.75) < 0.9 && Math.abs(cur.x) < 1.15;
      winieGroupRef.current.position.set(cur.x, onBridge ? 0.14 : 0, cur.z);
    }

    const nextAction: 'idle' | 'walk' | 'cheer' = isMoving
      ? 'walk'
      : clock.getElapsedTime() < cheerUntil.current
        ? 'cheer'
        : 'idle';
    if (nextAction !== actionState) {
      setActionState(nextAction);
    }

    if (rippleRef.current) {
      rippleRef.current.visible = !arrivedRef.current;
      if (!arrivedRef.current) {
        rippleRef.current.position.set(targetPos[0], 0.04, targetPos[1]);
        const pulse = 0.85 + Math.sin(clock.getElapsedTime() * 8) * 0.2;
        rippleRef.current.scale.setScalar(pulse);
      }
    }

    if (controlsRef.current) {
      const prevTarget = controlsRef.current.target.clone();
      controlsRef.current.target.lerp(new THREE.Vector3(cur.x, 0.75, cur.z), 0.08);
      const deltaMove = controlsRef.current.target.clone().sub(prevTarget);
      camera.position.add(deltaMove);
      controlsRef.current.update();
    }
  });

  return (
    <>
      <group ref={winieGroupRef} position={[0, 0, 5.2]}>
        <ChibiCharacter
          member={WINIE_MEMBER}
          actionState={actionState}
          speechText={speechText}
          scale={1.08}
        />
      </group>

      <mesh ref={rippleRef} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.28, 0.42, 20]} />
        <meshBasicMaterial color="#facc15" transparent opacity={0.85} />
      </mesh>

      <OrbitControls
        ref={controlsRef}
        enablePan={false}
        minDistance={5.5}
        maxDistance={15}
        minPolarAngle={Math.PI / 5}
        maxPolarAngle={Math.PI / 2.35}
      />
    </>
  );
}

interface WinieForestWorldProps {
  onExit: () => void;
}

export function WinieForestWorld({ onExit }: WinieForestWorldProps) {
  const ecoMode = useFinanceStore((s) => s.ecoMode);
  const pageVisible = usePageVisible();

  const [lang, setLang] = useState<ForestLang>('both');
  const [fireflyMode, setFireflyMode] = useState(false);
  const [targetPos, setTargetPos] = useState<[number, number]>([0, 5.2]);
  const [activeCard, setActiveCard] = useState<VocabItem | null>(null);
  const [speechText, setSpeechText] = useState<string | null>(
    'Chạm vào Thỏ, Sói, Bác Thợ Săn hay Táo Đỏ nha! 🧺'
  );
  const [collectedApples, setCollectedApples] = useState<number[]>([]);
  const [quizKey, setQuizKey] = useState<string | null>(null);
  const [storyStep, setStoryStep] = useState<number | null>(null);
  const [wolfShooed, setWolfShooed] = useState(false);
  const [woodsmanCheering, setWoodsmanCheering] = useState(false);
  const [celebrating, setCelebrating] = useState(false);

  const winiePosRef = useRef(new THREE.Vector3(0, 0, 5.2));
  const cardTimerRef = useRef<number | null>(null);
  const storyTimersRef = useRef<number[]>([]);

  const clearStoryTimers = useCallback(() => {
    storyTimersRef.current.forEach((id) => window.clearTimeout(id));
    storyTimersRef.current = [];
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setSpeechText(null), 3400);
    return () => {
      window.clearTimeout(t);
      clearStoryTimers();
      stopForestSpeech();
    };
  }, [clearStoryTimers]);

  const showCard = useCallback((item: VocabItem, customSpeech?: string) => {
    setActiveCard(item);
    setSpeechText(customSpeech ?? `${item.emoji} ${item.vi}!`);
    if (cardTimerRef.current) window.clearTimeout(cardTimerRef.current);
    cardTimerRef.current = window.setTimeout(() => {
      setSpeechText(null);
    }, 3400);
  }, []);

  const shooWolfPlayfully = useCallback(() => {
    setWoodsmanCheering(true);
    setWolfShooed(true);
    setTimeout(() => setWoodsmanCheering(false), 1800);
    setTimeout(() => setWolfShooed(false), 5200);
  }, []);

  const triggerVocabInteraction = useCallback(
    (vocabKey: string, pos: [number, number], extraFn?: () => void) => {
      // Stop story mode if toddler taps freely
      if (storyStep !== null) {
        clearStoryTimers();
        setStoryStep(null);
      }

      const item = VOCAB_CATALOG[vocabKey];
      if (!item) return;

      const cur = winiePosRef.current;
      const dx = pos[0] - cur.x;
      const dz = pos[1] - cur.z;
      const dist = Math.hypot(dx, dz) || 1;
      const stopDist = Math.min(dist, Math.max(0, dist - 1.25));
      const destX = THREE.MathUtils.clamp(cur.x + (dx / dist) * stopDist, -7.8, 7.8);
      const destZ = THREE.MathUtils.clamp(cur.z + (dz / dist) * stopDist, -6.5, 7.5);
      setTargetPos([destX, destZ]);

      playSparkleSound();
      extraFn?.();

      if (quizKey) {
        if (vocabKey === quizKey) {
          setCelebrating(true);
          setTimeout(() => setCelebrating(false), 2600);
          showCard(item, `🎉 Đúng rồi! ${item.vi}!`);
          speakSingle(
            lang === 'en'
              ? `Awesome Winie! That is ${item.en}!`
              : `Đúng rồi! Hoan hô Winie! Đây là ${item.vi}!`,
            lang === 'en' ? 'en-US' : 'vi-VN'
          );
          setTimeout(() => {
            const others = QUIZ_KEYS.filter((k) => k !== quizKey);
            const next = others[Math.floor(Math.random() * others.length)];
            setQuizKey(next);
            const nextItem = VOCAB_CATALOG[next];
            speakSingle(
              lang === 'en'
                ? `Winie, where is ${nextItem.en}?`
                : `Winie ơi, ${nextItem.vi} đâu rồi nhỉ?`,
              lang === 'en' ? 'en-US' : 'vi-VN'
            );
          }, 2400);
        } else {
          const targetItem = VOCAB_CATALOG[quizKey];
          showCard(item, `Đây là ${item.vi} nè! Tìm ${targetItem.vi} nha!`);
          speakSingle(
            lang === 'en'
              ? `That is ${item.en}. Let's find ${targetItem.en}!`
              : `Ồ đây là ${item.vi} nè, mình cùng tìm ${targetItem.vi} nhé!`,
            lang === 'en' ? 'en-US' : 'vi-VN'
          );
        }
        return;
      }

      if (vocabKey === 'wolf') {
        playWolfPlayful();
        showCard(item, '🐺 Gâu ư! Sói Xám nè! Gọi Bác Thợ Săn đi!');
        speakForestVocab('Chú Sói Xám! Sói ngoan lắm!', 'Friendly Wolf!', lang);
      } else if (vocabKey === 'woodsman') {
        shooWolfPlayfully();
        showCard(item, '🪓 Bác Thợ Săn đuổi Sói đi rồi! Winie yên tâm nhé!');
        speakForestVocab('Bác Thợ Săn! Bác bảo vệ Winie nhé!', 'Kind Woodsman!', lang);
      } else if (vocabKey === 'fish') {
        playWaterBloop();
        showCard(item);
        speakForestVocab(item.vi, item.en, lang);
      } else if (vocabKey === 'grandma') {
        if (collectedApples.length >= 5) {
          setCelebrating(true);
          showCard(item, '👵 Bà Ngoại khen Winie giỏi quá! 🎉');
          speakSingle('Winie giỏi quá! Bà Ngoại cảm ơn con đã mang 5 quả táo đỏ nhé!', 'vi-VN');
        } else {
          showCard(item, `🏡 Nhà Bà Ngoại! Hái đủ 5 quả táo nhé (${collectedApples.length}/5)`);
          speakForestVocab(item.vi, item.en, lang);
        }
      } else {
        showCard(item);
        speakForestVocab(item.vi, item.en, lang);
      }
    },
    [quizKey, lang, collectedApples.length, showCard, shooWolfPlayfully, storyStep, clearStoryTimers]
  );

  const handleCollectApple = useCallback(
    (idx: number, spot: [number, number, number]) => {
      setTargetPos([spot[0], spot[2]]);
      if (collectedApples.includes(idx)) return;

      const nextList = [...collectedApples, idx];
      setCollectedApples(nextList);
      playCoinSound();

      const count = nextList.length;
      const item = VOCAB_CATALOG.apple;

      if (count >= 5) {
        setCelebrating(true);
        showCard(item, '🎉 Đủ 5 quả táo rồi! Mang tới Nhà Bà Ngoại thôi!');
        speakSingle(
          lang === 'en'
            ? 'Five red apples! Great job Winie! Let us visit Grandma!'
            : 'Năm quả táo đỏ! Giỏi quá Winie ơi! Mang tới nhà Bà Ngoại thôi!',
          lang === 'en' ? 'en-US' : 'vi-VN'
        );
      } else {
        const word = lang === 'en' ? COUNT_EN[count - 1] : COUNT_VI[count - 1];
        showCard(item, `🍎 ${word} quả táo đỏ! (${count}/5)`);
        speakSingle(
          lang === 'en' ? `${word}! Red Apple!` : `${word}! Quả táo đỏ!`,
          lang === 'en' ? 'en-US' : 'vi-VN'
        );
      }
    },
    [collectedApples, lang, showCard]
  );

  const toggleQuizMode = () => {
    clearStoryTimers();
    setStoryStep(null);
    if (quizKey) {
      setQuizKey(null);
      stopForestSpeech();
      return;
    }
    const first = QUIZ_KEYS[Math.floor(Math.random() * QUIZ_KEYS.length)];
    setQuizKey(first);
    const item = VOCAB_CATALOG[first];
    speakSingle(
      lang === 'en' ? `Winie, where is ${item.en}?` : `Winie ơi, ${item.vi} đâu rồi nhỉ?`,
      lang === 'en' ? 'en-US' : 'vi-VN'
    );
  };

  const toggleStoryMode = () => {
    setQuizKey(null);
    if (storyStep !== null) {
      clearStoryTimers();
      setStoryStep(null);
      stopForestSpeech();
      return;
    }
    clearStoryTimers();
    STORY_SCENES.forEach((scene, idx) => {
      const id = window.setTimeout(() => {
        setStoryStep(idx);
        setTargetPos(scene.pos);
        setSpeechText(scene.caption);
        if (scene.shooWolf) shooWolfPlayfully();
        if (scene.celebrate) {
          setCelebrating(true);
          setTimeout(() => setCelebrating(false), 3200);
        }
        speakSingle(scene.viSpeech, 'vi-VN');
      }, idx * 5800);
      storyTimersRef.current.push(id);
    });
    const endId = window.setTimeout(() => {
      setStoryStep(null);
      setSpeechText(null);
    }, STORY_SCENES.length * 5800 + 2500);
    storyTimersRef.current.push(endId);
  };

  const cycleLang = () => {
    setLang((prev) => (prev === 'both' ? 'vi' : prev === 'vi' ? 'en' : 'both'));
  };

  const resetApples = () => {
    setCollectedApples([]);
    setCelebrating(false);
    playSparkleSound();
  };

  const quizItem = quizKey ? VOCAB_CATALOG[quizKey] : null;
  const currentStory = storyStep !== null ? STORY_SCENES[storyStep] : null;

  return (
    <div className="relative w-full h-full overflow-hidden bg-emerald-100 select-none">
      <Canvas
        shadows
        frameloop={!pageVisible ? 'never' : ecoMode ? 'demand' : 'always'}
        dpr={OPTIMAL_DPR}
        gl={OPTIMAL_GL_CONFIG}
        camera={{ position: [0, 7.8, 13.5], fov: 44 }}
        className="w-full h-full touch-none"
      >
        <CanvasPerf ecoMode={ecoMode} paused={!pageVisible} />
        <color attach="background" args={[fireflyMode ? '#1e1b4b' : '#bae6fd']} />
        <fog attach="fog" args={[fireflyMode ? '#1e293b' : '#dcfce7', 16, 36]} />

        <SceneLighting
          mood="sunny"
          timeOfDay={fireflyMode ? 'night' : 'day'}
          sparkles={false}
          ecoMode={ecoMode}
          sceneKey={`winie-forest-${fireflyMode ? 'night' : 'day'}`}
        />
        <ResponsiveFov desktopFov={44} mobileFov={58} />

        {/* Magical Fireflies (Twilight) or Sunlit Pollen (Day) */}
        {!ecoMode && (
          <Sparkles
            count={Math.max(16, Math.round((fireflyMode ? 65 : 28) * PARTICLE_SCALE))}
            scale={[16, 4.5, 16]}
            position={[0, 2.0, 0]}
            size={fireflyMode ? 4.2 : 2.4}
            speed={fireflyMode ? 0.5 : 0.3}
            opacity={fireflyMode ? 0.9 : 0.55}
            color={fireflyMode ? '#fde047' : '#fef08a'}
          />
        )}

        {/* Lush Fairytale Meadow Floor — Tap anywhere to walk Winie there! */}
        <mesh
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, 0, 0]}
          receiveShadow
          onClick={(e) => {
            e.stopPropagation();
            if (storyStep !== null) {
              clearStoryTimers();
              setStoryStep(null);
            }
            const px = THREE.MathUtils.clamp(e.point.x, -7.8, 7.8);
            const pz = THREE.MathUtils.clamp(e.point.z, -6.5, 7.5);
            setTargetPos([px, pz]);
          }}
        >
          <circleGeometry args={[12.5, 36]} />
          <meshStandardMaterial color={fireflyMode ? '#3f6212' : '#86efac'} roughness={0.9} />
        </mesh>

        {/* Winding Golden Trail */}
        {[
          [0, 0.02, 4.6, 2.1, 3.6],
          [0, 0.02, -1.6, 2.0, 3.4],
          [0, 0.02, -4.1, 2.2, 2.6],
        ].map(([x, y, z, w, l], i) => (
          <RoundedBox key={i} args={[w, 0.04, l]} radius={0.02} position={[x, y, z]} receiveShadow>
            <meshStandardMaterial color="#fde68a" roughness={0.92} />
          </RoundedBox>
        ))}

        {/* 🌊 SPARKLING FOREST STREAM + WOODEN FOOTBRIDGE + 3 SWIMMING FISH */}
        <ForestStreamAndBridge
          z={0.75}
          onTapFish={() => triggerVocabInteraction('fish', [0, 1.8])}
        />

        {/* Smiling Sun (Day) or Glowing Moon (Firefly Twilight) */}
        <Float speed={1.2} floatIntensity={0.2} rotationIntensity={0}>
          <mesh
            position={[5.8, 6.4, -7.5]}
            onClick={(e) => {
              e.stopPropagation();
              triggerVocabInteraction('sun', [3.2, -3.5]);
            }}
          >
            <sphereGeometry args={[0.92, 18, 18]} />
            <meshStandardMaterial
              color={fireflyMode ? '#fef9c3' : '#fef08a'}
              emissive="#facc15"
              emissiveIntensity={fireflyMode ? 1.1 : 0.85}
            />
          </mesh>
        </Float>

        {/* 🏡 GRANDMA'S COTTAGE + CHIMNEY SMOKE + WAVING GRANDMA */}
        <group
          position={[0, 0, -6.2]}
          onClick={(e) => {
            e.stopPropagation();
            triggerVocabInteraction('grandma', [0, -4.5]);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          <Suspense fallback={null}>
            <GlbModel url="/models/city-suburban/house.glb" targetSize={3.6} />
            <GlbModel url="/models/city-suburban/fence.glb" position={[-2.6, 0, 1.2]} targetSize={1.5} />
            <GlbModel url="/models/city-suburban/fence.glb" position={[2.6, 0, 1.2]} targetSize={1.5} />
          </Suspense>

          {/* Ghibli-style Rising White Chimney Smoke */}
          <ChimneySmoke position={[0.75, 2.55, -0.35]} />

          {/* Warm Cozy Window Glow in Firefly Twilight */}
          {fireflyMode && (
            <mesh position={[0, 1.05, 1.15]}>
              <sphereGeometry args={[0.35, 10, 10]} />
              <meshBasicMaterial color="#fde047" transparent opacity={0.35} depthWrite={false} />
            </mesh>
          )}

          <ChibiCharacter
            member={NGOAI_MEMBER}
            actionState={collectedApples.length >= 5 || storyStep === 3 ? 'cheer' : 'idle'}
            position={[1.55, 0, 1.65]}
            rotation={[0, -0.35, 0]}
            scale={0.95}
          />
        </group>

        {/* 🪓 KIND WOODSMAN HUNTER (Bác Thợ Săn — Dad protecting Winie!) */}
        <WoodsmanHunter
          position={[-2.4, 0, -1.65]}
          isCheering={woodsmanCheering}
          onTap={() => triggerVocabInteraction('woodsman', [-2.4, -1.65])}
        />

        {/* 🐺 PROMINENT FRIENDLY GRAY WOLF beside the trail (runs back when Woodsman shoos him!) */}
        <ProminentFriendlyWolf
          position={[2.35, 0, -1.35]}
          isShooed={wolfShooed}
          onTap={() => triggerVocabInteraction('wolf', [2.35, -1.35])}
        />

        {/* 🐇 HOPPING WHITE RABBIT near the yellow flowers */}
        <HoppingWhiteRabbit
          center={[-2.7, 0, 2.8]}
          onTap={() => triggerVocabInteraction('rabbit', [-2.7, 2.8])}
        />

        {/* 🌲 KENNEY NATURE KIT PINE & OAK TREES */}
        {[
          { pos: [-5.8, 0, -4.5] as [number, number, number], url: '/models/nature/tree_pineDefaultA.glb', size: 3.4 },
          { pos: [5.6, 0, -4.2] as [number, number, number], url: '/models/nature/tree_pineDefaultA.glb', size: 3.2 },
          { pos: [-6.4, 0, 0.2] as [number, number, number], url: '/models/nature/tree_oak.glb', size: 3.1 },
          { pos: [6.2, 0, 0.8] as [number, number, number], url: '/models/nature/tree_oak.glb', size: 3.0 },
          { pos: [-5.4, 0, 4.6] as [number, number, number], url: '/models/nature/tree_pineDefaultA.glb', size: 2.8 },
          { pos: [5.2, 0, 4.8] as [number, number, number], url: '/models/nature/tree_pineDefaultA.glb', size: 2.9 },
        ].map((t, i) => (
          <InteractiveNatureProp
            key={i}
            url={t.url}
            position={t.pos}
            targetSize={t.size}
            onTap={() => triggerVocabInteraction('pine_tree', [t.pos[0], t.pos[2]])}
          />
        ))}

        {/* 🌼 YELLOW & 🌺 RED FLOWERS */}
        <InteractiveNatureProp
          url="/models/nature/flower_yellowA.glb"
          position={[-2.2, 0, 2.1]}
          targetSize={1.05}
          onTap={() => triggerVocabInteraction('yellow_flower', [-2.2, 2.1])}
        />
        <InteractiveNatureProp
          url="/models/nature/flower_yellowA.glb"
          position={[2.9, 0, 3.8]}
          targetSize={0.95}
          onTap={() => triggerVocabInteraction('yellow_flower', [2.9, 3.8])}
        />
        <InteractiveNatureProp
          url="/models/nature/flower_redA.glb"
          position={[2.5, 0, 2.0]}
          targetSize={1.05}
          onTap={() => triggerVocabInteraction('red_flower', [2.5, 2.0])}
        />
        <InteractiveNatureProp
          url="/models/nature/flower_redA.glb"
          position={[-3.2, 0, -3.2]}
          targetSize={1.0}
          onTap={() => triggerVocabInteraction('red_flower', [-3.2, -3.2])}
        />

        {/* 🍄 RED MUSHROOMS */}
        <InteractiveNatureProp
          url="/models/nature/mushroom_redGroup.glb"
          position={[-3.6, 0, 3.6]}
          targetSize={1.05}
          onTap={() => triggerVocabInteraction('mushroom', [-3.6, 3.6])}
        />
        <InteractiveNatureProp
          url="/models/nature/mushroom_redGroup.glb"
          position={[3.6, 0, -3.0]}
          targetSize={0.95}
          onTap={() => triggerVocabInteraction('mushroom', [3.6, -3.0])}
        />

        {/* 🐦 LITTLE BLUE BIRD perched on a wooden log */}
        <group position={[3.8, 0, 2.6]} rotation={[0, -0.5, 0]}>
          <Suspense fallback={null}>
            <GlbModel url="/models/nature/log.glb" targetSize={1.35} />
          </Suspense>
          <ForestBird
            position={[0, 0.42, 0]}
            onTap={() => triggerVocabInteraction('bird', [3.8, 2.6])}
          />
        </group>

        {/* 🦋 TWO FLUTTERING 3D BUTTERFLIES */}
        <FlutteringButterfly
          center={[-1.4, 1.45, 2.4]}
          color="#f472b6"
          phase={0}
          onTap={(p) => triggerVocabInteraction('butterfly', [p[0], p[2]])}
        />
        <FlutteringButterfly
          center={[1.6, 1.5, -2.5]}
          color="#38bdf8"
          phase={2.5}
          onTap={(p) => triggerVocabInteraction('butterfly', [p[0], p[2]])}
        />

        {/* 🍎 5 COLLECTIBLE RED APPLES */}
        {APPLE_SPOTS.map((spot, idx) => (
          <CollectibleApple
            key={idx}
            position={spot}
            collected={collectedApples.includes(idx)}
            onCollect={() => handleCollectApple(idx, spot)}
          />
        ))}

        {/* 🧸 WALKING LITTLE RED RIDING HOOD WINIE + FOLLOW CAMERA */}
        <WalkingWinieRig
          targetPos={targetPos}
          winiePosRef={winiePosRef}
          speechText={speechText}
          onArrive={() => {}}
        />

        <Fireworks3D active={celebrating} />
        <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.28} scale={22} blur={2.2} far={6} />
      </Canvas>

      {/* KID-SAFE TOP BAR (fits 360px-390px cleanly, ZERO finance controls!) */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 p-2.5 sm:p-3 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-1">
          <button
            type="button"
            onClick={() => {
              clearStoryTimers();
              stopForestSpeech();
              onExit();
            }}
            className="pointer-events-auto flex items-center gap-1 px-2.5 sm:px-3 h-9 sm:h-10 rounded-2xl bg-white/95 shadow-md border border-emerald-200 text-emerald-900 font-extrabold text-[11px] sm:text-xs hover:bg-white cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Về nhà
          </button>

          {/* Apple Basket Counter */}
          <div className="pointer-events-auto flex items-center gap-1 px-2.5 h-9 sm:h-10 rounded-2xl bg-white/95 shadow-md border border-amber-200 text-[11px] sm:text-xs font-black text-amber-900 shrink-0">
            <span>🧺</span>
            <span>{collectedApples.length}/5 🍎</span>
            {collectedApples.length >= 5 && (
              <button
                type="button"
                onClick={resetApples}
                title="Hái lại 5 quả táo"
                className="ml-0.5 p-1 rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Right Kid Controls: Lang | Firefly Night | Story | Quiz */}
          <div className="pointer-events-auto flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={cycleLang}
              className="px-2 h-9 sm:h-10 rounded-2xl bg-white/95 shadow-md border border-sky-200 text-sky-900 text-[11px] sm:text-xs font-extrabold cursor-pointer"
              title="Đổi ngôn ngữ đọc: Song ngữ / Việt / Anh"
            >
              {lang === 'both' ? '🌈' : lang === 'vi' ? '🇻🇳' : '🇬🇧'}
              <span className="hidden sm:inline ml-1">
                {lang === 'both' ? 'Việt-Anh' : lang === 'vi' ? 'Việt' : 'Anh'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setFireflyMode((v) => !v)}
              className={`w-9 h-9 sm:w-10 sm:h-10 flex items-center justify-center rounded-2xl shadow-md border cursor-pointer transition-colors ${
                fireflyMode
                  ? 'bg-indigo-700 text-amber-300 border-indigo-500'
                  : 'bg-white/95 text-amber-500 border-amber-200'
              }`}
              title={fireflyMode ? 'Đổi sang Ban Ngày' : 'Đổi sang Chiều Đom Đóm'}
            >
              {fireflyMode ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleStoryMode}
              className={`px-2 sm:px-2.5 h-9 sm:h-10 rounded-2xl shadow-md border text-[11px] sm:text-xs font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
                storyStep !== null
                  ? 'bg-rose-500 text-white border-rose-600'
                  : 'bg-white/95 text-rose-700 border-rose-200'
              }`}
              title="Nghe kể chuyện Cô Bé Quàng Khăn Đỏ"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">{storyStep !== null ? 'Dừng' : 'Kể chuyện'}</span>
            </button>
            <button
              type="button"
              onClick={toggleQuizMode}
              className={`px-2 sm:px-2.5 h-9 sm:h-10 rounded-2xl shadow-md border text-[11px] sm:text-xs font-extrabold flex items-center gap-1 cursor-pointer transition-colors ${
                quizKey
                  ? 'bg-amber-500 text-white border-amber-600'
                  : 'bg-white/95 text-amber-800 border-amber-200'
              }`}
              title="Trò chơi đố bé tìm đồ vật"
            >
              <Headphones className="w-4 h-4" />
              <span className="hidden sm:inline">{quizKey ? 'Tắt đố' : 'Đố bé tìm'}</span>
            </button>
          </div>
        </div>

        {/* Active Quiz or Story Banner */}
        {quizItem && (
          <div className="pointer-events-auto self-center flex items-center gap-2 px-4 py-2 rounded-2xl bg-amber-500 text-white shadow-lg text-xs sm:text-sm font-black">
            <span>
              🎧 Đố Winie tìm: {quizItem.emoji} {lang === 'en' ? quizItem.en : quizItem.vi}!
            </span>
            <button
              type="button"
              onClick={() =>
                speakSingle(
                  lang === 'en'
                    ? `Winie, where is ${quizItem.en}?`
                    : `Winie ơi, ${quizItem.vi} đâu rồi nhỉ?`,
                  lang === 'en' ? 'en-US' : 'vi-VN'
                )
              }
              className="p-1 rounded-lg bg-white/20 hover:bg-white/30 cursor-pointer"
              title="Nghe lại câu hỏi"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>
        )}

        {currentStory && (
          <div className="pointer-events-auto self-center px-4 py-2 rounded-2xl bg-rose-600/95 text-white shadow-lg text-xs sm:text-sm font-bold text-center max-w-md">
            {currentStory.caption}
          </div>
        )}
      </div>

      {/* BOTTOM VOCABULARY FLASHCARD */}
      <div className="pointer-events-none absolute bottom-5 inset-x-0 px-4 flex justify-center z-20">
        {activeCard ? (
          <button
            type="button"
            onClick={() => speakForestVocab(activeCard.vi, activeCard.en, lang)}
            className={`pointer-events-auto flex items-center gap-3 px-5 py-3 rounded-3xl shadow-xl border-2 cursor-pointer active:scale-95 transition-transform ${activeCard.colorClass}`}
          >
            <span className="text-3xl">{activeCard.emoji}</span>
            <div className="text-left">
              <div className="text-base font-black leading-tight">{activeCard.vi}</div>
              <div className="text-xs font-extrabold opacity-75">{activeCard.en}</div>
            </div>
            <div className="ml-2 w-9 h-9 rounded-2xl bg-white/80 flex items-center justify-center shadow-xs">
              <Volume2 className="w-5 h-5" />
            </div>
          </button>
        ) : (
          <div className="px-4 py-2.5 rounded-2xl bg-white/92 shadow-md border border-emerald-200 text-xs font-bold text-emerald-900">
            👆 Chạm vào Thỏ, Sói Xám, Bác Thợ Săn, Cá Vàng hay Hoa để học nhé!
          </div>
        )}
      </div>
    </div>
  );
}
