import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const BILLBOARD_AD_COUNT = 20;
export const BILLBOARD_SLOTS_PER_BLOCK = 5;
export const LANDSCAPE_TEMPLATE_COUNT = 12;

function hash2D(ix: number, iz: number, salt = 0): number {
  let h =
    (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), t | 1);
    r ^= r + Math.imul(r ^ (r >>> 7), r | 61);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const COLOR_CACHE = new Map<string, THREE.Color>();
function getCachedColor(hex: string | THREE.Color): THREE.Color {
  if (hex instanceof THREE.Color) return hex;
  let c = COLOR_CACHE.get(hex);
  if (!c) {
    c = new THREE.Color(hex);
    COLOR_CACHE.set(hex, c);
  }
  return c;
}

function applyColor(geo: THREE.BufferGeometry, hex: string | THREE.Color): THREE.BufferGeometry {
  const col = getCachedColor(hex);
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  const pos = nonIdx.attributes.position;
  const arr = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    arr[i * 3] = col.r;
    arr[i * 3 + 1] = col.g;
    arr[i * 3 + 2] = col.b;
  }
  nonIdx.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return nonIdx;
}

interface UnitTemplate {
  pos: Float32Array;
  norm: Float32Array;
  count: number;
}

function extractUnitTemplate(indexedOrRaw: THREE.BufferGeometry): UnitTemplate {
  const g = indexedOrRaw.index ? indexedOrRaw.toNonIndexed() : indexedOrRaw;
  if (!g.attributes.normal) g.computeVertexNormals();
  const posAttr = g.attributes.position;
  const normAttr = g.attributes.normal;
  const pos = new Float32Array(posAttr.array as Float32Array);
  const norm = new Float32Array(normAttr.array as Float32Array);
  const count = posAttr.count;
  if (g !== indexedOrRaw) g.dispose();
  indexedOrRaw.dispose();
  return { pos, norm, count };
}

const UNIT_BOX_TPL = extractUnitTemplate(new THREE.BoxGeometry(1, 1, 1));
const UNIT_ICO_TPL = extractUnitTemplate(new THREE.IcosahedronGeometry(1, 0));
const UNIT_OCT_TPL = extractUnitTemplate(new THREE.OctahedronGeometry(1, 0));
const UNIT_CYL_CACHE = new Map<number, UnitTemplate>();
function getUnitCylTpl(segs: number): UnitTemplate {
  let tpl = UNIT_CYL_CACHE.get(segs);
  if (!tpl) {
    tpl = extractUnitTemplate(new THREE.CylinderGeometry(1, 1, 1, segs));
    UNIT_CYL_CACHE.set(segs, tpl);
  }
  return tpl;
}

interface FastPartDesc {
  __fast: true;
  tpl: UnitTemplate;
  cx: number;
  cy: number;
  cz: number;
  sx: number;
  sy: number;
  sz: number;
  rTop: number;
  rBot: number;
  isCyl: boolean;
  rotX: number;
  rotZ: number;
  rotY: number;
  r: number;
  g: number;
  b: number;
}

let fastPartMode = false;

function mergeFastParts(parts: Array<THREE.BufferGeometry | FastPartDesc>): THREE.BufferGeometry {
  let totalVerts = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i] as FastPartDesc;
    totalVerts += p.__fast ? p.tpl.count : (parts[i] as THREE.BufferGeometry).attributes.position.count;
  }
  const posOut = new Float32Array(totalVerts * 3);
  const normOut = new Float32Array(totalVerts * 3);
  const colOut = new Float32Array(totalVerts * 3);

  let writeIdx = 0;
  for (let i = 0; i < parts.length; i++) {
    const raw = parts[i];
    if ((raw as FastPartDesc).__fast) {
      const p = raw as FastPartDesc;
      const tpl = p.tpl;
      const srcP = tpl.pos;
      const srcN = tpl.norm;
      const count = tpl.count;

      const hasX = p.rotX !== 0;
      const hasZ = p.rotZ !== 0;
      const hasY = p.rotY !== 0;
      const cxr = hasX ? Math.cos(p.rotX) : 1;
      const sxr = hasX ? Math.sin(p.rotX) : 0;
      const czr = hasZ ? Math.cos(p.rotZ) : 1;
      const szr = hasZ ? Math.sin(p.rotZ) : 0;
      const cyr = hasY ? Math.cos(p.rotY) : 1;
      const syr = hasY ? Math.sin(p.rotY) : 0;

      const tx = p.cx;
      const ty = p.cy;
      const tz = p.cz;
      const sx = p.sx;
      const sy = p.sy;
      const sz = p.sz;
      const rTop = p.rTop;
      const rBot = p.rBot;
      const isCyl = p.isCyl;
      const invSx = sx !== 0 ? 1 / sx : 1;
      const invSy = sy !== 0 ? 1 / sy : 1;
      const invSz = sz !== 0 ? 1 / sz : 1;
      const slopeNy = isCyl ? (rBot - rTop) / (Math.hypot(sy, rBot - rTop) || 1) : 0;
      const slopeNr = isCyl ? sy / (Math.hypot(sy, rBot - rTop) || 1) : 1;
      const cr = p.r;
      const cg = p.g;
      const cb = p.b;

      for (let v = 0; v < count; v++) {
        const s3 = v * 3;
        let x = srcP[s3];
        let y = srcP[s3 + 1];
        let z = srcP[s3 + 2];
        let nx = srcN[s3];
        let ny = srcN[s3 + 1];
        let nz = srcN[s3 + 2];

        if (isCyl) {
          const rad = y > 0 ? rTop : rBot;
          x *= rad;
          y *= sy;
          z *= rad;
          if (Math.abs(ny) < 0.5) {
            nx *= slopeNr;
            nz *= slopeNr;
            ny = slopeNy;
          }
        } else {
          x *= sx;
          y *= sy;
          z *= sz;
          nx *= invSx;
          ny *= invSy;
          nz *= invSz;
          const nLen = Math.hypot(nx, ny, nz);
          if (nLen > 1e-6) {
            const inv = 1 / nLen;
            nx *= inv;
            ny *= inv;
            nz *= inv;
          }
        }

        if (hasX) {
          const y1 = y * cxr - z * sxr;
          const z1 = y * sxr + z * cxr;
          y = y1;
          z = z1;
          const ny1 = ny * cxr - nz * sxr;
          const nz1 = ny * sxr + nz * cxr;
          ny = ny1;
          nz = nz1;
        }
        if (hasZ) {
          const x1 = x * czr - y * szr;
          const y1 = x * szr + y * czr;
          x = x1;
          y = y1;
          const nx1 = nx * czr - ny * szr;
          const ny1 = nx * szr + ny * czr;
          nx = nx1;
          ny = ny1;
        }
        if (hasY) {
          const x1 = x * cyr + z * syr;
          const z1 = -x * syr + z * cyr;
          x = x1;
          z = z1;
          const nx1 = nx * cyr + nz * syr;
          const nz1 = -nx * syr + nz * cyr;
          nx = nx1;
          nz = nz1;
        }

        const o3 = writeIdx * 3;
        posOut[o3] = x + tx;
        posOut[o3 + 1] = y + ty;
        posOut[o3 + 2] = z + tz;
        normOut[o3] = nx;
        normOut[o3 + 1] = ny;
        normOut[o3 + 2] = nz;
        colOut[o3] = cr;
        colOut[o3 + 1] = cg;
        colOut[o3 + 2] = cb;
        writeIdx++;
      }
    } else {
      const g = raw as THREE.BufferGeometry;
      const gPos = g.attributes.position.array as Float32Array;
      const gNorm = g.attributes.normal.array as Float32Array;
      const gCol = g.attributes.color.array as Float32Array;
      const off = writeIdx * 3;
      posOut.set(gPos, off);
      normOut.set(gNorm, off);
      colOut.set(gCol, off);
      writeIdx += g.attributes.position.count;
      g.dispose();
    }
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(posOut, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normOut, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colOut, 3));
  return out;
}

function partBox(
  cx: number,
  cy: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  col: string | THREE.Color,
  rotY = 0,
  rotX = 0,
  rotZ = 0
): THREE.BufferGeometry {
  if (fastPartMode) {
    const c = getCachedColor(col);
    const desc: FastPartDesc = {
      __fast: true,
      tpl: UNIT_BOX_TPL,
      cx, cy, cz,
      sx: w, sy: h, sz: d,
      rTop: 1, rBot: 1, isCyl: false,
      rotX, rotZ, rotY,
      r: c.r, g: c.g, b: c.b,
    };
    return desc as unknown as THREE.BufferGeometry;
  }
  const g = applyColor(new THREE.BoxGeometry(w, h, d), col);
  if (rotX !== 0) g.rotateX(rotX);
  if (rotZ !== 0) g.rotateZ(rotZ);
  if (rotY !== 0) g.rotateY(rotY);
  g.translate(cx, cy, cz);
  return g;
}

function partCyl(
  cx: number,
  cy: number,
  cz: number,
  rTop: number,
  rBot: number,
  h: number,
  segs: number,
  col: string | THREE.Color,
  rotX = 0,
  rotZ = 0,
  rotY = 0
): THREE.BufferGeometry {
  const effSegs = segs <= 6 ? segs : segs >= 14 ? 10 : Math.max(6, Math.round(segs * 0.7));
  if (fastPartMode) {
    const c = getCachedColor(col);
    const desc: FastPartDesc = {
      __fast: true,
      tpl: getUnitCylTpl(effSegs),
      cx, cy, cz,
      sx: 1, sy: h, sz: 1,
      rTop, rBot, isCyl: true,
      rotX, rotZ, rotY,
      r: c.r, g: c.g, b: c.b,
    };
    return desc as unknown as THREE.BufferGeometry;
  }
  const g = applyColor(new THREE.CylinderGeometry(rTop, rBot, h, effSegs), col);
  if (rotX !== 0) g.rotateX(rotX);
  if (rotZ !== 0) g.rotateZ(rotZ);
  if (rotY !== 0) g.rotateY(rotY);
  g.translate(cx, cy, cz);
  return g;
}

const BASE_CROWN_ICO = new THREE.IcosahedronGeometry(1, 0);
const BASE_FLOWER_OCT = new THREE.OctahedronGeometry(1, 0);

function partCrownSphere(
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  col: string | THREE.Color
): THREE.BufferGeometry {
  if (fastPartMode) {
    const c = getCachedColor(col);
    const desc: FastPartDesc = {
      __fast: true,
      tpl: UNIT_ICO_TPL,
      cx, cy, cz,
      sx: rx, sy: ry, sz: rz,
      rTop: 1, rBot: 1, isCyl: false,
      rotX: 0, rotZ: 0, rotY: 0,
      r: c.r, g: c.g, b: c.b,
    };
    return desc as unknown as THREE.BufferGeometry;
  }
  const s = BASE_CROWN_ICO.clone();
  s.scale(rx, ry, rz);
  const g = applyColor(s, col);
  g.translate(cx, cy, cz);
  return g;
}

function partFlowerPuff(
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  col: string | THREE.Color
): THREE.BufferGeometry {
  if (fastPartMode) {
    const c = getCachedColor(col);
    const desc: FastPartDesc = {
      __fast: true,
      tpl: UNIT_OCT_TPL,
      cx, cy, cz,
      sx: rx, sy: ry, sz: rz,
      rTop: 1, rBot: 1, isCyl: false,
      rotX: 0, rotZ: 0, rotY: 0,
      r: c.r, g: c.g, b: c.b,
    };
    return desc as unknown as THREE.BufferGeometry;
  }
  const s = BASE_FLOWER_OCT.clone();
  s.scale(rx, ry, rz);
  const g = applyColor(s, col);
  g.translate(cx, cy, cz);
  return g;
}

/* ============================================================================
   1. 20-AD ILLUSTRATED BILLBOARD CANVAS ATLAS (2560x1536, 5 cols x 4 rows)
   ============================================================================ */

type BillboardArtKind =
  | 'moto'
  | 'club'
  | 'energy'
  | 'wash'
  | 'burger'
  | 'watch'
  | 'ev'
  | 'fashion'
  | 'cinema'
  | 'audio'
  | 'coffee'
  | 'resort'
  | 'pizza'
  | 'barber'
  | 'tuning'
  | 'airways'
  | 'gym'
  | 'sneaker'
  | 'esports'
  | 'festival';

interface BillboardAdSpec {
  bg1: string;
  bg2: string;
  accent: string;
  badge: string;
  headline: string;
  subline: string;
  tag: string;
  artKind: BillboardArtKind;
}

const BILLBOARD_ADS: BillboardAdSpec[] = [
  {
    bg1: '#2e0516',
    bg2: '#090b16',
    accent: '#fb7185',
    badge: 'YAIBA MOTORS · SHOWROOM',
    headline: 'KUSANAGI CT-3X',
    subline: '282 КМ/Ч · НОВАЯ ГОРОДСКАЯ СЕРИЯ',
    tag: 'ТЕСТ-ДРАЙВ СЕГОДНЯ',
    artKind: 'moto',
  },
  {
    bg1: '#1e083d',
    bg2: '#080414',
    accent: '#e879f9',
    badge: 'ПЯТНИЦА И СУББОТА · 23:00',
    headline: 'PULSE NIGHT CLUB',
    subline: 'HOUSE · MELODIC TECHNO · СВЕТОВОЕ ШОУ',
    tag: 'ВХОД С ЮЖНОГО ПРОСПЕКТА',
    artKind: 'club',
  },
  {
    bg1: '#042f2e',
    bg2: '#081426',
    accent: '#a3e635',
    badge: 'НОВЫЙ ВКУС ЦИТРУС-ЛЬДА',
    headline: 'VOLT ENERGY',
    subline: 'ЗАРЯДИ РИТМ НОЧНОГО МЕГАПОЛИСА',
    tag: 'БЕЗ САХАРА · +ВИТАМИН B',
    artKind: 'energy',
  },
  {
    bg1: '#082f49',
    bg2: '#0b1324',
    accent: '#38bdf8',
    badge: 'БЕЗ ОЧЕРЕДЕЙ · 6 ПОСТОВ',
    headline: 'АКВА МОЙКА 24/7',
    subline: 'АКТИВНАЯ ПЕНА + ГОРЯЧИЙ ВОСК ЗА 5 МИНУТ',
    tag: 'ОТ 350 ₽ · КОФЕ БЕСПЛАТНО',
    artKind: 'wash',
  },
  {
    bg1: '#451a03',
    bg2: '#1a0904',
    accent: '#fbbf24',
    badge: 'ОТКРЫТО КРУГЛОСУТОЧНО',
    headline: 'STAR BURGER',
    subline: 'ДВОЙНОЙ ЧИЗБУРГЕР НА ОГНЕ + КОКТЕЙЛЬ',
    tag: 'АВТООКНО 24 ЧАСА',
    artKind: 'burger',
  },
  {
    bg1: '#18181b',
    bg2: '#09090b',
    accent: '#fcd34d',
    badge: 'CHRONO GENÈVE · 1924',
    headline: 'ECLIPSE TITANIUM',
    subline: 'МЕХАНИКА АВТОПОДЗАВОДА · САПФИР',
    tag: 'БУТИК В ЦЕНТРЕ',
    artKind: 'watch',
  },
  {
    bg1: '#06283d',
    bg2: '#050f1a',
    accent: '#2dd4bf',
    badge: 'ЭЛЕКТРО-ГРАН-ТУРИЗМО',
    headline: 'HYPERCHARGE GT',
    subline: '0–100 ЗА 2.1 СЕК · ЗАПАС ХОДА 820 КМ',
    tag: 'ЗАРЯДКА 80% ЗА 12 МИН',
    artKind: 'ev',
  },
  {
    bg1: '#3b0724',
    bg2: '#13071c',
    accent: '#fb923c',
    badge: 'SHIBUYA DISTRICT',
    headline: 'TOKYO STREETWEAR',
    subline: 'ОСЕННЯЯ НОЧНАЯ КОЛЛЕКЦИЯ · ФЛАГМАН',
    tag: 'СКИДКА -30% ДО ПОЛУНОЧИ',
    artKind: 'fashion',
  },
  {
    bg1: '#0f172a',
    bg2: '#1e1b4b',
    accent: '#60a5fa',
    badge: 'КИНОТЕАТР ЗВЕЗДА · IMAX 3D',
    headline: 'ГОРИЗОНТ 2088',
    subline: 'ГЛАВНАЯ ФАНТАСТИЧЕСКАЯ ПРЕМЬЕРА ГОДА',
    tag: 'НОЧНЫЕ СЕАНСЫ С 22:30',
    artKind: 'cinema',
  },
  {
    bg1: '#111827',
    bg2: '#1e293b',
    accent: '#22d3ee',
    badge: 'СТУДИЙНАЯ АКУСТИКА',
    headline: 'AURORA PRO ANC',
    subline: 'БЕСПРОВОДНОЙ ЗВУК ВЫСОКОГО РАЗРЕШЕНИЯ',
    tag: '60 ЧАСОВ РАБОТЫ',
    artKind: 'audio',
  },
  {
    bg1: '#29170e',
    bg2: '#120a07',
    accent: '#fdba74',
    badge: 'УГЛОВАЯ ПЕКАРНЯ И КОФЕ',
    headline: 'ROAST & CO. 24',
    subline: 'ГОРЯЧИЙ КАПУЧИНО И СВЕЖИЕ КРУАССАНЫ',
    tag: 'ЗЕРНО СВЕЖЕЙ ОБЖАРКИ',
    artKind: 'coffee',
  },
  {
    bg1: '#1e1b4b',
    bg2: '#311042',
    accent: '#f472b6',
    badge: 'ЮЖНАЯ НАБЕРЕЖНАЯ',
    headline: 'PALM BAY HOTEL',
    subline: 'ПАНОРАМНЫЙ БАССЕЙН НА КРЫШЕ · SPA',
    tag: 'БРОНЬ НОМЕРОВ 24/7',
    artKind: 'resort',
  },
  {
    bg1: '#450a0a',
    bg2: '#1c0707',
    accent: '#f97316',
    badge: 'ДРОВЯНАЯ ПЕЧЬ · ДОСТАВКА',
    headline: 'NAPOLI PIZZA',
    subline: 'ГОРЯЧАЯ ПЕППЕРОНИ ЗА 20 МИНУТ',
    tag: '2 ПИЦЦЫ ПО ЦЕНЕ 1',
    artKind: 'pizza',
  },
  {
    bg1: '#0f172a',
    bg2: '#1c1917',
    accent: '#f87171',
    badge: 'МУЖСКОЙ КЛУБ И СТИЛЬ',
    headline: 'BLADE BARBER',
    subline: 'СТРИЖКА · БОРОДА · КОРОЛЕВСКОЕ БРИТЬЁ',
    tag: 'ОТКРЫТО ДО 23:00',
    artKind: 'barber',
  },
  {
    bg1: '#18181b',
    bg2: '#27272a',
    accent: '#ef4444',
    badge: 'СПОРТИВНЫЙ СЕРВИС',
    headline: 'APEX TIRE & TUNE',
    subline: 'КОВАНЫЕ ДИСКИ · ТОРМОЗА · ШИНОМОНТАЖ',
    tag: 'ЗАЕЗД С КОЛЬЦЕВОЙ',
    artKind: 'tuning',
  },
  {
    bg1: '#082f49',
    bg2: '#172554',
    accent: '#38bdf8',
    badge: 'ПРЯМЫЕ НОЧНЫЕ РЕЙСЫ',
    headline: 'SKYLINE AIRWAYS',
    subline: 'К ОКЕАНУ И ЮЖНЫМ ОСТРОВАМ ЗА 4 ЧАСА',
    tag: 'БИЛЕТЫ ОТ 9 900 ₽',
    artKind: 'airways',
  },
  {
    bg1: '#14532d',
    bg2: '#052e16',
    accent: '#4ade80',
    badge: 'СПОРТКЛУБ ПРЕМИУМ · 4000 М²',
    headline: 'TITAN GYM 24/7',
    subline: 'СИЛОВОЙ ЗАЛ · БОКС · БАССЕЙН 50 МЕТРОВ',
    tag: 'ПЕРВАЯ НЕДЕЛЯ 0 ₽',
    artKind: 'gym',
  },
  {
    bg1: '#311042',
    bg2: '#0f172a',
    accent: '#c084fc',
    badge: 'ЛИМИТИРОВАННЫЙ РЕЛИЗ',
    headline: 'KICKS LAB PRO',
    subline: 'БЕГОВЫЕ И УЛИЧНЫЕ КРОССОВКИ AIR NITRO',
    tag: 'ТОЛЬКО В KICKS LAB',
    artKind: 'sneaker',
  },
  {
    bg1: '#090d1f',
    bg2: '#1e1b4b',
    accent: '#00f2ff',
    badge: 'КИБЕРСПОРТИВНАЯ АРЕНА',
    headline: 'CYBER ARENA 360',
    subline: 'VIP-ЗАЛЫ · RTX 5090 · МОНИТОРЫ 360 ГЦ',
    tag: 'НОЧНОЙ ПАКЕТ -40%',
    artKind: 'esports',
  },
  {
    bg1: '#3b0764',
    bg2: '#4c0519',
    accent: '#fde047',
    badge: 'НАБЕРЕЖНАЯ · СУББОТА',
    headline: 'SOLARIS OPEN AIR',
    subline: 'ГЛАВНЫЙ ФЕСТИВАЛЬ СИНТВЕЙВА И ХАУСА',
    tag: '20 ДИДЖЕЕВ · 3 СЦЕНЫ',
    artKind: 'festival',
  },
];

