import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface ResponsiveFovProps {
  desktopFov?: number;
  mobileFov?: number;
}

/**
 * Automatically widens FOV on narrow portrait phone screens (e.g. 390x844)
 * so all 3D characters, island buildings, and room stations fit without clipping.
 */
export function ResponsiveFov({ desktopFov = 40, mobileFov = 54 }: ResponsiveFovProps) {
  const { camera, size } = useThree();

  useEffect(() => {
    if (!(camera instanceof THREE.PerspectiveCamera)) return;
    const aspect = size.width / (size.height || 1);
    const nextFov = aspect < 0.72 ? mobileFov : aspect < 0.95 ? (desktopFov + mobileFov) / 2 : desktopFov;
    if (Math.abs(camera.fov - nextFov) > 0.1) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }
  }, [camera, size.width, size.height, desktopFov, mobileFov]);

  return null;
}
