import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

/** Same viewing direction as the default camera (slightly top-down). */
const VIEW_DIR = new THREE.Vector3(0, 5.5, 6.5).normalize();

/**
 * Place the camera so a galaxy of the given radius fits in the current
 * viewport with a little padding (no clipping at the edges).
 */
export function frameGalaxy(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  params: { radius: number; eccentricity?: number },
): void {
  const radius = Math.max(0.5, params.radius);
  const e = Math.max(0, params.eccentricity ?? 0);
  // Match face-on stretch used in disk eccentricity sampling
  const extent = radius * (1 + e * 0.55);
  const margin = 0.85;

  const vFov = (camera.fov * Math.PI) / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(camera.aspect, 0.2));
  // Oblique view compresses the disk a bit — use the tighter FOV with light headroom
  const fitFov = Math.min(hFov, vFov) * 0.95;
  const distance = Math.max(
    4,
    (extent * margin) / Math.tan(fitFov / 2),
  );

  camera.position.copy(VIEW_DIR).multiplyScalar(distance);
  camera.near = Math.max(0.05, distance / 200);
  camera.far = Math.max(100, distance * 20);
  camera.updateProjectionMatrix();

  controls.target.set(0, 0, 0);
  controls.minDistance = Math.max(1.2, extent * 0.35);
  controls.maxDistance = Math.max(24, distance * 2.5);
  controls.update();
}
