import * as THREE from 'three';
import nebulaVertexShader from '../shaders/nebula.vert.glsl?raw';
import nebulaFragmentShader from '../shaders/nebula.frag.glsl?raw';
import { hashSeed } from '../galaxy/seed';
import type { GalaxyParams, GalaxyType } from '../galaxy/types';

const BASE_RADIUS = 5;
const LAYER_COUNT = 5;

export interface NebulaHandle {
  group: THREE.Group;
  dispose: () => void;
  setTime: (t: number) => void;
  updateFromParams: (params: GalaxyParams) => void;
  setCameraPosition: (pos: THREE.Vector3) => void;
}

function typeId(type: GalaxyType): number {
  switch (type) {
    case 'elliptical':
      return 0;
    case 'custom':
    case 'spiral':
      return 1;
    case 'barred':
      return 2;
    case 'irregular':
      return 3;
    default:
      return 1;
  }
}

function makeUniforms(params: GalaxyParams, layerFade: number) {
  return {
    uTime: { value: 0 },
    uIntensity: { value: params.nebulaIntensity },
    uSeed: { value: hashSeed(params.seed) },
    uType: { value: typeId(params.galaxyType) },
    uBranches: { value: params.branches },
    uSpin: { value: params.spin },
    uBulge: { value: params.bulgeStrength },
    uEccentricity: { value: params.eccentricity },
    uRadius: { value: params.radius },
    uArmLength: { value: params.armLength },
    uArmWidth: { value: params.armWidth },
    uArmTaper: { value: params.armTaper },
    uArmAttach: { value: params.armAttach },
    uArmSpread: { value: params.armSpread },
    uCoreSize: { value: params.coreSize },
    uCoreShape: { value: params.coreShape },
    uBarLength: { value: params.barLength },
    uBarWidth: { value: params.barWidth },
    uNebulaHeight: { value: params.nebulaHeight },
    uNebulaSoftness: { value: params.nebulaSoftness },
    uNebulaDensity: { value: params.nebulaDensity },
    uNebulaSwirl: { value: params.nebulaSwirl },
    uLayerFade: { value: layerFade },
    uInsideColor: { value: new THREE.Color(params.insideColor) },
    uOutsideColor: { value: new THREE.Color(params.outsideColor) },
  };
}

function applyUniforms(
  uniforms: THREE.ShaderMaterial['uniforms'],
  params: GalaxyParams,
): void {
  uniforms.uIntensity!.value = params.nebulaIntensity;
  uniforms.uSeed!.value = hashSeed(params.seed);
  uniforms.uType!.value = typeId(params.galaxyType);
  uniforms.uBranches!.value = params.branches;
  uniforms.uSpin!.value = params.spin;
  uniforms.uBulge!.value = params.bulgeStrength;
  uniforms.uEccentricity!.value = params.eccentricity;
  uniforms.uRadius!.value = params.radius;
  uniforms.uArmLength!.value = params.armLength;
  uniforms.uArmWidth!.value = params.armWidth;
  uniforms.uArmTaper!.value = params.armTaper;
  uniforms.uArmAttach!.value = params.armAttach;
  uniforms.uArmSpread!.value = params.armSpread;
  uniforms.uCoreSize!.value = params.coreSize;
  uniforms.uCoreShape!.value = params.coreShape;
  uniforms.uBarLength!.value = params.barLength;
  uniforms.uBarWidth!.value = params.barWidth;
  uniforms.uNebulaHeight!.value = params.nebulaHeight;
  uniforms.uNebulaSoftness!.value = params.nebulaSoftness;
  uniforms.uNebulaDensity!.value = params.nebulaDensity;
  uniforms.uNebulaSwirl!.value = params.nebulaSwirl;
  (uniforms.uInsideColor!.value as THREE.Color).set(params.insideColor);
  (uniforms.uOutsideColor!.value as THREE.Color).set(params.outsideColor);
}

export function createNebula(
  scene: THREE.Scene,
  params: GalaxyParams,
): NebulaHandle {
  const group = new THREE.Group();
  group.renderOrder = -1;
  scene.add(group);

  const geometry = new THREE.PlaneGeometry(
    BASE_RADIUS * 3.4,
    BASE_RADIUS * 3.4,
    1,
    1,
  );
  const materials: THREE.ShaderMaterial[] = [];
  const meshes: THREE.Mesh[] = [];

  // Gaussian-ish weights across the stack for soft volume
  const weights = [0.35, 0.7, 1, 0.7, 0.35];

  for (let i = 0; i < LAYER_COUNT; i++) {
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: nebulaVertexShader,
      fragmentShader: nebulaFragmentShader,
      uniforms: makeUniforms(params, weights[i]!),
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.renderOrder = -1;
    group.add(mesh);
    materials.push(material);
    meshes.push(mesh);
  }

  const syncLayout = (next: GalaxyParams) => {
    const enabled = Boolean(next.nebulaEnabled);
    group.visible = enabled;
    if (!enabled) return;

    const scale = next.radius / BASE_RADIUS;
    const height =
      mix(0.08, 1.1, Math.min(1, Math.max(0, next.nebulaHeight ?? 0.35))) *
      scale;
    for (let i = 0; i < LAYER_COUNT; i++) {
      const t = i / Math.max(1, LAYER_COUNT - 1);
      const y = (t - 0.5) * 2 * height;
      const mesh = meshes[i]!;
      mesh.position.y = y;
      mesh.scale.setScalar(scale);
      materials[i]!.uniforms.uLayerFade!.value = weights[i]!;
    }
  };

  syncLayout(params);

  return {
    group,
    setTime(t: number) {
      for (const mat of materials) {
        mat.uniforms.uTime!.value = t;
      }
    },
    setCameraPosition(_pos: THREE.Vector3) {
      // Stacked planes don't need camera-relative ray setup
    },
    updateFromParams(next: GalaxyParams) {
      for (const mat of materials) {
        applyUniforms(mat.uniforms, next);
      }
      syncLayout(next);
    },
    dispose() {
      geometry.dispose();
      for (const mat of materials) mat.dispose();
      scene.remove(group);
    },
  };
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