function drawBillboardIllustration(
  ctx: CanvasRenderingContext2D,
  kind: BillboardArtKind,
  gx: number,
  gy: number,
  accent: string,
  bg2: string
) {
  ctx.save();
  switch (kind) {
    case 'moto': {
      // Sportbike silhouette + glowing wheels + speed arc
      ctx.strokeStyle = accent;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(gx - 42, gy + 30, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(gx + 46, gy + 30, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(gx - 48, gy + 24);
      ctx.lineTo(gx - 12, gy - 16);
      ctx.lineTo(gx + 34, gy - 22);
      ctx.lineTo(gx + 56, gy + 8);
      ctx.lineTo(gx + 18, gy + 24);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(gx + 4, gy + 4, 82, Math.PI * 1.08, Math.PI * 1.88);
      ctx.stroke();
      break;
    }
    case 'club': {
      // Vinyl record + equalizer bars
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(gx, gy - 6, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(gx, gy - 6, 18, 0, Math.PI * 2);
      ctx.fill();
      for (let b = -4; b <= 4; b++) {
        const bh = 18 + ((Math.abs(b) * 23 + 27) % 52);
        ctx.fillStyle = b % 2 === 0 ? '#e879f9' : '#38bdf8';
        ctx.fillRect(gx + b * 13 - 4, gy + 74 - bh, 8, bh);
      }
      break;
    }
    case 'energy': {
      // Metallic drink can + lightning bolt
      ctx.fillStyle = '#0d9488';
      ctx.fillRect(gx - 36, gy - 72, 72, 144);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(gx - 32, gy - 78, 64, 8);
      ctx.fillRect(gx - 32, gy + 70, 64, 6);
      ctx.fillStyle = '#a3e635';
      ctx.beginPath();
      ctx.moveTo(gx + 10, gy - 50);
      ctx.lineTo(gx - 18, gy + 2);
      ctx.lineTo(gx + 4, gy + 2);
      ctx.lineTo(gx - 10, gy + 52);
      ctx.lineTo(gx + 22, gy - 6);
      ctx.lineTo(gx, gy - 6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'wash': {
      // Car roof silhouette + twin high-pressure blue water spray jets + foam bubbles
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(gx - 58, gy + 36);
      ctx.lineTo(gx - 34, gy + 2);
      ctx.lineTo(gx + 30, gy + 2);
      ctx.lineTo(gx + 58, gy + 36);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 4;
      for (const sx of [-54, 54]) {
        ctx.beginPath();
        ctx.moveTo(gx + sx, gy - 58);
        ctx.lineTo(gx + sx * 0.25, gy + 4);
        ctx.stroke();
      }
      for (let b = 0; b < 7; b++) {
        ctx.fillStyle = 'rgba(255,255,255,0.82)';
        ctx.beginPath();
        ctx.arc(gx - 42 + b * 14, gy - 12 - (b % 3) * 14, 6 + (b % 3) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'burger': {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(gx, gy - 16, 62, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      for (let s = -3; s <= 3; s++) {
        ctx.fillRect(gx + s * 13 - 3, gy - 44 + (Math.abs(s) % 2) * 10, 6, 4);
      }
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(gx - 66, gy - 14, 132, 12);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(gx - 64, gy - 2, 128, 10);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(gx - 64, gy + 8, 128, 22);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(gx - 60, gy + 32, 120, 22);
      break;
    }
    case 'watch': {
      ctx.fillStyle = '#27272a';
      ctx.fillRect(gx - 22, gy - 90, 44, 180);
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(gx, gy, 64, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 7;
      ctx.stroke();
      for (let t = 0; t < 12; t++) {
        const a = (t / 12) * Math.PI * 2;
        ctx.lineWidth = t % 3 === 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(gx + Math.cos(a) * 48, gy + Math.sin(a) * 48);
        ctx.lineTo(gx + Math.cos(a) * 56, gy + Math.sin(a) * 56);
        ctx.stroke();
      }
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 26, gy - 32);
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + 40, gy + 12);
      ctx.stroke();
      break;
    }
    case 'ev': {
      // Fastback EV profile + battery bars
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(gx - 70, gy + 18);
      ctx.quadraticCurveTo(gx - 15, gy - 44, gx + 68, gy + 10);
      ctx.lineTo(gx + 72, gy + 24);
      ctx.lineTo(gx - 70, gy + 24);
      ctx.closePath();
      ctx.stroke();
      for (let c = 0; c < 5; c++) {
        ctx.fillStyle = c < 4 ? '#2dd4bf' : '#99f6e4';
        ctx.fillRect(gx - 50 + c * 22, gy + 42, 16, 22);
      }
      break;
    }
    case 'fashion': {
      // Stylized urban jacket / hoodie silhouette
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.moveTo(gx - 28, gy - 58);
      ctx.lineTo(gx + 28, gy - 58);
      ctx.lineTo(gx + 66, gy - 12);
      ctx.lineTo(gx + 48, gy + 10);
      ctx.lineTo(gx + 34, gy - 12);
      ctx.lineTo(gx + 34, gy + 62);
      ctx.lineTo(gx - 34, gy + 62);
      ctx.lineTo(gx - 34, gy - 12);
      ctx.lineTo(gx - 48, gy + 10);
      ctx.lineTo(gx - 66, gy - 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#14081c';
      ctx.fillRect(gx - 3, gy - 52, 6, 114);
      break;
    }
    case 'cinema': {
      // Ringed planet + orbital eclipse
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath();
      ctx.arc(gx, gy, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#93c5fd';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(gx, gy, 82, 22, -0.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx - 34, gy - 36, 8, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'audio': {
      // Studio ANC Headphones
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(gx, gy - 6, 52, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(gx - 62, gy - 10, 22, 54);
      ctx.fillRect(gx + 40, gy - 10, 22, 54);
      ctx.strokeStyle = 'rgba(34,211,238,0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(gx, gy + 16, 22, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'coffee': {
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(gx, gy + 12, 48, 0, Math.PI);
      ctx.fill();
      ctx.fillRect(gx - 48, gy - 10, 96, 24);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(gx + 48, gy + 8, 16, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.strokeStyle = '#fdba74';
      ctx.lineWidth = 5;
      for (let s = -1; s <= 1; s++) {
        ctx.beginPath();
        ctx.moveTo(gx + s * 18, gy - 24);
        ctx.quadraticCurveTo(gx + s * 18 + 10, gy - 44, gx + s * 18, gy - 64);
        ctx.stroke();
      }
      break;
    }
    case 'resort': {
      const sunG = ctx.createLinearGradient(gx, gy - 65, gx, gy + 45);
      sunG.addColorStop(0, '#fde047');
      sunG.addColorStop(1, '#f43f5e');
      ctx.fillStyle = sunG;
      ctx.beginPath();
      ctx.arc(gx, gy - 8, 58, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bg2;
      for (let s = 0; s < 4; s++) {
        ctx.fillRect(gx - 65, gy + 10 + s * 11, 130, 5);
      }
      // Palm silhouette
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(gx + 22, gy + 54);
      ctx.quadraticCurveTo(gx + 14, gy + 8, gx + 4, gy - 26);
      ctx.stroke();
      break;
    }
    case 'pizza': {
      // Golden pepperoni pizza slice
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(gx - 58, gy - 48);
      ctx.lineTo(gx + 58, gy - 28);
      ctx.lineTo(gx - 12, gy + 68);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(gx - 48, gy - 34);
      ctx.lineTo(gx + 44, gy - 18);
      ctx.lineTo(gx - 10, gy + 58);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dc2626';
      for (const [px, py] of [
        [-14, -12],
        [14, -6],
        [-6, 18],
      ]) {
        ctx.beginPath();
        ctx.arc(gx + px, gy + py, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'barber': {
      // Classic red-white-blue barber pole
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(gx - 26, gy - 72, 52, 144);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(gx - 26, gy - 48, 52, 22);
      ctx.fillRect(gx - 26, gy + 12, 52, 22);
      ctx.fillStyle = '#3b82f6';
      ctx.fillRect(gx - 26, gy - 18, 52, 20);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(gx - 34, gy - 82, 68, 12);
      ctx.fillRect(gx - 34, gy + 70, 68, 12);
      break;
    }
    case 'tuning': {
      // Forged 5-spoke rim + tire + red brake caliper
      ctx.fillStyle = '#09090b';
      ctx.beginPath();
      ctx.arc(gx, gy, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(gx, gy, 48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(gx + 22, gy - 22, 16, 34);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 6;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + Math.cos(a) * 46, gy + Math.sin(a) * 46);
        ctx.stroke();
      }
      break;
    }
    case 'airways': {
      // Crescent moon + ascending airliner silhouette
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.arc(gx + 18, gy - 18, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(gx - 72, gy + 48);
      ctx.quadraticCurveTo(gx - 12, gy + 18, gx + 58, gy - 42);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(gx + 62, gy - 46);
      ctx.lineTo(gx + 18, gy - 22);
      ctx.lineTo(gx + 34, gy - 6);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'gym': {
      // Olympic barbell + ECG pulse
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(gx - 72, gy - 5, 144, 10);
      ctx.fillStyle = '#4ade80';
      for (const sgn of [-1, 1]) {
        ctx.fillRect(gx + sgn * 52 - 8, gy - 38, 16, 76);
        ctx.fillRect(gx + sgn * 66 - 6, gy - 26, 12, 52);
      }
      break;
    }
    case 'sneaker': {
      // Layered high-top sneaker profile + white air sole
      ctx.fillStyle = '#a855f7';
      ctx.beginPath();
      ctx.moveTo(gx - 64, gy - 32);
      ctx.lineTo(gx - 18, gy - 32);
      ctx.lineTo(gx + 22, gy + 4);
      ctx.lineTo(gx + 68, gy + 14);
      ctx.lineTo(gx + 68, gy + 36);
      ctx.lineTo(gx - 64, gy + 36);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(gx - 66, gy + 34, 136, 16);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(gx - 36, gy + 8);
      ctx.lineTo(gx + 28, gy + 22);
      ctx.stroke();
      break;
    }
    case 'esports': {
      // Pro gamepad controller + neon sticks
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(gx - 34, gy + 8, 34, 0, Math.PI * 2);
      ctx.arc(gx + 34, gy + 8, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(gx - 34, gy - 20, 68, 44);
      ctx.strokeStyle = '#00f2ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(gx - 22, gy + 6, 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(gx + 22, gy + 6, 10, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'festival':
    default: {
      // Stage laser beams fanning up + glowing sun-star
      const colors = ['#fde047', '#f43f5e', '#38bdf8', '#e879f9', '#4ade80'];
      for (let b = -2; b <= 2; b++) {
        ctx.strokeStyle = colors[b + 2];
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(gx, gy + 58);
        ctx.lineTo(gx + b * 32, gy - 58);
        ctx.stroke();
      }
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(gx, gy + 56, 16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

let cachedBillboardAtlasCanvas: HTMLCanvasElement | null = null;

export function getOrCreateBillboardAtlasCanvas(): HTMLCanvasElement {
  if (cachedBillboardAtlasCanvas) return cachedBillboardAtlasCanvas;
  const c = document.createElement('canvas');
  c.width = 2560;
  c.height = 1536;
  const ctx = c.getContext('2d');

  if (ctx) {
    ctx.fillStyle = '#080911';
    ctx.fillRect(0, 0, c.width, c.height);

    const cols = 5;
    const rows = 4;
    const tw = c.width / cols; // 512
    const th = c.height / rows; // 384

    for (let i = 0; i < BILLBOARD_AD_COUNT; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x0 = col * tw;
      const y0 = row * th;
      const ad = BILLBOARD_ADS[i];

      ctx.save();
      ctx.beginPath();
      ctx.rect(x0 + 4, y0 + 4, tw - 8, th - 8);
      ctx.clip();

      // Rich background gradient
      const bg = ctx.createLinearGradient(x0, y0, x0 + tw, y0 + th);
      bg.addColorStop(0, ad.bg1);
      bg.addColorStop(1, ad.bg2);
      ctx.fillStyle = bg;
      ctx.fillRect(x0, y0, tw, th);

      // Subtle studio radial spotlight behind right-side artwork
      const rg = ctx.createRadialGradient(
        x0 + tw * 0.76,
        y0 + th * 0.52,
        8,
        x0 + tw * 0.76,
        y0 + th * 0.52,
        135
      );
      rg.addColorStop(0, 'rgba(255,255,255,0.12)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(x0, y0, tw, th);

      drawBillboardIllustration(ctx, ad.artKind, x0 + tw * 0.76, y0 + th * 0.52, ad.accent, ad.bg2);

      // Clean architectural outer border
      ctx.strokeStyle = ad.accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(x0 + 12, y0 + 12, tw - 24, th - 24);

      // Left-aligned editorial typography
      ctx.textAlign = 'left';
      ctx.fillStyle = ad.accent;
      ctx.font = '800 15px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(ad.badge, x0 + 28, y0 + 62);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 36px "Chakra Petch", sans-serif';
      ctx.fillText(ad.headline, x0 + 28, y0 + 148);

      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 16px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(ad.subline, x0 + 28, y0 + 204);

      // Crisp CTA tag bar at bottom-left
      ctx.fillStyle = ad.accent;
      ctx.fillRect(x0 + 28, y0 + 248, 224, 34);
      ctx.fillStyle = '#09090b';
      ctx.font = '800 14px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(ad.tag, x0 + 40, y0 + 270);

      ctx.restore();
    }
  }

  cachedBillboardAtlasCanvas = c;
  return c;
}

export function createBillboardAtlasTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = getOrCreateBillboardAtlasCanvas();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Pre-bakes 20 double-sided billboard face geometries across 4 distinct structural rigs:
 * 0: Tall Highway T-Pylon
 * 1: Cantilever L-Gantry Overhang
 * 2: Medium Roadside Dual-Post Board
 * 3: Sidewalk Illuminated Citylight / Mupi
 */
export interface BillboardTemplateSet {
  adFaceGeos: THREE.BufferGeometry[][];
  frameGeos: THREE.BufferGeometry[];
  lightGeos: THREE.BufferGeometry[];
}

export function buildBillboardTemplates(
  track: <T extends { dispose: () => void }>(item: T) => T
): BillboardTemplateSet {
  const styles = [
    { w: 12.8, h: 6.4, cy: 10.8, kind: 'pylon' as const },
    { w: 10.6, h: 5.2, cy: 8.6, kind: 'cantilever' as const },
    { w: 8.8, h: 4.6, cy: 5.9, kind: 'dual' as const },
    { w: 2.7, h: 3.8, cy: 2.75, kind: 'mupi' as const },
  ];

  const frameGeos: THREE.BufferGeometry[] = [];
  const lightGeos: THREE.BufferGeometry[] = [];
  const adFaceGeos: THREE.BufferGeometry[][] = [[], [], [], []];
  const bulbCol = new THREE.Color('#f4e2b2').multiplyScalar(1.04);

  for (let s = 0; s < styles.length; s++) {
    const st = styles[s];
    const fParts: THREE.BufferGeometry[] = [];
    const lParts: THREE.BufferGeometry[] = [];

    // Outer metallic bezel box
    fParts.push(partBox(0, st.cy, 0, st.w + 0.52, st.h + 0.52, 0.56, '#1e293b'));

    if (st.kind === 'pylon') {
      const colH = st.cy - st.h / 2;
      fParts.push(partCyl(0, colH * 0.5, 0, 0.48, 0.7, colH, 10, '#334155'));
      fParts.push(partBox(0, 0.3, 0, 2.2, 0.6, 2.2, '#475569'));
      fParts.push(partBox(0, colH - 0.25, 0, st.w * 0.74, 0.45, 1.35, '#475569'));
      for (const lx of [-st.w * 0.33, 0, st.w * 0.33]) {
        fParts.push(partBox(lx, st.cy + st.h / 2 + 0.35, 0, 0.16, 0.16, 2.2, '#475569'));
        lParts.push(partBox(lx, st.cy + st.h / 2 + 0.28, 1.05, 0.78, 0.14, 0.28, bulbCol));
        lParts.push(partBox(lx, st.cy + st.h / 2 + 0.28, -1.05, 0.78, 0.14, 0.28, bulbCol));
      }
    } else if (st.kind === 'cantilever') {
      const topY = st.cy + st.h / 2 + 0.2;
      const sideX = -st.w * 0.5 - 0.85;
      fParts.push(partCyl(sideX, topY * 0.5, 0, 0.42, 0.58, topY, 10, '#334155'));
      fParts.push(partBox(sideX, 0.28, 0, 1.9, 0.56, 1.9, '#475569'));
      // Horizontal upper & lower steel trusses holding the cantilevered board
      fParts.push(partBox(-0.4, st.cy + st.h * 0.28, 0, st.w + 1.5, 0.34, 0.72, '#475569'));
      fParts.push(partBox(-0.4, st.cy - st.h * 0.28, 0, st.w + 1.5, 0.34, 0.72, '#475569'));
      for (const lx of [-st.w * 0.28, st.w * 0.28]) {
        fParts.push(partBox(lx, st.cy + st.h / 2 + 0.32, 0, 0.15, 0.15, 2.0, '#475569'));
        lParts.push(partBox(lx, st.cy + st.h / 2 + 0.24, 0.95, 0.72, 0.13, 0.25, bulbCol));
        lParts.push(partBox(lx, st.cy + st.h / 2 + 0.24, -0.95, 0.72, 0.13, 0.25, bulbCol));
      }
    } else if (st.kind === 'dual') {
      const legH = st.cy - st.h / 2;
      fParts.push(partBox(-st.w * 0.34, legH * 0.5, 0, 0.36, legH, 0.36, '#334155'));
      fParts.push(partBox(st.w * 0.34, legH * 0.5, 0, 0.36, legH, 0.36, '#334155'));
      for (const lx of [-st.w * 0.25, st.w * 0.25]) {
        fParts.push(partBox(lx, st.cy + st.h / 2 + 0.28, 0, 0.14, 0.14, 1.8, '#475569'));
        lParts.push(partBox(lx, st.cy + st.h / 2 + 0.22, 0.85, 0.65, 0.12, 0.24, bulbCol));
        lParts.push(partBox(lx, st.cy + st.h / 2 + 0.22, -0.85, 0.65, 0.12, 0.24, bulbCol));
      }
    } else {
      fParts.push(partBox(0, 0.45, 0, st.w + 0.34, 0.9, 0.72, '#0f172a'));
      lParts.push(partBox(0, st.cy + st.h / 2 + 0.28, 0, st.w + 0.44, 0.14, 0.64, bulbCol));
    }

    const fg = track(mergeGeometries(fParts, false));
    fg.computeVertexNormals();
    for (const p of fParts) p.dispose();
    frameGeos.push(fg);

    const lg = track(mergeGeometries(lParts, false));
    for (const p of lParts) p.dispose();
    lightGeos.push(lg);

    const cols = 5;
    const rows = 4;
    for (let adIdx = 0; adIdx < BILLBOARD_AD_COUNT; adIdx++) {
      const col = adIdx % cols;
      const rowFromTop = Math.floor(adIdx / cols);
      const u0 = (col + 0.015) / cols;
      const u1 = (col + 0.985) / cols;
      const v1 = 1 - (rowFromTop + 0.02) / rows;
      const v0 = 1 - (rowFromTop + 0.98) / rows;

      const makeFace = (zOff: number, rotY: number) => {
        const g = applyColor(new THREE.PlaneGeometry(st.w, st.h), '#ffffff');
        const uv = g.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
        }
        if (rotY !== 0) g.rotateY(rotY);
        g.translate(0, st.cy, zOff);
        return g;
      };

      const front = makeFace(0.31, 0);
      const back = makeFace(-0.31, Math.PI);
      const mergedAd = track(mergeGeometries([front, back], false));
      mergedAd.computeVertexNormals();
      front.dispose();
      back.dispose();
      adFaceGeos[s].push(mergedAd);
    }
  }

  return { adFaceGeos, frameGeos, lightGeos };
}

export interface RandomBillboardPlacement {
  visible: boolean;
  localX: number;
  localZ: number;
  rotY: number;
  styleIdx: number;
  adIdx: number;
}

/**
 * Deterministically computes up to 5 organic, non-uniform billboard placements around block (bx, bz)
 * with prime-stride ad selection so neighboring billboards showcase completely different campaigns!
 */
const BILLBOARD_CANDIDATES: ReadonlyArray<{ x: number; z: number; baseYaw: number; clearR: number }> = [
  { x: -88.8, z: -33.0, baseYaw: 0.34, clearR: 13.2 },
  { x: 88.8, z: 33.0, baseYaw: -0.36, clearR: 13.2 },
  { x: 33.0, z: -88.8, baseYaw: Math.PI / 2 - 0.32, clearR: 13.2 },
  { x: -33.0, z: 88.8, baseYaw: Math.PI / 2 + 0.34, clearR: 13.2 },
  { x: 86.2, z: -84.2, baseYaw: -Math.PI / 4, clearR: 12.0 },
];

export function isInsideBillboardClearance(x: number, z: number, extraPad = 0): boolean {
  for (let i = 0; i < BILLBOARD_CANDIDATES.length; i++) {
    const c = BILLBOARD_CANDIDATES[i];
    const r = c.clearR + extraPad;
    const dx = x - c.x;
    const dz = z - c.z;
    if (dx * dx + dz * dz < r * r) return true;
  }
  return false;
}

/**
 * Deterministically computes up to 5 organic, non-uniform billboard placements around block (bx, bz)
 * inside dedicated clearance bays so trees and street structures NEVER clip into billboard frames!
 */
export function getBlockBillboardPlacements(bx: number, bz: number): RandomBillboardPlacement[] {
  const results: RandomBillboardPlacement[] = [];
  for (let slot = 0; slot < BILLBOARD_SLOTS_PER_BLOCK; slot++) {
    const h = hash2D(bx, bz, slot * 43 + 23);
    const visible = (h % 100) < (slot === 4 ? 46 : 64);
    const jitter = (((h >>> 8) % 21) - 10) * 0.28; // tight ±2.8m jitter stays inside protected clearance bay!
    const cand = BILLBOARD_CANDIDATES[slot];
    const localX = slot < 2 ? cand.x : slot < 4 ? cand.x + jitter : cand.x;
    const localZ = slot < 2 ? cand.z + jitter : cand.z;
    const yawJitter = (((h >>> 14) % 24) - 12) * 0.014;

    const styleRoll = (h >>> 5) % 12;
    const styleIdx = styleRoll < 3 ? 0 : styleRoll < 6 ? 1 : styleRoll < 9 ? 2 : 3;

    // Non-repeating prime hash across 20 ads
    const adIdx =
      ((Math.imul(bx, 7) + Math.imul(bz, 13) + slot * 4 + ((h >>> 19) % 3)) % BILLBOARD_AD_COUNT +
        BILLBOARD_AD_COUNT) %
      BILLBOARD_AD_COUNT;

    results.push({
      visible,
      localX,
      localZ,
      rotY: cand.baseYaw + yawJitter,
      styleIdx,
      adIdx,
    });
  }
  return results;
}

/* ============================================================================
   2. BOTANICAL BRANCHING TREES, TRIMMED HEDGES, MULTI-TIER FLOWERBEDS,
      ENCLOSED SPORTS COURTS, SKATE/BMX PARKS, SANDBOX PLAYGROUNDS,
      HOT-DOG STANDS & DRINK VENDING MACHINES!
   ============================================================================ */

export type TreeSpecies = 'oak' | 'maple' | 'birch' | 'poplar' | 'spruce';

export type BlockActivityKind =
  | 'football_cage'
  | 'basketball_court'
  | 'workout_gym'
  | 'tennis_court'
  | 'ping_pong_zone'
  | 'skate_bmx_park'
  | 'kids_sandbox_playground'
  | 'hotdog_stand'
  | 'drink_vending_bank'
  | 'outdoor_cafe'
  | 'scooter_station'
  | 'pigeon_feeding'
  | 'mobile_payment_terminal'
  | 'gardener_flowerbed'
  | 'courtyard_sweeper'
  | 'garbage_truck_scene'
  | 'road_asphalt_works'
  | 'courtyard_chalk_hopscotch'
  | 'grand_fountain_ensemble'
  | 'residential_garages'
  | 'street_musicians';

export interface BlockLocalCollider {
  lx: number;
  lz: number;
  halfW: number;
  halfD: number;
  rotY: number;
  label: string;
}

export interface BlockActivityAnchor {
  key: string;
  kind: BlockActivityKind;
  worldX: number;
  worldZ: number;
  rotY: number;
  cosR: number;
  sinR: number;
  variant: number;
}

export interface TemplateSectorSpec {
  kind: BlockActivityKind | 'pergola_fountain';
  lx: number;
  lz: number;
  rotY: number;
  variant: number;
}

export function getTemplateActivitySpecs(t: number): TemplateSectorSpec[] {
  const groundCycle: BlockActivityKind[] = [
    'football_cage',
    'basketball_court',
    'workout_gym',
    'tennis_court',
    'ping_pong_zone',
    'skate_bmx_park',
    'kids_sandbox_playground',
  ];

  // Rotate all 7 sports/playground types richly across the 5 open block plazas so every neighborhood has full variety!
  const kWest = groundCycle[(t * 2) % groundCycle.length];
  const kEast = groundCycle[(t * 2 + 1) % groundCycle.length];
  const kNorth = groundCycle[(t * 2 + 3) % groundCycle.length];
  const kSouth: BlockActivityKind | 'pergola_fountain' =
    t % 3 === 0 ? 'grand_fountain_ensemble' : t % 3 === 1 ? 'pergola_fountain' : groundCycle[(t * 2 + 5) % groundCycle.length];
  const kCenter: BlockActivityKind | 'pergola_fountain' =
    t % 2 === 0 ? 'grand_fountain_ensemble' : 'pergola_fountain';

  const specs: TemplateSectorSpec[] = [
    { kind: kWest, lx: -52, lz: 0, rotY: 0, variant: t },
    { kind: kEast, lx: 52, lz: 0, rotY: 0, variant: t + 1 },
    { kind: kNorth, lx: 0, lz: -52, rotY: Math.PI / 2, variant: t + 2 },
    { kind: kSouth, lx: 0, lz: 52, rotY: Math.PI / 2, variant: t + 3 },
    {
      kind: kCenter,
      lx: 0,
      lz: 0,
      rotY: t % 2 === 0 ? 0 : Math.PI / 2,
      variant: t + 4,
    },
  ];

  // 4 Sidewalk Esplanade Mouths — visible directly from avenues, 100% clear of billboards & ±54m driveways!
  if (t % 2 === 0) {
    specs.push(
      { kind: 'hotdog_stand', lx: -83.5, lz: -8.5, rotY: 0, variant: t },
      { kind: 'drink_vending_bank', lx: 83.5, lz: 8.5, rotY: Math.PI, variant: t + 1 },
      { kind: 'drink_vending_bank', lx: 8.5, lz: -83.5, rotY: -Math.PI / 2, variant: t + 2 },
      { kind: 'hotdog_stand', lx: -8.5, lz: 83.5, rotY: Math.PI / 2, variant: t + 3 }
    );
  } else {
    specs.push(
      { kind: 'drink_vending_bank', lx: -83.5, lz: -8.5, rotY: 0, variant: t },
      { kind: 'hotdog_stand', lx: 83.5, lz: 8.5, rotY: Math.PI, variant: t + 1 },
      { kind: 'hotdog_stand', lx: 8.5, lz: -83.5, rotY: -Math.PI / 2, variant: t + 2 },
      { kind: 'drink_vending_bank', lx: -8.5, lz: 83.5, rotY: Math.PI / 2, variant: t + 3 }
    );
  }

  // 2 Lively Outdoor & Summer Café Terraces per block (both main avenues & secondary cross-streets!)
  if (t % 3 === 0) {
    specs.push(
      { kind: 'outdoor_cafe', lx: 82.8, lz: -18, rotY: Math.PI / 2, variant: t },
      { kind: 'outdoor_cafe', lx: 18, lz: 82.8, rotY: 0, variant: t + 1 }
    );
  } else if (t % 3 === 1) {
    specs.push(
      { kind: 'outdoor_cafe', lx: -82.8, lz: 18, rotY: -Math.PI / 2, variant: t },
      { kind: 'outdoor_cafe', lx: -18, lz: -82.8, rotY: Math.PI, variant: t + 1 }
    );
  } else {
    specs.push(
      { kind: 'outdoor_cafe', lx: 18, lz: 82.8, rotY: 0, variant: t },
      { kind: 'outdoor_cafe', lx: 82.8, lz: -18, rotY: Math.PI / 2, variant: t + 1 }
    );
  }

  // 2 Nice / Monaco Style Multicolored Electric Scooter Rental Stations per block!
  if (t % 2 === 0) {
    specs.push(
      { kind: 'scooter_station', lx: -83.4, lz: 3.6, rotY: -Math.PI / 2, variant: t },
      { kind: 'scooter_station', lx: 3.6, lz: 83.4, rotY: 0, variant: t + 2 }
    );
  } else {
    specs.push(
      { kind: 'scooter_station', lx: 83.4, lz: -3.6, rotY: Math.PI / 2, variant: t + 1 },
      { kind: 'scooter_station', lx: -3.6, lz: -83.4, rotY: Math.PI, variant: t + 3 }
    );
  }

  // 2 Sunny Sidewalk & Esplanade Pigeon-Feeding Squares (girls & mothers with daughters tossing sunflower seeds!)
  if (t % 2 === 0) {
    specs.push(
      { kind: 'pigeon_feeding', lx: -81.2, lz: 23.0, rotY: -Math.PI / 2, variant: t },
      { kind: 'pigeon_feeding', lx: 27.5, lz: 0, rotY: Math.PI, variant: t + 1 }
    );
  } else {
    specs.push(
      { kind: 'pigeon_feeding', lx: 81.2, lz: -23.0, rotY: Math.PI / 2, variant: t },
      { kind: 'pigeon_feeding', lx: -27.5, lz: 0, rotY: 0, variant: t + 1 }
    );
  }

  // 3 Mobile Top-Up Payment Terminals (ОПЛАТА СВЯЗИ 24/7) along sidewalks & courtyard esplanade
  if (t % 2 === 0) {
    specs.push(
      { kind: 'mobile_payment_terminal', lx: -83.4, lz: 10.8, rotY: -Math.PI / 2, variant: t },
      { kind: 'mobile_payment_terminal', lx: 10.8, lz: -83.4, rotY: Math.PI, variant: t + 1 },
      { kind: 'mobile_payment_terminal', lx: 0, lz: -27.5, rotY: 0, variant: t + 2 }
    );
  } else {
    specs.push(
      { kind: 'mobile_payment_terminal', lx: 83.4, lz: -10.8, rotY: Math.PI / 2, variant: t },
      { kind: 'mobile_payment_terminal', lx: -10.8, lz: 83.4, rotY: 0, variant: t + 1 },
      { kind: 'mobile_payment_terminal', lx: 0, lz: 27.5, rotY: Math.PI, variant: t + 2 }
    );
  }

  // 2 Gardener Topiary Flowerbeds (садовники с ножницами) & 2 Courtyard Sweeper Plazas (дворники с метлами)
  // placed on avenue corners visible from start AND courtyard diagonal pockets!
  if (t % 2 === 0) {
    specs.push(
      { kind: 'gardener_flowerbed', lx: 82.2, lz: 70.5, rotY: Math.PI / 2, variant: t },
      { kind: 'gardener_flowerbed', lx: -26.5, lz: -26.5, rotY: Math.PI / 4, variant: t + 1 },
      { kind: 'courtyard_sweeper', lx: 29.0, lz: 81.8, rotY: 0, variant: t + 2 },
      { kind: 'courtyard_sweeper', lx: -26.5, lz: 26.5, rotY: Math.PI * 0.75, variant: t + 3 }
    );
  } else {
    specs.push(
      { kind: 'gardener_flowerbed', lx: 82.2, lz: 70.5, rotY: Math.PI / 2, variant: t },
      { kind: 'gardener_flowerbed', lx: 26.5, lz: -26.5, rotY: -Math.PI / 4, variant: t + 1 },
      { kind: 'courtyard_sweeper', lx: 29.0, lz: 81.8, rotY: 0, variant: t + 2 },
      { kind: 'courtyard_sweeper', lx: 26.5, lz: 26.5, rotY: -Math.PI * 0.75, variant: t + 3 }
    );
  }

  // 2 Stationary Municipal Garbage Collection Bays (мусоровозы забирают мусор из урн и баков у дворов)
  if (t % 2 === 0) {
    specs.push(
      { kind: 'garbage_truck_scene', lx: -76.0, lz: 27.0, rotY: -Math.PI / 2, variant: t },
      { kind: 'garbage_truck_scene', lx: 27.0, lz: 76.0, rotY: 0, variant: t + 1 }
    );
  } else {
    specs.push(
      { kind: 'garbage_truck_scene', lx: 76.0, lz: -27.0, rotY: Math.PI / 2, variant: t },
      { kind: 'garbage_truck_scene', lx: -27.0, lz: -76.0, rotY: Math.PI, variant: t + 1 }
    );
  }

  // 1 Enclosed Road Repair / Asphalt Works Zone per block (асфальтоукладчик, каток, знаки и строители с перерывом на обед!)
  if (t % 2 === 0) {
    specs.push({ kind: 'road_asphalt_works', lx: 76.0, lz: 27.0, rotY: -Math.PI / 2, variant: t });
  } else {
    specs.push({ kind: 'road_asphalt_works', lx: -76.0, lz: -27.0, rotY: Math.PI / 2, variant: t });
  }

  // 1 Courtyard Chalk Hopscotch & Fenced Garden per block (open courtyard esplanade clear of building perimeter hedges & trees)
  if (t % 2 === 0) {
    specs.push({ kind: 'courtyard_chalk_hopscotch', lx: 0, lz: -72.5, rotY: 0, variant: t });
  } else {
    specs.push({ kind: 'courtyard_chalk_hopscotch', lx: 0, lz: 72.5, rotY: Math.PI, variant: t });
  }

  // 1 Courtyard Residential Garage Row per block placed inside the open E-W courtyard corridor clear of [±54,±54] buildings
  if (t % 2 === 0) {
    specs.push({ kind: 'residential_garages', lx: -52.0, lz: 22.0, rotY: 0, variant: t });
  } else {
    specs.push({ kind: 'residential_garages', lx: 52.0, lz: -22.0, rotY: Math.PI, variant: t });
  }

  // Street Musician Plazas: 1 in central park esplanade + 1 on avenue promenade pocket right near start!
  specs.push(
    {
      kind: 'street_musicians',
      lx: t % 2 === 0 ? -27.5 : 27.5,
      lz: 0,
      rotY: t % 2 === 0 ? Math.PI / 2 : -Math.PI / 2,
      variant: t,
    },
    {
      kind: 'street_musicians',
      lx: -82.2,
      lz: 70.5,
      rotY: -Math.PI / 2,
      variant: t + 1,
    }
  );

  return specs;
}

const TEMPLATE_COLLIDERS_CACHE: BlockLocalCollider[][] = [];

export function getBlockLandscapeColliders(landIdx: number): ReadonlyArray<BlockLocalCollider> {
  const safeIdx = ((landIdx % LANDSCAPE_TEMPLATE_COUNT) + LANDSCAPE_TEMPLATE_COUNT) % LANDSCAPE_TEMPLATE_COUNT;
  if (TEMPLATE_COLLIDERS_CACHE[safeIdx]) {
    return TEMPLATE_COLLIDERS_CACHE[safeIdx];
  }
  const specs = getTemplateActivitySpecs(safeIdx);
  const cols: BlockLocalCollider[] = [];

  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    const cosR = Math.cos(s.rotY);
    const sinR = Math.sin(s.rotY);
    const addSubBox = (
      ox: number,
      oz: number,
      hw: number,
      hd: number,
      label: string,
      subRotYOffset = 0
    ) => {
      cols.push({
        lx: s.lx + ox * cosR + oz * sinR,
        lz: s.lz - ox * sinR + oz * cosR,
        halfW: hw,
        halfD: hd,
        rotY: s.rotY + subRotYOffset,
        label,
      });
    };

    switch (s.kind) {
      case 'football_cage':
        addSubBox(0, 0, 11.1, 6.85, 'ЗАКРЫТАЯ ФУТБОЛЬНАЯ ПЛОЩАДКА');
        break;
      case 'basketball_court':
        addSubBox(-9.8, 0, 0.55, 0.95, 'БАСКЕТБОЛЬНАЯ СТОЙКА');
        addSubBox(9.8, 0, 0.55, 0.95, 'БАСКЕТБОЛЬНАЯ СТОЙКА');
        addSubBox(0, -6.55, 8.8, 0.35, 'ОГРАЖДЕНИЕ БАСКЕТБОЛЬНОЙ ПЛОЩАДКИ');
        addSubBox(0, 6.55, 8.8, 0.35, 'ОГРАЖДЕНИЕ БАСКЕТБОЛЬНОЙ ПЛОЩАДКИ');
        addSubBox(-4.2, 5.85, 1.15, 0.42, 'СКАМЬЯ У ПЛОЩАДКИ');
        addSubBox(4.2, 5.85, 1.15, 0.42, 'СКАМЬЯ У ПЛОЩАДКИ');
        break;
      case 'workout_gym':
        addSubBox(-3.6, 0, 2.2, 1.4, 'ТУРНИКИ · ВОРКАУТ-ПЛОЩАДКА');
        addSubBox(3.4, -1.6, 1.8, 1.1, 'БРУСЬЯ · ВОРКАУТ-ПЛОЩАДКА');
        addSubBox(3.4, 2.6, 1.5, 0.65, 'ШВЕДСКАЯ СТЕНКА');
        addSubBox(0, -3.6, 2.55, 0.68, 'РУКОХОД · ВОРКАУТ-ПЛОЩАДКА');
        addSubBox(-3.2, 4.2, 1.15, 0.42, 'СКАМЬЯ ВОРКАУТ-ЗОНЫ');
        break;
      case 'tennis_court':
        addSubBox(0, 0, 10.6, 6.05, 'ТЕННИСНЫЙ КОРТ');
        break;
      case 'ping_pong_zone':
        addSubBox(-3.3, 0, 0.88, 1.48, 'СТОЛ ДЛЯ НАСТОЛЬНОГО ТЕННИСА');
        addSubBox(3.3, 0, 0.88, 1.48, 'СТОЛ ДЛЯ НАСТОЛЬНОГО ТЕННИСА');
        addSubBox(0, -4.3, 1.15, 0.42, 'СКАМЬЯ ДЛЯ ЗРИТЕЛЕЙ');
        addSubBox(0, 4.3, 1.15, 0.42, 'СКАМЬЯ ДЛЯ ЗРИТЕЛЕЙ');
        break;
      case 'skate_bmx_park':
        addSubBox(-10.15, 0, 0.45, 5.0, 'ОГРАЖДЕНИЕ РАМПЫ');
        addSubBox(10.15, 0, 0.45, 5.0, 'ОГРАЖДЕНИЕ РАМПЫ');
        addSubBox(0, 3.2, 2.75, 0.78, 'РЕЙЛ СКЕЙТ-ПАРКА');
        break;
      case 'kids_sandbox_playground':
        addSubBox(-4.1, -1.5, 2.45, 2.45, 'ДЕТСКАЯ ПЕСОЧНИЦА');
        addSubBox(4.3, -2.0, 2.1, 1.8, 'ДЕТСКАЯ ГОРКА');
        addSubBox(4.1, 2.9, 2.2, 1.1, 'ДЕТСКИЕ КАЧЕЛИ');
        addSubBox(-4.2, 3.1, 0.55, 0.42, 'ПРУЖИННАЯ КАЧАЛКА');
        addSubBox(-0.2, 4.8, 1.15, 0.42, 'СКАМЕЙКА НА ПЛОЩАДКЕ');
        addSubBox(-4.8, -5.9, 3.0, 0.2, 'ОГРАЖДЕНИЕ ПЛОЩАДКИ');
        addSubBox(4.8, -5.9, 3.0, 0.2, 'ОГРАЖДЕНИЕ ПЛОЩАДКИ');
        addSubBox(-4.8, 5.9, 3.0, 0.2, 'ОГРАЖДЕНИЕ ПЛОЩАДКИ');
        addSubBox(4.8, 5.9, 3.0, 0.2, 'ОГРАЖДЕНИЕ ПЛОЩАДКИ');
        break;
      case 'hotdog_stand':
        addSubBox(0, -0.05, 1.88, 1.12, 'КИОСК «ХОТ-ДОГ • БУРГЕР • ШАУРМА»');
        addSubBox(2.18, 1.68, 0.44, 0.36, 'ШТЕНДЕР АКЦИИ «ХОТ-ДОГ • БУРГЕР • ШАУРМА»');
        addSubBox(-3.15, 1.35, 1.12, 0.4, 'СКАМЬЯ У КИОСКА', Math.PI / 2);
        addSubBox(3.48, 1.35, 1.12, 0.4, 'СКАМЬЯ У КИОСКА', -Math.PI / 2);
        break;
      case 'drink_vending_bank':
        addSubBox(0, 0, 1.62, 0.72, 'АВТОМАТЫ С НАПИТКАМИ');
        break;
      case 'outdoor_cafe':
        addSubBox(0, 0, 4.9, 1.85, 'ЛЕТНЯЯ ВЕРАНДА КАФЕ');
        break;
      case 'scooter_station':
        addSubBox(0, 0, 2.72, 0.92, 'СТАНЦИЯ ПРОКАТА САМОКАТОВ');
        break;
      case 'pigeon_feeding':
        break;
      case 'mobile_payment_terminal':
        addSubBox(0, 0, 0.78, 0.56, 'ТЕРМИНАЛ ОПЛАТЫ СВЯЗИ 24/7');
        addSubBox(-2.45, 0.95, 1.12, 0.4, 'СКАМЬЯ У ТЕРМИНАЛА ОПЛАТЫ', Math.PI / 2);
        addSubBox(2.45, 0.95, 1.12, 0.4, 'СКАМЬЯ У ТЕРМИНАЛА ОПЛАТЫ', -Math.PI / 2);
        break;
      case 'gardener_flowerbed':
        addSubBox(0, 0, 2.48, 2.48, 'КЛУМБА ГОРОДСКОГО САДОВНИКА');
        break;
      case 'courtyard_sweeper':
        addSubBox(0, -1.35, 1.25, 0.45, 'СКАМЬЯ ДВОРА');
        addSubBox(-1.45, -1.28, 0.28, 0.28, 'ФОНАРЬ ДВОРА');
        addSubBox(1.85, -0.35, 0.34, 0.34, 'КОНТЕЙНЕР ДЛЯ ЛИСТВЫ');
        break;
      case 'garbage_truck_scene':
        addSubBox(-2.55, -1.65, 1.95, 0.92, 'КОНТЕЙНЕРНАЯ ПЛОЩАДКА И УРНЫ');
        addSubBox(1.35, 0.35, 1.52, 4.25, 'ГОРОДСКОЙ МУСОРОВОЗ');
        break;
      case 'pergola_fountain':
        addSubBox(0, 0, 3.85, 3.85, 'ФОНТАН СКВЕРА');
        addSubBox(0, -5.4, 1.15, 0.42, 'СКАМЬЯ У ФОНТАНА');
        addSubBox(0, 5.4, 1.15, 0.42, 'СКАМЬЯ У ФОНТАНА');
        addSubBox(-6.4, 0, 1.32, 2.72, 'КЛУМБА У ФОНТАНА');
        addSubBox(6.4, 0, 1.32, 2.72, 'КЛУМБА У ФОНТАНА');
        break;
      case 'road_asphalt_works':
        addSubBox(-3.2, 0, 1.95, 2.95, 'АСФАЛЬТОУКЛАДЧИК');
        addSubBox(3.5, 2.2, 1.55, 2.2, 'ДОРОЖНЫЙ КАТОК');
        addSubBox(-1.5, 5.2, 3.8, 0.45, 'ОГРАЖДЕНИЕ ДОРОЖНЫХ РАБОТ');
        addSubBox(5.4, -4.5, 1.35, 1.15, 'СТОЛ СТРОИТЕЛЕЙ');
        addSubBox(0, 8.2, 0.65, 0.25, 'ДОРОЖНЫЙ ЗНАК');
        addSubBox(4.2, 6.2, 1.0, 0.25, 'ЗНАК ОБЪЕЗДА');
        break;
      case 'courtyard_chalk_hopscotch':
        addSubBox(-4.5, 0.4, 2.35, 3.65, 'ОГРАЖДЕННЫЙ САД ДВОРА');
        addSubBox(2.4, -2.9, 1.15, 0.42, 'СКАМЕЙКА ВО ДВОРЕ');
        addSubBox(0, -3.8, 1.15, 0.42, 'СКАМЕЙКА ВО ДВОРЕ');
        break;
      case 'grand_fountain_ensemble':
        addSubBox(0, 0, 4.1, 4.1, 'ЦЕНТРАЛЬНАЯ ЧАША ФОНТАНА');
        addSubBox(-5.6, -5.6, 1.5, 1.5, 'МАЛАЯ ЧАША ФОНТАНА');
        addSubBox(5.6, -5.6, 1.5, 1.5, 'МАЛАЯ ЧАША ФОНТАНА');
        addSubBox(-5.6, 5.6, 1.5, 1.5, 'МАЛАЯ ЧАША ФОНТАНА');
        addSubBox(5.6, 5.6, 1.5, 1.5, 'МАЛАЯ ЧАША ФОНТАНА');
        for (let b = 0; b < 6; b++) {
          const bAng = (b / 6) * Math.PI * 2 + Math.PI / 6;
          const blx = Math.cos(bAng) * 9.55;
          const blz = Math.sin(bAng) * 9.55;
          addSubBox(blx, blz, 1.15, 0.42, 'СКАМЬЯ У ФОНТАНА', Math.atan2(-blx, -blz));
        }
        for (let f = 0; f < 4; f++) {
          const fAng = (f / 4) * Math.PI * 2;
          const flx = Math.cos(fAng) * 6.45;
          const flz = Math.sin(fAng) * 6.45;
          addSubBox(flx, flz, 1.72, 1.02, 'КЛУМБА У ФОНТАНА', Math.atan2(-flx, -flz));
        }
        break;
      case 'residential_garages':
        addSubBox(0, -0.6, 7.2, 3.3, 'ГАРАЖНЫЙ КОМПЛЕКС ДВОРА');
        addSubBox(-8.5, 11.82, 6.9, 3.12, 'ЖИЛОЙ ДОМ С ПОДЪЕЗДОМ И ДОМОФОНОМ');
        addSubBox(-10.26, 6.5, 0.14, 1.94, 'ПЕРИЛА КРЫЛЬЦА ПОДЪЕЗДА');
        addSubBox(-6.74, 6.5, 0.14, 1.94, 'ПЕРИЛА КРЫЛЬЦА ПОДЪЕЗДА');
        addSubBox(-11.15, 5.8, 0.45, 1.15, 'СКАМЬЯ У ПОДЪЕЗДА');
        addSubBox(-11.2, 5.2, 0.38, 1.1, 'ВЕЛОСИПЕД КУРЬЕРА');
        addSubBox(17.5, 11.8, 7.2, 3.2, 'БИЗНЕС-ЦЕНТР РАБОТЫ');
        addSubBox(7.6, 2.2, 0.68, 0.68, 'МУСОРНЫЙ КОНТЕЙНЕР');
        addSubBox(8.8, 1.4, 1.6, 0.45, 'ДЕТСКИЕ КАЧЕЛИ ВО ДВОРЕ');
        addSubBox(6.2, 2.2, 0.48, 1.5, 'ДЕТСКАЯ ГОРКА');
        addSubBox(8.8, 3.8, 1.45, 1.45, 'ДЕТСКАЯ ПЕСОЧНИЦА');
        addSubBox(12.8, -0.4, 1.15, 1.15, 'ДЕТСКАЯ КАРУСЕЛЬ');
        addSubBox(12.6, 3.6, 0.42, 1.15, 'СКАМЬЯ У ПЛОЩАДКИ');
        addSubBox(-13.2, 4.8, 0.9, 1.35, 'СТОЛИК И СКАМЬИ ДЛЯ ДОМИНО');
        break;
      case 'street_musicians':
        addSubBox(-0.95, 0.1, 0.35, 0.35, 'СТУЛ УЛИЧНОГО МУЗЫКАНТА');
        addSubBox(0, 1.15, 0.68, 0.32, 'ФУТЛЯР ГИТАРЫ');
        addSubBox(-2.1, -0.85, 0.38, 0.34, 'КОНЦЕРТНАЯ КОЛОНКА');
        addSubBox(2.1, -0.85, 0.38, 0.34, 'КОНЦЕРТНАЯ КОЛОНКА');
        addSubBox(-2.2, 1.6, 1.15, 0.45, 'СКАМЬЯ В СКВЕРЕ У МУЗЫКАНТОВ', 0.4);
        addSubBox(2.2, 1.6, 1.15, 0.45, 'СКАМЬЯ В СКВЕРЕ У МУЗЫКАНТОВ', -0.4);
        addSubBox(-2.4, -1.8, 0.32, 0.32, 'ФОНАРЬ И ЭЛЕКТРОЩИТОК СЦЕНЫ');
        break;
    }
  }

  // Courtyard Esplanade Decorative Planter-Islands & Info Columns in the remaining grey-tile pockets
  if (safeIdx % 2 === 0) {
    cols.push(
      { lx: 0, lz: 27.5, halfW: 1.95, halfD: 1.95, rotY: 0, label: 'ЦВЕТОЧНЫЙ ОСТРОВОК СКВЕРА' },
      { lx: 76.0, lz: -27.0, halfW: 2.15, halfD: 1.35, rotY: Math.PI / 2, label: 'САДОВАЯ БЕСЕДКА-ПЕРГОЛА' },
      { lx: -27.0, lz: -76.0, halfW: 2.15, halfD: 1.35, rotY: 0, label: 'САДОВАЯ БЕСЕДКА-ПЕРГОЛА' }
    );
  } else {
    cols.push(
      { lx: 0, lz: -27.5, halfW: 1.95, halfD: 1.95, rotY: 0, label: 'ЦВЕТОЧНЫЙ ОСТРОВОК СКВЕРА' },
      { lx: -76.0, lz: 27.0, halfW: 2.15, halfD: 1.35, rotY: Math.PI / 2, label: 'САДОВАЯ БЕСЕДКА-ПЕРГОЛА' },
      { lx: 27.0, lz: 76.0, halfW: 2.15, halfD: 1.35, rotY: 0, label: 'САДОВАЯ БЕСЕДКА-ПЕРГОЛА' }
    );
  }

  // Static food trucks & kiosks on perimeter sidewalks
  if (safeIdx % 3 === 0) {
    cols.push(
      { lx: -83.5, lz: 18, halfW: 3.2, halfD: 1.3, rotY: -Math.PI / 2, label: 'ФУДТРАК' },
      { lx: -18, lz: -83.8, halfW: 1.9, halfD: 1.3, rotY: Math.PI, label: 'УЛИЧНЫЙ КИОСК' }
    );
  } else if (safeIdx % 3 === 1) {
    cols.push(
      { lx: 18, lz: 83.5, halfW: 3.2, halfD: 1.3, rotY: 0, label: 'ФУДТРАК' },
      { lx: 83.8, lz: -18, halfW: 1.9, halfD: 1.3, rotY: Math.PI / 2, label: 'УЛИЧНЫЙ КИОСК' }
    );
  } else {
    cols.push(
      { lx: -18, lz: -83.5, halfW: 3.2, halfD: 1.3, rotY: Math.PI, label: 'ФУДТРАК' },
      { lx: -83.8, lz: 18, halfW: 1.9, halfD: 1.3, rotY: -Math.PI / 2, label: 'УЛИЧНЫЙ КИОСК' }
    );
  }

  // Solid colliders for all perimeter & courtyard trees, trimmed hedges, flowerbeds, benches, and steel bollards!
  const addTreeOrHedgeCol = (tx: number, tz: number, rotHedge: number, treeLabel: string) => {
    if (isInsideBillboardClearance(tx, tz, 1.6)) {
      cols.push({ lx: tx, lz: tz, halfW: 1.7, halfD: 0.48, rotY: rotHedge, label: 'ЖИВАЯ ИЗГОРОДЬ' });
    } else {
      cols.push({ lx: tx, lz: tz, halfW: 0.48, halfD: 0.48, rotY: 0, label: treeLabel });
    }
  };
  const westTreeZsCol = [-76, -15.5, 15.5, 32, 76];
  const eastTreeZsCol = [-71, -32, -15.5, 15.5, 76];
  const northTreeXsCol = [-76, -32, -15.5, 15.5, 71];
  const southTreeXsCol = [-76, -15.5, 15.5, 32, 76];
  for (let i = 0; i < 5; i++) {
    addTreeOrHedgeCol(-87.5, westTreeZsCol[i], Math.PI / 2, 'СТВОЛ ДЕРЕВА');
    addTreeOrHedgeCol(87.5, eastTreeZsCol[i], Math.PI / 2, 'СТВОЛ ДЕРЕВА');
    addTreeOrHedgeCol(northTreeXsCol[i], -87.5, 0, 'СТВОЛ ДЕРЕВА');
    addTreeOrHedgeCol(southTreeXsCol[i], 87.5, 0, 'СТВОЛ ДЕРЕВА');
  }
  for (const pos of [-23, 23]) {
    cols.push(
      { lx: -87.5, lz: pos, halfW: 1.15, halfD: 2.6, rotY: 0, label: 'ГОРОДСКАЯ КЛУМБА' },
      { lx: 87.5, lz: pos, halfW: 1.15, halfD: 2.6, rotY: 0, label: 'ГОРОДСКАЯ КЛУМБА' },
      { lx: pos, lz: -87.5, halfW: 2.6, halfD: 1.15, rotY: 0, label: 'ГОРОДСКАЯ КЛУМБА' },
      { lx: pos, lz: 87.5, halfW: 2.6, halfD: 1.15, rotY: 0, label: 'ГОРОДСКАЯ КЛУМБА' }
    );
  }
  cols.push(
    { lx: -85.0, lz: 23, halfW: 1.0, halfD: 0.42, rotY: Math.PI / 2, label: 'ПАРКОВАЯ СКАМЬЯ' },
    { lx: 85.0, lz: -23, halfW: 1.0, halfD: 0.42, rotY: -Math.PI / 2, label: 'ПАРКОВАЯ СКАМЬЯ' }
  );
  for (const dPos of [-54, 54]) {
    for (const bOff of [-9.2, -11.4, 9.2, 11.4]) {
      cols.push(
        { lx: -89.5, lz: dPos + bOff, halfW: 0.16, halfD: 0.16, rotY: 0, label: 'ЗАЩИТНЫЙ СТОЛБИК' },
        { lx: 89.5, lz: dPos + bOff, halfW: 0.16, halfD: 0.16, rotY: 0, label: 'ЗАЩИТНЫЙ СТОЛБИК' },
        { lx: dPos + bOff, lz: -89.5, halfW: 0.16, halfD: 0.16, rotY: 0, label: 'ЗАЩИТНЫЙ СТОЛБИК' },
        { lx: dPos + bOff, lz: 89.5, halfW: 0.16, halfD: 0.16, rotY: 0, label: 'ЗАЩИТНЫЙ СТОЛБИК' }
      );
    }
  }
  for (const cx of [-86.5, 86.5]) {
    for (const cz of [-86.5, 86.5]) {
      if (cx > 0 && cz < 0) continue;
      cols.push(
        { lx: cx, lz: cz, halfW: 2.2, halfD: 2.2, rotY: Math.PI / 4, label: 'ГОРОДСКАЯ КЛУМБА' },
        { lx: cx + (cx > 0 ? 4.2 : -4.2), lz: cz, halfW: 0.16, halfD: 0.16, rotY: 0, label: 'ЗАЩИТНЫЙ СТОЛБИК' },
        { lx: cx, lz: cz + (cz > 0 ? 4.2 : -4.2), halfW: 0.16, halfD: 0.16, rotY: 0, label: 'ЗАЩИТНЫЙ СТОЛБИК' }
      );
    }
  }
  for (const sx of [-15.8, 15.8]) {
    for (const sz of [-15.8, 15.8]) {
      addTreeOrHedgeCol(sx, sz, Math.abs(sx) > Math.abs(sz) ? Math.PI / 2 : 0, 'ДЕРЕВО В СКВЕРЕ');
    }
  }
  for (const ep of [-68, -36, 36, 68]) {
    cols.push(
      { lx: -14.2, lz: ep, halfW: 0.44, halfD: 2.1, rotY: 0, label: 'ЖИВАЯ ИЗГОРОДЬ' },
      { lx: 14.2, lz: ep, halfW: 0.44, halfD: 2.1, rotY: 0, label: 'ЖИВАЯ ИЗГОРОДЬ' },
      { lx: ep, lz: -14.2, halfW: 2.1, halfD: 0.44, rotY: 0, label: 'ЖИВАЯ ИЗГОРОДЬ' },
      { lx: ep, lz: 14.2, halfW: 2.1, halfD: 0.44, rotY: 0, label: 'ЖИВАЯ ИЗГОРОДЬ' }
    );
  }

  TEMPLATE_COLLIDERS_CACHE[safeIdx] = cols;
  return cols;
}

export interface BlockTrashBinAnchor {
  key: string;
  worldX: number;
  worldZ: number;
}

const TEMPLATE_TRASH_BIN_CACHE: Array<Array<{ lx: number; lz: number }>> = [];

export function getBlockTrashBinLocalPositions(landIdx: number): ReadonlyArray<{ lx: number; lz: number }> {
  const safeIdx = ((landIdx % LANDSCAPE_TEMPLATE_COUNT) + LANDSCAPE_TEMPLATE_COUNT) % LANDSCAPE_TEMPLATE_COUNT;
  if (TEMPLATE_TRASH_BIN_CACHE[safeIdx]) {
    return TEMPLATE_TRASH_BIN_CACHE[safeIdx];
  }
  const bins: Array<{ lx: number; lz: number }> = [
    { lx: -85.0, lz: 20.8 },
    { lx: 85.0, lz: -20.8 },
  ];
  const specs = getTemplateActivitySpecs(safeIdx);
  for (let i = 0; i < specs.length; i++) {
    const s = specs[i];
    const cosR = Math.cos(s.rotY);
    const sinR = Math.sin(s.rotY);
    const pushLocal = (ox: number, oz: number) => {
      bins.push({
        lx: s.lx + ox * cosR + oz * sinR,
        lz: s.lz - ox * sinR + oz * cosR,
      });
    };
    if (s.kind === 'drink_vending_bank') {
      pushLocal(1.82, 0.15);
    } else if (s.kind === 'mobile_payment_terminal') {
      pushLocal(s.variant % 2 === 0 ? 0.92 : 0.62, 0.08);
    } else if (s.kind === 'courtyard_sweeper') {
      pushLocal(1.42, -1.28);
    } else if (s.kind === 'garbage_truck_scene') {
      pushLocal(-0.42, -2.15);
      pushLocal(-0.42, -1.12);
    } else if (s.kind === 'courtyard_chalk_hopscotch') {
      pushLocal(3.85, -2.9);
    } else if (s.kind === 'grand_fountain_ensemble') {
      for (let b = 0; b < 6; b += 2) {
        const bAng = s.rotY + (b / 6) * Math.PI * 2 + 0.28 + 0.18;
        bins.push({
          lx: s.lx + Math.cos(bAng) * 9.15,
          lz: s.lz + Math.sin(bAng) * 9.15,
        });
      }
    } else if (s.kind === 'residential_garages') {
      pushLocal(-6.05, 5.4);
    }
  }
  TEMPLATE_TRASH_BIN_CACHE[safeIdx] = bins;
  return bins;
}

export function getNearbyTrashBinAnchors(
  centerX: number,
  centerZ: number,
  maxDist = 230
): BlockTrashBinAnchor[] {
  const BLOCK_PITCH = 260;
  const centerBx = Math.floor(centerX / BLOCK_PITCH);
  const centerBz = Math.floor(centerZ / BLOCK_PITCH);
  const maxDistSq = maxDist * maxDist;
  const out: BlockTrashBinAnchor[] = [];
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;
      const bins = getBlockTrashBinLocalPositions(selectBlockLandscapeIndex(bx, bz));
      for (let i = 0; i < bins.length; i++) {
        const b = bins[i];
        const wx = blockCenterX + b.lx;
        const wz = blockCenterZ + b.lz;
        const ddx = wx - centerX;
        const ddz = wz - centerZ;
        if (ddx * ddx + ddz * ddz > maxDistSq) continue;
        out.push({ key: `urn:${bx}:${bz}:${i}`, worldX: wx, worldZ: wz });
      }
    }
  }
  return out;
}

export function getNearbyBlockActivityAnchors(
  playerX: number,
  playerZ: number,
  maxDist = 195
): BlockActivityAnchor[] {
  const BLOCK_PITCH = 260;
  const centerBx = Math.floor(playerX / BLOCK_PITCH);
  const centerBz = Math.floor(playerZ / BLOCK_PITCH);
  const maxDistSq = maxDist * maxDist;
  const out: BlockActivityAnchor[] = [];

  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;
      const landIdx = selectBlockLandscapeIndex(bx, bz);
      const specs = getTemplateActivitySpecs(landIdx);

      for (let i = 0; i < specs.length; i++) {
        const s = specs[i];
        if (s.kind === 'pergola_fountain') continue;
        const wx = blockCenterX + s.lx;
        const wz = blockCenterZ + s.lz;
        const ddx = wx - playerX;
        const ddz = wz - playerZ;
        if (ddx * ddx + ddz * ddz > maxDistSq) continue;

        out.push({
          key: `${bx},${bz},${i}`,
          kind: s.kind,
          worldX: wx,
          worldZ: wz,
          rotY: s.rotY,
          cosR: Math.cos(s.rotY),
          sinR: Math.sin(s.rotY),
          variant: s.variant + Math.abs(bx * 3 + bz * 5),
        });
      }
    }
  }

  out.sort((a, b) => {
    const da = (a.worldX - playerX) * (a.worldX - playerX) + (a.worldZ - playerZ) * (a.worldZ - playerZ);
    const db = (b.worldX - playerX) * (b.worldX - playerX) + (b.worldZ - playerZ) * (b.worldZ - playerZ);
    return da - db;
  });
  return out;
}

export interface ActivityBenchSeat {
  seatKey: string;
  worldX: number;
  worldZ: number;
  facingYaw: number;
  seatTopY: number;
}

export function getActivityAdjacentBenchSeats(anc: BlockActivityAnchor): ActivityBenchSeat[] {
  const localBenches: ReadonlyArray<[number, number, number]> =
    anc.kind === 'hotdog_stand'
      ? [
          [-3.15, 1.35, Math.PI / 2],
          [3.48, 1.35, -Math.PI / 2],
        ]
      : anc.kind === 'mobile_payment_terminal'
        ? [
            [-2.45, 0.95, Math.PI / 2],
            [2.45, 0.95, -Math.PI / 2],
          ]
        : [];

  const out: ActivityBenchSeat[] = [];
  for (let bIdx = 0; bIdx < localBenches.length; bIdx++) {
    const [blx, blz, bRotOff] = localBenches[bIdx];
    const bwx = anc.worldX + blx * anc.cosR + blz * anc.sinR;
    const bwz = anc.worldZ - blx * anc.sinR + blz * anc.cosR;
    const seatYaw = anc.rotY + bRotOff;
    const cosY = Math.cos(seatYaw);
    const sinY = Math.sin(seatYaw);
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const side = sIdx === 0 ? -0.44 : 0.44;
      out.push({
        seatKey: `${anc.key}:b${bIdx}:s${sIdx}`,
        worldX: bwx + side * cosY + sinY * 0.04,
        worldZ: bwz - side * sinY + cosY * 0.04,
        facingYaw: seatYaw,
        seatTopY: 0.5,
      });
    }
  }
  return out;
}

export interface SkateParkSurfaceQuery {
  inPark: boolean;
  elevation: number;
  launchImpulseY: number;
  isOnRamp: boolean;
  rampAngleRad: number;
}

export function querySkateParkSurface(worldX: number, worldZ: number, bikeSpeed = 0): SkateParkSurfaceQuery {
  const BLOCK_PITCH = 260;
  const centerBx = Math.floor(worldX / BLOCK_PITCH);
  const centerBz = Math.floor(worldZ / BLOCK_PITCH);

  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const bx = centerBx + dx;
      const bz = centerBz + dz;
      const blockCenterX = (bx + 0.5) * BLOCK_PITCH;
      const blockCenterZ = (bz + 0.5) * BLOCK_PITCH;
      const landIdx = selectBlockLandscapeIndex(bx, bz);
      const specs = getTemplateActivitySpecs(landIdx);

      for (let i = 0; i < specs.length; i++) {
        const s = specs[i];
        if (s.kind !== 'skate_bmx_park') continue;

        const anchorX = blockCenterX + s.lx;
        const anchorZ = blockCenterZ + s.lz;
        const dX = worldX - anchorX;
        const dZ = worldZ - anchorZ;
        if (dX * dX + dZ * dZ > 225) continue; // 15m radius quick reject

        const cosR = Math.cos(s.rotY);
        const sinR = Math.sin(s.rotY);
        // local coordinates relative to skate park center
        const lx = dX * cosR - dZ * sinR;
        const lz = dX * sinR + dZ * cosR;

        // Skate deck bounds: lx in [-10.7..+10.7], lz in [-6.6..+6.6]
        if (Math.abs(lx) > 10.7 || Math.abs(lz) > 6.6) continue;

        let elevation = 0.16; // base deck on sidewalk
        let launchImpulseY = 0;
        let isOnRamp = false;
        let rampAngleRad = 0;

        // 1. Quarter-pipe ramps (left side lx in [-9.95..-6.8], right side lx in [+6.8..+9.95], lz in [-4.9..4.9])
        if (Math.abs(lz) <= 4.9 && Math.abs(lx) >= 6.8 && Math.abs(lx) <= 9.95) {
          isOnRamp = true;
          const absLx = Math.abs(lx);
          if (absLx <= 8.65) {
            // curved transition face
            const t = (absLx - 6.8) / (8.65 - 6.8);
            elevation = 0.16 + (t * t) * 1.48;
            rampAngleRad = Math.atan2(1.48 * 2 * t, 1.85) * (lx > 0 ? -1 : 1);
            if (t > 0.65 && Math.abs(bikeSpeed) > 12) {
              launchImpulseY = Math.min(8.8, 3.4 + Math.abs(bikeSpeed) * 0.14);
            }
          } else {
            // top deck platform at 1.64m
            elevation = 1.64;
            if (Math.abs(bikeSpeed) > 20) {
              launchImpulseY = 4.5;
            }
          }
        }
        // 2. Central Funbox / Pyramid Launch Ramp at lx in [-3.4..+3.4], lz in [-3.6..0.0]
        else if (lz >= -3.6 && lz <= 0.0 && Math.abs(lx) <= 3.4) {
          isOnRamp = true;
          const absLx = Math.abs(lx);
          if (absLx <= 1.3) {
            // tabletop
            elevation = 0.96;
            if (Math.abs(bikeSpeed) > 15) {
              launchImpulseY = Math.min(7.5, 3.2 + Math.abs(bikeSpeed) * 0.12);
            }
          } else {
            // ramp incline
            const ft = (3.4 - absLx) / (3.4 - 1.3);
            elevation = 0.16 + ft * 0.8;
            rampAngleRad = Math.atan2(0.8, 2.1) * (lx > 0 ? -1 : 1);
            if (ft > 0.4 && Math.abs(bikeSpeed) > 14) {
              launchImpulseY = Math.min(7.8, 3.0 + Math.abs(bikeSpeed) * 0.13);
            }
          }
        }

        return {
          inPark: true,
          elevation,
          launchImpulseY,
          isOnRamp,
          rampAngleRad,
        };
      }
    }
  }

  return {
    inPark: false,
    elevation: 0,
    launchImpulseY: 0,
    isOnRamp: false,
    rampAngleRad: 0,
  };
}

function appendTreePit(sParts: THREE.BufferGeometry[], x: number, z: number, pitScale = 1.0) {
  // Granite sidewalk tree pit frame + cast-iron protective grate + rich dark soil square
  const w = 2.15 * pitScale;
  sParts.push(partBox(x, 0.08, z, w, 0.16, w, '#475569'));
  sParts.push(partBox(x, 0.135, z, w * 0.8, 0.09, w * 0.8, '#261a13'));
  sParts.push(partCyl(x, 0.185, z, 0.48 * pitScale, 0.56 * pitScale, 0.04, 6, '#334155'));
}

export function appendTree3D(
  sParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  species: TreeSpecies,
  scale: number,
  rng: () => number,
  withPit = true
) {
  if (withPit) appendTreePit(sParts, x, z, Math.min(1.18, Math.max(0.86, scale)));
  const yawOffset = rng() * Math.PI * 2;
  const crownAspectY = 0.92 + rng() * 0.18;

  switch (species) {
    case 'oak': {
      const h = 5.4 * scale;
      for (let r = 0; r < 4; r++) {
        const ra = yawOffset + (r / 4) * Math.PI * 2;
        sParts.push(
          partCyl(
            x + Math.cos(ra) * 0.34 * scale,
            0.32 * scale,
            z + Math.sin(ra) * 0.34 * scale,
            0.12 * scale,
            0.26 * scale,
            0.78 * scale,
            6,
            '#362216',
            Math.sin(ra) * 0.52,
            -Math.cos(ra) * 0.52
          )
        );
      }
      sParts.push(partCyl(x, h * 0.26, z, 0.38 * scale, 0.54 * scale, h * 0.52, 8, '#3b2618'));
      sParts.push(partCyl(x, h * 0.56, z, 0.28 * scale, 0.39 * scale, h * 0.36, 8, '#442c1d'));

      for (let b = 0; b < 5; b++) {
        const ang = yawOffset + (b / 5) * Math.PI * 2 + (b % 2) * 0.18;
        const bx = x + Math.cos(ang) * 0.88 * scale;
        const bz = z + Math.sin(ang) * 0.88 * scale;
        sParts.push(
          partCyl(
            bx,
            h * 0.78,
            bz,
            0.12 * scale,
            0.21 * scale,
            2.15 * scale,
            6,
            '#422b1c',
            Math.sin(ang) * 0.68,
            -Math.cos(ang) * 0.68
          )
        );
      }

      const oakShades = ['#14532d', '#166534', '#1b6b3a', '#114224', '#1f7a44', '#185c32'];
      const domes: Array<[number, number, number, number, number]> = [
        [0, h * 1.14, 0, 2.85, 1.9],
        [-1.85, h * 0.96, 0.95, 2.05, 1.42],
        [1.92, h * 0.98, -0.88, 2.08, 1.45],
        [0.98, h * 0.94, 1.72, 1.95, 1.38],
        [-1.08, h * 0.98, -1.68, 1.98, 1.4],
        [0.05, h * 1.44, 0.04, 2.0, 1.42],
        [0.04, h * 1.62, 0.02, 1.55, 1.12],
      ];
      for (let i = 0; i < domes.length; i++) {
        const [ox, py, oz, rxz, ry] = domes[i];
        const rx = ox * Math.cos(yawOffset) - oz * Math.sin(yawOffset);
        const rz = ox * Math.sin(yawOffset) + oz * Math.cos(yawOffset);
        sParts.push(
          partCrownSphere(
            x + rx * scale,
            py * crownAspectY,
            z + rz * scale,
            rxz * scale,
            ry * scale * crownAspectY,
            rxz * scale,
            oakShades[i % oakShades.length]
          )
        );
      }
      break;
    }

    case 'maple': {
      const h = 4.85 * scale;
      sParts.push(partCyl(x, 0.42 * scale, z, 0.3 * scale, 0.45 * scale, 0.84 * scale, 7, '#433226'));
      sParts.push(partCyl(x, h * 0.45, z, 0.21 * scale, 0.31 * scale, h * 0.82, 7, '#523d2e'));

      for (let b = 0; b < 4; b++) {
        const ang = yawOffset + (b / 4) * Math.PI * 2 + 0.35;
        const bx = x + Math.cos(ang) * 0.66 * scale;
        const bz = z + Math.sin(ang) * 0.66 * scale;
        sParts.push(
          partCyl(
            bx,
            h * 0.8,
            bz,
            0.09 * scale,
            0.16 * scale,
            1.78 * scale,
            6,
            '#4d392b',
            Math.sin(ang) * 0.54,
            -Math.cos(ang) * 0.54
          )
        );
      }

      const warmTip = rng() < 0.38;
      const mapleShades = warmTip
        ? ['#1e7a3f', '#27924d', '#186333', '#4d7c0f', '#349e5a', '#65a30d']
        : ['#1b6b3a', '#248248', '#15542e', '#2f9656', '#217541', '#38a169'];
      const puffs: Array<[number, number, number, number, number]> = [
        [0, h * 1.16, 0, 2.55, 1.96],
        [-1.38, h * 0.98, 0.85, 1.85, 1.48],
        [1.42, h * 1.0, -0.82, 1.88, 1.5],
        [0.85, h * 0.97, 1.28, 1.78, 1.42],
        [-0.95, h * 1.02, -1.22, 1.8, 1.44],
        [0.02, h * 1.42, 0.04, 1.88, 1.4],
        [0.02, h * 1.62, 0.02, 1.48, 1.18],
      ];
      for (let i = 0; i < puffs.length; i++) {
        const [ox, py, oz, rxz, ry] = puffs[i];
        const rx = ox * Math.cos(yawOffset) - oz * Math.sin(yawOffset);
        const rz = ox * Math.sin(yawOffset) + oz * Math.cos(yawOffset);
        sParts.push(
          partCrownSphere(
            x + rx * scale,
            py * crownAspectY,
            z + rz * scale,
            rxz * scale,
            ry * scale * crownAspectY,
            rxz * scale,
            mapleShades[i % mapleShades.length]
          )
        );
      }
      break;
    }

    case 'birch': {
      const h = 6.2 * scale;
      const twinStem = rng() < 0.38;
      const stems = twinStem
        ? [
            { leanX: -0.09, leanZ: 0.05, sc: 1.0, offX: -0.14 * scale, offZ: 0.06 * scale },
            { leanX: 0.11, leanZ: -0.07, sc: 0.84, offX: 0.18 * scale, offZ: -0.08 * scale },
          ]
        : [{ leanX: (rng() - 0.5) * 0.09, leanZ: (rng() - 0.5) * 0.09, sc: 1.0, offX: 0, offZ: 0 }];

      const birchGreens = ['#22c55e', '#4ade80', '#16a34a', '#86efac', '#15803d'];

      for (let sIdx = 0; sIdx < stems.length; sIdx++) {
        const st = stems[sIdx];
        const sh = h * st.sc;
        const sx = x + st.offX;
        const sz = z + st.offZ;

        sParts.push(
          partCyl(sx, 0.42 * scale * st.sc, sz, 0.2 * scale * st.sc, 0.28 * scale * st.sc, 0.84 * scale * st.sc, 7, '#1e293b')
        );
        const midX = sx - st.leanZ * sh * 0.45;
        const midZ = sz + st.leanX * sh * 0.45;
        sParts.push(
          partCyl(
            midX,
            sh * 0.48,
            midZ,
            0.105 * scale * st.sc,
            0.195 * scale * st.sc,
            sh * 0.84,
            7,
            '#f1f5f9',
            st.leanX,
            st.leanZ
          )
        );
        for (let band = 0; band < 5; band++) {
          const bf = 0.22 + band * 0.135;
          const bx = sx - st.leanZ * sh * bf;
          const bz = sz + st.leanX * sh * bf;
          const br = (0.19 - band * 0.016) * scale * st.sc;
          sParts.push(partCyl(bx, sh * bf, bz, br, br * 1.02, 0.09 * scale, 7, '#1e293b', st.leanX, st.leanZ));
        }

        const topX = sx - st.leanZ * sh * 0.82;
        const topZ = sz + st.leanX * sh * 0.82;

        for (let b = 0; b < 4; b++) {
          const ang = yawOffset + sIdx * 0.9 + (b / 4) * Math.PI * 2;
          sParts.push(
            partCyl(
              topX + Math.cos(ang) * 0.52 * scale * st.sc,
              sh * 0.8,
              topZ + Math.sin(ang) * 0.52 * scale * st.sc,
              0.045 * scale,
              0.08 * scale,
              1.45 * scale * st.sc,
              5,
              '#cbd5e1',
              Math.sin(ang) * 0.48,
              -Math.cos(ang) * 0.48
            )
          );
        }

        const birchClouds: Array<[number, number, number, number, number]> = [
          [0, sh * 1.02, 0, 1.68, 1.75],
          [-1.08, sh * 0.82, 0.58, 1.26, 1.48],
          [1.1, sh * 0.85, -0.55, 1.28, 1.5],
          [0.48, sh * 0.78, 1.05, 1.2, 1.42],
          [-0.55, sh * 0.8, -1.0, 1.22, 1.44],
          [0, sh * 1.34, 0, 1.22, 1.28],
        ];
        for (let c = 0; c < birchClouds.length; c++) {
          const [ox, cy, oz, rxz, ry] = birchClouds[c];
          sParts.push(
            partCrownSphere(
              topX + ox * scale * st.sc,
              cy,
              topZ + oz * scale * st.sc,
              rxz * scale * st.sc,
              ry * scale * st.sc,
              rxz * scale * st.sc,
              birchGreens[(c + sIdx) % birchGreens.length]
            )
          );
        }
      }
      break;
    }

    case 'poplar': {
      const h = 10.2 * scale * crownAspectY;
      sParts.push(partCyl(x, 0.55 * scale, z, 0.28 * scale, 0.42 * scale, 1.1 * scale, 7, '#3f463e'));
      sParts.push(partCyl(x, h * 0.36, z, 0.16 * scale, 0.29 * scale, h * 0.68, 7, '#4b5548'));

      for (let b = 0; b < 4; b++) {
        const ang = yawOffset + (b / 4) * Math.PI * 2;
        sParts.push(
          partCyl(
            x + Math.cos(ang) * 0.32 * scale,
            h * 0.34 + b * 0.65 * scale,
            z + Math.sin(ang) * 0.32 * scale,
            0.05 * scale,
            0.09 * scale,
            1.5 * scale,
            5,
            '#475244',
            Math.sin(ang) * 0.28,
            -Math.cos(ang) * 0.28
          )
        );
      }

      const poplarCols = ['#14532d', '#166534', '#1e7a3f', '#1b6b3a', '#228b46', '#15803d', '#2da157'];
      const candleTiers: Array<[number, number, number]> = [
        [0.28, 1.38, 1.45],
        [0.41, 1.56, 1.65],
        [0.54, 1.52, 1.62],
        [0.67, 1.36, 1.52],
        [0.78, 1.12, 1.35],
        [0.88, 0.82, 1.15],
        [0.96, 0.48, 0.88],
      ];
      for (let t = 0; t < candleTiers.length; t++) {
        const [yf, rxz, ry] = candleTiers[t];
        const jx = Math.cos(yawOffset + t * 1.7) * 0.14 * scale;
        const jz = Math.sin(yawOffset + t * 1.7) * 0.14 * scale;
        sParts.push(
          partCrownSphere(
            x + jx,
            h * yf,
            z + jz,
            rxz * scale,
            ry * scale,
            rxz * scale,
            poplarCols[t % poplarCols.length]
          )
        );
      }
      break;
    }

    case 'spruce':
    default: {
      const h = 8.4 * scale * crownAspectY;
      sParts.push(partCyl(x, 0.95 * scale, z, 0.24 * scale, 0.39 * scale, 1.9 * scale, 7, '#452715'));
      const boughs: Array<[number, number, number, number, string]> = [
        [0.24, 0.82, 2.58, 0.24, '#0b2e23'],
        [0.37, 0.68, 2.24, 0.24, '#0f3d2e'],
        [0.5, 0.56, 1.9, 0.23, '#134e3a'],
        [0.62, 0.44, 1.56, 0.22, '#176148'],
        [0.74, 0.31, 1.22, 0.21, '#1c7255'],
        [0.85, 0.18, 0.88, 0.19, '#228262'],
        [0.95, 0.03, 0.54, 0.18, '#299470'],
      ];
      for (let tierIdx = 0; tierIdx < boughs.length; tierIdx++) {
        const [cyF, rT, rB, hF, col] = boughs[tierIdx];
        sParts.push(partCyl(x, h * cyF, z, rT * scale, rB * scale, h * hF, 9, col, 0, 0, yawOffset + tierIdx * 0.35));
        if (tierIdx < 3) {
          for (let lobe = 0; lobe < 3; lobe++) {
            const la = yawOffset + tierIdx * 0.42 + (lobe / 3) * Math.PI * 2;
            const lr = (rB - 0.35) * scale;
            sParts.push(
              partCrownSphere(
                x + Math.cos(la) * lr,
                h * (cyF - hF * 0.36),
                z + Math.sin(la) * lr,
                0.68 * scale,
                0.34 * scale,
                0.68 * scale,
                col
              )
            );
          }
        }
      }
      break;
    }
  }
}

const FLOWER_COLORS = ['#f43f5e', '#facc15', '#c084fc', '#fb923c', '#f8fafc', '#38bdf8', '#fb7185'];

function appendTrimmedHedge(
  sParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  len: number,
  wid: number,
  rotY: number
) {
  sParts.push(partBox(x, 0.12, z, len + 0.24, 0.24, wid + 0.24, '#475569', rotY));
  sParts.push(partBox(x, 0.56, z, len, 0.72, wid, '#166534', rotY));
  sParts.push(partBox(x, 0.94, z, len - 0.18, 0.14, wid - 0.18, '#228b46', rotY));
}

function appendMultiTierFlowerbed(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  len: number,
  wid: number,
  rotY: number,
  rng: () => number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);

  sParts.push(partBox(x, 0.24, z, len, 0.48, wid, '#4b5563', rotY));
  sParts.push(partBox(x, 0.51, z, len + 0.22, 0.09, wid + 0.22, '#64748b', rotY));
  sParts.push(partBox(x, 0.56, z, len - 0.32, 0.08, wid - 0.32, '#2b1d14', rotY));

  const t2Len = Math.max(1.8, len * 0.58);
  const t2Wid = Math.max(1.1, wid * 0.56);
  sParts.push(partBox(x, 0.74, z, t2Len, 0.34, t2Wid, '#52526b', rotY));
  sParts.push(partBox(x, 0.93, z, t2Len - 0.24, 0.12, t2Wid - 0.24, '#1b6b3a', rotY));

  const colA = FLOWER_COLORS[Math.floor(rng() * FLOWER_COLORS.length)];
  const colB = FLOWER_COLORS[(Math.floor(rng() * FLOWER_COLORS.length) + 2) % FLOWER_COLORS.length];
  const colC = FLOWER_COLORS[(Math.floor(rng() * FLOWER_COLORS.length) + 4) % FLOWER_COLORS.length];

  const outerCount = Math.max(3, Math.floor(len / 1.45));
  for (let i = 0; i < outerCount; i++) {
    const u = ((i + 0.5) / outerCount - 0.5) * (len - 0.85);
    for (const side of [-1, 1]) {
      const v = side * (wid * 0.34);
      const wx = x + u * cosR + v * sinR;
      const wz = z - u * sinR + v * cosR;
      sParts.push(partFlowerPuff(wx, 0.72, wz, 0.48, 0.32, 0.48, '#1e7a3f'));
      sParts.push(
        partFlowerPuff(wx, 0.9, wz, 0.35, 0.26, 0.35, (i + (side > 0 ? 1 : 0)) % 2 === 0 ? colA : colB)
      );
    }
  }

  const innerCount = Math.max(2, Math.floor(t2Len / 1.45));
  for (let i = 0; i < innerCount; i++) {
    const u = innerCount === 1 ? 0 : ((i + 0.5) / innerCount - 0.5) * (t2Len - 0.75);
    const wx = x + u * cosR;
    const wz = z - u * sinR;
    sParts.push(partFlowerPuff(wx, 1.14, wz, 0.56, 0.42, 0.56, '#15803d'));
    sParts.push(partFlowerPuff(wx, 1.4, wz, 0.42, 0.32, 0.42, i % 2 === 0 ? colC : colA));
  }

  const warmGlow = new THREE.Color('#f0d498').multiplyScalar(1.04);
  for (const sgn of [-1, 1]) {
    const bx = x + sgn * (len * 0.5 + 0.52) * cosR;
    const bz = z - sgn * (len * 0.5 + 0.52) * sinR;
    sParts.push(partCyl(bx, 0.46, bz, 0.09, 0.12, 0.92, 6, '#334155'));
    lParts.push(partCyl(bx, 0.84, bz, 0.11, 0.11, 0.22, 6, warmGlow));
  }
}

function appendOutdoorCafePatio(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number,
  umbrellaHex: string
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toWorld = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Warm timber patio deck + low planter border along street edge
  sParts.push(partBox(x, 0.08, z, 9.6, 0.14, 3.6, '#452715', rotY));
  const [plX, plZ] = toWorld(0, -1.68);
  sParts.push(partBox(plX, 0.34, plZ, 9.2, 0.42, 0.24, '#334155', rotY));
  sParts.push(partBox(plX, 0.62, plZ, 8.9, 0.24, 0.2, '#15803d', rotY));

  for (const lx of [-3.1, 0, 3.1]) {
    const [tx, tz] = toWorld(lx, 0);
    sParts.push(partCyl(tx, 0.42, tz, 0.07, 0.22, 0.82, 6, '#1e293b'));
    sParts.push(partCyl(tx, 0.84, tz, 0.66, 0.66, 0.07, 10, '#f1f5f9'));
    sParts.push(partCyl(tx, 1.65, tz, 0.045, 0.045, 2.5, 6, '#475569'));
    sParts.push(partCyl(tx, 2.68, tz, 0.12, 1.48, 0.56, 8, umbrellaHex));

    lParts.push(
      partCyl(tx, 0.96, tz, 0.06, 0.075, 0.16, 6, new THREE.Color('#f0d29c').multiplyScalar(1.04))
    );

    // 3D Картошка фри (красная коробочка + золотистые дольки картофеля фри) на каждом столике летнего кафе!
    const [frX, frZ] = toWorld(lx - 0.26, 0.18);
    sParts.push(partBox(frX, 0.94, frZ, 0.15, 0.14, 0.1, '#dc2626', rotY + 0.2));
    for (let f = -2; f <= 2; f++) {
      const [stX, stZ] = toWorld(lx - 0.26 + f * 0.024, 0.18);
      sParts.push(
        partBox(
          stX,
          1.03 + (Math.abs(f) % 2) * 0.02,
          stZ,
          0.02,
          0.1,
          0.02,
          '#facc15',
          rotY + 0.15
        )
      );
    }

    // 3D Стакан холодного лимонада-колы со льдом и красно-белой трубочкой!
    const [clX, clZ] = toWorld(lx + 0.26, 0.2);
    sParts.push(partCyl(clX, 0.97, clZ, 0.064, 0.048, 0.19, 7, '#24110b'));
    sParts.push(partCyl(clX, 1.07, clZ, 0.068, 0.066, 0.024, 7, '#f8fafc'));
    sParts.push(partCyl(clX + 0.015 * cosR, 1.13, clZ - 0.015 * sinR, 0.011, 0.011, 0.14, 5, '#ef4444', 0.22));

    // 3D Чашка ароматного кофе на блюдце!
    const [cfX, cfZ] = toWorld(lx - 0.18, -0.24);
    sParts.push(partCyl(cfX, 0.89, cfZ, 0.085, 0.075, 0.018, 7, '#f8fafc'));
    sParts.push(partCyl(cfX, 0.935, cfZ, 0.052, 0.042, 0.085, 7, '#d97706'));

    for (const sgn of [-1, 1]) {
      const [chX, chZ] = toWorld(lx + sgn * 0.84, 0);
      sParts.push(partBox(chX, 0.46, chZ, 0.44, 0.08, 0.44, '#78350f', rotY));
      sParts.push(
        partBox(
          chX + sgn * 0.18 * cosR,
          0.72,
          chZ - sgn * 0.18 * sinR,
          0.08,
          0.48,
          0.44,
          '#78350f',
          rotY
        )
      );
    }

    // Extra front bistro chair on center table (lz = +0.86) for arriving/departing café guests!
    if (lx === 0) {
      const [fChX, fChZ] = toWorld(0, 0.88);
      sParts.push(partBox(fChX, 0.46, fChZ, 0.44, 0.08, 0.44, '#78350f', rotY));
      sParts.push(
        partBox(fChX + 0.18 * sinR, 0.72, fChZ + 0.18 * cosR, 0.44, 0.48, 0.08, '#78350f', rotY)
      );
    }
  }

  const warmFestoon = new THREE.Color('#f2d698').multiplyScalar(1.05);
  for (let b = -4; b <= 4; b++) {
    const [bx, bz] = toWorld(b * 1.05, 1.55);
    lParts.push(partCrownSphere(bx, 2.88 - (b % 2) * 0.06, bz, 0.09, 0.09, 0.09, warmFestoon));
  }
}

function appendParkBench(
  sParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  sParts.push(partBox(x, 0.44, z, 2.2, 0.12, 0.62, '#92400e', rotY));
  const backX = x - Math.sin(rotY) * 0.26;
  const backZ = z - Math.cos(rotY) * 0.26;
  sParts.push(partBox(backX, 0.78, backZ, 2.2, 0.48, 0.1, '#78350f', rotY));
  const legOff = 0.88;
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  for (const sgn of [-1, 1]) {
    sParts.push(
      partBox(
        x + sgn * legOff * cosR,
        0.22,
        z - sgn * legOff * sinR,
        0.12,
        0.44,
        0.58,
        '#1e293b',
        rotY
      )
    );
  }
}

function appendSidewalkBollard(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number
) {
  sParts.push(partCyl(x, 0.06, z, 0.19, 0.22, 0.12, 8, '#334155'));
  sParts.push(partCyl(x, 0.48, z, 0.11, 0.125, 0.84, 8, '#94a3b8'));
  sParts.push(partCrownSphere(x, 0.91, z, 0.11, 0.07, 0.11, '#cbd5e1'));
  lParts.push(
    partCyl(x, 0.76, z, 0.116, 0.116, 0.08, 8, new THREE.Color('#f5b824').multiplyScalar(1.06))
  );
}

// Sidewalk & courtyard trash bins are now spawned as dynamic knockable urns in urbanLife.ts

function appendDrivewayApron(
  sParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  sParts.push(partBox(x, 0.014, z, 15.6, 0.028, 15.0, '#1c1f2e', rotY));
  for (const sgn of [-1, 1]) {
    const lx = x + sgn * 7.55 * cosR;
    const lz = z - sgn * 7.55 * sinR;
    sParts.push(partBox(lx, 0.022, lz, 0.22, 0.03, 14.4, '#cbd5e1', rotY));
  }
}

/* ============================================================================
   3. HIGH-DETAIL SPORTS COURTS, CALISTHENICS GYM, SKATE/BMX PARK,
      KIDS SANDBOX PLAYGROUND, HOT-DOG STANDS & DRINK VENDING MACHINES!
   ============================================================================ */

/**
 * 1. Закрытая мини-футбольная коробка в высоком сетчатом ограждении (22m x 13.6m)
 *    с изумрудным газоном, разметкой, двумя воротами и 4 мачтами прожекторов!
 */
function appendEnclosedFootballCage(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Curb base + striped two-tone emerald turf
  sParts.push(partBox(x, 0.06, z, 22.4, 0.12, 13.9, '#334155', rotY));
  for (let st = -4; st <= 4; st++) {
    const [sx, sz] = toW(st * 2.38, 0);
    sParts.push(
      partBox(sx, 0.13, sz, 2.36, 0.03, 13.4, st % 2 === 0 ? '#15803d' : '#166534', rotY)
    );
  }

  // Crisp white touchlines, halfway line, center spot & penalty boxes
  const lineY = 0.152;
  const [tl1x, tl1z] = toW(0, -6.2);
  const [tl2x, tl2z] = toW(0, 6.2);
  const [gl1x, gl1z] = toW(-10.2, 0);
  const [gl2x, gl2z] = toW(10.2, 0);
  sParts.push(partBox(tl1x, lineY, tl1z, 20.5, 0.015, 0.12, '#f8fafc', rotY));
  sParts.push(partBox(tl2x, lineY, tl2z, 20.5, 0.015, 0.12, '#f8fafc', rotY));
  sParts.push(partBox(gl1x, lineY, gl1z, 0.12, 0.015, 12.5, '#f8fafc', rotY));
  sParts.push(partBox(gl2x, lineY, gl2z, 0.12, 0.015, 12.5, '#f8fafc', rotY));
  sParts.push(partBox(x, lineY, z, 0.12, 0.015, 12.5, '#f8fafc', rotY));
  sParts.push(partCyl(x, lineY, z, 2.1, 2.1, 0.014, 16, '#f8fafc'));
  sParts.push(partCyl(x, lineY + 0.004, z, 1.96, 1.96, 0.015, 16, '#15803d'));

  // 2 3D Football Goals (lx = ±10.2m, width 3.2m, height 2.05m)
  for (const side of [-1, 1]) {
    const gx = side * 10.15;
    for (const pz of [-1.6, 1.6]) {
      const [px, pzz] = toW(gx, pz);
      sParts.push(partCyl(px, 1.15, pzz, 0.06, 0.06, 2.05, 8, '#f8fafc'));
      const [bx, bzz] = toW(gx + side * 0.72, pz);
      sParts.push(partCyl(bx, 1.05, bzz, 0.04, 0.04, 1.85, 6, '#cbd5e1'));
    }
    const [cbx, cbz] = toW(gx, 0);
    sParts.push(partBox(cbx, 2.15, cbz, 0.12, 0.12, 3.32, '#f8fafc', rotY));
    const [nbx, nbz] = toW(gx + side * 0.72, 0);
    sParts.push(partBox(nbx, 1.96, nbz, 0.08, 0.08, 3.24, '#cbd5e1', rotY));
    sParts.push(partBox(nbx, 0.2, nbz, 0.08, 0.08, 3.24, '#cbd5e1', rotY));
  }

  // High 3.5m Enclosed Perimeter Steel-Mesh Cage (kick-boards + posts + horizontal & vertical mesh bars)
  const halfL = 11.05;
  const halfW = 6.8;
  // Long sides
  for (const sz of [-halfW, halfW]) {
    const [wx, wz] = toW(0, sz);
    sParts.push(partBox(wx, 0.42, wz, halfL * 2, 0.56, 0.09, '#14532d', rotY)); // kickboard
    sParts.push(partBox(wx, 1.95, wz, halfL * 2, 0.07, 0.07, '#1e293b', rotY)); // mid rail
    sParts.push(partBox(wx, 3.52, wz, halfL * 2, 0.09, 0.09, '#0f172a', rotY)); // top rail
    for (let u = -10.5; u <= 10.5; u += 2.625) {
      const [px, pz] = toW(u, sz);
      sParts.push(partCyl(px, 1.82, pz, 0.055, 0.06, 3.5, 6, '#1e293b'));
    }
    for (let u = -9.8; u <= 9.8; u += 1.4) {
      const [mx, mz] = toW(u, sz);
      sParts.push(partCyl(mx, 2.08, mz, 0.018, 0.018, 2.8, 4, '#475569'));
    }
  }
  // Short ends
  for (const sx of [-halfL, halfL]) {
    const [wx, wz] = toW(sx, 0);
    sParts.push(partBox(wx, 0.42, wz, 0.09, 0.56, halfW * 2, '#14532d', rotY));
    sParts.push(partBox(wx, 1.95, wz, 0.07, 0.07, halfW * 2, '#1e293b', rotY));
    sParts.push(partBox(wx, 3.52, wz, 0.09, 0.09, halfW * 2, '#0f172a', rotY));
    for (let v = -6.8; v <= 6.8; v += 2.26) {
      const [px, pz] = toW(sx, v);
      sParts.push(partCyl(px, 1.82, pz, 0.055, 0.06, 3.5, 6, '#1e293b'));
    }
  }

  // 4 Corner Stadium LED Floodlights illuminating the enclosed pitch!
  const floodGlow = new THREE.Color('#dbe8f5').multiplyScalar(1.08);
  for (const cx of [-halfL, halfL]) {
    for (const cz of [-halfW, halfW]) {
      const [fx, fz] = toW(cx, cz);
      sParts.push(partCyl(fx, 2.85, fz, 0.07, 0.1, 5.5, 6, '#334155'));
      lParts.push(partBox(fx, 5.55, fz, 0.65, 0.28, 0.42, floodGlow, rotY));
    }
  }
}

/**
 * 2. Стритбольная / баскетбольная площадка (21m x 12.8m) с двухцветным покрытием,
 *    стойками, прозрачными щитами, оранжевыми кольцами и скамейками!
 */
function appendBasketballCourt(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Cobalt outer apron + terracotta inner court + white markings & painted keys
  sParts.push(partBox(x, 0.06, z, 21.2, 0.12, 12.9, '#1e3a8a', rotY));
  sParts.push(partBox(x, 0.13, z, 19.2, 0.03, 11.2, '#c2410c', rotY));
  sParts.push(partBox(x, 0.15, z, 0.12, 0.015, 11.2, '#f8fafc', rotY));
  sParts.push(partCyl(x, 0.152, z, 1.85, 1.85, 0.015, 16, '#1d4ed8'));

  for (const side of [-1, 1]) {
    const [kx, kz] = toW(side * 7.4, 0);
    sParts.push(partBox(kx, 0.148, kz, 4.2, 0.016, 3.2, '#1d4ed8', rotY));

    // Heavy gooseneck stanchion + acrylic/white-framed backboard + orange hoop rim at y = 3.05m
    const [px, pz] = toW(side * 9.85, 0);
    sParts.push(partCyl(px, 1.75, pz, 0.11, 0.14, 3.3, 8, '#0f172a'));
    const [armX, armZ] = toW(side * 9.25, 0);
    sParts.push(partBox(armX, 3.25, armZ, 1.25, 0.14, 0.14, '#0f172a', rotY));

    const [bbX, bbZ] = toW(side * 8.65, 0);
    sParts.push(partBox(bbX, 3.32, bbZ, 0.08, 1.12, 1.82, '#e2e8f0', rotY));
    sParts.push(partBox(bbX - side * 0.045, 3.18, bbZ, 0.02, 0.45, 0.58, '#ef4444', rotY));

    const [rimX, rimZ] = toW(side * 8.28, 0);
    sParts.push(partCyl(rimX, 3.05, rimZ, 0.26, 0.26, 0.05, 12, '#ea580c'));
    sParts.push(partCyl(rimX, 2.86, rimZ, 0.24, 0.18, 0.34, 10, '#f8fafc'));
  }

  // Low side spectator barriers + player benches + 2 tall court floodlights
  for (const sz of [-6.5, 6.5]) {
    const [bx, bz] = toW(0, sz);
    sParts.push(partBox(bx, 0.55, bz, 17.5, 0.08, 0.08, '#334155', rotY));
    for (const ux of [-8, -4, 0, 4, 8]) {
      const [uxW, uzW] = toW(ux, sz);
      sParts.push(partCyl(uxW, 0.32, uzW, 0.045, 0.045, 0.64, 6, '#334155'));
    }
  }
  const [bn1x, bn1z] = toW(-4.2, 5.85);
  const [bn2x, bn2z] = toW(4.2, 5.85);
  appendParkBench(sParts, bn1x, bn1z, rotY + Math.PI);
  appendParkBench(sParts, bn2x, bn2z, rotY + Math.PI);

  const courtLight = new THREE.Color('#f0e2be').multiplyScalar(1.08);
  for (const lx of [-9.5, 9.5]) {
    const [mx, mz] = toW(lx, -6.4);
    sParts.push(partCyl(mx, 2.75, mz, 0.07, 0.1, 5.3, 6, '#334155'));
    lParts.push(partBox(mx, 5.38, mz, 0.62, 0.24, 0.38, courtLight, rotY));
  }
}

/**
 * 3. Воркаут-площадка с турниками, брусьями, рукоходом и шведской стенкой (16.5m x 11.6m)
 */
function appendWorkoutCalisthenicsPark(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Rubberized burgundy/slate workout safety pad
  sParts.push(partBox(x, 0.06, z, 16.6, 0.12, 11.6, '#334155', rotY));
  sParts.push(partBox(x, 0.13, z, 15.8, 0.03, 10.8, '#7f1d1d', rotY));

  // A. Triple Pull-Up Bar Rig at (-3.6, 0): main high bar at y = 2.38m + medium bar at y = 2.12m
  for (const px of [-5.2, -2.0, -0.4]) {
    const [wx, wz] = toW(px, 0);
    sParts.push(partCyl(wx, 1.32, wz, 0.065, 0.07, 2.52, 8, '#f59e0b'));
  }
  const [hbX, hbZ] = toW(-3.6, 0);
  sParts.push(partBox(hbX, 2.38, hbZ, 3.2, 0.055, 0.055, '#e2e8f0', rotY));
  const [mbX, mbZ] = toW(-1.2, 0);
  sParts.push(partBox(mbX, 2.12, mbZ, 1.6, 0.055, 0.055, '#e2e8f0', rotY));

  // B. Parallel Dip Bars ("брусья") at (+3.4, -1.6), rail height y = 1.34m
  for (const dx of [2.1, 4.7]) {
    for (const dz of [-1.92, -1.28]) {
      const [wx, wz] = toW(dx, dz);
      sParts.push(partCyl(wx, 0.72, wz, 0.045, 0.05, 1.32, 6, '#f59e0b'));
    }
  }
  for (const dz of [-1.92, -1.28]) {
    const [rx, rz] = toW(3.4, dz);
    sParts.push(partBox(rx, 1.34, rz, 2.85, 0.055, 0.055, '#e2e8f0', rotY));
  }

  // C. Overhead Monkey-Bar Ladder ("рукоход") at (0, -3.6)
  for (const lx of [-2.4, 2.4]) {
    for (const lz of [-4.05, -3.15]) {
      const [wx, wz] = toW(lx, lz);
      sParts.push(partCyl(wx, 1.28, wz, 0.055, 0.06, 2.45, 6, '#0284c7'));
    }
  }
  for (const lz of [-4.05, -3.15]) {
    const [rx, rz] = toW(0, lz);
    sParts.push(partBox(rx, 2.44, rz, 4.9, 0.06, 0.06, '#0284c7', rotY));
  }
  for (let rung = -2.0; rung <= 2.0; rung += 0.5) {
    const [rx, rz] = toW(rung, -3.6);
    sParts.push(partBox(rx, 2.44, rz, 0.04, 0.04, 0.9, '#e2e8f0', rotY));
  }

  // D. Swedish Wall ("шведская стенка") at (+3.4, +2.6) + Rest Bench & Warm Bollards
  for (const sx of [2.3, 4.5]) {
    const [wx, wz] = toW(sx, 2.6);
    sParts.push(partCyl(wx, 1.35, wz, 0.06, 0.065, 2.55, 6, '#10b981'));
  }
  for (let ry = 0.5; ry <= 2.45; ry += 0.32) {
    const [wx, wz] = toW(3.4, 2.6);
    sParts.push(partBox(wx, ry, wz, 2.2, 0.04, 0.04, '#e2e8f0', rotY));
  }

  const [bx, bz] = toW(-3.2, 4.2);
  appendParkBench(sParts, bx, bz, rotY + Math.PI);
  for (const cx of [-7.5, 7.5]) {
    for (const cz of [-5.0, 5.0]) {
      const [wx, wz] = toW(cx, cz);
      appendSidewalkBollard(sParts, lParts, wx, wz);
    }
  }
}

/**
 * 4. Теннисный корт (21.5m x 12.2m) с сеткой, разметкой, вышкой судьи и прожекторами!
 */
function appendTennisCourt(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Emerald surround + US-Open blue playing court
  sParts.push(partBox(x, 0.06, z, 21.4, 0.12, 12.2, '#15803d', rotY));
  sParts.push(partBox(x, 0.13, z, 17.6, 0.03, 9.2, '#1d4ed8', rotY));

  // Crisp white court lines (baselines, sidelines, service lines, center service line)
  const ly = 0.15;
  for (const sz of [-4.5, 4.5]) {
    const [wx, wz] = toW(0, sz);
    sParts.push(partBox(wx, ly, wz, 17.6, 0.014, 0.1, '#f8fafc', rotY));
  }
  for (const sx of [-8.75, -4.6, 4.6, 8.75]) {
    const [wx, wz] = toW(sx, 0);
    sParts.push(partBox(wx, ly, wz, 0.1, 0.014, 9.1, '#f8fafc', rotY));
  }
  sParts.push(partBox(x, ly, z, 9.2, 0.014, 0.09, '#f8fafc', rotY));

  // Taut center tennis net + white top tape + steel net posts
  for (const nz of [-5.0, 5.0]) {
    const [px, pz] = toW(0, nz);
    sParts.push(partCyl(px, 0.62, pz, 0.055, 0.06, 1.12, 8, '#0f172a'));
  }
  sParts.push(partBox(x, 0.58, z, 0.05, 0.78, 9.95, '#1e293b', rotY));
  sParts.push(partBox(x, 1.0, z, 0.07, 0.08, 10.0, '#f8fafc', rotY));

  // Low perimeter mesh backstops + Umpire high chair
  for (const ex of [-10.55, 10.55]) {
    const [wx, wz] = toW(ex, 0);
    sParts.push(partBox(wx, 0.95, wz, 0.08, 1.75, 12.0, '#14532d', rotY));
    sParts.push(partBox(wx, 1.86, wz, 0.1, 0.08, 12.1, '#0f172a', rotY));
  }
  const [ux, uz] = toW(0, -5.55);
  sParts.push(partBox(ux, 0.95, uz, 0.75, 1.65, 0.75, '#334155', rotY));
  sParts.push(partBox(ux, 1.88, uz, 0.68, 0.12, 0.68, '#f8fafc', rotY));

  const floodGlow = new THREE.Color('#dbe8f5').multiplyScalar(1.08);
  for (const cx of [-10.2, 10.2]) {
    const [fx, fz] = toW(cx, 5.8);
    sParts.push(partCyl(fx, 2.7, fz, 0.07, 0.1, 5.2, 6, '#334155'));
    lParts.push(partBox(fx, 5.25, fz, 0.6, 0.24, 0.36, floodGlow, rotY));
  }
}

/**
 * 5. Площадка для настольного тенниса (14.5m x 10.5m) с двумя уличными столами для пинг-понга!
 */
function appendPingPongPlaza(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  sParts.push(partBox(x, 0.05, z, 14.4, 0.1, 10.2, '#334155', rotY));
  sParts.push(partBox(x, 0.11, z, 13.6, 0.025, 9.4, '#1e293b', rotY));

  // 2 Tournament Outdoor Ping-Pong Tables at lx = -3.3 and lx = +3.3 (length 2.74m along Z, width 1.525m along X!)
  for (const tx of [-3.3, 3.3]) {
    const [wx, wz] = toW(tx, 0);
    // Steel pedestal undercarriage
    sParts.push(partBox(wx, 0.42, wz, 1.05, 0.68, 1.75, '#0f172a', rotY));
    // Cobalt table top + crisp white perimeter & center doubles line
    sParts.push(partBox(wx, 0.78, wz, 1.54, 0.06, 2.76, '#f8fafc', rotY));
    sParts.push(partBox(wx, 0.795, wz, 1.44, 0.04, 2.66, '#0284c7', rotY));
    sParts.push(partBox(wx, 0.818, wz, 0.03, 0.01, 2.66, '#f8fafc', rotY));
    // Taut center net
    sParts.push(partBox(wx, 0.89, wz, 1.68, 0.15, 0.03, '#0f172a', rotY));
    sParts.push(partBox(wx, 0.965, wz, 1.68, 0.025, 0.035, '#f8fafc', rotY));
  }

  for (const sz of [-4.3, 4.3]) {
    const [bx, bz] = toW(0, sz);
    appendParkBench(sParts, bx, bz, sz > 0 ? rotY + Math.PI : rotY);
  }
  for (const lx of [-6.4, 6.4]) {
    for (const lz of [-4.3, 4.3]) {
      const [wx, wz] = toW(lx, lz);
      appendSidewalkBollard(sParts, lParts, wx, wz);
    }
  }
}

/**
 * 6. Скейт- и BMX-площадка (21.5m x 13.4m) с двумя квотерпайпами, центральным фанбоксом и грайнд-рейлом!
 */
function appendSkateBmxPark(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Smooth polished skatepark concrete deck + cyan/amber street-art edge trim
  sParts.push(partBox(x, 0.06, z, 21.4, 0.12, 13.2, '#1e293b', rotY));
  sParts.push(partBox(x, 0.13, z, 20.6, 0.025, 12.4, '#334155', rotY));

  // Left & Right Quarter-Pipe Ramps at lx = ±8.6m
  for (const side of [-1, 1]) {
    const [platX, platZ] = toW(side * 9.35, 0);
    sParts.push(partBox(platX, 0.88, platZ, 1.4, 1.52, 9.8, '#475569', rotY));
    // Rear safety guardrail on top deck
    const [railX, railZ] = toW(side * 9.95, 0);
    sParts.push(partBox(railX, 2.08, railZ, 0.08, 0.88, 9.8, '#0ea5e9', rotY));
    // Inclined transition ramp face + steel coping bar
    const [incX, incZ] = toW(side * 7.85, 0);
    sParts.push(partBox(incX, 0.72, incZ, 2.15, 0.22, 9.75, '#64748b', rotY, 0, side * 0.56));
    const [copX, copZ] = toW(side * 8.65, 0);
    sParts.push(partCyl(copX, 1.64, copZ, 0.05, 0.05, 9.8, 8, '#e2e8f0', Math.PI / 2, 0, rotY));
  }

  // Central Funbox / Pyramid Launch Ramp at (0, -1.8)
  const [fbX, fbZ] = toW(0, -1.8);
  sParts.push(partBox(fbX, 0.54, fbZ, 2.6, 0.82, 3.6, '#475569', rotY));
  for (const sgn of [-1, 1]) {
    const [wx, wz] = toW(sgn * 2.15, -1.8);
    sParts.push(partBox(wx, 0.44, wz, 2.1, 0.18, 3.55, '#64748b', rotY, 0, sgn * 0.38));
  }

  // Street Grind Rail + Hubba Concrete Ledge at (0, +3.1)
  const [lgX, lgZ] = toW(0, 3.65);
  sParts.push(partBox(lgX, 0.38, lgZ, 5.2, 0.52, 0.65, '#475569', rotY));
  const [grX, grZ] = toW(0, 2.75);
  sParts.push(partBox(grX, 0.58, grZ, 5.4, 0.07, 0.07, '#facc15', rotY));
  for (const rx of [-2.3, 0, 2.3]) {
    const [px, pz] = toW(rx, 2.75);
    sParts.push(partCyl(px, 0.34, pz, 0.04, 0.04, 0.48, 6, '#0f172a'));
  }

  const neonGlow = new THREE.Color('#38bdf8').multiplyScalar(1.08);
  for (const side of [-1, 1]) {
    const [lxW, lzW] = toW(side * 9.95, 0);
    lParts.push(partBox(lxW, 1.68, lzW, 0.12, 0.08, 9.6, neonGlow, rotY));
  }
}

/**
 * 7. Детская площадка с песочницей, грибком-навесом, горкой, качелями и скамейками (17.5m x 12.8m)!
 */
function appendKidsSandboxPlayground(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Soft colorful safety EPDM rubber ground pad
  sParts.push(partBox(x, 0.05, z, 17.4, 0.1, 12.6, '#334155', rotY));
  sParts.push(partBox(x, 0.115, z, 16.6, 0.03, 11.8, '#0f766e', rotY));
  const [padAx, padAz] = toW(-4.1, -1.5);
  sParts.push(partBox(padAx, 0.132, padAz, 6.4, 0.02, 6.4, '#0284c7', rotY));
  const [padBx, padBz] = toW(4.2, -1.8);
  sParts.push(partBox(padBx, 0.132, padBz, 6.2, 0.02, 5.8, '#d97706', rotY));

  // A. ДЕТСКАЯ ПЕСОЧНИЦА (4.5m x 4.5m at lx = -4.1, lz = -1.5):
  // Warm timber walls + colorful corner seats + sculpted golden sand + sandcastles + red mushroom sun-umbrella!
  sParts.push(partBox(padAx, 0.28, padAz, 4.55, 0.32, 4.55, '#b45309', rotY));
  sParts.push(partBox(padAx, 0.45, padAz, 4.75, 0.06, 4.75, '#d97706', rotY));
  sParts.push(partBox(padAx, 0.36, padAz, 4.05, 0.26, 4.05, '#facc15', rotY)); // golden sand bed!

  const cornerColors = ['#ef4444', '#38bdf8', '#22c55e', '#a855f7'];
  let cIdx = 0;
  for (const cx of [-2.15, 2.15]) {
    for (const cz of [-2.15, 2.15]) {
      const [wx, wz] = toW(-4.1 + cx, -1.5 + cz);
      sParts.push(partBox(wx, 0.48, wz, 0.62, 0.07, 0.62, cornerColors[cIdx++], rotY));
    }
  }
  // Sandcastles & colorful toy buckets inside the sandbox
  const [sc1x, sc1z] = toW(-4.7, -2.1);
  const [sc2x, sc2z] = toW(-3.4, -0.9);
  sParts.push(partCyl(sc1x, 0.56, sc1z, 0.16, 0.34, 0.26, 8, '#eab308'));
  sParts.push(partCyl(sc2x, 0.55, sc2z, 0.14, 0.3, 0.24, 8, '#eab308'));
  const [bk1x, bk1z] = toW(-3.5, -2.2);
  const [bk2x, bk2z] = toW(-4.8, -0.8);
  sParts.push(partCyl(bk1x, 0.54, bk1z, 0.13, 0.1, 0.2, 8, '#ef4444'));
  sParts.push(partCyl(bk2x, 0.54, bk2z, 0.12, 0.09, 0.19, 8, '#38bdf8'));

  // Iconic Mushroom Sun Canopy ("детский грибок над песочницей")
  sParts.push(partCyl(padAx, 1.45, padAz, 0.1, 0.12, 2.15, 8, '#fef3c7'));
  sParts.push(partCyl(padAx, 2.58, padAz, 0.18, 1.55, 0.68, 10, '#ef4444'));

  // B. ДЕТСКАЯ ГОРКА С БАШЕНКОЙ (at lx = +4.3, lz = -2.0)
  const [twX, twZ] = toW(5.1, -2.0);
  sParts.push(partBox(twX, 1.05, twZ, 1.65, 1.85, 1.65, '#92400e', rotY));
  sParts.push(partCyl(twX, 2.45, twZ, 0.1, 1.38, 0.95, 4, '#dc2626', 0, 0, rotY + Math.PI / 4));
  const [slX, slZ] = toW(3.45, -2.0);
  sParts.push(partBox(slX, 0.82, slZ, 2.35, 0.14, 0.78, '#facc15', rotY, 0, -0.58));

  // C. ДВОЙНЫЕ КАЧЕЛИ (A-frame Swing Set at lx = +4.1, lz = +2.9 — left bay left open for dynamic swing in urbanLife!)
  for (const sx of [2.3, 5.9]) {
    const [wx, wz] = toW(sx, 2.9);
    sParts.push(partCyl(wx, 1.25, wz, 0.06, 0.07, 2.35, 6, '#2563eb'));
  }
  const [swTopX, swTopZ] = toW(4.1, 2.9);
  sParts.push(partBox(swTopX, 2.38, swTopZ, 3.75, 0.08, 0.08, '#ef4444', rotY));
  // Right idle bay seat & chains (left bay lx = 3.25 is animated dynamically in urbanLife.ts)
  const [rsx, rsz] = toW(4.95, 2.9);
  sParts.push(partBox(rsx, 0.56, rsz, 0.52, 0.06, 0.34, '#facc15', rotY));
  for (const ch of [-0.21, 0.21]) {
    const [cx, cz] = toW(4.95 + ch, 2.9);
    sParts.push(partCyl(cx, 1.48, cz, 0.015, 0.015, 1.8, 4, '#cbd5e1'));
  }

  // D. Пружинная качалка + скамейки для родителей + цветной низкий заборчик
  const [spX, spZ] = toW(-4.2, 3.1);
  sParts.push(partCyl(spX, 0.32, spZ, 0.12, 0.14, 0.38, 6, '#475569'));
  sParts.push(partBox(spX, 0.62, spZ, 0.72, 0.32, 0.28, '#f43f5e', rotY));

  const [pb1x, pb1z] = toW(-0.2, 4.8);
  appendParkBench(sParts, pb1x, pb1z, rotY + Math.PI);

  const fenceCols = ['#ef4444', '#facc15', '#22c55e', '#38bdf8'];
  for (let i = 0; i < 12; i++) {
    const u = -7.8 + (i / 11) * 15.6;
    if (Math.abs(u) < 1.8) continue; // open gate!
    for (const fz of [-5.9, 5.9]) {
      const [fx, fzz] = toW(u, fz);
      sParts.push(partBox(fx, 0.45, fzz, 0.95, 0.68, 0.08, fenceCols[i % fenceCols.length], rotY));
    }
  }

  for (const lx of [-8.0, 8.0]) {
    const [wx, wz] = toW(lx, 5.6);
    appendSidewalkBollard(sParts, lParts, wx, wz);
  }
}

/**
 * 8. Полноценный уличный киоск стрит-фуда («ХОТ-ДОГ • БУРГЕР • ШАУРМА 24/7») с открытым окном выдачи (+Z),
 *    вертелом шаурмы, холодильником напитков, поваром внутри и уличным штендером акции!
 */
function appendHotDogStand(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number,
  variant: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  const mainCol = variant % 2 === 0 ? '#b91c1c' : '#c2410c';
  const stripeCol = '#facc15';

  // 1. Kiosk plinth floor & open pavilion shell (back wall + two side walls + front corner posts)
  const [flX, flZ] = toW(0, -0.05);
  sParts.push(partBox(flX, 0.04, flZ, 3.64, 0.08, 2.04, '#334155', rotY));

  const [bwX, bwZ] = toW(0, -0.98);
  sParts.push(partBox(bwX, 1.28, bwZ, 3.64, 2.44, 0.14, mainCol, rotY));
  const [bwInX, bwInZ] = toW(0, -0.89);
  sParts.push(partBox(bwInX, 1.28, bwInZ, 3.44, 2.34, 0.05, '#1e293b', rotY));

  for (const sx of [-1.76, 1.76]) {
    const [swX, swZ] = toW(sx, -0.14);
    sParts.push(partBox(swX, 1.28, swZ, 0.12, 2.44, 1.74, mainCol, rotY));
    const [postX, postZ] = toW(sx, 0.78);
    sParts.push(partBox(postX, 1.28, postZ, 0.12, 2.44, 0.14, '#e2e8f0', rotY));
  }

  // 2. Front lower counter apron (0.04..1.00m) + brushed stainless serving ledge at y=1.04m (wide open window above!)
  const [apX, apZ] = toW(0, 0.62);
  sParts.push(partBox(apX, 0.52, apZ, 3.52, 0.96, 0.44, mainCol, rotY));
  sParts.push(partBox(apX, 0.68, apZ, 3.56, 0.24, 0.48, stripeCol, rotY));
  const [cntX, cntZ] = toW(0, 0.58);
  sParts.push(partBox(cntX, 1.04, cntZ, 3.68, 0.1, 0.74, '#e2e8f0', rotY)); // open serving counter

  // 3. Low flat roller-grill & burger griddle on left counter (height 1.10..1.16m — zero view obstruction!)
  const [grX, grZ] = toW(-0.82, 0.46);
  sParts.push(partBox(grX, 1.12, grZ, 0.96, 0.07, 0.42, '#475569', rotY));
  lParts.push(partBox(grX, 1.14, grZ, 0.86, 0.03, 0.34, new THREE.Color('#fb923c').multiplyScalar(1.06), rotY));
  for (let hd = 0; hd < 4; hd++) {
    const [hx, hz] = toW(-1.12 + hd * 0.16, 0.46);
    sParts.push(partCyl(hx, 1.17, hz, 0.026, 0.026, 0.24, 6, '#9a3412', Math.PI / 2, 0, rotY));
  }
  for (const bxOff of [-0.52, -0.38]) {
    const [bx, bz] = toW(bxOff, 0.46);
    sParts.push(partCyl(bx, 1.17, bz, 0.055, 0.055, 0.035, 8, '#78350f'));
  }

  // Ketchup, mustard & white garlic-sauce squeeze bottles on right counter
  const [kX, kZ] = toW(0.92, 0.62);
  const [mX, mZ] = toW(1.06, 0.62);
  const [wX, wZ] = toW(1.2, 0.62);
  sParts.push(partCyl(kX, 1.2, kZ, 0.036, 0.044, 0.22, 6, '#ef4444'));
  sParts.push(partCyl(mX, 1.2, mZ, 0.036, 0.044, 0.22, 6, '#facc15'));
  sParts.push(partCyl(wX, 1.2, wZ, 0.036, 0.044, 0.22, 6, '#dce4ee'));

  // 4. Interior Vertical Shawarma Rotisserie Spit («ВЕРТЕЛ ШАУРМЫ») at left-rear (-1.22, -0.52)
  const [shX, shZ] = toW(-1.22, -0.52);
  sParts.push(partBox(shX, 1.04, shZ, 0.56, 0.16, 0.52, '#cbd5e1', rotY));
  sParts.push(partCyl(shX, 1.54, shZ, 0.02, 0.02, 0.96, 6, '#94a3b8'));
  sParts.push(partCyl(shX, 1.48, shZ, 0.2, 0.14, 0.62, 10, '#9a3412'));
  sParts.push(partCyl(shX, 1.68, shZ, 0.22, 0.19, 0.24, 10, '#b45309'));
  sParts.push(partBox(shX, 2.02, shZ, 0.48, 0.12, 0.44, '#475569', rotY));
  const [shHeatX, shHeatZ] = toW(-1.42, -0.52);
  lParts.push(partBox(shHeatX, 1.52, shHeatZ, 0.06, 0.72, 0.26, new THREE.Color('#fb923c').multiplyScalar(1.12), rotY));

  // 5. Interior Glass Beverage Cooler Fridge at right-rear (+1.22, -0.48)
  const [frX, frZ] = toW(1.22, -0.48);
  sParts.push(partBox(frX, 1.02, frZ, 0.74, 1.94, 0.54, '#0f172a', rotY));
  const [frLitX, frLitZ] = toW(1.22, -0.25);
  lParts.push(partBox(frLitX, 1.12, frLitZ, 0.6, 1.54, 0.06, new THREE.Color('#a8d8f5').multiplyScalar(0.96), rotY));
  const drinkCols = ['#ef4444', '#38bdf8', '#22c55e', '#facc15'];
  for (let shelf = 0; shelf < 3; shelf++) {
    const sy = 0.72 + shelf * 0.42;
    for (let cIdx = 0; cIdx < 4; cIdx++) {
      const [cX, cZ] = toW(1.01 + cIdx * 0.14, -0.22);
      sParts.push(partCyl(cX, sy, cZ, 0.036, 0.036, 0.15, 6, drinkCols[(shelf + cIdx) % drinkCols.length]));
    }
  }

  // 6. Roof Slab, Warm Interior Window Strip Light, Striped Awning & Rooftop 3D Hot-Dog + Burger Emblems
  const [rfX, rfZ] = toW(0, -0.08);
  sParts.push(partBox(rfX, 2.54, rfZ, 3.74, 0.14, 2.06, '#0f172a', rotY));
  const [stripX, stripZ] = toW(0, 0.36);
  lParts.push(partBox(stripX, 2.41, stripZ, 3.16, 0.06, 0.12, new THREE.Color('#f0dfb6').multiplyScalar(1.06), rotY));

  for (let st = 0; st < 7; st++) {
    const [awX, awZ] = toW(-1.5 + st * 0.5, 1.02);
    sParts.push(
      partBox(
        awX,
        2.32,
        awZ,
        0.51,
        0.1,
        0.92,
        st % 2 === 0 ? mainCol : '#e5d9b6',
        rotY,
        0.24
      )
    );
  }

  // Upper illuminated fascia lightbox housing (CanvasTexture banner attaches at +Z in urbanLife.ts)
  const [hdSignX, hdSignZ] = toW(0, 0.76);
  sParts.push(partBox(hdSignX, 2.86, hdSignZ, 3.68, 0.56, 0.24, '#090d16', rotY));
  lParts.push(partBox(hdSignX, 2.86, hdSignZ, 3.52, 0.48, 0.26, new THREE.Color('#e8cc46').multiplyScalar(0.98), rotY));

  // Giant 3D rooftop Hot-Dog emblem (left) + 3D Layered Burger emblem (right)
  const [embX, embZ] = toW(-0.85, 0.42);
  sParts.push(partCyl(embX, 3.36, embZ, 0.17, 0.17, 1.05, 8, '#d97706', 0, Math.PI / 2, rotY));
  sParts.push(partCyl(embX, 3.43, embZ, 0.11, 0.11, 1.22, 8, '#b91c1c', 0, Math.PI / 2, rotY));

  const [bgX, bgZ] = toW(0.88, 0.42);
  sParts.push(partCyl(bgX, 3.24, bgZ, 0.34, 0.36, 0.11, 10, '#d97706'));
  sParts.push(partCyl(bgX, 3.33, bgZ, 0.36, 0.36, 0.08, 10, '#78350f'));
  sParts.push(partCyl(bgX, 3.39, bgZ, 0.38, 0.38, 0.04, 10, '#22c55e'));
  sParts.push(partBox(bgX, 3.43, bgZ, 0.6, 0.03, 0.6, '#facc15', rotY + 0.4));
  sParts.push(partCyl(bgX, 3.52, bgZ, 0.24, 0.36, 0.14, 10, '#d97706'));

  // 7. Sidewalk A-Frame Promo Stand («ШТЕНДЕР АКЦИЯ») beside the kiosk at (+2.18, +1.68)
  const standYaw = rotY - 0.36;
  const [stX, stZ] = toW(2.18, 1.68);
  const stCos = Math.cos(standYaw);
  const stSin = Math.sin(standYaw);
  sParts.push(partBox(stX + 0.15 * stSin, 0.58, stZ + 0.15 * stCos, 0.82, 1.18, 0.04, '#0f172a', standYaw, -0.17));
  sParts.push(partBox(stX - 0.15 * stSin, 0.58, stZ - 0.15 * stCos, 0.82, 1.18, 0.04, '#0f172a', standYaw, 0.17));
  sParts.push(partBox(stX, 1.17, stZ, 0.84, 0.07, 0.1, '#facc15', standYaw));

  // 8. Two flanking sidewalk park benches for seated hot-dog/shawarma diners
  const [hb1x, hb1z] = toW(-3.15, 1.35);
  appendParkBench(sParts, hb1x, hb1z, rotY + Math.PI / 2);
  const [hb2x, hb2z] = toW(3.48, 1.35);
  appendParkBench(sParts, hb2x, hb2z, rotY - Math.PI / 2);
}

/**
 * 9. Блок светящихся автоматов с холодными напитками и кофе ("НАПИТКИ & КОФЕ 24/7") — лицевая панель на +Z!
 */
function appendDrinkVendingBank(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number,
  _variant: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Concrete pad + sleek dark-steel rain canopy over twin vending machines
  sParts.push(partBox(x, 0.06, z, 3.15, 0.12, 1.35, '#334155', rotY));
  sParts.push(partBox(x, 2.38, z + 0.12 * cosR, 3.25, 0.14, 1.58, '#0f172a', rotY));
  lParts.push(
    partBox(
      x + 0.55 * sinR,
      2.32,
      z + 0.55 * cosR,
      2.95,
      0.06,
      0.22,
      new THREE.Color('#38bdf8').multiplyScalar(1.08),
      rotY
    )
  );

  // Machine 1 (Left, lx = -0.78): Cobalt Ice-Cold Soda & Energy Drink Machine
  const [m1x, m1z] = toW(-0.78, 0);
  sParts.push(partBox(m1x, 1.18, m1z, 1.32, 2.15, 0.98, '#1d4ed8', rotY));
  const [g1x, g1z] = toW(-0.88, 0.5);
  lParts.push(
    partBox(g1x, 1.38, g1z, 0.88, 1.28, 0.05, new THREE.Color('#a8d8f5').multiplyScalar(1.04), rotY)
  );
  // Colorful rows of drink cans inside illuminated display + lower pickup flap
  const canCols = ['#ef4444', '#22c55e', '#facc15', '#38bdf8'];
  for (let row = 0; row < 4; row++) {
    const [rx, rz] = toW(-0.88, 0.52);
    sParts.push(partBox(rx, 0.92 + row * 0.28, rz, 0.78, 0.12, 0.04, canCols[row], rotY));
  }
  const [ch1x, ch1z] = toW(-0.78, 0.5);
  sParts.push(partBox(ch1x, 0.42, ch1z, 0.92, 0.26, 0.06, '#0f172a', rotY));

  // Machine 2 (Right, lx = +0.78): Crimson & Amber Fresh Coffee / Iced Tea Vending Machine
  const [m2x, m2z] = toW(0.78, 0);
  sParts.push(partBox(m2x, 1.18, m2z, 1.32, 2.15, 0.98, '#be123c', rotY));
  const [g2x, g2z] = toW(0.78, 0.5);
  lParts.push(
    partBox(g2x, 1.52, g2z, 0.92, 0.92, 0.05, new THREE.Color('#ebd280').multiplyScalar(1.04), rotY)
  );
  sParts.push(partBox(g2x, 0.72, g2z, 0.56, 0.42, 0.06, '#0f172a', rotY)); // cup dispense alcove

  // Dynamic knockable trash urn anchored beside vending bank via getBlockTrashBinLocalPositions
}

/**
 * 10. Уютный сквер с многоярусным каменным фонтаном, перголой, клумбами и скамейками!
 */
function appendPocketParkFountainPergola(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number,
  rng: () => number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Octagonal granite fountain basin + glowing turquoise water + 2 sculpted stone tiers
  sParts.push(partCyl(x, 0.34, z, 3.65, 3.85, 0.68, 10, '#475569'));
  lParts.push(
    partCyl(x, 0.66, z, 3.25, 3.25, 0.08, 10, new THREE.Color('#38bdf8').multiplyScalar(1.04))
  );
  sParts.push(partCyl(x, 1.18, z, 0.52, 0.72, 1.05, 8, '#64748b'));
  sParts.push(partCyl(x, 1.72, z, 1.65, 1.1, 0.28, 10, '#94a3b8'));
  lParts.push(
    partCrownSphere(x, 2.25, z, 0.45, 0.68, 0.45, new THREE.Color('#a8d8f5').multiplyScalar(1.06))
  );

  // Timber & steel architectural pergola arches + benches + corner flowerbeds
  for (const side of [-1, 1]) {
    const [bx, bz] = toW(0, side * 5.4);
    appendParkBench(sParts, bx, bz, side > 0 ? rotY + Math.PI : rotY);
    const [fx, fz] = toW(side * 6.4, 0);
    appendMultiTierFlowerbed(sParts, lParts, fx, fz, 5.2, 2.4, rotY + Math.PI / 2, rng);
  }
}

/**
 * 11. Уличная станция проката разноцветных самокатов в стиле Ниццы и Монако:
 *     лазурно-белый парковочный подиум на 6 слотов + светящийся терминал оплаты QR!
 */
function appendNiceScooterStationBase(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number,
  variant: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  const rivieraHex = variant % 2 === 0 ? '#0891b2' : '#0284c7';
  const glowCol = new THREE.Color(variant % 2 === 0 ? '#22d3ee' : '#38bdf8').multiplyScalar(1.08);
  const slotColors = ['#06b6d4', '#fb7185', '#facc15', '#38bdf8', '#a855f7', '#84cc16'];

  // Low Riviera white-and-azure docking platform + rear charging rail
  sParts.push(partBox(x, 0.05, z, 5.35, 0.1, 1.72, '#cbd5e1', rotY));
  const [stripeX, stripeZ] = toW(-0.35, -0.68);
  sParts.push(partBox(stripeX, 0.12, stripeZ, 4.45, 0.08, 0.24, rivieraHex, rotY));
  lParts.push(partBox(stripeX, 0.17, stripeZ, 4.35, 0.03, 0.12, glowCol, rotY));

  // 6 Individual Wheel-Docking Loops (lx = -2.10 + i * 0.70, matching dynamic scooters in urbanLife.ts!)
  for (let i = 0; i < 6; i++) {
    const slotLx = -2.1 + i * 0.7;
    const [dx, dz] = toW(slotLx, -0.46);
    sParts.push(partBox(dx, 0.26, dz, 0.22, 0.32, 0.34, '#1e293b', rotY));
    lParts.push(
      partBox(
        dx,
        0.43,
        dz,
        0.16,
        0.04,
        0.16,
        new THREE.Color(slotColors[i]).multiplyScalar(1.06),
        rotY
      )
    );
    const [padX, padZ] = toW(slotLx, 0.12);
    sParts.push(partBox(padX, 0.105, padZ, 0.44, 0.016, 1.18, slotColors[i], rotY));
  }

  // Sleek Riviera QR / Contactless Rental Totem at lx = +2.22
  const [totX, totZ] = toW(2.22, -0.15);
  sParts.push(partBox(totX, 1.08, totZ, 0.54, 2.04, 0.32, '#0f172a', rotY));
  sParts.push(partBox(totX, 2.02, totZ, 0.58, 0.24, 0.36, rivieraHex, rotY));
  const [scrX, scrZ] = toW(2.22, 0.03);
  lParts.push(partBox(scrX, 1.34, scrZ, 0.38, 0.62, 0.04, glowCol, rotY));
  lParts.push(
    partCrownSphere(totX, 2.22, totZ, 0.14, 0.14, 0.14, new THREE.Color('#f0d44a').multiplyScalar(1.08))
  );
}

/**
 * 12. Уютный пятачок на тротуаре с рассыпанными семечками на асфальте, где кормят голубей!
 */
function appendPigeonSeedPatch(
  sParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  // Subtle paving medallion + 18 scattered sunflower seed clusters on the asphalt
  sParts.push(partCyl(x, 0.015, z, 2.35, 2.35, 0.02, 12, '#334155'));
  for (let i = 0; i < 18; i++) {
    const ang = i * 2.39996;
    const rad = 0.28 + ((i * 7) % 13) * 0.13;
    const lx = Math.cos(ang) * rad;
    const lz = 0.55 + Math.sin(ang) * rad * 0.85;
    const wx = x + lx * cosR + lz * sinR;
    const wz = z - lx * sinR + lz * cosR;
    sParts.push(
      partBox(wx, 0.032, wz, 0.055, 0.018, 0.032, i % 3 === 0 ? '#fde047' : '#1e293b', ang)
    );
  }
}

/**
 * 13. Автоматы для оплаты мобильной связи и интернета 24/7 (узнаваемый оранжево-синий корпус с козырьком и тачскрином)!
 */
function appendMobilePaymentTerminal(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number,
  variant: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];
  const isDual = variant % 2 === 0;
  const offsets = isDual ? [-0.36, 0.36] : [0];

  // Rubber anti-slip floor mat + steel base plinth
  const [matX, matZ] = toW(0, 0.12);
  sParts.push(partBox(matX, 0.02, matZ, isDual ? 1.56 : 0.92, 0.035, 1.05, '#1e293b', rotY));

  for (let i = 0; i < offsets.length; i++) {
    const ox = offsets[i];
    const bodyHex = (variant + i) % 2 === 0 ? '#f97316' : '#0284c7';
    const trimHex = (variant + i) % 2 === 0 ? '#1d4ed8' : '#f59e0b';
    const screenGlow = new THREE.Color((variant + i) % 2 === 0 ? '#38bdf8' : '#fde047').multiplyScalar(1.06);
    const headerGlow = new THREE.Color('#fb923c').multiplyScalar(1.08);

    const [bx, bz] = toW(ox, 0);
    // Main terminal cabinet + angled upper console + curved rain visor
    sParts.push(partBox(bx, 0.96, bz, 0.62, 1.88, 0.54, bodyHex, rotY));
    sParts.push(partBox(bx, 0.96, bz, 0.65, 1.72, 0.42, trimHex, rotY));
    const [vx, vz] = toW(ox, 0.14);
    sParts.push(partBox(vx, 1.95, vz, 0.68, 0.12, 0.68, '#0f172a', rotY));

    // Glowing touchscreen + bill acceptor slot + receipt slot + illuminated 24/7 crown
    const [sx, sz] = toW(ox, 0.28);
    lParts.push(partBox(sx, 1.34, sz, 0.44, 0.48, 0.03, screenGlow, rotY));
    const [billX, billZ] = toW(ox + 0.14, 0.285);
    lParts.push(partBox(billX, 0.98, billZ, 0.11, 0.04, 0.03, new THREE.Color('#4ade80').multiplyScalar(1.1), rotY));
    const [hx, hz] = toW(ox, 1.82 > 99 ? 0 : 0.27);
    lParts.push(partBox(hx, 1.76, hz, 0.52, 0.16, 0.04, headerGlow, rotY));
  }

  // Two sidewalk park benches flanking the payment terminal for passersby checking their phone
  const [pb1x, pb1z] = toW(-2.45, 0.95);
  appendParkBench(sParts, pb1x, pb1z, rotY + Math.PI / 2);
  const [pb2x, pb2z] = toW(2.45, 0.95);
  appendParkBench(sParts, pb2x, pb2z, rotY - Math.PI / 2);

  // Dynamic knockable trash urn anchored beside payment terminal via getBlockTrashBinLocalPositions
}

/**
 * 14. Ухоженная многоярусная фигурная клумба с самшитом и цветами (где садовник подстригает кусты ножницами)!
 */
function appendGardenerFlowerbed(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number,
  rng: () => number
) {
  // Sculpted octagonal stone curb + rich soil + blooming shrubs & topiary domes
  sParts.push(partCyl(x, 0.22, z, 2.38, 2.48, 0.44, 12, '#cbd5e1'));
  sParts.push(partCyl(x, 0.26, z, 2.12, 2.16, 0.42, 12, '#3f2e21'));
  lParts.push(partCyl(x, 0.05, z, 2.52, 2.52, 0.04, 12, new THREE.Color('#ebe07d').multiplyScalar(0.96)));

  // Central sculpted boxwood topiary + 6 surrounding hedge spheres & colorful flower clusters
  sParts.push(partCrownSphere(x, 0.95, z, 0.62, 0.78, 0.62, '#15803d'));
  sParts.push(partCrownSphere(x, 1.56, z, 0.38, 0.42, 0.38, '#22c55e'));

  const bloomCols = ['#f43f5e', '#facc15', '#a855f7', '#fb7185', '#38bdf8', '#fb923c'];
  for (let i = 0; i < 6; i++) {
    const ang = rotY + (i / 6) * Math.PI * 2;
    const bx = x + Math.cos(ang) * 1.66;
    const bz = z + Math.sin(ang) * 1.66;
    sParts.push(partCrownSphere(bx, 0.72, bz, 0.56, 0.52, 0.56, i % 2 === 0 ? '#16a34a' : '#15803d'));
    const fx = x + Math.cos(ang + 0.52) * 1.68;
    const fz = z + Math.sin(ang + 0.52) * 1.68;
    sParts.push(
      partCrownSphere(
        fx,
        0.54,
        fz,
        0.28 + rng() * 0.08,
        0.22,
        0.28 + rng() * 0.08,
        bloomCols[i % bloomCols.length]
      )
    );
  }
}

/**
 * 15. Уютный дворовый островок со скамьей, фонарём, урной и брусчаткой (где дворник подметает двор)!
 */
function appendCourtyardSweeperZone(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Decorative circular paving medallion on the grey courtyard tiles
  sParts.push(partCyl(x, 0.016, z, 3.1, 3.1, 0.025, 16, '#334155'));
  sParts.push(partCyl(x, 0.022, z, 2.3, 2.3, 0.02, 14, '#475569'));

  // Park bench + ornamental courtyard lantern + small wheeled janitor cart (trash urn is dynamic & knockable)
  const [bx, bz] = toW(0, -1.35);
  appendParkBench(sParts, bx, bz, rotY);

  const [lx, lz] = toW(-1.45, -1.28);
  sParts.push(partCyl(lx, 1.65, lz, 0.065, 0.11, 3.3, 8, '#1e293b'));
  lParts.push(
    partCrownSphere(lx, 3.38, lz, 0.24, 0.28, 0.24, new THREE.Color('#f0dfb6').multiplyScalar(1.08))
  );

  // Neat green municipal leaf-bin beside bench
  const [cx, cz] = toW(1.85, -0.35);
  sParts.push(partBox(cx, 0.44, cz, 0.52, 0.84, 0.52, '#15803d', rotY));
  sParts.push(partBox(cx, 0.88, cz, 0.56, 0.07, 0.56, '#0f172a', rotY));
}

/**
 * 16. Благоустроенная площадка сбора ТКО и уличных урн у двора (куда подъезжает мусоровоз и рабочие загружают мусор)!
 */
function appendGarbageCollectionBay(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Clean concrete service pad + 3-sided architectural slatted enclosure for wheeled euro-containers
  const [padX, padZ] = toW(-2.55, -1.65);
  sParts.push(partBox(padX, 0.03, padZ, 3.8, 0.05, 1.85, '#334155', rotY));
  const [backX, backZ] = toW(-2.55, -2.48);
  sParts.push(partBox(backX, 0.82, backZ, 3.7, 1.6, 0.12, '#475569', rotY));
  for (const sgn of [-1, 1]) {
    const [sx, sz] = toW(-2.55 + sgn * 1.8, -1.65);
    sParts.push(partBox(sx, 0.82, sz, 0.12, 1.6, 1.72, '#475569', rotY));
  }
  const [roofX, roofZ] = toW(-2.55, -1.62);
  sParts.push(partBox(roofX, 1.68, roofZ, 3.92, 0.1, 1.96, '#0f172a', rotY));
  lParts.push(partBox(roofX, 1.61, roofZ, 3.2, 0.04, 0.14, new THREE.Color('#a8d8f5').multiplyScalar(0.98), rotY));

  // 3 Color-Coded Wheeled Euro-Containers (Green Mixed, Blue Recycle, Amber Plastic) + 2 Street Urns!
  const binColors = ['#15803d', '#0284c7', '#d97706'];
  for (let b = 0; b < 3; b++) {
    const [bx, bz] = toW(-3.65 + b * 1.1, -1.62);
    sParts.push(partBox(bx, 0.56, bz, 0.88, 1.02, 0.78, binColors[b], rotY));
    sParts.push(partBox(bx, 1.1, bz, 0.92, 0.08, 0.82, '#1e293b', rotY));
  }
}

/**
 * 17. Архитектурная садовая пергола со скамейками и кашпо — заполняет пустующую серую плитку уютными зонами отдыха!
 */
function appendCourtyardGardenPergola(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  sParts.push(partBox(x, 0.025, z, 4.4, 0.04, 2.8, '#334155', rotY));
  for (const px of [-1.85, 1.85]) {
    for (const pz of [-1.05, 1.05]) {
      const [wx, wz] = toW(px, pz);
      sParts.push(partBox(wx, 1.38, wz, 0.16, 2.75, 0.16, '#78350f', rotY));
    }
  }
  sParts.push(partBox(x, 2.8, z, 4.2, 0.14, 2.5, '#92400e', rotY));
  for (let r = -3; r <= 3; r++) {
    const [rx, rz] = toW(r * 0.58, 0);
    sParts.push(partBox(rx, 2.92, rz, 0.12, 0.1, 2.68, '#b45309', rotY));
  }
  lParts.push(partBox(x, 2.71, z, 3.6, 0.05, 0.18, new THREE.Color('#ebd280').multiplyScalar(1.04), rotY));
  appendParkBench(sParts, x, z, rotY);
  const [p1x, p1z] = toW(-2.25, 0);
  const [p2x, p2z] = toW(2.25, 0);
  sParts.push(partCyl(p1x, 0.28, p1z, 0.36, 0.3, 0.56, 8, '#475569'));
  sParts.push(partCrownSphere(p1x, 0.72, p1z, 0.42, 0.38, 0.42, '#16a34a'));
  sParts.push(partCyl(p2x, 0.28, p2z, 0.36, 0.3, 0.56, 8, '#475569'));
  sParts.push(partCrownSphere(p2x, 0.72, p2z, 0.42, 0.38, 0.42, '#16a34a'));
}

/**
 * 18. Участок дорожных работ с асфальтоукладчиком, катком, знаками, барьерами и зоной обеденного перерыва строителей!
 */
function appendRoadAsphaltWorksZone(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Freshly laid jet-black asphalt ribbon (steaming asphalt surface behind the paver)
  const [asphX, asphZ] = toW(-3.2, -7.0);
  sParts.push(partBox(asphX, 0.035, asphZ, 3.8, 0.05, 9.4, '#141416', rotY));

  // --- 3D ASPHALT PAVER (Асфальтоукладчик) centered at (-3.2, 0) ---
  const [pvX, pvZ] = toW(-3.2, 0);
  // Heavy caterpillar tracks (left & right)
  for (const sgn of [-1, 1]) {
    const [trx, trz] = toW(-3.2 + sgn * 1.55, 0);
    sParts.push(partBox(trx, 0.42, trz, 0.52, 0.82, 5.2, '#1e293b', rotY));
    // Track drive sprockets & idlers
    const [sp1x, sp1z] = toW(-3.2 + sgn * 1.55, 2.3);
    const [sp2x, sp2z] = toW(-3.2 + sgn * 1.55, -2.3);
    sParts.push(partCyl(sp1x, 0.42, sp1z, 0.36, 0.36, 0.56, 8, '#0f172a', Math.PI / 2, 0, rotY));
    sParts.push(partCyl(sp2x, 0.42, sp2z, 0.36, 0.36, 0.56, 8, '#0f172a', Math.PI / 2, 0, rotY));
  }
  // Main machinery chassis (Yellow/Black industrial body)
  sParts.push(partBox(pvX, 1.15, pvZ, 2.75, 1.45, 4.6, '#eab308', rotY));
  // Engine ventilation grilles & exhaust stack
  const [exhX, exhZ] = toW(-3.2 - 0.95, -0.85);
  sParts.push(partCyl(exhX, 2.45, exhZ, 0.09, 0.09, 1.35, 6, '#1e293b', 0, 0, rotY));

  // Operator Platform & Canopy at y = 2.1..3.55
  const [deckX, deckZ] = toW(-3.2, -0.6);
  sParts.push(partBox(deckX, 2.05, deckZ, 2.9, 0.18, 2.5, '#334155', rotY));
  // Operator Control Console & Steering Levers
  const [conX, conZ] = toW(-3.2, 0.25);
  sParts.push(partBox(conX, 2.55, conZ, 1.85, 0.82, 0.55, '#0f172a', rotY));
  lParts.push(partBox(conX, 2.78, conZ, 1.25, 0.22, 0.05, new THREE.Color('#38bdf8').multiplyScalar(1.08), rotY));

  // Yellow weather canopy on 4 steel tubular uprights
  for (const cx of [-1.35, 1.35]) {
    for (const cz of [-1.6, 0.5]) {
      const [strX, strZ] = toW(-3.2 + cx, cz);
      sParts.push(partCyl(strX, 2.85, strZ, 0.045, 0.045, 1.6, 6, '#475569', 0, 0, rotY));
    }
  }
  const [canX, canZ] = toW(-3.2, -0.55);
  sParts.push(partBox(canX, 3.68, canZ, 3.1, 0.12, 2.65, '#facc15', rotY));
  // Overhead LED work floodlights
  const [fldX, fldZ] = toW(-3.2, 0.65);
  lParts.push(partBox(fldX, 3.58, fldZ, 1.85, 0.1, 0.15, new THREE.Color('#ebe07d').multiplyScalar(1.08), rotY));

  // Front Asphalt Receiving Hopper at lz = +2.6
  const [hopX, hopZ] = toW(-3.2, 2.65);
  sParts.push(partBox(hopX, 0.55, hopZ, 2.85, 0.72, 1.65, '#ca8a04', rotY));
  sParts.push(partBox(hopX, 0.75, hopZ, 2.45, 0.45, 1.35, '#18181b', rotY)); // dark hot asphalt mix inside
  // Angled side hopper wings
  for (const sgn of [-1, 1]) {
    const [wgX, wgZ] = toW(-3.2 + sgn * 1.5, 2.65);
    sParts.push(partBox(wgX, 0.95, wgZ, 0.2, 0.82, 1.7, '#eab308', rotY, 0, sgn * 0.28));
  }

  // Rear Floating Screed (плита-разглаживатель) at lz = -2.85
  const [scX, scZ] = toW(-3.2, -2.85);
  sParts.push(partBox(scX, 0.42, scZ, 4.0, 0.52, 0.92, '#334155', rotY));
  // End gates and screed control handles
  for (const sgn of [-1, 1]) {
    const [egX, egZ] = toW(-3.2 + sgn * 2.05, -2.85);
    sParts.push(partBox(egX, 0.58, egZ, 0.14, 0.85, 1.05, '#475569', rotY));
    sParts.push(partCyl(egX, 1.15, egZ, 0.15, 0.15, 0.08, 8, '#facc15', Math.PI / 2, 0, rotY));
  }

  // --- 3D ASPHALT ROLLER / COMPACTOR (Дорожный каток) at (+3.5, 2.2) ---
  const [rlX, rlZ] = toW(3.5, 2.2);
  // Front heavy steel drum
  const [drumX, drumZ] = toW(3.5, 3.8);
  sParts.push(partCyl(drumX, 0.65, drumZ, 0.65, 0.65, 2.15, 12, '#64748b', Math.PI / 2, 0, rotY));
  // Drum yoke frame
  sParts.push(partBox(drumX, 0.65, drumZ + 0.15, 2.35, 0.24, 0.95, '#eab308', rotY));
  // Roller rear body
  sParts.push(partBox(rlX, 1.12, rlZ, 2.1, 1.25, 2.7, '#eab308', rotY));
  // Rear rubber tires
  for (const sgn of [-1, 1]) {
    const [rtX, rtZ] = toW(3.5 + sgn * 0.98, 1.1);
    sParts.push(partCyl(rtX, 0.58, rtZ, 0.58, 0.58, 0.42, 10, '#0f172a', Math.PI / 2, 0, rotY));
  }
  // ROPS roll-bar arch & amber strobe beacon
  sParts.push(partBox(rlX, 2.45, rlZ - 0.2, 1.85, 0.12, 0.15, '#334155', rotY));
  for (const sgn of [-1, 1]) {
    const [rbX, rbZ] = toW(3.5 + sgn * 0.88, 1.85);
    sParts.push(partCyl(rbX, 1.85, rbZ, 0.05, 0.05, 1.25, 6, '#334155', 0, 0, rotY));
  }
  lParts.push(partCyl(rlX, 2.58, rlZ - 0.2, 0.11, 0.11, 0.16, 8, new THREE.Color('#f59e0b').multiplyScalar(1.12), 0, 0, rotY));

  // --- ROAD SIGNS & TRAFFIC DETOUR BARRIERS ---
  // Warning Triangle Sign "ДОРОЖНЫЕ РАБОТЫ" at lz = +8.2
  const [sgn1X, sgn1Z] = toW(0, 8.2);
  sParts.push(partCyl(sgn1X, 0.95, sgn1Z, 0.04, 0.04, 1.9, 6, '#cbd5e1', 0, 0, rotY));
  sParts.push(partBox(sgn1X, 1.92, sgn1Z, 1.15, 0.98, 0.04, '#dc2626', rotY));
  sParts.push(partBox(sgn1X, 1.92, sgn1Z + 0.025, 0.82, 0.72, 0.04, '#dce4ee', rotY));
  sParts.push(partBox(sgn1X, 1.86, sgn1Z + 0.05, 0.38, 0.45, 0.04, '#0f172a', rotY)); // worker silhouette

  // Directional Chevron Detour Sign "ОБЪЕЗД >>>" at lz = +6.2
  const [sgn2X, sgn2Z] = toW(4.2, 6.2);
  sParts.push(partBox(sgn2X, 1.45, sgn2Z, 1.85, 0.65, 0.05, '#dc2626', rotY));
  sParts.push(partBox(sgn2X, 1.45, sgn2Z + 0.03, 1.65, 0.48, 0.04, '#dce4ee', rotY));
  for (let c = -2; c <= 2; c++) {
    const [arrX, arrZ] = toW(4.2 + c * 0.32, 6.25);
    sParts.push(partBox(arrX, 1.45, arrZ, 0.18, 0.34, 0.03, '#dc2626', rotY, 0, 0.42));
  }

  // Red and White striped safety barricades
  for (let b = 0; b < 4; b++) {
    const [barX, barZ] = toW(-4.8 + b * 2.2, 5.2);
    sParts.push(partBox(barX, 0.42, barZ, 1.85, 0.82, 0.38, b % 2 === 0 ? '#dc2626' : '#dce4ee', rotY));
    sParts.push(partBox(barX, 0.88, barZ, 0.22, 0.14, 0.22, '#f59e0b', rotY));
  }

  // Traffic Cones with white reflective stripes
  for (let c = 0; c < 5; c++) {
    const [cnX, cnZ] = toW(1.8 + c * 0.95, -2.5 - c * 1.4);
    sParts.push(partBox(cnX, 0.03, cnZ, 0.45, 0.05, 0.45, '#ea580c', rotY));
    sParts.push(partCyl(cnX, 0.42, cnZ, 0.06, 0.22, 0.78, 8, '#ea580c', 0, 0, rotY));
    sParts.push(partCyl(cnX, 0.46, cnZ, 0.12, 0.15, 0.22, 8, '#dce4ee', 0, 0, rotY)); // reflective band
  }

  // --- CONSTRUCTION WORKERS' LUNCH BREAK STATION (Обеденный перерыв) ---
  const [tbX, tbZ] = toW(5.4, -4.5);
  // Sturdy wooden picnic table with benches
  sParts.push(partBox(tbX, 0.72, tbZ, 2.25, 0.08, 1.05, '#78350f', rotY));
  sParts.push(partBox(tbX, 0.36, tbZ, 0.14, 0.72, 0.82, '#451a03', rotY));
  for (const sgn of [-1, 1]) {
    const [bnX, bnZ] = toW(5.4, -4.5 + sgn * 0.82);
    sParts.push(partBox(bnX, 0.42, bnZ, 2.25, 0.07, 0.34, '#78350f', rotY));
  }
  // Thermos flask, lunchboxes and mugs on the lunch table
  const [thX, thZ] = toW(5.1, -4.5);
  sParts.push(partCyl(thX, 0.94, thZ, 0.07, 0.07, 0.38, 8, '#cbd5e1', 0, 0, rotY));
  const [lb1X, lb1Z] = toW(5.6, -4.4);
  sParts.push(partBox(lb1X, 0.82, lb1Z, 0.32, 0.14, 0.24, '#0284c7', rotY));
  const [lb2X, lb2Z] = toW(5.75, -4.65);
  sParts.push(partBox(lb2X, 0.82, lb2Z, 0.28, 0.14, 0.22, '#16a34a', rotY));
}

/**
 * 19. Дворик с классиками на асфальте (прыжки на одной ноге по квадратикам), рисунками мелом (солнышко, трава, цветы)
 *     и огороженным земельным участком с клумбами, березкой и скамейками!
 */
function appendChalkHopscotchCourtyard(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number,
  rng: () => number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // --- 1. HOPSCOTCH (КЛАССИКИ 1-10) ON ASPHALT ---
  const cellSpecs: Array<{ cx: number; cz: number; w: number; d: number; col: string }> = [
    { cx: 0, cz: -2.35, w: 0.95, d: 0.9, col: '#f8fafc' },
    { cx: 0, cz: -1.45, w: 0.95, d: 0.9, col: '#38bdf8' },
    { cx: 0, cz: -0.55, w: 0.95, d: 0.9, col: '#f43f5e' },
    { cx: -0.52, cz: 0.38, w: 0.95, d: 0.9, col: '#fbbf24' },
    { cx: 0.52, cz: 0.38, w: 0.95, d: 0.9, col: '#4ade80' },
    { cx: 0, cz: 1.32, w: 0.95, d: 0.9, col: '#c084fc' },
    { cx: -0.52, cz: 2.25, w: 0.95, d: 0.9, col: '#fb7185' },
    { cx: 0.52, cz: 2.25, w: 0.95, d: 0.9, col: '#38bdf8' },
    { cx: -0.48, cz: 3.18, w: 0.92, d: 0.92, col: '#facc15' },
    { cx: 0.48, cz: 3.18, w: 0.92, d: 0.92, col: '#e879f9' },
  ];

  for (let c = 0; c < cellSpecs.length; c++) {
    const cs = cellSpecs[c];
    const [sqX, sqZ] = toW(cs.cx, cs.cz);
    // Outer chalk perimeter box
    sParts.push(partBox(sqX, 0.016, sqZ, cs.w, 0.018, cs.d, '#e2e8f0', rotY));
    // Dark asphalt fill inside cell
    sParts.push(partBox(sqX, 0.019, sqZ, cs.w - 0.08, 0.018, cs.d - 0.08, '#1e293b', rotY));
    // Colored chalk digit mark in cell center
    sParts.push(partBox(sqX, 0.024, sqZ, 0.28, 0.015, 0.42, cs.col, rotY));
  }
  // Semicircular "ДОМ / НЕБО" head at the top of hopscotch
  const [headX, headZ] = toW(0, 3.82);
  sParts.push(partCyl(headX, 0.02, headZ, 1.05, 1.05, 0.018, 12, '#38bdf8', 0, 0, rotY));

  // --- 2. COLORFUL CHALK ART ON ASPHALT (Солнышко с лучами, трава, цветы) ---
  // Smiling Chalk Sun with 8 rays at (+2.4, 0.6)
  const [sunX, sunZ] = toW(2.4, 0.6);
  sParts.push(partCyl(sunX, 0.022, sunZ, 0.55, 0.55, 0.018, 12, '#fde047', 0, 0, rotY));
  for (let r = 0; r < 8; r++) {
    const rayAng = (r / 8) * Math.PI * 2;
    const [rx, rz] = toW(2.4 + Math.cos(rayAng) * 0.85, 0.6 + Math.sin(rayAng) * 0.85);
    sParts.push(partBox(rx, 0.024, rz, 0.12, 0.015, 0.38, '#facc15', rotY + rayAng));
  }

  // Chalk Flowers & Grass beside sun
  for (let f = 0; f < 3; f++) {
    const [flX, flZ] = toW(2.1 + f * 0.58, -1.2);
    sParts.push(partBox(flX, 0.022, flZ, 0.06, 0.015, 0.42, '#22c55e', rotY)); // stem
    sParts.push(partCyl(flX, 0.025, flZ + 0.22, 0.16, 0.16, 0.018, 8, f % 2 === 0 ? '#f43f5e' : '#e879f9', 0, 0, rotY)); // blossom
  }
  // Chalk green grass patch
  for (let g = 0; g < 7; g++) {
    const [grX, grZ] = toW(1.6 + g * 0.34, -1.6);
    sParts.push(partBox(grX, 0.022, grZ, 0.04, 0.015, 0.22, '#4ade80', rotY + (g % 3 - 1) * 0.25));
  }

  // --- 3. ОГОРОЖЕННЫЙ ЗЕМЕЛЬНЫЙ УЧАСТОК С КЛУМБАМИ, БЕРЕЗКОЙ И СКАМЕЙКАМИ ---
  const [garX, garZ] = toW(-4.5, 0.4);
  sParts.push(partBox(garX, 0.12, garZ, 4.4, 0.22, 6.8, '#15803d', rotY));

  // Decorative courtyard picket / metal fence surrounding the parcel
  const postSpecs: Array<[number, number]> = [
    [-2.2, -3.4], [2.2, -3.4], [-2.2, 3.4], [2.2, 3.4],
    [-2.2, 0], [2.2, 0], [0, -3.4], [0, 3.4]
  ];
  for (const [px, pz] of postSpecs) {
    const [pwx, pwz] = toW(-4.5 + px, 0.4 + pz);
    sParts.push(partBox(pwx, 0.48, pwz, 0.12, 0.95, 0.12, '#e2e8f0', rotY));
    sParts.push(partBox(pwx, 0.98, pwz, 0.15, 0.08, 0.15, '#16a34a', rotY)); // post cap
  }
  // Fence horizontal cross rails
  const [rw1x, rw1z] = toW(-4.5 - 2.2, 0.4);
  const [rw2x, rw2z] = toW(-4.5 + 2.2, 0.4);
  sParts.push(partBox(rw1x, 0.52, rw1z, 0.05, 0.08, 6.8, '#e2e8f0', rotY));
  sParts.push(partBox(rw2x, 0.52, rw2z, 0.05, 0.08, 6.8, '#e2e8f0', rotY));
  const [rn1x, rn1z] = toW(-4.5, 0.4 + 3.4);
  const [rn2x, rn2z] = toW(-4.5, 0.4 - 3.4);
  sParts.push(partBox(rn1x, 0.52, rn1z, 4.4, 0.08, 0.05, '#e2e8f0', rotY));
  sParts.push(partBox(rn2x, 0.52, rn2z, 4.4, 0.08, 0.05, '#e2e8f0', rotY));

  // Courtyard Birch Tree inside fenced garden
  const [treeX, treeZ] = toW(-4.5, -1.1);
  appendTree3D(sParts, treeX, treeZ, 'birch', 0.92, rng, false);

  // Blooming Flowerbed ring around birch tree (fits well inside fenced parcel)
  appendMultiTierFlowerbed(sParts, lParts, treeX, treeZ, 2.0, 2.0, rotY, rng);

  // Ornamental flowering lilac/hydrangea shrub inside garden
  const [shX, shZ] = toW(-4.5, 2.0);
  sParts.push(partCrownSphere(shX, 0.85, shZ, 0.78, 0.7, 0.78, '#16a34a'));
  sParts.push(partCrownSphere(shX, 1.15, shZ, 0.6, 0.52, 0.6, '#c084fc'));

  // Courtyard park benches facing the kids playing hopscotch (+Z)
  const [bn1x, bn1z] = toW(2.4, -2.9);
  appendParkBench(sParts, bn1x, bn1z, rotY);
  const [bn2x, bn2z] = toW(0, -3.8);
  appendParkBench(sParts, bn2x, bn2z, rotY);
}

/**
 * 20. Величественный ансамбль фонтанов: большая центральная гранитная чаша с каскадом брызг
 *     и 4 малых чаши-спутника вокруг со струями воды, скамейками для отдыхающих и местом для голубей!
 */
function appendGrandFountainEnsemble(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number,
  rng: () => number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Decorative radial stone plaza medallion (diameter 21.2m)
  sParts.push(partCyl(x, 0.018, z, 10.6, 10.6, 0.025, 20, '#334155'));
  sParts.push(partCyl(x, 0.024, z, 7.8, 7.8, 0.02, 18, '#475569'));

  // --- 1. CENTRAL GRAND FOUNTAIN BASIN (Большая чаша) ---
  // Outer granite coping lip (diameter 7.8m, height 0.68m)
  sParts.push(partCyl(x, 0.35, z, 3.75, 3.95, 0.7, 14, '#1e293b'));
  // Deep wet basin floor beneath animated shader water surface (avoids Z-fighting)
  sParts.push(partCyl(x, 0.56, z, 3.45, 3.45, 0.04, 14, '#082f49'));
  // Tier 1 central stone pedestal + lower overflow basin dish
  sParts.push(partCyl(x, 1.15, z, 0.75, 0.95, 1.05, 10, '#475569'));
  sParts.push(partCyl(x, 1.72, z, 1.95, 1.45, 0.32, 12, '#64748b'));
  sParts.push(partCyl(x, 1.83, z, 1.72, 1.72, 0.04, 12, '#0c4a6e'));
  // Tier 2 central sculpted spout pedestal
  sParts.push(partCyl(x, 2.35, z, 0.42, 0.58, 0.95, 8, '#94a3b8'));
  sParts.push(partCyl(x, 2.86, z, 0.16, 0.24, 0.16, 8, '#fbbf24'));

  // Brass spray nozzles in circular ring (12 nozzles spraying inward/upward)
  for (let n = 0; n < 12; n++) {
    const nAng = (n / 12) * Math.PI * 2;
    const nx = x + Math.cos(nAng) * 2.65;
    const nz = z + Math.sin(nAng) * 2.65;
    sParts.push(partCyl(nx, 0.68, nz, 0.04, 0.04, 0.12, 6, '#fbbf24'));
  }

  // --- 2. 4 SATELLITE FOUNTAIN BASINS (Малые чаши вокруг) ---
  const satOffsets: Array<[number, number]> = [
    [-5.6, -5.6], [5.6, -5.6], [-5.6, 5.6], [5.6, 5.6]
  ];
  for (const [sx, sz] of satOffsets) {
    const [swx, swz] = toW(sx, sz);
    sParts.push(partCyl(swx, 0.28, swz, 1.25, 1.38, 0.56, 10, '#334155'));
    sParts.push(partCyl(swx, 0.46, swz, 1.12, 1.12, 0.04, 10, '#082f49'));
    sParts.push(partCyl(swx, 0.82, swz, 0.26, 0.38, 0.68, 8, '#64748b'));
    sParts.push(partCyl(swx, 1.18, swz, 0.1, 0.14, 0.1, 8, '#fbbf24'));
  }

  // --- 3. CIRCULAR PROMENADE PARK BENCHES, FLOWERBEDS & PIGEON SEED PATCH ---
  for (let b = 0; b < 6; b++) {
    const bAng = (b / 6) * Math.PI * 2 + Math.PI / 6;
    const blx = Math.cos(bAng) * 9.55;
    const blz = Math.sin(bAng) * 9.55;
    const [bx, bz] = toW(blx, blz);
    appendParkBench(sParts, bx, bz, rotY + Math.atan2(-blx, -blz));
  }

  // Circular low topiary flowerbeds between satellite fountains (clear of outer benches)
  for (let f = 0; f < 4; f++) {
    const fAng = (f / 4) * Math.PI * 2;
    const flx = Math.cos(fAng) * 6.45;
    const flz = Math.sin(fAng) * 6.45;
    const [fx, fz] = toW(flx, flz);
    appendMultiTierFlowerbed(sParts, lParts, fx, fz, 3.2, 1.8, rotY + Math.atan2(-flx, -flz), rng);
  }

  // Sunflower seed patch for pigeons on open stone plaza wedge near bench #0
  const [spX, spZ] = toW(4.8, 1.8);
  appendPigeonSeedPatch(sParts, spX, spZ, rotY);
}

/**
 * 21. Линейка дворовых гаражей (кирпичные боксы с металлическими воротами, номерами,
 *     фонарями над входом и выезжающими автомобилями жителей)!
 */
function appendResidentialGarageRow(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  x: number,
  z: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    x + lx * cosR + lz * sinR,
    z - lx * sinR + lz * cosR,
  ];

  // Concrete driveway apron sloping in front of the garages (width: 14.6m, depth: 4.4m)
  const [apX, apZ] = toW(0, 4.2);
  sParts.push(partBox(apX, 0.03, apZ, 14.6, 0.05, 4.4, '#334155', rotY));

  // Main Brick Garage Block (4 garage bays side-by-side)
  const [gbX, gbZ] = toW(0, -0.6);
  sParts.push(partBox(gbX, 1.48, gbZ, 14.0, 2.95, 6.2, '#57534e', rotY));
  sParts.push(partBox(gbX, 3.02, gbZ - 0.15, 14.4, 0.18, 6.6, '#475569', rotY, -0.06));

  // Front brick piers separating the 4 garage bays
  const pierXs = [-6.75, -3.38, 0, 3.38, 6.75];
  for (const px of pierXs) {
    const [pwx, pwz] = toW(px, 2.45);
    sParts.push(partBox(pwx, 1.42, pwz, 0.45, 2.85, 0.35, '#78350f', rotY));
  }

  // 4 Garage Doors & Entrance Portals
  const baySpecs = [
    { lx: -5.06, col: '#1e293b', isOpen: false },
    { lx: -1.69, col: '#0369a1', isOpen: true }, // Open active garage bay where car starts & drives out!
    { lx: 1.69, col: '#0f172a', isOpen: false },
    { lx: 5.06, col: '#334155', isOpen: false },
  ];

  for (let b = 0; b < baySpecs.length; b++) {
    const bs = baySpecs[b];
    const [doorX, doorZ] = toW(bs.lx, 2.42);

    if (bs.isOpen) {
      // Concrete interior floor + illuminated ceiling strip
      const [intX, intZ] = toW(bs.lx, -0.6);
      sParts.push(partBox(intX, 0.05, intZ, 2.8, 0.06, 5.6, '#1e293b', rotY));
      lParts.push(partBox(intX, 2.85, intZ, 0.12, 0.04, 3.6, new THREE.Color('#ebd280').multiplyScalar(1.04), rotY));
      // Tool rack and spare tires on back wall
      const [shX, shZ] = toW(bs.lx - 1.05, -2.8);
      sParts.push(partBox(shX, 1.25, shZ, 0.65, 2.1, 0.45, '#451a03', rotY));
      const [trX, trZ] = toW(bs.lx + 1.05, -2.5);
      sParts.push(partCyl(trX, 0.38, trZ, 0.38, 0.38, 0.28, 10, '#090d16', Math.PI / 2, 0, rotY));
      // Retracted roll-up door coiled up at the top
      sParts.push(partBox(doorX, 2.58, doorZ, 2.85, 0.42, 0.32, bs.col, rotY));
    } else {
      // Closed corrugated steel garage gate + padlock & handle
      sParts.push(partBox(doorX, 1.25, doorZ, 2.88, 2.45, 0.08, bs.col, rotY));
      for (let rib = -3; rib <= 3; rib++) {
        const [rbX, rbZ] = toW(bs.lx, 2.45);
        sParts.push(partBox(rbX, 1.25 + rib * 0.32, rbZ, 2.85, 0.06, 0.04, '#0f172a', rotY));
      }
      const [hndX, hndZ] = toW(bs.lx, 2.48);
      sParts.push(partBox(hndX, 1.15, hndZ, 0.22, 0.06, 0.06, '#cbd5e1', rotY));
    }

    // Numbered Plaque "ГАРАЖ №X" above door
    const [numX, numZ] = toW(bs.lx, 2.65);
    sParts.push(partBox(numX, 2.72, numZ, 0.72, 0.22, 0.04, '#1e293b', rotY));
    sParts.push(partBox(numX, 2.72, numZ + 0.02, 0.58, 0.14, 0.03, '#dce4ee', rotY));

    // Exterior bulkhead lamp fixture with warm light above door
    const [lmpX, lmpZ] = toW(bs.lx, 2.78);
    sParts.push(partBox(lmpX, 2.85, lmpZ, 0.16, 0.16, 0.12, '#334155', rotY));
    lParts.push(
      partCrownSphere(lmpX, 2.85, lmpZ + 0.06, 0.09, 0.09, 0.09, new THREE.Color('#ebe07d').multiplyScalar(1.06))
    );
  }

  // Authentic colorful street graffiti piece on side brick wall of garage block:
  const [grfX, grfZ] = toW(-7.02, -0.6);
  sParts.push(partBox(grfX, 1.45, grfZ, 0.04, 1.65, 3.8, '#ec4899', rotY));
  sParts.push(partBox(grfX - 0.01 * sinR, 1.45, grfZ + 0.01 * cosR, 0.04, 1.25, 2.8, '#06b6d4', rotY));
  sParts.push(partBox(grfX - 0.02 * sinR, 1.55, grfZ + 0.02 * cosR, 0.04, 0.75, 1.8, '#facc15', rotY));
  // Street spray tag on closed garage door:
  const [tgX, tgZ] = toW(-5.06, 2.47);
  sParts.push(partBox(tgX, 1.22, tgZ, 1.8, 0.95, 0.04, '#a855f7', rotY));
  sParts.push(partBox(tgX, 1.22, tgZ + 0.01, 1.35, 0.65, 0.04, '#38bdf8', rotY));

  // Courtyard waste dumpster beside garages
  const [dmpX, dmpZ] = toW(7.6, 2.2);
  sParts.push(partBox(dmpX, 0.65, dmpZ, 1.25, 1.25, 1.25, '#15803d', rotY));
  sParts.push(partBox(dmpX, 1.3, dmpZ, 1.35, 0.08, 1.35, '#0f172a', rotY));

  // --- 5. RESIDENTIAL MULTI-STORY BUILDING FACADE & ELEVATED ENTRANCE PORCH (-8.5, 11.8) ---
  // Deepened to 6.2m & grounded down to Y = -0.20m so zero edges hover above pavement!
  const [bfX, bfZ] = toW(-8.5, 11.8);
  sParts.push(partBox(bfX, 7.4, bfZ, 13.8, 15.2, 6.2, '#334155', rotY));
  // Warm lit residential apartment windows on upper floors
  for (let floor = 0; floor < 3; floor++) {
    const fy = 4.8 + floor * 3.4;
    for (let wx = -4.5; wx <= 4.5; wx += 2.25) {
      const [winX, winZ] = toW(-8.5 + wx, 8.65);
      sParts.push(partBox(winX, fy, winZ, 1.25, 1.45, 0.12, '#1e293b', rotY));
      lParts.push(
        partBox(
          winX,
          fy,
          winZ + 0.02,
          1.05,
          1.25,
          0.06,
          new THREE.Color((floor + wx) % 2 === 0 ? '#e8ce7a' : '#ebe07d').multiplyScalar(0.95),
          rotY
        )
      );
    }
  }

  // Elevated Concrete Porch Landing at Y = 0.94m (grounded to Y = -0.20m)
  const [lpX, lpZ] = toW(-8.5, 8.4);
  sParts.push(partBox(lpX, 0.38, lpZ, 3.44, 1.16, 2.48, '#475569', rotY));

  // 5 Progressive Concrete Steps (risers and treads) down to & below pavement level
  for (let s = 1; s <= 5; s++) {
    const sy = 0.94 - s * 0.17;
    const [stX, stZ] = toW(-8.5, 7.2 - (s - 1) * 0.36);
    sParts.push(partBox(stX, (sy - 0.2) * 0.5, stZ, 3.42, sy + 0.2, 0.42, '#64748b', rotY));
    sParts.push(partBox(stX, sy + 0.02, stZ, 3.46, 0.05, 0.44, '#94a3b8', rotY));
  }

  // Concrete Cheek Walls flanking the stairs with graffiti street art & steel handrails
  const [cw1X, cw1Z] = toW(-8.5 - 1.76, 6.5);
  const [cw2X, cw2Z] = toW(-8.5 + 1.76, 6.5);
  sParts.push(partBox(cw1X, 0.55, cw1Z, 0.24, 1.5, 3.88, '#334155', rotY));
  sParts.push(partBox(cw2X, 0.55, cw2Z, 0.24, 1.5, 3.88, '#334155', rotY));
  // Steel Handrails
  sParts.push(partBox(cw1X, 1.36, cw1Z, 0.08, 0.08, 3.8, '#cbd5e1', rotY));
  sParts.push(partBox(cw2X, 1.36, cw2Z, 0.08, 0.08, 3.8, '#cbd5e1', rotY));

  // Colorful street graffiti tag on the left cheek wall of the подъезд!
  const [grfStX, grfStZ] = toW(-8.5 - 1.88, 6.5);
  sParts.push(partBox(grfStX, 0.72, grfStZ, 0.04, 0.75, 2.2, '#f43f5e', rotY));
  sParts.push(partBox(grfStX - 0.01 * sinR, 0.72, grfStZ + 0.01 * cosR, 0.04, 0.55, 1.6, '#38bdf8', rotY));
  sParts.push(partBox(grfStX - 0.02 * sinR, 0.82, grfStZ + 0.02 * cosR, 0.04, 0.35, 0.9, '#facc15', rotY));

  // Entrance Doorway, Lit Vestibule Alcove and Steel Door
  const [drX, drZ] = toW(-8.5 - 0.38, 8.68);
  sParts.push(partBox(drX, 2.06, drZ, 1.15, 2.25, 0.08, '#1e293b', rotY));
  // Warm lit vestibule glass transom
  lParts.push(partBox(drX, 2.15, drZ - 0.04, 1.95, 2.45, 0.08, new THREE.Color('#e8ce7a').multiplyScalar(0.96), rotY));

  // GLOWING ДОМОФОН NUMERIC INTERCOM UNIT on right doorframe (Y = 2.12m)
  const [dmX, dmZ] = toW(-8.5 + 0.78, 8.68);
  sParts.push(partBox(dmX, 2.12, dmZ, 0.26, 0.44, 0.08, '#0f172a', rotY));
  // Glowing cyan numeric LED display
  lParts.push(partBox(dmX, 2.24, dmZ + 0.045, 0.2, 0.14, 0.03, new THREE.Color('#22d3ee').multiplyScalar(1.16), rotY));
  // Illuminated amber keypad buttons
  lParts.push(partBox(dmX, 2.02, dmZ + 0.045, 0.18, 0.2, 0.03, new THREE.Color('#e8cc46').multiplyScalar(1.06), rotY));

  // Overhead Sturdy Canopy (козырёк) with warm porch lantern fixture
  const [cnX, cnZ] = toW(-8.5, 7.8);
  sParts.push(partBox(cnX, 3.65, cnZ, 3.8, 0.24, 2.8, '#1e293b', rotY));
  lParts.push(partBox(cnX, 3.52, cnZ, 1.8, 0.08, 0.6, new THREE.Color('#ebe07d').multiplyScalar(1.06), rotY));

  // Entrance plaque "ПОДЪЕЗД №1" mounted flush on facade directly above canopy!
  const [plqX, plqZ] = toW(-8.5, 8.62);
  sParts.push(partBox(plqX, 4.08, plqZ, 1.4, 0.28, 0.05, '#1e293b', rotY));
  sParts.push(partBox(plqX, 4.08, plqZ + 0.025, 1.25, 0.2, 0.03, '#dce4ee', rotY));

  // Park bench beside the entrance stairs (trash urn is dynamic & knockable)
  const [bnX, bnZ] = toW(-8.5 - 2.65, 5.8);
  appendParkBench(sParts, bnX, bnZ, rotY + Math.PI / 2);

  // Paved concrete walkway connecting entrance steps to courtyard driveway
  const [pwX, pwZ] = toW(-8.5, 3.8);
  sParts.push(partBox(pwX, 0.025, pwZ, 2.4, 0.04, 3.6, '#475569', rotY));

  // --- 6. COMMERCIAL OFFICE TOWER FACADE & ENTRANCE PORTAL (17.5, 11.8) ---
  const [ofX, ofZ] = toW(17.5, 11.8);
  sParts.push(partBox(ofX, 8.4, ofZ, 14.2, 17.2, 6.2, '#0f172a', rotY));
  // Corporate glass curtain wall grids
  for (let fl = 0; fl < 4; fl++) {
    const ofy = 4.6 + fl * 3.2;
    for (let ox = -5.0; ox <= 5.0; ox += 2.5) {
      const [owX, owZ] = toW(17.5 + ox, 8.65);
      sParts.push(partBox(owX, ofy, owZ, 2.1, 2.3, 0.08, '#0284c7', rotY));
      lParts.push(partBox(owX, ofy, owZ + 0.02, 1.95, 2.15, 0.04, new THREE.Color('#38bdf8').multiplyScalar(1.0), rotY));
    }
  }

  // Modern corporate cantilever glass canopy over entrance
  const [ocX, ocZ] = toW(17.5, 8.2);
  sParts.push(partBox(ocX, 3.85, ocZ, 6.8, 0.22, 3.2, '#334155', rotY));
  lParts.push(partBox(ocX, 3.74, ocZ, 6.2, 0.08, 2.6, new THREE.Color('#38bdf8').multiplyScalar(1.04), rotY));

  // Glowing illuminated corporate sign: "БИЗНЕС-ЦЕНТР · OFFICE TOWER"
  const [sgnX, sgnZ] = toW(17.5, 8.25);
  lParts.push(partBox(sgnX, 4.25, sgnZ, 5.8, 0.52, 0.08, new THREE.Color('#5ad3ea').multiplyScalar(1.12), rotY));

  // Sliding glass entrance doors with illuminated warm reception foyer
  const [foyerX, foyerZ] = toW(17.5, 8.65);
  lParts.push(partBox(foyerX, 1.85, foyerZ, 4.4, 3.2, 0.12, new THREE.Color('#e8ce7a').multiplyScalar(0.96), rotY));
  sParts.push(partBox(foyerX, 1.85, foyerZ + 0.05, 4.6, 3.3, 0.06, '#0f172a', rotY));

  // Paved office driveway apron & parking bay for resident's car (z=3.0..7.8, clear of z=8.65 facade)
  const [opX, opZ] = toW(17.5, 5.4);
  sParts.push(partBox(opX, 0.025, opZ, 7.4, 0.04, 6.0, '#334155', rotY));
  // White parking stall stripes framing Z = 6.0 parallel stall
  const [pk1X, pk1Z] = toW(17.5, 4.5);
  const [pk2X, pk2Z] = toW(17.5, 7.3);
  sParts.push(partBox(pk1X, 0.03, pk1Z, 5.2, 0.015, 0.12, '#dce4ee', rotY));
  sParts.push(partBox(pk2X, 0.03, pk2Z, 5.2, 0.015, 0.12, '#dce4ee', rotY));

  // --- 7. COURTYARD CHILDREN'S PLAYGROUND & CHALK ART (Классики 1..10, солнышко, качели и песочница) ---
  // Located right in the courtyard apron beside garages and residential building porch!
  const [pgX, pgZ] = toW(10.5, 2.2);
  sParts.push(partBox(pgX, 0.02, pgZ, 6.4, 0.03, 5.2, '#1e293b', rotY));

  // Numbered Hopscotch Court (Классики 1..10) drawn in colorful chalk on the asphalt
  const hopCoords: Array<{ lx: number; lz: number; col: string; digit: number }> = [
    { lx: 0, lz: -1.8, col: '#f8fafc', digit: 1 },
    { lx: 0, lz: -1.2, col: '#fde047', digit: 2 },
    { lx: 0, lz: -0.6, col: '#38bdf8', digit: 3 },
    { lx: -0.38, lz: 0.0, col: '#ec4899', digit: 4 },
    { lx: 0.38, lz: 0.0, col: '#ec4899', digit: 5 },
    { lx: 0, lz: 0.6, col: '#a855f7', digit: 6 },
    { lx: -0.38, lz: 1.2, col: '#22c55e', digit: 7 },
    { lx: 0.38, lz: 1.2, col: '#22c55e', digit: 8 },
    { lx: 0, lz: 1.8, col: '#fb923c', digit: 9 },
    { lx: 0, lz: 2.3, col: '#06b6d4', digit: 10 },
  ];
  for (const hc of hopCoords) {
    const [hsqX, hsqZ] = toW(10.5 + hc.lx, 2.2 + hc.lz);
    // Chalk outer outline
    sParts.push(partBox(hsqX, 0.025, hsqZ, 0.62, 0.015, 0.52, '#dce4ee', rotY));
    sParts.push(partBox(hsqX, 0.026, hsqZ, 0.54, 0.015, 0.44, '#1e293b', rotY));
    // Chalk digit mark
    sParts.push(partBox(hsqX, 0.028, hsqZ, 0.22, 0.015, 0.28, hc.col, rotY));
  }
  // Semicircular "ДОМ / НЕБО" head at the top of hopscotch
  const [hHeadX, hHeadZ] = toW(10.5, 4.8);
  sParts.push(partCyl(hHeadX, 0.024, hHeadZ, 0.65, 0.65, 0.018, 10, '#38bdf8', 0, 0, rotY));

  // Colorful Chalk Sun with 8 rays drawn on asphalt at (+1.8, -1.2)
  const [snX, snZ] = toW(12.2, 1.2);
  sParts.push(partCyl(snX, 0.026, snZ, 0.42, 0.42, 0.018, 10, '#fde047', 0, 0, rotY));
  for (let r = 0; r < 8; r++) {
    const rayAng = (r / 8) * Math.PI * 2;
    const [rx, rz] = toW(12.2 + Math.cos(rayAng) * 0.65, 1.2 + Math.sin(rayAng) * 0.65);
    sParts.push(partBox(rx, 0.027, rz, 0.08, 0.015, 0.28, '#facc15', rotY + rayAng));
  }

  // Chalk Flowers & Green Grass Blades beside sun
  for (let f = 0; f < 3; f++) {
    const [flX, flZ] = toW(12.0 + f * 0.45, 0.2);
    sParts.push(partBox(flX, 0.026, flZ, 0.05, 0.015, 0.32, '#22c55e', rotY));
    sParts.push(partCyl(flX, 0.028, flZ + 0.16, 0.12, 0.12, 0.018, 8, f % 2 === 0 ? '#f43f5e' : '#e879f9', 0, 0, rotY));
  }

  // Children's Playground Swings (яркий А-образный каркас; левая секция 8.15 динамическая в urbanLife!)
  const [swX, swZ] = toW(8.8, 1.4);
  const [swLx, swLz] = toW(8.8 - 1.4, 1.4);
  const [swRx, swRz] = toW(8.8 + 1.4, 1.4);
  // Red & Cyan A-frames
  sParts.push(partBox(swLx, 1.45, swLz, 0.1, 2.9, 0.1, '#ef4444', rotY, 0.16));
  sParts.push(partBox(swLx, 1.45, swLz, 0.1, 2.9, 0.1, '#ef4444', rotY, -0.16));
  sParts.push(partBox(swRx, 1.45, swRz, 0.1, 2.9, 0.1, '#06b6d4', rotY, 0.16));
  sParts.push(partBox(swRx, 1.45, swRz, 0.1, 2.9, 0.1, '#06b6d4', rotY, -0.16));
  // Horizontal steel top beam
  sParts.push(partBox(swX, 2.85, swZ, 3.1, 0.12, 0.12, '#f59e0b', rotY));
  // Right idle suspended swing seat & chains (left bay lx = 8.15 is animated dynamically in urbanLife!)
  const [rSeatX, rSeatZ] = toW(8.8 + 0.65, 1.4);
  sParts.push(partBox(rSeatX, 0.45, rSeatZ, 0.55, 0.06, 0.28, '#1e293b', rotY));
  const [rch1x, rch1z] = toW(8.8 + 0.42, 1.4);
  const [rch2x, rch2z] = toW(8.8 + 0.88, 1.4);
  sParts.push(partBox(rch1x, 1.62, rch1z, 0.02, 2.35, 0.02, '#cbd5e1', rotY));
  sParts.push(partBox(rch2x, 1.62, rch2z, 0.02, 2.35, 0.02, '#cbd5e1', rotY));

  // Wooden Sandbox with golden sand
  const [sbX, sbZ] = toW(8.8, 3.8);
  sParts.push(partBox(sbX, 0.15, sbZ, 2.4, 0.3, 2.4, '#b45309', rotY));
  sParts.push(partBox(sbX, 0.18, sbZ, 2.1, 0.25, 2.1, '#fde047', rotY)); // clean sand

  // Children's Slide (Детская дворовая горка со ступеньками и гладким скатом)
  const [sldX, sldZ] = toW(6.2, 2.2);
  // Ladder steps and platform at Y = 1.35m
  sParts.push(partBox(sldX, 0.68, sldZ - 1.2, 0.72, 1.35, 0.08, '#0284c7', rotY)); // ladder uprights
  for (let st = 1; st <= 4; st++) {
    sParts.push(partBox(sldX, st * 0.28, sldZ - 1.2, 0.65, 0.05, 0.14, '#38bdf8', rotY));
  }
  // Platform & side safety rails
  sParts.push(partBox(sldX, 1.32, sldZ - 0.7, 0.85, 0.08, 0.9, '#f59e0b', rotY));
  sParts.push(partBox(sldX - 0.42, 1.65, sldZ - 0.7, 0.06, 0.58, 0.9, '#ef4444', rotY));
  sParts.push(partBox(sldX + 0.42, 1.65, sldZ - 0.7, 0.06, 0.58, 0.9, '#ef4444', rotY));
  // Smooth slide chute descending to Y = 0.18m
  sParts.push(partBox(sldX, 0.72, sldZ + 0.55, 0.74, 0.06, 1.85, '#e11d48', rotY, -0.58));
  sParts.push(partBox(sldX - 0.38, 0.84, sldZ + 0.55, 0.06, 0.28, 1.85, '#f59e0b', rotY, -0.58));
  sParts.push(partBox(sldX + 0.38, 0.84, sldZ + 0.55, 0.06, 0.28, 1.85, '#f59e0b', rotY, -0.58));

  // Courtyard Children's Roundabout Carousel flush base pad (rotating deck, post & kids built dynamically in urbanLife)
  const [carX, carZ] = toW(12.8, -0.4);
  sParts.push(partCyl(carX, 0.022, carZ, 1.24, 1.24, 0.025, 14, '#1e293b', 0, 0, rotY));

  // Courtyard Domino & Chess Table with 2 benches for elderly neighbors
  const [tblX, tblZ] = toW(-13.2, 4.8);
  sParts.push(partBox(tblX, 0.38, tblZ, 0.12, 0.76, 0.12, '#334155', rotY)); // table central leg
  sParts.push(partBox(tblX, 0.76, tblZ, 1.35, 0.08, 1.15, '#78350f', rotY)); // table tabletop
  // Two wooden benches on opposite sides of domino/chess table
  const [db1X, db1Z] = toW(-13.2, 3.8);
  appendParkBench(sParts, db1X, db1Z, rotY);
  const [db2X, db2Z] = toW(-13.2, 5.8);
  appendParkBench(sParts, db2X, db2Z, rotY + Math.PI);

  // Basketball Hoop & Backboard on Garage Brick Pier Wall
  const [bballX, bballZ] = toW(-3.38, 2.65);
  // White/orange wooden backboard
  sParts.push(partBox(bballX, 3.1, bballZ, 1.45, 0.95, 0.08, '#dce4ee', rotY));
  sParts.push(partBox(bballX, 3.05, bballZ + 0.05, 0.55, 0.42, 0.02, '#ea580c', rotY)); // target square
  // Metal ring & net
  sParts.push(partBox(bballX, 2.78, bballZ + 0.35, 0.48, 0.04, 0.48, '#ef4444', rotY));
  sParts.push(partBox(bballX, 2.58, bballZ + 0.35, 0.38, 0.38, 0.38, '#e2e8f0', rotY));

  // Delivery Courier's Bicycle with Kickstand & Bright Thermal Box at entrance porch
  const [bkX, bkZ] = toW(-11.2, 5.2);
  // Wheels
  sParts.push(partCyl(bkX, 0.32, bkZ - 0.75, 0.32, 0.32, 0.05, 12, '#0f172a', 0, 0, rotY + Math.PI / 2));
  sParts.push(partCyl(bkX, 0.32, bkZ + 0.75, 0.32, 0.32, 0.05, 12, '#0f172a', 0, 0, rotY + Math.PI / 2));
  // Bicycle frame & handlebars
  sParts.push(partBox(bkX, 0.58, bkZ, 0.05, 0.05, 1.4, '#0284c7', rotY));
  sParts.push(partBox(bkX, 0.75, bkZ + 0.45, 0.05, 0.38, 0.05, '#0284c7', rotY));
  sParts.push(partBox(bkX, 0.92, bkZ + 0.45, 0.48, 0.05, 0.05, '#cbd5e1', rotY)); // handlebars
  // Courier bright yellow / green thermal delivery backpack on the luggage rack
  sParts.push(partBox(bkX, 0.82, bkZ - 0.45, 0.45, 0.48, 0.42, '#facc15', rotY));
  sParts.push(partBox(bkX + 0.02, 0.82, bkZ - 0.45, 0.46, 0.12, 0.32, '#15803d', rotY)); // reflective green brand stripe

  // Courtyard park bench beside the playground for resting parents
  const [pbnX, pbnZ] = toW(12.6, 3.6);
  appendParkBench(sParts, pbnX, pbnZ, rotY - Math.PI / 2);
}

function appendStreetMusicianPlaza(
  sParts: THREE.BufferGeometry[],
  lParts: THREE.BufferGeometry[],
  cx: number,
  cz: number,
  rotY: number
) {
  const cosR = Math.cos(rotY);
  const sinR = Math.sin(rotY);
  const toW = (lx: number, lz: number): [number, number] => [
    cx + lx * cosR + lz * sinR,
    cz - lx * sinR + lz * cosR,
  ];

  // 1. Granite paving stone performance rug / terrace
  const [padX, padZ] = toW(0, 0);
  sParts.push(partBox(padX, 0.02, padZ, 6.4, 0.04, 5.2, '#475569', rotY));
  sParts.push(partBox(padX, 0.03, padZ, 6.0, 0.02, 4.8, '#334155', rotY));

  // 2. Open Hard-Shell Acoustic Guitar Case lying on the ground facing pedestrians
  const [csX, csZ] = toW(0, 1.15);
  // Outer black textured case
  sParts.push(partBox(csX, 0.06, csZ, 1.25, 0.12, 0.52, '#18181b', rotY));
  // Deep burgundy velvet interior lining
  sParts.push(partBox(csX, 0.08, csZ, 1.18, 0.1, 0.46, '#831843', rotY));
  // Shiny gold & silver coins tossed by listeners into the case!
  for (let c = 0; c < 8; c++) {
    const coinCol = c % 2 === 0 ? '#f59e0b' : '#e2e8f0';
    const offsetX = -0.38 + (c % 4) * 0.24;
    const offsetZ = c < 4 ? -0.1 : 0.1;
    const [cX, cZ] = toW(offsetX, 1.15 + offsetZ);
    sParts.push(partCyl(cX, 0.14, cZ, 0.035, 0.035, 0.015, 8, coinCol, 0, 0, rotY));
  }

  // 3. Tip Felt Hat / Coin Bucket beside the case
  const [hatX, hatZ] = toW(0.95, 1.25);
  sParts.push(partCyl(hatX, 0.08, hatZ, 0.18, 0.22, 0.14, 12, '#3f3f46', 0, 0, rotY));
  sParts.push(partCyl(hatX, 0.16, hatZ, 0.12, 0.12, 0.02, 12, '#fbbf24', 0, 0, rotY)); // gold coin in hat

  // 4. Wooden musician stool
  const [stX, stZ] = toW(-0.95, 0.1);
  sParts.push(partCyl(stX, 0.22, stZ, 0.22, 0.24, 0.44, 10, '#78350f', 0, 0, rotY));

  // 4B. Two Large Concert PA Speaker Stacks + Floor Monitor Wedge + Boom Microphone Stand
  for (const sx of [-2.1, 2.1]) {
    const yaw = sx < 0 ? rotY + 0.22 : rotY - 0.22;
    const [spX, spZ] = toW(sx, -0.85);
    // Heavy subwoofer base + main full-range cabinet
    sParts.push(partBox(spX, 0.32, spZ, 0.64, 0.56, 0.54, '#0f172a', yaw));
    sParts.push(partBox(spX, 0.98, spZ, 0.56, 0.78, 0.46, '#18181b', yaw));
    // Metallic protective grille & corner bumpers
    const [grX, grZ] = toW(sx, -0.60);
    sParts.push(partBox(grX, 0.32, grZ, 0.52, 0.44, 0.04, '#1e293b', yaw));
    sParts.push(partBox(grX, 0.98, grZ, 0.46, 0.66, 0.04, '#27272a', yaw));
    // Circular 15" subwoofer & 12" woofer cones + tweeter horn
    sParts.push(partCyl(grX, 0.32, grZ + 0.02, 0.2, 0.2, 0.03, 14, '#09090b', Math.PI / 2, 0, yaw));
    sParts.push(partCyl(grX, 0.84, grZ + 0.02, 0.16, 0.16, 0.03, 14, '#09090b', Math.PI / 2, 0, yaw));
    sParts.push(partBox(grX, 1.18, grZ + 0.02, 0.22, 0.11, 0.03, '#334155', yaw));
    // Power & signal LED indicator on front corner
    lParts.push(partBox(grX, 1.32, grZ + 0.03, 0.05, 0.035, 0.02, new THREE.Color('#22c55e').multiplyScalar(1.06), yaw));
  }

  // Stage Floor Monitor Wedge facing the performers
  const [monX, monZ] = toW(0.45, 0.55);
  sParts.push(partBox(monX, 0.14, monZ, 0.52, 0.22, 0.34, '#18181b', rotY, 0.35));

  // Tall Boom Microphone Stand in front of Vocalist at (+0.55, -0.18), boom arm angled back to capsule (-0.40)
  const [micX, micZ] = toW(0.55, -0.18);
  sParts.push(partCyl(micX, 0.05, micZ, 0.22, 0.24, 0.06, 12, '#0f172a', 0, 0, rotY)); // cast-iron base
  sParts.push(partCyl(micX, 0.76, micZ, 0.02, 0.024, 1.42, 8, '#cbd5e1', 0, 0, rotY)); // chrome upright shaft
  const [boomX, boomZ] = toW(0.55, -0.29);
  sParts.push(partBox(boomX, 1.48, boomZ, 0.022, 0.022, 0.34, '#94a3b8', rotY, 0.2)); // boom arm reaching vocalist
  const [capX, capZ] = toW(0.55, -0.40);
  sParts.push(partCrownSphere(capX, 1.44, capZ, 0.042, 0.042, 0.042, '#e2e8f0')); // silver mesh mic capsule

  // 5. Warm vintage streetlamp + 220V Electrical Junction Box + Black Power Cables to speakers & building grid conduit!
  const [lpX, lpZ] = toW(-2.4, -1.8);
  sParts.push(partCyl(lpX, 1.8, lpZ, 0.06, 0.09, 3.6, 8, '#1e293b', 0, 0, rotY));
  sParts.push(partBox(lpX, 3.75, lpZ + 0.35, 0.05, 0.05, 0.75, '#1e293b', rotY));
  lParts.push(partBox(lpX, 3.7, lpZ + 0.65, 0.28, 0.36, 0.28, new THREE.Color('#ebe07d').multiplyScalar(1.06), rotY));

  // 220V Outdoor Distribution Box mounted on streetlamp pole with hazard plate & live power indicator
  const [boxX, boxZ] = toW(-2.34, -1.72);
  sParts.push(partBox(boxX, 1.15, boxZ, 0.24, 0.32, 0.16, '#334155', rotY));
  sParts.push(partBox(boxX, 1.15, boxZ + 0.085, 0.16, 0.12, 0.015, '#eab308', rotY));
  lParts.push(partBox(boxX, 1.26, boxZ + 0.088, 0.04, 0.03, 0.015, new THREE.Color('#ef4444').multiplyScalar(1.1), rotY));

  // Thick black insulated power cable: external feed under cable protector -> 220V box -> speakers & monitor
  const [dropX, dropZ] = toW(-2.34, -1.66);
  sParts.push(partCyl(dropX, 0.56, dropZ, 0.022, 0.022, 1.08, 6, '#09090b', 0, 0, rotY));
  const [feedX, feedZ] = toW(-2.4, -4.1);
  sParts.push(partBox(feedX, 0.042, feedZ, 0.18, 0.032, 4.4, '#18181b', rotY));
  sParts.push(partBox(feedX, 0.06, feedZ, 0.07, 0.014, 4.35, '#eab308', rotY));
  const [c1X, c1Z] = toW(-2.22, -1.25);
  sParts.push(partBox(c1X, 0.048, c1Z, 0.045, 0.03, 0.92, '#09090b', rotY + 0.26));
  const [c2X, c2Z] = toW(0, -1.02);
  sParts.push(partBox(c2X, 0.048, c2Z, 4.25, 0.03, 0.045, '#09090b', rotY));
  const [c3X, c3Z] = toW(0.45, -0.25);
  sParts.push(partBox(c3X, 0.048, c3Z, 0.04, 0.028, 1.55, '#09090b', rotY));

  // 6. Two park benches where listeners sit and enjoy the music
  const [bn1X, bn1Z] = toW(-2.2, 1.6);
  appendParkBench(sParts, bn1X, bn1Z, rotY + 0.4);
  const [bn2X, bn2z] = toW(2.2, 1.6);
  appendParkBench(sParts, bn2X, bn2z, rotY - 0.4);
}

export interface BlockLandscapeTemplate {
  solidGeo: THREE.BufferGeometry;
  lightGeo: THREE.BufferGeometry;
}

/**
 * Pre-bakes 12 rich urban block streetscape, sports-ground, playground & botanical layouts:
 * - Zero tree-in-billboard clipping (strictly respects `isInsideBillboardClearance`)
 * - Enclosed football cages, basketball courts, calisthenics rigs, tennis courts, ping-pong zones,
 *   skate/BMX parks, kids playgrounds with sandboxes, hot-dog stands & drink vending machine banks!
 */
export function buildSingleBlockLandscapeTemplate(
  t: number,
  track: <T extends { dispose: () => void }>(item: T) => T
): BlockLandscapeTemplate {
  const allSpecies: TreeSpecies[] = ['oak', 'maple', 'birch', 'poplar', 'spruce'];
  const umbrellaPalette = ['#e11d48', '#0284c7', '#059669', '#d97706', '#7c3aed', '#f43f5e'];

  const pickNaturalTreeScale = (rng: () => number): number => {
    const roll = rng();
    if (roll < 0.28) return 0.68 + rng() * 0.18;
    if (roll < 0.74) return 0.94 + rng() * 0.22;
    return 1.18 + rng() * 0.16;
  };

  const appendSafeTree = (
    sParts: THREE.BufferGeometry[],
    x: number,
    z: number,
    species: TreeSpecies,
    scale: number,
    rng: () => number,
    withPit = true
  ) => {
    // Guarantee 100% zero branch/canopy intersection with any billboard slot!
    if (isInsideBillboardClearance(x, z, 1.6)) {
      appendTrimmedHedge(sParts, x, z, 3.4, 0.92, Math.abs(x) > Math.abs(z) ? Math.PI / 2 : 0);
      return;
    }
    appendTree3D(sParts, x, z, species, scale, rng, withPit);
  };

  const safeIdx = ((t % LANDSCAPE_TEMPLATE_COUNT) + LANDSCAPE_TEMPLATE_COUNT) % LANDSCAPE_TEMPLATE_COUNT;
  const rng = mulberry32(307 + safeIdx * 89);
  const sParts: THREE.BufferGeometry[] = [];
  const lParts: THREE.BufferGeometry[] = [];
  const prevFast = fastPartMode;
  fastPartMode = true;
  try {

  const primarySpecies = allSpecies[safeIdx % allSpecies.length];
  const secondarySpecies = allSpecies[(safeIdx + 1) % allSpecies.length];
  const tertiarySpecies = allSpecies[(safeIdx + 2) % allSpecies.length];
  const courtyardSpecies = allSpecies[(safeIdx + 3) % allSpecies.length];
  const accentSpecies = allSpecies[(safeIdx + 4) % allSpecies.length];

    // Safe boulevard tree coordinates: clear of ±54m driveways ([-65..-43], [43..65]) AND clear of billboard bays!
    const westTreeZs = [-76, -15.5, 15.5, 32, 76];
    const eastTreeZs = [-71, -32, -15.5, 15.5, 76];
    const northTreeXs = [-76, -32, -15.5, 15.5, 71];
    const southTreeXs = [-76, -15.5, 15.5, 32, 76];

    for (let i = 0; i < westTreeZs.length; i++) {
      appendSafeTree(
        sParts,
        -87.5,
        westTreeZs[i],
        [primarySpecies, secondarySpecies, tertiarySpecies, accentSpecies, courtyardSpecies][i % 5],
        pickNaturalTreeScale(rng),
        rng,
        true
      );
      appendSafeTree(
        sParts,
        87.5,
        eastTreeZs[i],
        [secondarySpecies, courtyardSpecies, primarySpecies, tertiarySpecies, accentSpecies][i % 5],
        pickNaturalTreeScale(rng),
        rng,
        true
      );
      appendSafeTree(
        sParts,
        northTreeXs[i],
        -87.5,
        [tertiarySpecies, accentSpecies, primarySpecies, secondarySpecies, courtyardSpecies][i % 5],
        pickNaturalTreeScale(rng),
        rng,
        true
      );
      appendSafeTree(
        sParts,
        southTreeXs[i],
        87.5,
        [courtyardSpecies, primarySpecies, accentSpecies, secondarySpecies, tertiarySpecies][i % 5],
        pickNaturalTreeScale(rng),
        rng,
        true
      );
    }

    // Perimeter flowerbeds, benches & trash bins along sidewalks
    for (const pos of [-23, 23]) {
      appendMultiTierFlowerbed(sParts, lParts, -87.5, pos, 5.2, 2.2, Math.PI / 2, rng);
      appendMultiTierFlowerbed(sParts, lParts, 87.5, pos, 5.2, 2.2, Math.PI / 2, rng);
      appendMultiTierFlowerbed(sParts, lParts, pos, -87.5, 5.2, 2.2, 0, rng);
      appendMultiTierFlowerbed(sParts, lParts, pos, 87.5, 5.2, 2.2, 0, rng);
    }
    appendParkBench(sParts, -85.0, 23, Math.PI / 2);
    appendParkBench(sParts, 85.0, -23, -Math.PI / 2);

    // Smooth Asphalt Driveway Aprons & Protective Steel Bollards at ±54m on all 4 block avenues!
    for (const dPos of [-54, 54]) {
      appendDrivewayApron(sParts, -91.5, dPos, Math.PI / 2);
      appendDrivewayApron(sParts, 91.5, dPos, Math.PI / 2);
      for (const bOff of [-9.2, -11.4, 9.2, 11.4]) {
        appendSidewalkBollard(sParts, lParts, -89.5, dPos + bOff);
        appendSidewalkBollard(sParts, lParts, 89.5, dPos + bOff);
      }

      appendDrivewayApron(sParts, dPos, -91.5, 0);
      appendDrivewayApron(sParts, dPos, 91.5, 0);
      for (const bOff of [-9.2, -11.4, 9.2, 11.4]) {
        appendSidewalkBollard(sParts, lParts, dPos + bOff, -89.5);
        appendSidewalkBollard(sParts, lParts, dPos + bOff, 89.5);
      }
    }

    // Note: every sidewalk food booth is spawned exclusively via live NPC-staffed sectorSpecs below (zero empty/vendorless kiosks!).

    // 4 Corner Flowerbeds (note: NE corner (86.5, -86.5) uses low flowerbed well below billboard #4's 4.5m clearance!)
    for (const cx of [-86.5, 86.5]) {
      for (const cz of [-86.5, 86.5]) {
        if (cx > 0 && cz < 0) continue; // keep NE billboard footing crisp
        appendMultiTierFlowerbed(sParts, lParts, cx, cz, 4.4, 4.4, Math.PI / 4, rng);
        appendSidewalkBollard(sParts, lParts, cx + (cx > 0 ? 4.2 : -4.2), cz);
        appendSidewalkBollard(sParts, lParts, cx, cz + (cz > 0 ? 4.2 : -4.2));
      }
    }

    // Populate ALL Open Plazas + Sidewalk Esplanades with Sports, Cafés, Nice/Monaco Scooter Stations & Pigeon Feeding!
    const sectorSpecs = getTemplateActivitySpecs(t);
    for (let sIdx = 0; sIdx < sectorSpecs.length; sIdx++) {
      const sp = sectorSpecs[sIdx];
      switch (sp.kind) {
        case 'football_cage':
          appendEnclosedFootballCage(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'basketball_court':
          appendBasketballCourt(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'workout_gym':
          appendWorkoutCalisthenicsPark(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'tennis_court':
          appendTennisCourt(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'ping_pong_zone':
          appendPingPongPlaza(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'skate_bmx_park':
          appendSkateBmxPark(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'kids_sandbox_playground':
          appendKidsSandboxPlayground(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'hotdog_stand':
          appendHotDogStand(sParts, lParts, sp.lx, sp.lz, sp.rotY, sp.variant);
          break;
        case 'drink_vending_bank':
          appendDrinkVendingBank(sParts, lParts, sp.lx, sp.lz, sp.rotY, sp.variant);
          break;
        case 'outdoor_cafe':
          appendOutdoorCafePatio(
            sParts,
            lParts,
            sp.lx,
            sp.lz,
            sp.rotY,
            umbrellaPalette[(t + sp.variant) % umbrellaPalette.length]
          );
          break;
        case 'scooter_station':
          appendNiceScooterStationBase(sParts, lParts, sp.lx, sp.lz, sp.rotY, sp.variant);
          break;
        case 'pigeon_feeding':
          appendPigeonSeedPatch(sParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'mobile_payment_terminal':
          appendMobilePaymentTerminal(sParts, lParts, sp.lx, sp.lz, sp.rotY, sp.variant);
          break;
        case 'gardener_flowerbed':
          appendGardenerFlowerbed(sParts, lParts, sp.lx, sp.lz, sp.rotY, rng);
          break;
        case 'courtyard_sweeper':
          appendCourtyardSweeperZone(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'garbage_truck_scene':
          appendGarbageCollectionBay(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'pergola_fountain':
          appendPocketParkFountainPergola(sParts, lParts, sp.lx, sp.lz, sp.rotY, rng);
          break;
        case 'road_asphalt_works':
          appendRoadAsphaltWorksZone(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'courtyard_chalk_hopscotch':
          appendChalkHopscotchCourtyard(sParts, lParts, sp.lx, sp.lz, sp.rotY, rng);
          break;
        case 'grand_fountain_ensemble':
          appendGrandFountainEnsemble(sParts, lParts, sp.lx, sp.lz, sp.rotY, rng);
          break;
        case 'residential_garages':
          appendResidentialGarageRow(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
        case 'street_musicians':
          appendStreetMusicianPlaza(sParts, lParts, sp.lx, sp.lz, sp.rotY);
          break;
      }
    }

    // Balanced decorative courtyard flowerbed island & wooden garden pergolas (keep (±27.5, 0) clear for street_musicians & pigeon_feeding!)
    if (t % 2 === 0) {
      appendMultiTierFlowerbed(sParts, lParts, 0, 27.5, 3.8, 3.8, Math.PI / 2, rng);
      appendCourtyardGardenPergola(sParts, lParts, 76.0, -27.0, Math.PI / 2);
      appendCourtyardGardenPergola(sParts, lParts, -27.0, -76.0, 0);
    } else {
      appendMultiTierFlowerbed(sParts, lParts, 0, -27.5, 3.8, 3.8, Math.PI / 2, rng);
      appendCourtyardGardenPergola(sParts, lParts, -76.0, 27.0, Math.PI / 2);
      appendCourtyardGardenPergola(sParts, lParts, 27.0, 76.0, 0);
    }

    // Lush framing trees & trimmed hedges along interior courtyard corners (±15.5, ±15.5) and esplanade promenades!
    appendSafeTree(sParts, -15.8, -15.8, courtyardSpecies, 1.08 + rng() * 0.16, rng, true);
    appendSafeTree(sParts, 15.8, 15.8, primarySpecies, 1.04 + rng() * 0.18, rng, true);
    appendSafeTree(sParts, -15.8, 15.8, secondarySpecies, 0.86 + rng() * 0.2, rng, true);
    appendSafeTree(sParts, 15.8, -15.8, accentSpecies, 0.92 + rng() * 0.2, rng, true);

    for (const ep of [-68, -36, 36, 68]) {
      appendTrimmedHedge(sParts, -14.2, ep, 4.2, 0.85, Math.PI / 2);
      appendTrimmedHedge(sParts, 14.2, ep, 4.2, 0.85, Math.PI / 2);
      appendTrimmedHedge(sParts, ep, -14.2, 4.2, 0.85, 0);
      appendTrimmedHedge(sParts, ep, 14.2, 4.2, 0.85, 0);
    }

  const solidGeo = track(mergeFastParts(sParts));
  const lightGeo = track(mergeFastParts(lParts));

  return { solidGeo, lightGeo };
  } finally {
    fastPartMode = prevFast;
  }
}

export function buildBlockLandscapeTemplates(
  track: <T extends { dispose: () => void }>(item: T) => T
): BlockLandscapeTemplate[] {
  const templates: BlockLandscapeTemplate[] = [];
  for (let t = 0; t < LANDSCAPE_TEMPLATE_COUNT; t++) {
    templates.push(buildSingleBlockLandscapeTemplate(t, track));
  }
  return templates;
}

export function selectBlockLandscapeIndex(bx: number, bz: number): number {
  return hash2D(bx, bz, 911) % LANDSCAPE_TEMPLATE_COUNT;
}
