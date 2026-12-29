import * as THREE from 'three';

export interface PerfProfile {
  isMobile: boolean;
  isLowEnd: boolean;
  isSoftwareGl: boolean;
  isIntegratedGpu: boolean;
  maxPixelRatio: number;
  enableBloom: boolean;
  enableShadows: boolean;
  useLightPbr: boolean;
  rainCount: number;
  smokeParticleCount: number;
  tireMarkCount: number;
}

let cachedProfile: PerfProfile | null = null;
let softwareGlChecked = false;

function isSoftwareRendererString(gpu: string): boolean {
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function isIntegratedRendererString(gpu: string): boolean {
  if (!gpu) return false;
  if (/NVIDIA|RTX|GTX|GeForce|Radeon\s*RX|Radeon\s*Pro|Arc\s*A|Apple\s*M[2-9]|Apple\s*M1\s*(Pro|Max|Ultra)/i.test(gpu)) {
    return false;
  }
  return /Intel|UHD|Iris|HD\s*Graphics|Radeon\(TM\)|Vega|Mali|Adreno|PowerVR|Apple\s*M1\b|Apple\s*GPU/i.test(gpu);
}

function detectMobileDevice(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  if (/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(ua)) {
    return true;
  }
  return (navigator.maxTouchPoints || 0) > 0 && window.innerWidth <= 1024;
}

function buildProfile(isSoftwareGl: boolean, isIntegratedGpu = false): PerfProfile {
  const isMobile = detectMobileDevice();
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 8 : 8;
  const mem =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8
      : 8;
  const isLowEnd = isMobile || isSoftwareGl || cores <= 4 || mem <= 4;

  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
  const maxPixelRatio = isSoftwareGl
    ? 1
    : isMobile
    ? Math.min(dpr, 1.25)
    : Math.min(dpr, 1.5);

  return {
    isMobile,
    isLowEnd,
    isSoftwareGl,
    isIntegratedGpu,
    maxPixelRatio,
    enableBloom: !isSoftwareGl,
    enableShadows: !isSoftwareGl && !isMobile,
    useLightPbr: isMobile || isSoftwareGl || isLowEnd,
    rainCount: isMobile || isSoftwareGl ? 72 : 160,
    smokeParticleCount: isMobile || isSoftwareGl ? 24 : 48,
    tireMarkCount: isMobile || isSoftwareGl ? 48 : 96,
  };
}

export function getPerfProfile(): PerfProfile {
  if (cachedProfile) return cachedProfile;
  cachedProfile = buildProfile(false);
  return cachedProfile;
}

export function syncPerfProfileFromGl(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null | undefined
): PerfProfile {
  if (softwareGlChecked && cachedProfile) return cachedProfile;
  let isSoftwareGl = false;
  let isIntegratedGpu = false;
  if (gl) {
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || '');
      isSoftwareGl = isSoftwareRendererString(gpu);
      isIntegratedGpu = !isSoftwareGl && isIntegratedRendererString(gpu);
    } catch {
      isSoftwareGl = false;
    }
    softwareGlChecked = true;
  }
  cachedProfile = buildProfile(isSoftwareGl, isIntegratedGpu);
  return cachedProfile;
}

export function createAdaptivePbrMaterial(
  params: THREE.MeshPhysicalMaterialParameters
): THREE.MeshStandardMaterial {
  if (getPerfProfile().useLightPbr) {
    const stdParams: THREE.MeshStandardMaterialParameters = { ...params };
    const clean = stdParams as Record<string, unknown>;
    delete clean.clearcoat;
    delete clean.clearcoatRoughness;
    delete clean.clearcoatMap;
    delete clean.clearcoatNormalMap;
    delete clean.clearcoatRoughnessMap;
    delete clean.iridescence;
    delete clean.iridescenceIOR;
    delete clean.iridescenceThicknessRange;
    delete clean.transmission;
    delete clean.thickness;
    delete clean.ior;
    delete clean.sheen;
    delete clean.sheenColor;
    delete clean.sheenRoughness;
    delete clean.reflectivity;
    return new THREE.MeshStandardMaterial(stdParams);
  }
  return new THREE.MeshPhysicalMaterial(params);
}
