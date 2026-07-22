import * as THREE from 'three';

export function createCamera(aspect: number): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(60, aspect, 0.1, 100);
  // Slightly top-down so spiral / ring structure reads like the preset cards
  camera.position.set(0, 5.5, 6.5);
  camera.lookAt(0, 0, 0);
  return camera;
}
