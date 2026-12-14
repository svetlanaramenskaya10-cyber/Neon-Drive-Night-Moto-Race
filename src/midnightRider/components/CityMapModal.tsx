import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AtlasVenueCategory,
  CityAtlasPlot,
  getAutoMarketAnchor,
  getCityAtlasPlots,
  getCountryDachaAnchor,
  getPlayerGaragesAnchor,
} from '../game/cityBuildings';
import { PERSONAL_MOBILITY_SPECS, PersonalMobilityId } from '../game/autoBusiness';
import {
  CANAL_BLOCK_Z,
  CITY_BLOCK_PITCH,
  computeDynamicGpsGuidanceToWorld,
  evalEwRoadAtX,
  evalNsRoadAtZ,
  getDistrictName,
  getEwStreetName,
  getNsStreetName,
  hasTramLine,
} from '../game/roadCurve';
import {
  getRouteTerminalBounds,
  pickCorridorLineForRoute,
  TRANSIT_ROUTES,
} from '../game/transitRoutes';
import { ROAD_WIDTH } from '../game/types';
import { RACE_PADDOCK_ANCHOR } from '../game/race/nightMotoRaceTracks';
import { GpsLiveState } from './GpsNavigator';

export type AtlasFilterCategory =
  | 'all'
  | 'home_vehicle'
  | 'food_shop'
  | 'service'
  | 'leisure'
  | 'transit';

export interface CityMapModalProps {
  isOpen: boolean;
  onClose: () => void;
  gpsRef: React.MutableRefObject<GpsLiveState>;
  homeAnchor: {
    worldX: number;
    worldZ: number;
    addressLabel: string;
    porchNumber?: number;
  };
  parkedVehicle: {
    kind: 'bike' | 'marshrutka' | 'taxi' | 'car' | PersonalMobilityId;
    worldX: number;
    worldZ: number;
  } | null;
  onSetWaypoint: (worldX: number, worldZ: number, label?: string) => void;
  onClearWaypoint?: () => void;
}

function formatParkedVehicleTitle(
  kind: 'bike' | 'marshrutka' | 'taxi' | 'car' | PersonalMobilityId,
  short = false
): string {
  if (kind === 'marshrutka') return short ? 'Маршрутка' : 'Припаркованная маршрутка';
  if (kind === 'taxi') return short ? 'Такси' : 'Припаркованное такси';
  if (kind === 'car') return short ? 'Моё авто' : 'Припаркованное авто';
  if (kind === 'moped' || kind === 'quad' || kind === 'escooter' || kind === 'skateboard') {
    return short ? PERSONAL_MOBILITY_SPECS[kind].name : `Припаркован: ${PERSONAL_MOBILITY_SPECS[kind].name}`;
  }
  return short ? 'Мотоцикл' : 'Припаркованный мотоцикл';
}

interface DirectoryPlaceEntry {
  key: string;
  title: string;
  kindLabel: string;
  district: string;
  category: AtlasFilterCategory;
  worldX: number;
  worldZ: number;
  distMeters: number;
  accentColor: string;
}

const CATEGORY_TABS: ReadonlyArray<{ id: AtlasFilterCategory; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'home_vehicle', label: 'Дом и авто' },
  { id: 'food_shop', label: 'Еда и покупки' },
  { id: 'service', label: 'АЗС и СТО' },
  { id: 'leisure', label: 'Досуг и город' },
  { id: 'transit', label: 'Транспорт' },
];

const CATEGORY_COLORS: Record<AtlasVenueCategory, { fill: string; roof: string; accent: string }> = {
  residential: { fill: '#17223a', roof: '#1f2d4b', accent: '#64748b' },
  food_shop: { fill: '#2a2234', roof: '#382b42', accent: '#fb923c' },
  service: { fill: '#132a36', roof: '#183a47', accent: '#10b981' },
  leisure: { fill: '#27203a', roof: '#34294c', accent: '#f59e0b' },
  civic: { fill: '#182844', roof: '#21375d', accent: '#38bdf8' },
};

function drawRotatedRect(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  rotRad: number,
  fill: string,
  stroke?: string,
  lw = 1
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-rotRad);
  ctx.fillStyle = fill;
  ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
  }
  ctx.restore();
}

