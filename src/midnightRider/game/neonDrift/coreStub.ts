import * as THREE from 'three';

export type CarChassisId =
  | 'lada_cyber'
  | 'ae86_neo'
  | 'bmw_m3_cyber'
  | 'cyber_2099'
  | 'dodge_charger'
  | 'cyber_moto'
  | 'mclaren_senna'
  | 'g_wagon'
  | 'lambo_urus'
  | 'mclaren_p1'
  | 'bentley_gt'
  | 'gtr_r35'
  | 'audi_r8_carbon'
  | 'koenigsegg_jesko'
  | 'porsche_911'
  | 'titan_2099'
  | 'pagani_huayra'
  | 'ferrari_458'
  | 'ferrari_458_glb'
  | 'lambo_v12'
  | 'aston_valkyrie'
  | 'omega_zero'
  // New Multi-Brand Foreign Cars (Иномарки разных брендов и кузовов)
  | 'bmw_m4_comp'
  | 'merc_amg_gt'
  | 'audi_rs6_avant'
  | 'porsche_taycan'
  | 'lambo_huracan'
  | 'aston_db12'
  | 'mclaren_720s'
  | 'range_rover_sv'
  | 'porsche_cayenne'
  | 'cadillac_escalade'
  | 'bmw_x6m'
  | 'toyota_supra'
  | 'lexus_lc500'
  | 'honda_civic_tr'
  | 'kia_stinger_gt';

export type TrafficChassisId =
  | CarChassisId
  | 'city_bus'
  | 'trolleybus'
  | 'city_tram'
  | 'school_bus'
  | 'gazelle_marshrutka'
  | 'fire_truck'
  | 'ambulance'
  | 'taxi_cab'
  | 'taxi_econ'
  | 'taxi_biz'
  | 'wedding_limo'
  | 'mayor_limo'
  | 'mayor_escort'
  | 'atv_quad';

export interface CarVisualTuning {
  body: string;
  neon: string;
  vinylColor: string;
  windowTint: string;
  bodyKit: number;
  spoiler: number;
  hood: number;
  roofScoop: number;
  rimStyle: number;
  vinylStyle: number;
}

// 24-Color Full Rainbow Automotive Clearcoat Spectrum (Natural Night-Balanced Pigments — Zero Glare)
export const RAINBOW_PAINT_PALETTE: string[] = [
  '#dc2626', // 01 Rosso Corsa Red
  '#ea580c', // 02 Blood Tangerine
  '#f97316', // 03 McLaren Papaya Orange
  '#d97706', // 04 Solar Amber Gold
  '#eab308', // 05 Giallo Modena Yellow
  '#84cc16', // 06 Chartreuse Lime
  '#16a34a', // 07 Verde Mantis Green
  '#059669', // 08 Isle of Man Emerald
  '#0d9488', // 09 Deep Ocean Teal
  '#0891b2', // 10 Miami Turquoise Cyan
  '#0284c7', // 11 Riviera Sky Blue
  '#2563eb', // 12 Sapphire Racing Blue
  '#4f46e5', // 13 Ultramarine Indigo
  '#7c3aed', // 14 Viola Parsifal Violet
  '#9333ea', // 15 Ultraviolet Amethyst
  '#db2777', // 16 Rubystar Magenta
  '#e11d48', // 17 Carmine Crimson
  '#be123c', // 18 Cherry Ruby
  '#dce3ec', // 19 Bianco Pearl White (night-balanced)
  '#cbd5e1', // 20 Liquid Platinum Silver
  '#ca8a04', // 21 Champagne Metallic Gold
  '#15803d', // 22 British Racing Green
  '#b45309', // 23 Valencia Copper Bronze
  '#334155', // 24 Grigio Telesto Gunmetal
];

export const CAR_CATALOG: Array<{ id: CarChassisId; plateText: string }> = [
  { id: 'lada_cyber', plateText: 'A 777 AA 77' },
  { id: 'ae86_neo', plateText: 'JDM 86 GT' },
  { id: 'bmw_m3_cyber', plateText: 'MW 01 GTR' },
  { id: 'cyber_2099', plateText: 'NC 2077 X' },
  { id: 'dodge_charger', plateText: 'V8 HEMI' },
  { id: 'cyber_moto', plateText: 'MOTO 77' },
  { id: 'mclaren_senna', plateText: 'SENNA GTR' },
  { id: 'g_wagon', plateText: 'AMG G63' },
  { id: 'lambo_urus', plateText: 'URUS V8' },
  { id: 'mclaren_p1', plateText: 'WOKING P1' },
  { id: 'bentley_gt', plateText: 'LUX W12' },
  { id: 'gtr_r35', plateText: 'NISMO R35' },
  { id: 'audi_r8_carbon', plateText: 'V10 PLUS' },
  { id: 'koenigsegg_jesko', plateText: 'JESKO 500' },
  { id: 'porsche_911', plateText: 'TURBO 911' },
  { id: 'titan_2099', plateText: 'NCPD 911' },
  { id: 'pagani_huayra', plateText: 'HUAYRA R' },
  { id: 'ferrari_458', plateText: 'ITALIA 458' },
  { id: 'ferrari_458_glb', plateText: 'F458 • IT' },
  { id: 'lambo_v12', plateText: 'SVJ V12' },
  { id: 'aston_valkyrie', plateText: 'AMR PRO' },
  { id: 'omega_zero', plateText: 'CHIRON 16' },
  { id: 'bmw_m4_comp', plateText: 'M4 • COMP' },
  { id: 'merc_amg_gt', plateText: 'AMG • GT63' },
  { id: 'audi_rs6_avant', plateText: 'RS6 • AVT' },
  { id: 'porsche_taycan', plateText: 'TAYCAN • S' },
  { id: 'lambo_huracan', plateText: 'EVO • V10' },
  { id: 'aston_db12', plateText: 'DB12 • UK' },
  { id: 'mclaren_720s', plateText: '720S • V8' },
  { id: 'range_rover_sv', plateText: 'ROVER • SV' },
  { id: 'porsche_cayenne', plateText: 'CAYENNE GT' },
  { id: 'cadillac_escalade', plateText: 'ESCALADE V' },
  { id: 'bmw_x6m', plateText: 'X6M • COMP' },
  { id: 'toyota_supra', plateText: 'GR • SUPRA' },
  { id: 'lexus_lc500', plateText: 'LC • 500' },
  { id: 'honda_civic_tr', plateText: 'TYPE • R' },
  { id: 'kia_stinger_gt', plateText: 'GT • 370' },
];

let cachedShowroomEnvMap: THREE.CanvasTexture | null = null;

export function getOrCreateShowroomEnvMap(): THREE.CanvasTexture {
  if (cachedShowroomEnvMap) return cachedShowroomEnvMap;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, 256);
    skyGrad.addColorStop(0.0, '#1e293b');
    skyGrad.addColorStop(0.24, '#475569');
    skyGrad.addColorStop(0.45, '#94a3b8');
    skyGrad.addColorStop(0.5, '#ffffff');
    skyGrad.addColorStop(0.55, '#64748b');
    skyGrad.addColorStop(0.78, '#1e293b');
    skyGrad.addColorStop(1.0, '#0f172a');
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(30, 22, 190, 20);
    ctx.fillRect(292, 22, 190, 20);
    ctx.fillRect(100, 54, 312, 14);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.shared = true;
  cachedShowroomEnvMap = tex;
  return tex;
}