export const CityMapModal: React.FC<CityMapModalProps> = ({
  isOpen,
  onClose,
  gpsRef,
  homeAnchor,
  parkedVehicle,
  onSetWaypoint,
  onClearWaypoint,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const viewRef = useRef({
    centerX: 0,
    centerZ: 0,
    pxPerMeter: 0.48,
    dragging: false,
    moved: false,
    lastClientX: 0,
    lastClientY: 0,
  });

  const [categoryFilter, setCategoryFilter] = useState<AtlasFilterCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showTransitLines, setShowTransitLines] = useState(true);
  const [selectedPlaceKey, setSelectedPlaceKey] = useState<string | null>(null);
  const [activeRouteBanner, setActiveRouteBanner] = useState<{
    label: string;
    distMeters: number;
  } | null>(null);
  const [playerSnap, setPlayerSnap] = useState({ x: 5.5, z: -48 });
  const [cursorCoords, setCursorCoords] = useState<{
    district: string;
    x: number;
    z: number;
  } | null>(null);

  const filterRef = useRef(categoryFilter);
  filterRef.current = categoryFilter;
  const showTransitRef = useRef(showTransitLines);
  showTransitRef.current = showTransitLines;
  const selectedKeyRef = useRef(selectedPlaceKey);
  selectedKeyRef.current = selectedPlaceKey;

  useEffect(() => {
    if (!isOpen) return;
    const st = gpsRef.current;
    viewRef.current.centerX = st.playerWorldX;
    viewRef.current.centerZ = st.playerWorldZ;
    setPlayerSnap({ x: st.playerWorldX, z: st.playerWorldZ });
    setSelectedPlaceKey(null);
    if (st.customTargetActive && st.customTargetLabel) {
      setActiveRouteBanner({
        label: st.customTargetLabel,
        distMeters: Math.round(
          Math.hypot(st.waypointWorldX - st.playerWorldX, st.waypointWorldZ - st.playerWorldZ)
        ),
      });
    } else {
      setActiveRouteBanner(null);
    }
  }, [isOpen, gpsRef]);

  // Build nearby searchable directory around player's current district radius (+/- 3 blocks = ~1.8 km coverage)
  const directoryPlaces = useMemo<DirectoryPlaceEntry[]>(() => {
    if (!isOpen) return [];
    const cBx = Math.floor(playerSnap.x / CITY_BLOCK_PITCH);
    const cBz = Math.floor(playerSnap.z / CITY_BLOCK_PITCH);
    const plots = getCityAtlasPlots(cBx - 2, cBx + 2, cBz - 2, cBz + 2);
    const items: DirectoryPlaceEntry[] = [];

    items.push({
      key: 'home_anchor',
      title: '🏠 Мой дом · Кв. 42',
      kindLabel: `Подъезд ${homeAnchor.porchNumber ?? 2}`,
      district: homeAnchor.addressLabel,
      category: 'home_vehicle',
      worldX: homeAnchor.worldX,
      worldZ: homeAnchor.worldZ,
      distMeters: Math.round(
        Math.hypot(homeAnchor.worldX - playerSnap.x, homeAnchor.worldZ - playerSnap.z)
      ),
      accentColor: '#22c55e',
    });

    const garagesAnchor = getPlayerGaragesAnchor();
    const dachaAnchor = getCountryDachaAnchor();
    const marketAnchor = getAutoMarketAnchor();

    items.push({
      key: 'player_garages_pin',
      title: 'Мои гаражи (Мото и Авто)',
      kindLabel: 'Гаражи у дома',
      district: getDistrictName(garagesAnchor.worldX, garagesAnchor.worldZ),
      category: 'home_vehicle',
      worldX: garagesAnchor.apronWorldX,
      worldZ: garagesAnchor.apronWorldZ,
      distMeters: Math.round(
        Math.hypot(garagesAnchor.apronWorldX - playerSnap.x, garagesAnchor.apronWorldZ - playerSnap.z)
      ),
      accentColor: '#38bdf8',
    });

    items.push({
      key: 'country_dacha_pin',
      title: 'Загородная дача на окраине (+2 бокса)',
      kindLabel: 'Дача и гараж',
      district: getDistrictName(dachaAnchor.worldX, dachaAnchor.worldZ),
      category: 'home_vehicle',
      worldX: dachaAnchor.apronWorldX,
      worldZ: dachaAnchor.apronWorldZ,
      distMeters: Math.round(
        Math.hypot(dachaAnchor.apronWorldX - playerSnap.x, dachaAnchor.apronWorldZ - playerSnap.z)
      ),
      accentColor: '#4ade80',
    });

    items.push({
      key: 'auto_market_pin',
      title: 'Авторынок «Ночной Базар» (выкуп и комиссия)',
      kindLabel: 'Авторынок',
      district: getDistrictName(marketAnchor.worldX, marketAnchor.worldZ),
      category: 'home_vehicle',
      worldX: marketAnchor.apronWorldX,
      worldZ: marketAnchor.apronWorldZ,
      distMeters: Math.round(
        Math.hypot(marketAnchor.apronWorldX - playerSnap.x, marketAnchor.apronWorldZ - playerSnap.z)
      ),
      accentColor: '#f59e0b',
    });

    items.push({
      key: 'race_paddock_pin',
      title: '🏁 Стартовый паддок Midnight GP (5 этапов)',
      kindLabel: 'Мотогонка GP',
      district: RACE_PADDOCK_ANCHOR.district,
      category: 'leisure',
      worldX: RACE_PADDOCK_ANCHOR.worldX,
      worldZ: RACE_PADDOCK_ANCHOR.worldZ,
      distMeters: Math.round(
        Math.hypot(RACE_PADDOCK_ANCHOR.worldX - playerSnap.x, RACE_PADDOCK_ANCHOR.worldZ - playerSnap.z)
      ),
      accentColor: '#c084fc',
    });

    if (parkedVehicle) {
      items.push({
        key: 'parked_vehicle_pin',
        title: formatParkedVehicleTitle(parkedVehicle.kind, false),
        kindLabel: 'Ваш транспорт',
        district: getDistrictName(parkedVehicle.worldX, parkedVehicle.worldZ),
        category: 'home_vehicle',
        worldX: parkedVehicle.worldX,
        worldZ: parkedVehicle.worldZ,
        distMeters: Math.round(
          Math.hypot(parkedVehicle.worldX - playerSnap.x, parkedVehicle.worldZ - playerSnap.z)
        ),
        accentColor: '#ff2e93',
      });
    }

    for (let i = 0; i < plots.length; i++) {
      const p = plots[i];
      if (!p.isSearchable) continue;
      if (p.bx === 0 && p.bz === -2 && p.q === 0) continue; // player home already pinned
      const mappedCat: AtlasFilterCategory =
        p.category === 'food_shop'
          ? 'food_shop'
          : p.category === 'service'
            ? 'service'
            : p.category === 'leisure' || p.category === 'civic'
              ? 'leisure'
              : 'home_vehicle';
      items.push({
        key: p.key,
        title: p.name,
        kindLabel: p.shortTag,
        district: getDistrictName(p.worldX, p.worldZ),
        category: mappedCat,
        worldX: p.worldX,
        worldZ: p.worldZ,
        distMeters: Math.round(Math.hypot(p.worldX - playerSnap.x, p.worldZ - playerSnap.z)),
        accentColor: CATEGORY_COLORS[p.category].accent,
      });
    }

    // Add metro stations and major transit stops near center blocks
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const bx = cBx + dx;
        const bz = cBz + dz;
        const mAx = bx * CITY_BLOCK_PITCH - 24;
        const mAz = bz * CITY_BLOCK_PITCH + 52;
        items.push({
          key: `metro_a_${bx}_${bz}`,
          title: `Станция метро «${getNsStreetName(bx)}»`,
          kindLabel: 'Метро',
          district: getDistrictName(mAx, mAz),
          category: 'transit',
          worldX: mAx,
          worldZ: mAz,
          distMeters: Math.round(Math.hypot(mAx - playerSnap.x, mAz - playerSnap.z)),
          accentColor: '#a855f7',
        });
      }
    }

    items.sort((a, b) => {
      if (a.key === 'parked_vehicle_pin') return -1;
      if (b.key === 'parked_vehicle_pin') return 1;
      if (a.key === 'home_anchor') return -1;
      if (b.key === 'home_anchor') return 1;
      if (a.key === 'player_garages_pin') return -1;
      if (b.key === 'player_garages_pin') return 1;
      if (a.key === 'country_dacha_pin') return -1;
      if (b.key === 'country_dacha_pin') return 1;
      if (a.key === 'auto_market_pin') return -1;
      if (b.key === 'auto_market_pin') return 1;
      if (a.key === 'race_paddock_pin') return -1;
      if (b.key === 'race_paddock_pin') return 1;
      return a.distMeters - b.distMeters;
    });
    return items;
  }, [isOpen, playerSnap, homeAnchor, parkedVehicle]);

  const filteredDirectory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return directoryPlaces
      .filter((item) => {
        if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.kindLabel.toLowerCase().includes(q) ||
          item.district.toLowerCase().includes(q)
        );
      })
      .slice(0, 48);
  }, [directoryPlaces, categoryFilter, searchQuery]);

  // Cached block plots for smooth 60fps canvas rendering without allocations each frame
  const plotCacheRef = useRef<{ key: string; plots: CityAtlasPlot[] }>({ key: '', plots: [] });

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let disposed = false;

    const render = () => {
      if (disposed) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth || 960;
      const h = canvas.clientHeight || 620;
      const pxW = Math.round(w * dpr);
      const pxH = Math.round(h * dpr);
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW;
        canvas.height = pxH;
      }

      const v = viewRef.current;
      const st = gpsRef.current;
      const activeCat = filterRef.current;
      const transitVisible = showTransitRef.current || activeCat === 'transit';
      const selectedKey = selectedKeyRef.current;

      const toScreen = (wx: number, wz: number): [number, number] => [
        w * 0.5 + (wx - v.centerX) * v.pxPerMeter,
        h * 0.5 + (wz - v.centerZ) * v.pxPerMeter,
      ];

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.fillStyle = '#050914';
      ctx.fillRect(0, 0, w, h);

      const minIx = Math.floor((v.centerX - (w * 0.6) / v.pxPerMeter) / CITY_BLOCK_PITCH) - 1;
      const maxIx = Math.ceil((v.centerX + (w * 0.6) / v.pxPerMeter) / CITY_BLOCK_PITCH) + 1;
      const minIz = Math.floor((v.centerZ - (h * 0.6) / v.pxPerMeter) / CITY_BLOCK_PITCH) - 1;
      const maxIz = Math.ceil((v.centerZ + (h * 0.6) / v.pxPerMeter) / CITY_BLOCK_PITCH) + 1;

      const cacheKey = `${minIx}:${maxIx}:${minIz}:${maxIz}`;
      if (plotCacheRef.current.key !== cacheKey) {
        plotCacheRef.current = {
          key: cacheKey,
          plots: getCityAtlasPlots(minIx, maxIx, minIz, maxIz),
        };
      }
      const visiblePlots = plotCacheRef.current.plots;

      // Label collision avoidance boxes
      const placedBoxes: Array<{ x0: number; y0: number; x1: number; y1: number }> = [];
      const tryReserveLabelBox = (cx: number, cy: number, tw: number, th: number): boolean => {
        const pad = 4;
        const x0 = cx - tw * 0.5 - pad;
        const x1 = cx + tw * 0.5 + pad;
        const y0 = cy - th * 0.5 - pad;
        const y1 = cy + th * 0.5 + pad;
        if (x1 < 0 || x0 > w || y1 < 0 || y0 > h) return false;
        for (let i = 0; i < placedBoxes.length; i++) {
          const b = placedBoxes[i];
          if (x0 < b.x1 && x1 > b.x0 && y0 < b.y1 && y1 > b.y0) return false;
        }
        placedBoxes.push({ x0, y0, x1, y1 });
        return true;
      };

      // 1. Urban Land Blocks, Canal Water & Central Courtyard Parks
      for (let bx = minIx; bx <= maxIx; bx++) {
        for (let bz = minIz; bz <= maxIz; bz++) {
          const x0 = bx * CITY_BLOCK_PITCH + 22;
          const x1 = (bx + 1) * CITY_BLOCK_PITCH - 22;
          const z0 = bz * CITY_BLOCK_PITCH + 22;
          const z1 = (bz + 1) * CITY_BLOCK_PITCH - 22;
          const [sx0, sy0] = toScreen(x0, z0);
          const [sx1, sy1] = toScreen(x1, z1);
          const isCanal = bz === CANAL_BLOCK_Z;

          if (isCanal) {
            ctx.fillStyle = '#072240';
            ctx.fillRect(sx0 - 16 * v.pxPerMeter, sy0, sx1 - sx0 + 32 * v.pxPerMeter, sy1 - sy0);
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
            ctx.lineWidth = 1.4;
            ctx.strokeRect(sx0, sy0, sx1 - sx0, sy1 - sy0);

            if (v.pxPerMeter > 0.28) {
              ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
              ctx.lineWidth = 1;
              for (let r = 1; r <= 4; r++) {
                const ry = sy0 + ((sy1 - sy0) * r) / 5;
                ctx.beginPath();
                ctx.moveTo(sx0 + 10, ry);
                ctx.lineTo(sx1 - 10, ry);
                ctx.stroke();
              }
            }
          } else {
            ctx.fillStyle = '#0a1222';
            ctx.fillRect(sx0, sy0, sx1 - sx0, sy1 - sy0);
            ctx.strokeStyle = '#1b2844';
            ctx.lineWidth = 1;
            ctx.strokeRect(sx0, sy0, sx1 - sx0, sy1 - sy0);

            // Central Courtyard Park / Green Square inside every block
            const [cx, cy] = toScreen((bx + 0.5) * CITY_BLOCK_PITCH, (bz + 0.5) * CITY_BLOCK_PITCH);
            const parkR = 23 * v.pxPerMeter;
            if (parkR > 3.5) {
              ctx.fillStyle = '#0f2720';
              ctx.strokeStyle = 'rgba(34, 197, 94, 0.22)';
              ctx.lineWidth = 1;
              ctx.fillRect(cx - parkR, cy - parkR, parkR * 2, parkR * 2);
              ctx.strokeRect(cx - parkR, cy - parkR, parkR * 2, parkR * 2);

              if (parkR > 8) {
                // Courtyard fountain / monument circle + four corner trees
                ctx.fillStyle = '#143849';
                ctx.beginPath();
                ctx.arc(cx, cy, Math.max(2, parkR * 0.24), 0, Math.PI * 2);
                ctx.fill();

                ctx.fillStyle = '#144432';
                const tr = Math.max(1.8, 3.6 * v.pxPerMeter);
                for (const [tx, ty] of [
                  [-0.64, -0.64],
                  [0.64, -0.64],
                  [-0.64, 0.64],
                  [0.64, 0.64],
                ]) {
                  ctx.beginPath();
                  ctx.arc(cx + tx * parkR, cy + ty * parkR, tr, 0, Math.PI * 2);
                  ctx.fill();
                }
              }
            }
          }
        }
      }

      // 2. Curved Streets, Sidewalk Rims, Lane Dividers & Canal Bridges
      const roadW = Math.max(5, ROAD_WIDTH * v.pxPerMeter);
      const curbW = roadW + Math.max(2.5, 5.5 * v.pxPerMeter);

      const drawCurvedNetwork = (stroke: string, lw: number, dashed = false) => {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (dashed) ctx.setLineDash([Math.max(4, 9 * v.pxPerMeter), Math.max(4, 8 * v.pxPerMeter)]);
        else ctx.setLineDash([]);

        for (let ix = minIx; ix <= maxIx; ix++) {
          ctx.beginPath();
          let started = false;
          for (let wz = minIz * CITY_BLOCK_PITCH; wz <= (maxIz + 1) * CITY_BLOCK_PITCH; wz += 28) {
            const wx = evalNsRoadAtZ(ix, wz).centerX;
            const [mx, my] = toScreen(wx, wz);
            if (!started) {
              ctx.moveTo(mx, my);
              started = true;
            } else {
              ctx.lineTo(mx, my);
            }
          }
          ctx.stroke();
        }

        for (let iz = minIz; iz <= maxIz; iz++) {
          ctx.beginPath();
          let started = false;
          for (let wx = minIx * CITY_BLOCK_PITCH; wx <= (maxIx + 1) * CITY_BLOCK_PITCH; wx += 28) {
            const wz = evalEwRoadAtX(iz, wx).centerZ;
            const [mx, my] = toScreen(wx, wz);
            if (!started) {
              ctx.moveTo(mx, my);
              started = true;
            } else {
              ctx.lineTo(mx, my);
            }
          }
          ctx.stroke();
        }
        ctx.setLineDash([]);
      };

      drawCurvedNetwork('#202d4a', curbW);
      drawCurvedNetwork('#121a2f', roadW);
      if (v.pxPerMeter > 0.34) {
        drawCurvedNetwork('rgba(148, 163, 184, 0.22)', Math.max(0.8, 1.2 * v.pxPerMeter), true);
      }

      // Highlight Bridge Spans over the Canal
      if (CANAL_BLOCK_Z >= minIz && CANAL_BLOCK_Z <= maxIz) {
        const zStart = CANAL_BLOCK_Z * CITY_BLOCK_PITCH + 20;
        const zEnd = (CANAL_BLOCK_Z + 1) * CITY_BLOCK_PITCH - 20;
        for (let ix = minIx; ix <= maxIx; ix++) {
          const midZ = (zStart + zEnd) * 0.5;
          const cx = evalNsRoadAtZ(ix, midZ).centerX;
          const [bx0, by0] = toScreen(cx, zStart);
          const [bx1, by1] = toScreen(cx, zEnd);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = curbW + 2;
          ctx.beginPath();
          ctx.moveTo(bx0, by0);
          ctx.lineTo(bx1, by1);
          ctx.stroke();

          ctx.strokeStyle = '#1b2844';
          ctx.lineWidth = roadW;
          ctx.beginPath();
          ctx.moveTo(bx0, by0);
          ctx.lineTo(bx1, by1);
          ctx.stroke();
        }
      }

      // 3. Detailed Architectural Building Footprints & Parks on Every Quadrant
      for (let i = 0; i < visiblePlots.length; i++) {
        const plot = visiblePlots[i];
        if (plot.bz === CANAL_BLOCK_Z) continue;
        const [px, py] = toScreen(plot.worldX, plot.worldZ);
        const palette = CATEGORY_COLORS[plot.category];
        const m = v.pxPerMeter;

        if (plot.archIdx === 53) {
          // Luna-Park Amusement Park
          drawRotatedRect(ctx, px, py, 64 * m, 60 * m, plot.rotY, '#102d24', '#22c55e', 1);
          if (m > 0.22) {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(-plot.rotY);
            ctx.strokeStyle = '#f43f5e';
            ctx.lineWidth = Math.max(1.2, 2.2 * m);
            ctx.beginPath();
            ctx.arc(-9.6 * m, -5.8 * m, Math.max(3, 8 * m), 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#38bdf8';
            ctx.beginPath();
            ctx.arc(-10.4 * m, 8.2 * m, Math.max(2, 4.5 * m), 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        } else if (plot.archIdx === 56) {
          // Cathedral
          drawRotatedRect(ctx, px, py, 50 * m, 56 * m, plot.rotY, '#1b2a47', '#38bdf8', 1);
          if (m > 0.24) {
            ctx.fillStyle = '#fbbf24';
            ctx.beginPath();
            ctx.arc(px, py, Math.max(2.5, 6.5 * m), 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (plot.archIdx === 57 || plot.archIdx === 58) {
          // Private Cottage Plot with garden
          drawRotatedRect(ctx, px, py, 54 * m, 52 * m, plot.rotY, '#102921');
          drawRotatedRect(ctx, px, py, 24 * m, 22 * m, plot.rotY, '#2b2436', '#475569', 1);
        } else if (plot.category === 'residential') {
          // Multi-story L-shaped courtyard apartments
          drawRotatedRect(ctx, px, py, 58 * m, 56 * m, plot.rotY, '#0e192f');
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(-plot.rotY);
          ctx.fillStyle = palette.fill;
          ctx.fillRect(-24 * m, -20 * m, 48 * m, 18 * m);
          ctx.fillRect(-24 * m, -2 * m, 17 * m, 22 * m);
          ctx.fillStyle = palette.roof;
          ctx.fillRect(-22 * m, -18 * m, 44 * m, 14 * m);
          if (m > 0.42) {
            ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
            ctx.fillRect(-16 * m, -14 * m, 6 * m, 3 * m);
            ctx.fillRect(6 * m, -14 * m, 6 * m, 3 * m);
          }
          ctx.restore();
        } else if (plot.archIdx === 2 || plot.archIdx === 22 || plot.archIdx === 23) {
          // Gas Station Forecourt + Canopy
          drawRotatedRect(ctx, px, py, 58 * m, 54 * m, plot.rotY, '#111b30');
          drawRotatedRect(ctx, px, py, 32 * m, 16 * m, plot.rotY, '#0d3b46', '#22d3ee', 1.1);
        } else {
          // Standard Commercial / Civic / Food Footprint
          drawRotatedRect(ctx, px, py, 54 * m, 52 * m, plot.rotY, '#0f1a30');
          drawRotatedRect(
            ctx,
            px,
            py,
            40 * m,
            34 * m,
            plot.rotY,
            palette.fill,
            'rgba(148, 163, 184, 0.22)',
            0.9
          );
          if (m > 0.34) {
            drawRotatedRect(ctx, px, py, 24 * m, 20 * m, plot.rotY, palette.roof);
          }
        }
      }

      // 4. Transit Routes (Marshrutki, Buses, Trams) & Stops Overlay
      if (transitVisible) {
        const routeSeen = new Set<string>();
        const corridorOffsets = new Map<string, number>();

        for (let rIdx = 0; rIdx < TRANSIT_ROUTES.length; rIdx++) {
          const route = TRANSIT_ROUTES[rIdx];
          if (routeSeen.has(route.id)) continue;
          routeSeen.add(route.id);

          const isNs = route.axis === 'ns';
          const refCenterLine = Math.round((isNs ? v.centerX : v.centerZ) / CITY_BLOCK_PITCH);
          const lineIdx = pickCorridorLineForRoute(route, refCenterLine);
          const corrKey = `${route.axis}:${lineIdx}`;
          const stackCount = corridorOffsets.get(corrKey) ?? 0;
          corridorOffsets.set(corrKey, stackCount + 1);
          const latShift = (stackCount - 1) * 3.4;

          const bounds = getRouteTerminalBounds(
            route,
            route.axis,
            lineIdx,
            isNs ? v.centerZ : v.centerX
          );
          const startAlong = Math.max(bounds.minAlong, (isNs ? minIz : minIx) * CITY_BLOCK_PITCH);
          const endAlong = Math.min(bounds.maxAlong, (isNs ? maxIz + 1 : maxIx + 1) * CITY_BLOCK_PITCH);
          if (endAlong <= startAlong) continue;

          ctx.save();
          ctx.strokeStyle = route.accentHex;
          ctx.globalAlpha = 0.78;
          ctx.lineWidth = route.category === 'tram' ? 2.8 : 2.1;
          if (route.category === 'marshrutka') ctx.setLineDash([7, 4]);
          else ctx.setLineDash([]);

          ctx.beginPath();
          let started = false;
          let midWx = 0;
          let midWz = 0;
          const midAlong = (startAlong + endAlong) * 0.5;
          for (let a = startAlong; a <= endAlong; a += 26) {
            const wx = isNs ? evalNsRoadAtZ(lineIdx, a).centerX + latShift : a;
            const wz = isNs ? a : evalEwRoadAtX(lineIdx, a).centerZ + latShift;
            if (Math.abs(a - midAlong) < 28) {
              midWx = wx;
              midWz = wz;
            }
            const [sx, sy] = toScreen(wx, wz);
            if (!started) {
              ctx.moveTo(sx, sy);
              started = true;
            } else {
              ctx.lineTo(sx, sy);
            }
          }
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.globalAlpha = 1;

          // Route number tag on map
          if (v.pxPerMeter > 0.25 && (midWx !== 0 || midWz !== 0)) {
            const [lx, ly] = toScreen(midWx, midWz);
            if (tryReserveLabelBox(lx, ly, 38, 16)) {
              ctx.fillStyle = route.badgeBgHex;
              ctx.fillRect(lx - 18, ly - 8, 36, 16);
              ctx.strokeStyle = route.accentHex;
              ctx.lineWidth = 1;
              ctx.strokeRect(lx - 18, ly - 8, 36, 16);
              ctx.fillStyle = route.badgeTextHex;
              ctx.font = 'bold 9.5px "Plus Jakarta Sans", sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText(route.number, lx, ly + 0.5);
            }
          }
          ctx.restore();
        }

        // Tram rail indicators & Bus/Marshrutka Stops
        if (st.busStops) {
          for (let i = 0; i < st.busStops.length; i++) {
            const [bx, by] = toScreen(st.busStops[i].worldX, st.busStops[i].worldZ);
            ctx.fillStyle = '#facc15';
            ctx.strokeStyle = '#070b14';
            ctx.lineWidth = 1.2;
            ctx.fillRect(bx - 3, by - 3, 6, 6);
            ctx.strokeRect(bx - 3, by - 3, 6, 6);
          }
        }

        // Metro Stations
        for (let ix = minIx; ix <= maxIx; ix++) {
          for (let iz = minIz; iz <= maxIz; iz++) {
            if (iz === CANAL_BLOCK_Z) continue;
            if (!hasTramLine('ns', ix) && Math.abs(ix) % 2 !== 0) continue;
            const [mx, my] = toScreen(ix * CITY_BLOCK_PITCH - 24, iz * CITY_BLOCK_PITCH + 52);
            if (mx < -20 || mx > w + 20 || my < -20 || my > h + 20) continue;
            ctx.fillStyle = '#9333ea';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(mx, my, 6.5, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 8.5px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('M', mx, my + 0.5);
          }
        }
      }

      // 5. Filtered POI Icons & Clean Readable Venue Labels
      for (let i = 0; i < visiblePlots.length; i++) {
        const plot = visiblePlots[i];
        if (!plot.isSearchable || plot.bz === CANAL_BLOCK_Z) continue;
        if (plot.bx === 0 && plot.bz === -2 && plot.q === 0) continue;

        const mappedCat: AtlasFilterCategory =
          plot.category === 'food_shop'
            ? 'food_shop'
            : plot.category === 'service'
              ? 'service'
              : plot.category === 'leisure' || plot.category === 'civic'
                ? 'leisure'
                : 'home_vehicle';
        if (activeCat !== 'all' && mappedCat !== activeCat) continue;

        const [px, py] = toScreen(plot.worldX, plot.worldZ);
        if (px < -24 || px > w + 24 || py < -24 || py > h + 24) continue;
        const isSel = selectedKey === plot.key;
        const col = CATEGORY_COLORS[plot.category].accent;

        ctx.save();
        ctx.translate(px, py);
        if (isSel) {
          ctx.strokeStyle = '#00f2ff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 12, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = col;
        ctx.strokeStyle = '#070b14';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, isSel ? 6.2 : 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        if (v.pxPerMeter > 0.38 || isSel) {
          ctx.font = isSel
            ? 'bold 11px "Plus Jakarta Sans", sans-serif'
            : '600 10px "Plus Jakarta Sans", sans-serif';
          const textW = ctx.measureText(plot.shortTag).width + 10;
          if (isSel || tryReserveLabelBox(px, py - 14, textW, 14)) {
            ctx.fillStyle = isSel ? '#00f2ff' : '#e2e8f0';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(plot.shortTag, px, py - 13);
          }
        }
      }

      // 6. Street & District Name Overlays (Cleanly Avoids Overlapping Markers)
      if (v.pxPerMeter > 0.24) {
        ctx.font = '600 10.5px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (let ix = minIx; ix <= maxIx; ix++) {
          const street = getNsStreetName(ix);
          const wx = evalNsRoadAtZ(ix, v.centerZ).centerX;
          const [sx, sy] = toScreen(wx, Math.floor(v.centerZ / CITY_BLOCK_PITCH) * CITY_BLOCK_PITCH + 130);
          const tw = ctx.measureText(street).width + 12;
          if (tryReserveLabelBox(sx, sy, tw, 16)) {
            ctx.fillStyle = 'rgba(7, 11, 20, 0.85)';
            ctx.fillRect(sx - tw * 0.5, sy - 8, tw, 16);
            ctx.fillStyle = '#94a3b8';
            ctx.fillText(street, sx, sy);
          }
        }
        for (let iz = minIz; iz <= maxIz; iz++) {
          const street = getEwStreetName(iz);
          const wz = evalEwRoadAtX(iz, v.centerX).centerZ;
          const [sx, sy] = toScreen(Math.floor(v.centerX / CITY_BLOCK_PITCH) * CITY_BLOCK_PITCH + 130, wz);
          const tw = ctx.measureText(street).width + 12;
          if (tryReserveLabelBox(sx, sy, tw, 16)) {
            ctx.fillStyle = 'rgba(7, 11, 20, 0.85)';
            ctx.fillRect(sx - tw * 0.5, sy - 8, tw, 16);
            ctx.fillStyle = '#94a3b8';
            ctx.fillText(street, sx, sy);
          }
        }
      }

      // 7. Active GPS Waypoint Road-Aligned Route + Animated Directional Arrows
      const isHomeWaypoint =
        Math.hypot(st.waypointWorldX - homeAnchor.worldX, st.waypointWorldZ - homeAnchor.worldZ) <
        16;
      const dachaPosForRoute = getCountryDachaAnchor();
      const isDachaWaypoint =
        Math.hypot(
          st.waypointWorldX - dachaPosForRoute.apronWorldX,
          st.waypointWorldZ - dachaPosForRoute.apronWorldZ
        ) < 24;
      const hasHighlightedRoute = Boolean(
        st.customTargetActive ||
          st.homeTargetActive ||
          st.missionTargetActive ||
          st.pizzaTargetActive ||
          st.taxiTargetActive ||
          selectedKey
      );
      {
        const routeAxis =
          Math.abs(Math.cos(st.playerHeadingYaw)) >= Math.abs(Math.sin(st.playerHeadingYaw))
            ? 'ns'
            : 'ew';
        const dynGuidance = computeDynamicGpsGuidanceToWorld(
          st.playerWorldX,
          st.playerWorldZ,
          st.playerHeadingYaw,
          routeAxis,
          st.waypointWorldX,
          st.waypointWorldZ
        );
        const cornerX = dynGuidance.cornerWorldX;
        const cornerZ = dynGuidance.cornerWorldZ;

        const routePts: Array<[number, number]> = [toScreen(st.playerWorldX, st.playerWorldZ)];
        const leg1Samples = 12;
        for (let s = 1; s <= leg1Samples; s++) {
          const t = s / leg1Samples;
          let lx = st.playerWorldX + (cornerX - st.playerWorldX) * t;
          let lz = st.playerWorldZ + (cornerZ - st.playerWorldZ) * t;
          if (Math.abs(cornerX - st.playerWorldX) < 35) {
            lx = evalNsRoadAtZ(Math.round(cornerX / CITY_BLOCK_PITCH), lz).centerX;
          } else if (Math.abs(cornerZ - st.playerWorldZ) < 35) {
            lz = evalEwRoadAtX(Math.round(cornerZ / CITY_BLOCK_PITCH), lx).centerZ;
          }
          routePts.push(toScreen(lx, lz));
        }
        const leg2Samples = 12;
        for (let s = 1; s <= leg2Samples; s++) {
          const t = s / leg2Samples;
          let lx = cornerX + (st.waypointWorldX - cornerX) * t;
          let lz = cornerZ + (st.waypointWorldZ - cornerZ) * t;
          if (Math.abs(st.waypointWorldX - cornerX) < 12) {
            lx = evalNsRoadAtZ(Math.round(st.waypointWorldX / CITY_BLOCK_PITCH), lz).centerX;
          } else if (Math.abs(st.waypointWorldZ - cornerZ) < 12) {
            lz = evalEwRoadAtX(Math.round(st.waypointWorldZ / CITY_BLOCK_PITCH), lx).centerZ;
          }
          routePts.push(toScreen(lx, lz));
        }

        const primaryRouteColor = isHomeWaypoint
          ? '#10b981'
          : isDachaWaypoint
            ? '#4ade80'
            : '#22d3ee';
        const glowRouteColor = isHomeWaypoint
          ? 'rgba(16, 185, 129, 0.28)'
          : isDachaWaypoint
            ? 'rgba(74, 222, 128, 0.30)'
            : hasHighlightedRoute
              ? 'rgba(34, 211, 238, 0.28)'
              : 'rgba(34, 211, 238, 0.14)';

        // Outer route glow
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = glowRouteColor;
        ctx.lineWidth = hasHighlightedRoute ? 9 : 6;
        ctx.beginPath();
        for (let i = 0; i < routePts.length; i++) {
          if (i === 0) ctx.moveTo(routePts[i][0], routePts[i][1]);
          else ctx.lineTo(routePts[i][0], routePts[i][1]);
        }
        ctx.stroke();

        // Crisp inner route line
        ctx.strokeStyle = hasHighlightedRoute ? primaryRouteColor : 'rgba(34, 211, 238, 0.65)';
        ctx.lineWidth = hasHighlightedRoute ? 3.6 : 2.2;
        ctx.beginPath();
        for (let i = 0; i < routePts.length; i++) {
          if (i === 0) ctx.moveTo(routePts[i][0], routePts[i][1]);
          else ctx.lineTo(routePts[i][0], routePts[i][1]);
        }
        ctx.stroke();

        // Animated directional chevrons flowing from player toward target!
        if (hasHighlightedRoute) {
          const arrowSpacing = 40;
          const phaseOffset = (performance.now() * 0.048) % arrowSpacing;
          let carry = -phaseOffset;
          for (let i = 0; i < routePts.length - 1; i++) {
            const [x0, y0] = routePts[i];
            const [x1, y1] = routePts[i + 1];
            const segLen = Math.hypot(x1 - x0, y1 - y0);
            if (segLen < 1.5) continue;
            const ang = Math.atan2(y1 - y0, x1 - x0);
            let distOnSeg = carry < 0 ? carry + arrowSpacing : carry;
            while (distOnSeg <= segLen) {
              if (distOnSeg >= 14) {
                const t = distOnSeg / segLen;
                const ax = x0 + (x1 - x0) * t;
                const ay = y0 + (y1 - y0) * t;
                ctx.save();
                ctx.translate(ax, ay);
                ctx.rotate(ang);
                ctx.fillStyle = '#ffffff';
                ctx.strokeStyle = '#050914';
                ctx.lineWidth = 1.4;
                ctx.beginPath();
                ctx.moveTo(6.2, 0);
                ctx.lineTo(-4.2, -4.6);
                ctx.lineTo(-1.8, 0);
                ctx.lineTo(-4.2, 4.6);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
                ctx.restore();
              }
              distOnSeg += arrowSpacing;
            }
            carry = distOnSeg - segLen;
          }
        }
        ctx.restore();

        // Destination pulsing beacon & badge (when not Home badge which renders separately)
        if (!isHomeWaypoint) {
          const [wx, wy] = toScreen(st.waypointWorldX, st.waypointWorldZ);
          const pulse = (performance.now() * 0.0016) % 1;
          const targetDistM = Math.round(
            Math.hypot(st.waypointWorldX - st.playerWorldX, st.waypointWorldZ - st.playerWorldZ)
          );
          const targetDistText =
            targetDistM >= 1000 ? `${(targetDistM / 1000).toFixed(1)} км` : `${targetDistM} м`;

          ctx.save();
          ctx.translate(wx, wy);
          ctx.strokeStyle = isDachaWaypoint
            ? `rgba(74, 222, 128, ${(1 - pulse) * 0.95})`
            : `rgba(34, 211, 238, ${(1 - pulse) * 0.95})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, 10 + pulse * 20, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = primaryRouteColor;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = primaryRouteColor;
          ctx.beginPath();
          ctx.arc(0, 0, 4.4, 0, Math.PI * 2);
          ctx.fill();

          if (hasHighlightedRoute && !st.pizzaTargetActive && !st.taxiTargetActive) {
            const lbl = st.customTargetLabel
              ? `${st.customTargetLabel} · ${targetDistText}`
              : isDachaWaypoint
                ? `Дача · ${targetDistText}`
                : `Цель · ${targetDistText}`;
            ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
            const lw = ctx.measureText(lbl).width + 14;
            ctx.fillStyle = 'rgba(5, 9, 20, 0.94)';
            ctx.strokeStyle = primaryRouteColor;
            ctx.lineWidth = 1.2;
            ctx.fillRect(-lw * 0.5, -34, lw, 18);
            ctx.strokeRect(-lw * 0.5, -34, lw, 18);
            ctx.fillStyle = '#f8fafc';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(lbl, 0, -25);
          }
          ctx.restore();
        }
      }

      // 8. Player Home Badge (🏠 on bright green badge + distance label)
      if (activeCat === 'all' || activeCat === 'home_vehicle') {
        const [hx, hy] = toScreen(homeAnchor.worldX, homeAnchor.worldZ);
        const homeDistM = Math.round(
          Math.hypot(homeAnchor.worldX - st.playerWorldX, homeAnchor.worldZ - st.playerWorldZ)
        );
        const distText =
          homeDistM >= 1000 ? `${(homeDistM / 1000).toFixed(1)} км` : `${homeDistM} м`;
        const homeLabel = `Мой дом · Кв. 42 · ${distText}`;

        ctx.save();
        ctx.translate(hx, hy);

        ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, 19, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#10b981';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.font = '16px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🏠', 0, 1);

        ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
        const labelW = ctx.measureText(homeLabel).width + 12;
        ctx.fillStyle = 'rgba(5, 46, 22, 0.92)';
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-labelW * 0.5, 18, labelW, 18);
        ctx.strokeRect(-labelW * 0.5, 18, labelW, 18);

        ctx.fillStyle = '#dcfce7';
        ctx.fillText(homeLabel, 0, 27);
        ctx.restore();
      }

      // 8B. Persistent Property & Auto Market Badges (City Garages, Country Dacha, Night Bazaar)
      if (activeCat === 'all' || activeCat === 'home_vehicle') {
        const propBadges = [
          { anchor: getPlayerGaragesAnchor(), code: 'G', title: 'Гаражи', bg: '#0284c7', border: '#38bdf8' },
          { anchor: getCountryDachaAnchor(), code: 'Д', title: 'Дача', bg: '#15803d', border: '#4ade80' },
          { anchor: getAutoMarketAnchor(), code: 'А', title: 'Авторынок', bg: '#b45309', border: '#f59e0b' },
        ];
        for (let i = 0; i < propBadges.length; i++) {
          const b = propBadges[i];
          const [bx, by] = toScreen(b.anchor.apronWorldX, b.anchor.apronWorldZ);
          const distM = Math.round(
            Math.hypot(b.anchor.apronWorldX - st.playerWorldX, b.anchor.apronWorldZ - st.playerWorldZ)
          );
          const dStr = distM >= 1000 ? `${(distM / 1000).toFixed(1)} км` : `${distM} м`;
          ctx.save();
          ctx.translate(bx, by);
          ctx.fillStyle = b.bg;
          ctx.strokeStyle = b.border;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(b.code, 0, 0.5);

          ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
          const lbl = `${b.title} · ${dStr}`;
          const tw = ctx.measureText(lbl).width + 10;
          ctx.fillStyle = 'rgba(7, 11, 22, 0.9)';
          ctx.fillRect(-tw * 0.5, 13, tw, 15);
          ctx.fillStyle = '#e2e8f0';
          ctx.fillText(lbl, 0, 20.5);
          ctx.restore();
        }
      }

      // 9. Pulsing Parked Vehicle Beacon (always visible if parked)
      if (parkedVehicle && (activeCat === 'all' || activeCat === 'home_vehicle')) {
        const [bx, by] = toScreen(parkedVehicle.worldX, parkedVehicle.worldZ);
        const pulse = (performance.now() * 0.00145) % 1;
        ctx.save();
        ctx.translate(bx, by);
        ctx.strokeStyle = `rgba(255, 46, 147, ${(1 - pulse) * 0.92})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, 7 + pulse * 19, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#ff2e93';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('P', 0, 0.5);

        const distM = Math.round(
          Math.hypot(parkedVehicle.worldX - st.playerWorldX, parkedVehicle.worldZ - st.playerWorldZ)
        );
        ctx.fillStyle = '#fda4af';
        ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
        ctx.textBaseline = 'alphabetic';
        ctx.fillText(`${formatParkedVehicleTitle(parkedVehicle.kind, true)} · ${distM} м`, 0, -15);
        ctx.restore();
      }

      // 9B. Active Pizza Order Pin & Route Highlight
      if (
        st.pizzaTargetActive &&
        typeof st.pizzaTargetWorldX === 'number' &&
        typeof st.pizzaTargetWorldZ === 'number'
      ) {
        const [pzx, pzy] = toScreen(st.pizzaTargetWorldX, st.pizzaTargetWorldZ);
        const [plx, ply] = toScreen(st.playerWorldX, st.playerWorldZ);
        const pulse = (performance.now() * 0.0016) % 1;
        const pDistM = Math.round(
          Math.hypot(st.pizzaTargetWorldX - st.playerWorldX, st.pizzaTargetWorldZ - st.playerWorldZ)
        );
        const pDistText = pDistM >= 1000 ? `${(pDistM / 1000).toFixed(1)} км` : `${pDistM} м`;
        const pLabel = `${st.pizzaTargetLabel || 'Заказ пиццы'} · ${pDistText}`;

        ctx.save();
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.9)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 4]);
        ctx.beginPath();
        ctx.moveTo(plx, ply);
        ctx.lineTo(pzx, pzy);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.translate(pzx, pzy);
        ctx.strokeStyle = `rgba(251, 146, 60, ${(1 - pulse) * 0.95})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 10 + pulse * 18, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = st.pizzaTargetPhase === 'delivering' ? '#f97316' : '#f59e0b';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(st.pizzaTargetPhase === 'delivering' ? 'ДОМ' : 'ПЦ', 0, 0.5);

        ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
        const labelW = ctx.measureText(pLabel).width + 14;
        ctx.fillStyle = 'rgba(30, 14, 6, 0.94)';
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.9)';
        ctx.lineWidth = 1.2;
        ctx.fillRect(-labelW * 0.5, 17, labelW, 18);
        ctx.strokeRect(-labelW * 0.5, 17, labelW, 18);
        ctx.fillStyle = '#ffedd5';
        ctx.fillText(pLabel, 0, 26);
        ctx.restore();
      }

      // 9C. Active Taxi Order Pin & Route Highlight
      if (
        st.taxiTargetActive &&
        typeof st.taxiTargetWorldX === 'number' &&
        typeof st.taxiTargetWorldZ === 'number'
      ) {
        const [tx, ty] = toScreen(st.taxiTargetWorldX, st.taxiTargetWorldZ);
        const [plx, ply] = toScreen(st.playerWorldX, st.playerWorldZ);
        const pulse = (performance.now() * 0.0017) % 1;
        const tDistM = Math.round(
          Math.hypot(st.taxiTargetWorldX - st.playerWorldX, st.taxiTargetWorldZ - st.playerWorldZ)
        );
        const tDistText = tDistM >= 1000 ? `${(tDistM / 1000).toFixed(1)} км` : `${tDistM} м`;
        const isPickupSide =
          st.taxiTargetPhase === 'to_pickup' || st.taxiTargetPhase === 'boarding';
        const lineRgba = isPickupSide
          ? 'rgba(234, 179, 8, 0.92)'
          : 'rgba(56, 189, 248, 0.92)';
        const tLabel = `${st.taxiTargetLabel || (isPickupSide ? 'Подача такси' : 'Высадка клиента')} · ${tDistText}`;

        ctx.save();
        ctx.strokeStyle = lineRgba;
        ctx.lineWidth = 2.6;
        ctx.setLineDash([7, 4]);
        ctx.beginPath();
        ctx.moveTo(plx, ply);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.translate(tx, ty);
        ctx.strokeStyle = isPickupSide
          ? `rgba(234, 179, 8, ${(1 - pulse) * 0.95})`
          : `rgba(56, 189, 248, ${(1 - pulse) * 0.95})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 10 + pulse * 18, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = isPickupSide ? '#eab308' : '#38bdf8';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, 12.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 10.5px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isPickupSide ? 'КЛ' : 'ТХ', 0, 0.5);

        ctx.font = 'bold 11px "Plus Jakarta Sans", sans-serif';
        const labelW = ctx.measureText(tLabel).width + 14;
        ctx.fillStyle = 'rgba(10, 14, 28, 0.94)';
        ctx.strokeStyle = lineRgba;
        ctx.lineWidth = 1.2;
        ctx.fillRect(-labelW * 0.5, 17, labelW, 18);
        ctx.strokeRect(-labelW * 0.5, 17, labelW, 18);
        ctx.fillStyle = isPickupSide ? '#fef08a' : '#e0f2fe';
        ctx.fillText(tLabel, 0, 26);
        ctx.restore();
      }

      // 9D. Midnight GP Starting Paddock Pin & Live Championship Track/Rivals
      if (activeCat === 'all' || activeCat === 'leisure') {
        const [rx, ry] = toScreen(RACE_PADDOCK_ANCHOR.worldX, RACE_PADDOCK_ANCHOR.worldZ);
        const rDistM = Math.round(
          Math.hypot(RACE_PADDOCK_ANCHOR.worldX - st.playerWorldX, RACE_PADDOCK_ANCHOR.worldZ - st.playerWorldZ)
        );
        const rDistStr = rDistM >= 1000 ? `${(rDistM / 1000).toFixed(1)} км` : `${rDistM} м`;
        ctx.save();
        ctx.translate(rx, ry);
        ctx.fillStyle = '#7e22ce';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9.5px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('GP', 0, 0.5);

        const lbl = `Midnight GP · ${rDistStr}`;
        ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(lbl).width + 10;
        ctx.fillStyle = 'rgba(18, 9, 32, 0.92)';
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.7)';
        ctx.lineWidth = 1;
        ctx.fillRect(-tw * 0.5, 13.5, tw, 15.5);
        ctx.strokeRect(-tw * 0.5, 13.5, tw, 15.5);
        ctx.fillStyle = '#f3e8ff';
        ctx.fillText(lbl, 0, 21.5);
        ctx.restore();
      }

      if (st.raceMode?.active && st.raceMode.trackOutline.length >= 3) {
        const rm = st.raceMode;
        ctx.save();
        ctx.strokeStyle = rm.accentHex || '#c084fc';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        for (let i = 0; i < rm.trackOutline.length; i++) {
          const [tx, ty] = toScreen(rm.trackOutline[i].worldX, rm.trackOutline[i].worldZ);
          if (i === 0) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.closePath();
        ctx.stroke();

        const [cx, cy] = toScreen(rm.nextCheckpointWorldX, rm.nextCheckpointWorldZ);
        ctx.fillStyle = '#22d3ee';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        for (let r = 0; r < rm.rivals.length; r++) {
          const riv = rm.rivals[r];
          const [vx, vy] = toScreen(riv.worldX, riv.worldZ);
          ctx.fillStyle = riv.bodyHex;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(vx, vy, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // 10. Player Position Chevron
      {
        const [px, py] = toScreen(st.playerWorldX, st.playerWorldZ);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(-st.playerHeadingYaw);
        ctx.fillStyle = '#ffffff';
        ctx.strokeStyle = '#00f2ff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(7.5, 7.5);
        ctx.lineTo(0, 3.5);
        ctx.lineTo(-7.5, 7.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
    };
  }, [isOpen, gpsRef, homeAnchor, parkedVehicle]);

  if (!isOpen) return null;

  const zoomBy = (factor: number) => {
    viewRef.current.pxPerMeter = Math.max(0.16, Math.min(2.4, viewRef.current.pxPerMeter * factor));
  };

  const focusLocation = (wx: number, wz: number, key: string | null, zoomMin = 0.65) => {
    viewRef.current.centerX = wx;
    viewRef.current.centerZ = wz;
    viewRef.current.pxPerMeter = Math.max(viewRef.current.pxPerMeter, zoomMin);
    setSelectedPlaceKey(key);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#050914] flex flex-col text-slate-100 select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {/* Top Bar: Clean 3-zone header */}
      <header className="flex items-center justify-between gap-8 px-6 py-3 border-b border-white/10 bg-[#070c18]">
        <h2 className="text-lg font-display font-bold tracking-tight text-white whitespace-nowrap shrink-0">
          Карта города
        </h2>

        <div className="flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => focusLocation(gpsRef.current.playerWorldX, gpsRef.current.playerWorldZ, null, 0.52)}
            className="px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-cyan-300 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Где я
          </button>
          <button
            type="button"
            onClick={() => {
              focusLocation(homeAnchor.worldX, homeAnchor.worldZ, 'home_anchor', 0.68);
              onSetWaypoint(homeAnchor.worldX, homeAnchor.worldZ, 'Мой дом · Кв. 42');
              setActiveRouteBanner({
                label: 'Мой дом · Кв. 42',
                distMeters: Math.round(
                  Math.hypot(homeAnchor.worldX - gpsRef.current.playerWorldX, homeAnchor.worldZ - gpsRef.current.playerWorldZ)
                ),
              });
            }}
            className="px-3 py-1.5 rounded-md bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-xs font-semibold text-emerald-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            🏠 Мой дом · Маршрут
          </button>
          <button
            type="button"
            onClick={() => {
              const g = getPlayerGaragesAnchor();
              focusLocation(g.apronWorldX, g.apronWorldZ, 'player_garages_pin', 0.68);
              onSetWaypoint(g.apronWorldX, g.apronWorldZ, 'Мои гаражи (Мото и Авто)');
              setActiveRouteBanner({
                label: 'Мои гаражи (Мото и Авто)',
                distMeters: Math.round(
                  Math.hypot(g.apronWorldX - gpsRef.current.playerWorldX, g.apronWorldZ - gpsRef.current.playerWorldZ)
                ),
              });
            }}
            className="px-3 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/40 text-xs font-semibold text-sky-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Гаражи
          </button>
          <button
            type="button"
            onClick={() => {
              const d = getCountryDachaAnchor();
              focusLocation(d.apronWorldX, d.apronWorldZ, 'country_dacha_pin', 0.62);
              onSetWaypoint(d.apronWorldX, d.apronWorldZ, 'Загородная дача на окраине');
              setActiveRouteBanner({
                label: 'Загородная дача на окраине',
                distMeters: Math.round(
                  Math.hypot(d.apronWorldX - gpsRef.current.playerWorldX, d.apronWorldZ - gpsRef.current.playerWorldZ)
                ),
              });
            }}
            className="px-3 py-1.5 rounded-md bg-lime-500/20 hover:bg-lime-500/35 border border-lime-400/40 text-xs font-semibold text-lime-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Дача
          </button>
          <button
            type="button"
            onClick={() => {
              const m = getAutoMarketAnchor();
              focusLocation(m.apronWorldX, m.apronWorldZ, 'auto_market_pin', 0.65);
              onSetWaypoint(m.apronWorldX, m.apronWorldZ, 'Авторынок «Ночной Базар»');
              setActiveRouteBanner({
                label: 'Авторынок «Ночной Базар»',
                distMeters: Math.round(
                  Math.hypot(m.apronWorldX - gpsRef.current.playerWorldX, m.apronWorldZ - gpsRef.current.playerWorldZ)
                ),
              });
            }}
            className="px-3 py-1.5 rounded-md bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-xs font-semibold text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Авторынок
          </button>
          <button
            type="button"
            onClick={() => {
              focusLocation(RACE_PADDOCK_ANCHOR.worldX, RACE_PADDOCK_ANCHOR.worldZ, 'race_paddock_pin', 0.65);
              onSetWaypoint(RACE_PADDOCK_ANCHOR.worldX, RACE_PADDOCK_ANCHOR.worldZ, 'Стартовый паддок Midnight GP');
              setActiveRouteBanner({
                label: 'Стартовый паддок Midnight GP',
                distMeters: Math.round(
                  Math.hypot(
                    RACE_PADDOCK_ANCHOR.worldX - gpsRef.current.playerWorldX,
                    RACE_PADDOCK_ANCHOR.worldZ - gpsRef.current.playerWorldZ
                  )
                ),
              });
            }}
            className="px-3 py-1.5 rounded-md bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/50 text-xs font-semibold text-purple-200 whitespace-nowrap shrink-0 cursor-pointer"
          >
            🏁 Midnight GP
          </button>
          {parkedVehicle && (
            <button
              type="button"
              onClick={() => {
                const title = formatParkedVehicleTitle(parkedVehicle.kind, true);
                focusLocation(parkedVehicle.worldX, parkedVehicle.worldZ, 'parked_vehicle_pin', 0.72);
                onSetWaypoint(parkedVehicle.worldX, parkedVehicle.worldZ, title);
                setActiveRouteBanner({
                  label: title,
                  distMeters: Math.round(
                    Math.hypot(parkedVehicle.worldX - gpsRef.current.playerWorldX, parkedVehicle.worldZ - gpsRef.current.playerWorldZ)
                  ),
                });
              }}
              className="px-3 py-1.5 rounded-md bg-pink-500/20 hover:bg-pink-500/35 border border-pink-400/50 text-xs font-semibold text-pink-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Найти: {formatParkedVehicleTitle(parkedVehicle.kind, true)}
            </button>
          )}
          {gpsRef.current.taxiTargetActive &&
            typeof gpsRef.current.taxiTargetWorldX === 'number' &&
            typeof gpsRef.current.taxiTargetWorldZ === 'number' && (
              <button
                type="button"
                onClick={() => {
                  const tx = gpsRef.current.taxiTargetWorldX ?? 0;
                  const tz = gpsRef.current.taxiTargetWorldZ ?? 0;
                  focusLocation(tx, tz, null, 0.68);
                }}
                className="px-3 py-1.5 rounded-md bg-yellow-500/20 hover:bg-yellow-500/35 border border-yellow-400/55 text-xs font-semibold text-yellow-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Заказ такси · Цель
              </button>
            )}
          {gpsRef.current.pizzaTargetActive &&
            typeof gpsRef.current.pizzaTargetWorldX === 'number' &&
            typeof gpsRef.current.pizzaTargetWorldZ === 'number' && (
              <button
                type="button"
                onClick={() => {
                  const px = gpsRef.current.pizzaTargetWorldX ?? 0;
                  const pz = gpsRef.current.pizzaTargetWorldZ ?? 0;
                  focusLocation(px, pz, null, 0.68);
                }}
                className="px-3 py-1.5 rounded-md bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/55 text-xs font-semibold text-orange-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Заказ пиццы · Цель
              </button>
            )}
          <button
            type="button"
            onClick={() => setShowTransitLines((prev) => !prev)}
            className={`px-3 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              showTransitLines
                ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                : 'bg-slate-800 border-white/10 text-slate-400 hover:text-slate-200'
            }`}
          >
            Маршрутки и остановки
          </button>
          <div className="inline-flex items-center rounded-md bg-slate-800 border border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => zoomBy(0.8)}
              className="px-2.5 py-1.5 text-xs font-bold hover:text-cyan-300 cursor-pointer"
              aria-label="Уменьшить масштаб"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => zoomBy(1.25)}
              className="px-2.5 py-1.5 text-xs font-bold hover:text-cyan-300 cursor-pointer"
              aria-label="Увеличить масштаб"
            >
              +
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="px-4 py-1.5 rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
        >
          Закрыть [Esc]
        </button>
      </header>

      {/* Main Split Workspace: Left Navigator Directory + Right Interactive Night Atlas */}
      <div className="flex-1 min-h-0 flex">
        {/* Left Directory & Filter Sidebar */}
        <aside className="w-80 lg:w-96 border-r border-white/10 bg-[#070c18] flex flex-col shrink-0">
          <div className="p-4 border-b border-white/10 space-y-3">
            <div className="relative">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск места, АЗС, района..."
                className="w-full rounded-lg bg-[#0c1425] border border-white/15 px-3 py-2 pr-8 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white text-sm px-1 cursor-pointer"
                  aria-label="Очистить поиск"
                >
                  ×
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_TABS.map((tab) => {
                const active = categoryFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategoryFilter(tab.id)}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-cyan-400 text-slate-950'
                        : 'bg-[#0c1425] text-slate-300 hover:bg-slate-800 border border-white/10'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scrollable Directory List */}
          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
            {filteredDirectory.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Ничего не найдено по запросу. Попробуйте сбросить фильтр.
              </div>
            ) : (
              filteredDirectory.map((place) => {
                const isSelected = selectedPlaceKey === place.key;
                return (
                  <div
                    key={place.key}
                    className={`px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-cyan-500/12' : 'hover:bg-white/[0.03]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        focusLocation(place.worldX, place.worldZ, place.key, 0.72);
                        onSetWaypoint(place.worldX, place.worldZ, place.title);
                        setActiveRouteBanner({
                          label: place.title,
                          distMeters: place.distMeters,
                        });
                      }}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-white truncate">
                        {place.title}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 truncate">
                        <span style={{ color: place.accentColor }}>{place.kindLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{place.district}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-num text-slate-300 shrink-0">
                          {place.distMeters} м
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        focusLocation(place.worldX, place.worldZ, place.key, 0.72);
                        onSetWaypoint(place.worldX, place.worldZ, place.title);
                        setActiveRouteBanner({
                          label: place.title,
                          distMeters: place.distMeters,
                        });
                      }}
                      className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-cyan-400 text-slate-950'
                          : 'bg-slate-800 hover:bg-cyan-400 hover:text-slate-950 text-cyan-300'
                      }`}
                    >
                      {isSelected ? '✓ Маршрут' : 'Маршрут'}
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right Full Interactive Map Canvas */}
        <div className="relative flex-1 overflow-hidden">
          <canvas
            ref={canvasRef}
            className="w-full h-full block cursor-grab active:cursor-grabbing"
            onWheel={(e) => {
              e.preventDefault();
              zoomBy(e.deltaY < 0 ? 1.15 : 0.87);
            }}
            onPointerDown={(e) => {
              viewRef.current.dragging = true;
              viewRef.current.moved = false;
              viewRef.current.lastClientX = e.clientX;
              viewRef.current.lastClientY = e.clientY;
            }}
            onPointerMove={(e) => {
              const canvas = canvasRef.current;
              if (canvas) {
                const rect = canvas.getBoundingClientRect();
                const sx = e.clientX - rect.left;
                const sy = e.clientY - rect.top;
                const wx =
                  viewRef.current.centerX + (sx - rect.width * 0.5) / viewRef.current.pxPerMeter;
                const wz =
                  viewRef.current.centerZ + (sy - rect.height * 0.5) / viewRef.current.pxPerMeter;
                setCursorCoords({
                  district: getDistrictName(wx, wz),
                  x: Math.round(wx),
                  z: Math.round(wz),
                });
              }
              if (!viewRef.current.dragging) return;
              const dx = e.clientX - viewRef.current.lastClientX;
              const dy = e.clientY - viewRef.current.lastClientY;
              if (Math.hypot(dx, dy) > 3) viewRef.current.moved = true;
              viewRef.current.lastClientX = e.clientX;
              viewRef.current.lastClientY = e.clientY;
              viewRef.current.centerX -= dx / viewRef.current.pxPerMeter;
              viewRef.current.centerZ -= dy / viewRef.current.pxPerMeter;
            }}
            onPointerUp={(e) => {
              const wasClick = viewRef.current.dragging && !viewRef.current.moved;
              viewRef.current.dragging = false;
              if (wasClick && canvasRef.current) {
                const rect = canvasRef.current.getBoundingClientRect();
                const sx = e.clientX - rect.left;
                const sy = e.clientY - rect.top;
                const pxPerM = viewRef.current.pxPerMeter;
                const wx = viewRef.current.centerX + (sx - rect.width * 0.5) / pxPerM;
                const wz = viewRef.current.centerZ + (sy - rect.height * 0.5) / pxPerM;

                const snapRadiusWorld = 24 / Math.max(0.16, pxPerM);
                let bestMatch: { key: string | null; x: number; z: number; title: string; dist: number } | null =
                  null;
                const considerCandidate = (
                  key: string | null,
                  cx: number,
                  cz: number,
                  title: string
                ) => {
                  const d = Math.hypot(cx - wx, cz - wz);
                  if (d <= snapRadiusWorld && (!bestMatch || d < bestMatch.dist)) {
                    bestMatch = { key, x: cx, z: cz, title, dist: d };
                  }
                };

                considerCandidate('home_anchor', homeAnchor.worldX, homeAnchor.worldZ, 'Мой дом · Кв. 42');
                const gA = getPlayerGaragesAnchor();
                considerCandidate('player_garages_pin', gA.apronWorldX, gA.apronWorldZ, 'Мои гаражи (Мото и Авто)');
                const dA = getCountryDachaAnchor();
                considerCandidate('country_dacha_pin', dA.apronWorldX, dA.apronWorldZ, 'Загородная дача на окраине');
                const mA = getAutoMarketAnchor();
                considerCandidate('auto_market_pin', mA.apronWorldX, mA.apronWorldZ, 'Авторынок «Ночной Базар»');
                considerCandidate('race_paddock_pin', RACE_PADDOCK_ANCHOR.worldX, RACE_PADDOCK_ANCHOR.worldZ, 'Стартовый паддок Midnight GP');
                if (parkedVehicle) {
                  considerCandidate(
                    'parked_vehicle_pin',
                    parkedVehicle.worldX,
                    parkedVehicle.worldZ,
                    formatParkedVehicleTitle(parkedVehicle.kind, false)
                  );
                }
                const cachedPlots = plotCacheRef.current.plots;
                for (let i = 0; i < cachedPlots.length; i++) {
                  const p = cachedPlots[i];
                  if (!p.isSearchable) continue;
                  considerCandidate(p.key, p.worldX, p.worldZ, p.name);
                }

                if (bestMatch) {
                  const chosen = bestMatch as { key: string | null; x: number; z: number; title: string };
                  setSelectedPlaceKey(chosen.key);
                  onSetWaypoint(chosen.x, chosen.z, chosen.title);
                  setActiveRouteBanner({
                    label: chosen.title,
                    distMeters: Math.round(
                      Math.hypot(chosen.x - gpsRef.current.playerWorldX, chosen.z - gpsRef.current.playerWorldZ)
                    ),
                  });
                } else {
                  setSelectedPlaceKey(null);
                  const districtLbl = getDistrictName(wx, wz);
                  onSetWaypoint(wx, wz, `Метка: ${districtLbl}`);
                  setActiveRouteBanner({
                    label: `Метка: ${districtLbl}`,
                    distMeters: Math.round(
                      Math.hypot(wx - gpsRef.current.playerWorldX, wz - gpsRef.current.playerWorldZ)
                    ),
                  });
                }
              }
            }}
            onPointerLeave={() => {
              viewRef.current.dragging = false;
            }}
          />

          {/* Top Floating Route Confirmation Banner with Animated Arrow Cue */}
          {activeRouteBanner && (
            <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-2 rounded-xl bg-[#070c18]/96 border border-lime-400/60 shadow-2xl text-xs">
              <span className="font-display font-bold text-lime-300">
                ➜ Маршрут: {activeRouteBanner.label}
              </span>
              <span className="font-mono-num tabular-nums text-slate-300">
                {activeRouteBanner.distMeters >= 1000
                  ? `${(activeRouteBanner.distMeters / 1000).toFixed(1)} км`
                  : `${activeRouteBanner.distMeters} м`}
              </span>
              {onClearWaypoint && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedPlaceKey(null);
                    setActiveRouteBanner(null);
                    onClearWaypoint();
                  }}
                  className="px-2.5 py-1 rounded-md bg-slate-800 hover:bg-rose-500/30 border border-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer"
                >
                  Сбросить
                </button>
              )}
            </div>
          )}

          {/* Compact Bottom Legend & Live Coordinates */}
          <div className="pointer-events-none absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-wrap items-center gap-3 px-4 py-2 rounded-lg bg-[#070c18]/92 border border-white/10 text-[11px] text-slate-300">
            <span>Клик по любому объекту или дороге строит маршрут и стрелку</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-300 font-semibold">🏠 Мой дом</span>
            <span aria-hidden="true">·</span>
            <span className="text-pink-300">Транспорт</span>
            <span aria-hidden="true">·</span>
            <span className="text-yellow-300">Остановки и маршруты</span>
            {cursorCoords && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-400 font-mono-num">
                  {cursorCoords.district} ({cursorCoords.x}, {cursorCoords.z})
                </span>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
