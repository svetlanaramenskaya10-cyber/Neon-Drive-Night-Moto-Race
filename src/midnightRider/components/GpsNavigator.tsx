import React, { useEffect, useRef } from 'react';
import {
  CITY_BLOCK_PITCH,
  evalEwRoadAtX,
  evalNsRoadAtZ,
  getIntersectionLightState,
  TurnDirection,
} from '../game/roadCurve';
import { ROAD_WIDTH, TrafficVehicle } from '../game/types';
import type { TransitStopStatus } from '../game/professions/types';

export interface GpsRadarPoi {
  kind:
    | 'dealership'
    | 'service'
    | 'gai'
    | 'leisure'
    | 'cathedral'
    | 'restaurant'
    | 'pizzeria'
    | 'parked_vehicle'
    | 'player_home'
    | 'race_paddock';
  worldX: number;
  worldZ: number;
}

export interface GpsLiveState {
  playerWorldX: number;
  playerWorldZ: number;
  playerHeadingYaw: number;
  cornerWorldX: number;
  cornerWorldZ: number;
  waypointWorldX: number;
  waypointWorldZ: number;
  elapsedSec: number;
  traffic: TrafficVehicle[];
  pois?: GpsRadarPoi[];
  missionTargetActive?: boolean;
  pizzaTargetActive?: boolean;
  pizzaTargetWorldX?: number;
  pizzaTargetWorldZ?: number;
  pizzaTargetLabel?: string | null;
  pizzaTargetPhase?: 'picking_up' | 'delivering' | null;
  taxiTargetActive?: boolean;
  taxiTargetPhase?: 'to_pickup' | 'boarding' | 'in_transit' | 'alighting' | null;
  taxiTargetWorldX?: number;
  taxiTargetWorldZ?: number;
  taxiTargetLabel?: string | null;
  homeTargetActive?: boolean;
  customTargetActive?: boolean;
  customTargetLabel?: string | null;
  transitRoute?: {
    accentHex: string;
    activeStopIndex: number;
    pathPoints?: Array<{ worldX: number; worldZ: number }>;
    stops: Array<{
      worldX: number;
      worldZ: number;
      status: TransitStopStatus;
      name: string;
    }>;
  } | null;
  busStops?: Array<{ worldX: number; worldZ: number }>;
  raceMode?: {
    active: boolean;
    accentHex: string;
    trackOutline: Array<{ worldX: number; worldZ: number }>;
    nextCheckpointWorldX: number;
    nextCheckpointWorldZ: number;
    rivals: Array<{ worldX: number; worldZ: number; bodyHex: string }>;
  } | null;
}

interface GpsNavigatorProps {
  gpsRef: React.MutableRefObject<GpsLiveState>;
  districtName: string;
  currentStreet: string;
  nextTurnDir: TurnDirection;
  nextTurnMeters: number;
  nextStreetName: string;
  missionTargetLabel?: string | null;
  customTargetLabel?: string | null;
  pizzaTargetLabel?: string | null;
  taxiTargetLabel?: string | null;
  transitTargetLabel?: string | null;
  onOpenFullMap?: () => void;
}

export const GpsNavigator: React.FC<GpsNavigatorProps> = ({
  gpsRef,
  districtName,
  currentStreet,
  nextTurnDir,
  nextTurnMeters,
  nextStreetName,
  missionTargetLabel,
  customTargetLabel,
  pizzaTargetLabel,
  taxiTargetLabel,
  transitTargetLabel,
  onOpenFullMap,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let rafId = 0;
    let disposed = false;
    let lastDrawMs = 0;

    const draw = (nowMs: number = 0) => {
      if (disposed) return;
      if (lastDrawMs > 0 && nowMs - lastDrawMs < 42) {
        rafId = requestAnimationFrame(draw);
        return;
      }
      lastDrawMs = nowMs;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const cssSize = canvas.clientWidth || 164;
      const pxSize = Math.round(cssSize * dpr);
      if (canvas.width !== pxSize || canvas.height !== pxSize) {
        canvas.width = pxSize;
        canvas.height = pxSize;
      }

      const st = gpsRef.current;
      const R = cssSize / 2;
      // Scale: ~360m radius across the open city grid
      const pxPerMeter = cssSize / 520;
      const bikeCx = R;
      const bikeCy = R * 1.18;

      const cosY = Math.cos(st.playerHeadingYaw);
      const sinY = Math.sin(st.playerHeadingYaw);

      // Project any 2D world point (wx, wz) into rotating player-up radar coordinates!
      const projectWorld = (wx: number, wz: number): [number, number] => {
        const dx = wx - st.playerWorldX;
        const dz = wz - st.playerWorldZ;
        const right = dx * cosY - dz * sinY;
        const fwd = -dx * sinY - dz * cosY;
        return [bikeCx + right * pxPerMeter, bikeCy - fwd * pxPerMeter];
      };

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, cssSize, cssSize);

      // 1. Circular Clip & Deep Night-Navy Map Surface
      ctx.save();
      ctx.beginPath();
      ctx.arc(R, R, R - 2, 0, Math.PI * 2);
      ctx.clip();

      const bgGrad = ctx.createRadialGradient(R, R, 8, R, R, R);
      bgGrad.addColorStop(0, '#0c1226');
      bgGrad.addColorStop(1, '#060914');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, cssSize, cssSize);

      // Subtle radar range ring (180m radius around bike)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bikeCx, bikeCy, 180 * pxPerMeter, 0, Math.PI * 2);
      ctx.stroke();

      const centerIx = Math.round(st.playerWorldX / CITY_BLOCK_PITCH);
      const centerIz = Math.round(st.playerWorldZ / CITY_BLOCK_PITCH);

      // 2. Surrounding 2D Urban City Block Islands
      ctx.fillStyle = '#131c36';
      ctx.strokeStyle = 'rgba(99, 118, 168, 0.22)';
      ctx.lineWidth = 1;

      for (let bx = centerIx - 2; bx <= centerIx + 1; bx++) {
        for (let bz = centerIz - 2; bz <= centerIz + 1; bz++) {
          const x0 = bx * CITY_BLOCK_PITCH + 34;
          const x1 = (bx + 1) * CITY_BLOCK_PITCH - 34;
          const z0 = bz * CITY_BLOCK_PITCH + 34;
          const z1 = (bz + 1) * CITY_BLOCK_PITCH - 34;

          const [p0x, p0y] = projectWorld(x0, z0);
          const [p1x, p1y] = projectWorld(x1, z0);
          const [p2x, p2y] = projectWorld(x1, z1);
          const [p3x, p3y] = projectWorld(x0, z1);

          ctx.beginPath();
          ctx.moveTo(p0x, p0y);
          ctx.lineTo(p1x, p1y);
          ctx.lineTo(p2x, p2y);
          ctx.lineTo(p3x, p3y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // 3. Open-City N-S Avenues & E-W Streets (with live boulevard curves!)
      const roadPxW = Math.max(7.5, ROAD_WIDTH * pxPerMeter);
      const drawRoadPass = (strokeColor: string, lineWidth: number) => {
        ctx.strokeStyle = strokeColor;
        ctx.lineWidth = lineWidth;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // N-S avenues
        for (let ix = centerIx - 2; ix <= centerIx + 2; ix++) {
          ctx.beginPath();
          let started = false;
          for (
            let wz = (centerIz - 2) * CITY_BLOCK_PITCH;
            wz <= (centerIz + 2) * CITY_BLOCK_PITCH;
            wz += 26
          ) {
            const wx = evalNsRoadAtZ(ix, wz).centerX;
            const [mx, my] = projectWorld(wx, wz);
            if (!started) {
              ctx.moveTo(mx, my);
              started = true;
            } else {
              ctx.lineTo(mx, my);
            }
          }
          ctx.stroke();
        }

        // E-W cross-streets
        for (let iz = centerIz - 2; iz <= centerIz + 2; iz++) {
          ctx.beginPath();
          let started = false;
          for (
            let wx = (centerIx - 2) * CITY_BLOCK_PITCH;
            wx <= (centerIx + 2) * CITY_BLOCK_PITCH;
            wx += 26
          ) {
            const wz = evalEwRoadAtX(iz, wx).centerZ;
            const [mx, my] = projectWorld(wx, wz);
            if (!started) {
              ctx.moveTo(mx, my);
              started = true;
            } else {
              ctx.lineTo(mx, my);
            }
          }
          ctx.stroke();
        }
      };

      drawRoadPass('#3e4e7a', roadPxW + 2.2);
      drawRoadPass('#232e4d', roadPxW);

      // 4A. Active Public Transit Route Polyline & Stops on Minimap
      if (st.transitRoute && st.transitRoute.stops.length > 0) {
        const tr = st.transitRoute;
        ctx.save();
        ctx.strokeStyle = tr.accentHex || '#facc15';
        ctx.lineWidth = 3.2;
        ctx.setLineDash([5, 3]);
        ctx.beginPath();
        if (tr.pathPoints && tr.pathPoints.length >= 2) {
          for (let i = 0; i < tr.pathPoints.length; i++) {
            const [px, py] = projectWorld(tr.pathPoints[i].worldX, tr.pathPoints[i].worldZ);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        } else {
          ctx.moveTo(bikeCx, bikeCy);
          for (let i = Math.max(0, tr.activeStopIndex); i < tr.stops.length; i++) {
            const [sx, sy] = projectWorld(tr.stops[i].worldX, tr.stops[i].worldZ);
            ctx.lineTo(sx, sy);
          }
        }
        ctx.stroke();
        ctx.setLineDash([]);

        for (let i = 0; i < tr.stops.length; i++) {
          const stop = tr.stops[i];
          const [sx, sy] = projectWorld(stop.worldX, stop.worldZ);
          if (sx < -12 || sx > cssSize + 12 || sy < -12 || sy > cssSize + 12) continue;

          ctx.beginPath();
          ctx.arc(sx, sy, stop.status === 'current' ? 5.2 : 3.6, 0, Math.PI * 2);
          ctx.fillStyle =
            stop.status === 'completed'
              ? '#10b981'
              : stop.status === 'missed'
                ? '#f43f5e'
                : stop.status === 'current'
                  ? tr.accentHex || '#facc15'
                  : '#94a3b8';
          ctx.fill();
          ctx.strokeStyle = '#090d1c';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4A-Race. Active Midnight GP Circuit Outline, Next Checkpoint & 6 Colored Rivals
      if (st.raceMode?.active && st.raceMode.trackOutline.length >= 3) {
        const rm = st.raceMode;
        ctx.save();
        ctx.strokeStyle = rm.accentHex || '#c084fc';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        for (let i = 0; i < rm.trackOutline.length; i++) {
          const [rx, ry] = projectWorld(rm.trackOutline[i].worldX, rm.trackOutline[i].worldZ);
          if (i === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.closePath();
        ctx.stroke();

        // Next Checkpoint Target Ring
        const [cx, cy] = projectWorld(rm.nextCheckpointWorldX, rm.nextCheckpointWorldZ);
        if (cx >= -16 && cx <= cssSize + 16 && cy >= -16 && cy <= cssSize + 16) {
          ctx.fillStyle = '#22d3ee';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(cx, cy, 4.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        // 6 Colored Rival Motorcycles
        for (let r = 0; r < rm.rivals.length; r++) {
          const riv = rm.rivals[r];
          const [rx, ry] = projectWorld(riv.worldX, riv.worldZ);
          if (rx < -8 || rx > cssSize + 8 || ry < -8 || ry > cssSize + 8) continue;
          ctx.fillStyle = riv.bodyHex;
          ctx.strokeStyle = '#090d1c';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.arc(rx, ry, 3.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();
      }

      // 4B. Nearby City Bus Stops (subtle amber transit squares)
      if (st.busStops && st.busStops.length > 0) {
        ctx.save();
        for (let i = 0; i < st.busStops.length; i++) {
          const bs = st.busStops[i];
          const [bx, by] = projectWorld(bs.worldX, bs.worldZ);
          if (Math.hypot(bx - R, by - R) > R - 9) continue;
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#090d1c';
          ctx.lineWidth = 1;
          ctx.fillRect(bx - 2.6, by - 2.6, 5.2, 5.2);
          ctx.strokeRect(bx - 2.6, by - 2.6, 5.2, 5.2);
        }
        ctx.restore();
      }

      // 4. Active 2D GPS Route Line & Destination Waypoint Marker + Edge Directional Arrow
      const isTransitRoute = Boolean(st.transitRoute);
      const isTaxiRoute = !isTransitRoute && Boolean(st.taxiTargetActive);
      const isPizzaRoute = !isTransitRoute && !isTaxiRoute && Boolean(st.pizzaTargetActive);
      const isHomeRoute = !isTransitRoute && !isTaxiRoute && !isPizzaRoute && Boolean(st.homeTargetActive);
      const isCustomRoute =
        !isTransitRoute &&
        !isTaxiRoute &&
        !isPizzaRoute &&
        !isHomeRoute &&
        Boolean(st.customTargetActive);
      const isMissionRoute =
        !isTransitRoute &&
        !isTaxiRoute &&
        !isPizzaRoute &&
        !isHomeRoute &&
        !isCustomRoute &&
        Boolean(st.missionTargetActive);
      const isTaxiPickupSide =
        st.taxiTargetPhase === 'to_pickup' || st.taxiTargetPhase === 'boarding';
      const routeHex = isTransitRoute
        ? st.transitRoute?.accentHex || '#facc15'
        : isTaxiRoute
          ? isTaxiPickupSide
            ? '#eab308'
            : '#38bdf8'
          : isPizzaRoute
            ? '#fb923c'
            : isHomeRoute
              ? '#10b981'
              : isCustomRoute
                ? '#4ade80'
                : isMissionRoute
                  ? '#f59e0b'
                  : '#00f2ff';

      const routeScreenPts: Array<[number, number]> = [[bikeCx, bikeCy]];

      // Sample Leg 1: player -> corner
      const leg1Steps = 8;
      for (let s = 1; s <= leg1Steps; s++) {
        const t = s / leg1Steps;
        let lx = st.playerWorldX + (st.cornerWorldX - st.playerWorldX) * t;
        let lz = st.playerWorldZ + (st.cornerWorldZ - st.playerWorldZ) * t;
        if (Math.abs(st.cornerWorldX - st.playerWorldX) < 35) {
          lx = evalNsRoadAtZ(Math.round(st.cornerWorldX / CITY_BLOCK_PITCH), lz).centerX;
        } else if (Math.abs(st.cornerWorldZ - st.playerWorldZ) < 35) {
          lz = evalEwRoadAtX(Math.round(st.cornerWorldZ / CITY_BLOCK_PITCH), lx).centerZ;
        }
        routeScreenPts.push(projectWorld(lx, lz));
      }

      // Sample Leg 2: corner -> waypoint
      const leg2Steps = 8;
      for (let s = 1; s <= leg2Steps; s++) {
        const t = s / leg2Steps;
        let lx = st.cornerWorldX + (st.waypointWorldX - st.cornerWorldX) * t;
        let lz = st.cornerWorldZ + (st.waypointWorldZ - st.cornerWorldZ) * t;
        if (Math.abs(st.waypointWorldX - st.cornerWorldX) < 10) {
          lx = evalNsRoadAtZ(Math.round(st.waypointWorldX / CITY_BLOCK_PITCH), lz).centerX;
        } else if (Math.abs(st.waypointWorldZ - st.cornerWorldZ) < 10) {
          lz = evalEwRoadAtX(Math.round(st.waypointWorldZ / CITY_BLOCK_PITCH), lx).centerZ;
        }
        routeScreenPts.push(projectWorld(lx, lz));
      }

      ctx.strokeStyle = routeHex;
      ctx.lineWidth = isTaxiRoute || isPizzaRoute || isHomeRoute || isCustomRoute ? 3.2 : 3.0;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < routeScreenPts.length; i++) {
        const [rx, ry] = routeScreenPts[i];
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();

      // Animated mini directional chevrons along the minimap route
      {
        const chevronSpacing = 22;
        let carry = -((st.elapsedSec * 28) % chevronSpacing);
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        for (let i = 0; i < routeScreenPts.length - 1; i++) {
          const [x0, y0] = routeScreenPts[i];
          const [x1, y1] = routeScreenPts[i + 1];
          const segLen = Math.hypot(x1 - x0, y1 - y0);
          if (segLen < 1) continue;
          const ang = Math.atan2(y1 - y0, x1 - x0);
          let distOnSeg = carry < 0 ? carry + chevronSpacing : carry;
          while (distOnSeg <= segLen) {
            if (distOnSeg >= 6) {
              const t = distOnSeg / segLen;
              const cx = x0 + (x1 - x0) * t;
              const cy = y0 + (y1 - y0) * t;
              if (Math.hypot(cx - R, cy - R) < R - 10) {
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(ang);
                ctx.beginPath();
                ctx.moveTo(-2.5, -2.5);
                ctx.lineTo(1.8, 0);
                ctx.lineTo(-2.5, 2.5);
                ctx.stroke();
                ctx.restore();
              }
            }
            distOnSeg += chevronSpacing;
          }
          carry = distOnSeg - segLen;
        }
        ctx.restore();
      }

      // Waypoint bullseye or Edge Directional Pointer Arrow when destination is outside radar radius
      if (!isHomeRoute) {
        const [wpx, wpy] = projectWorld(st.waypointWorldX, st.waypointWorldZ);
        const wpRelX = wpx - R;
        const wpRelY = wpy - R;
        const wpRadarDist = Math.hypot(wpRelX, wpRelY);
        const maxRadarR = R - 11;
        if (wpRadarDist > maxRadarR) {
          const edgeAngle = Math.atan2(wpRelY, wpRelX);
          const drawWpX = R + Math.cos(edgeAngle) * maxRadarR;
          const drawWpY = R + Math.sin(edgeAngle) * maxRadarR;
          ctx.save();
          ctx.translate(drawWpX, drawWpY);
          ctx.rotate(edgeAngle + Math.PI / 2);
          ctx.fillStyle = routeHex;
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(0, -6.5);
          ctx.lineTo(5.2, 4.8);
          ctx.lineTo(0, 2.2);
          ctx.lineTo(-5.2, 4.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        } else {
          ctx.fillStyle = routeHex;
          ctx.beginPath();
          ctx.arc(wpx, wpy, isTaxiRoute || isPizzaRoute || isMissionRoute || isCustomRoute ? 5.2 : 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }

      // 5. Live Intersection Traffic Light Dots (showing phase along rider's primary axis)
      const riderNs = Math.abs(Math.cos(st.playerHeadingYaw)) >= Math.abs(Math.sin(st.playerHeadingYaw));
      const riderAxis = riderNs ? 'ns' : 'ew';
      for (let ix = centerIx - 1; ix <= centerIx + 1; ix++) {
        for (let iz = centerIz - 1; iz <= centerIz + 1; iz++) {
          const sig = getIntersectionLightState(ix, iz, riderAxis, st.elapsedSec);
          const col =
            sig === 'red' ? '#ff2442' : sig === 'yellow' ? '#ffbe0b' : '#00f59b';
          const [ixPx, izPx] = projectWorld(ix * CITY_BLOCK_PITCH, iz * CITY_BLOCK_PITCH);
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(ixPx, izPx, 2.7, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. Live 2D Traffic Vehicle Blips
      for (let i = 0; i < st.traffic.length; i++) {
        const tc = st.traffic[i];
        if (st.raceMode && !tc.group.visible) continue;
        const [vx, vy] = projectWorld(tc.worldX, tc.worldZ);
        if (vx < -6 || vx > cssSize + 6 || vy < -6 || vy > cssSize + 6) continue;
        ctx.fillStyle = tc.isEmergency
          ? '#ff4d6d'
          : tc.isHeavyTransit
            ? '#38bdf8'
            : '#cbd5e1';
        ctx.beginPath();
        ctx.arc(vx, vy, tc.isHeavyTransit ? 2.4 : 1.9, 0, Math.PI * 2);
        ctx.fill();
      }

      // 6B. Nearby City POI Markers: Car Dealerships, Services, ГАИ, Player Home & Pulsing Parked Vehicle
      let parkedPoi: GpsRadarPoi | null = null;
      let homePoi: GpsRadarPoi | null = null;
      if (st.pois && st.pois.length > 0) {
        for (let i = 0; i < st.pois.length; i++) {
          const poi = st.pois[i];
          if (poi.kind === 'parked_vehicle') {
            parkedPoi = poi;
            continue;
          }
          if (poi.kind === 'player_home') {
            homePoi = poi;
            continue;
          }
          const [px, py] = projectWorld(poi.worldX, poi.worldZ);
          const rDist = Math.hypot(px - R, py - R);
          if (rDist > R - 8) continue;

          if (poi.kind === 'dealership') {
            ctx.save();
            ctx.translate(px, py);
            ctx.fillStyle = '#fbbf24';
            ctx.strokeStyle = '#090d1c';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(0, -4.8);
            ctx.lineTo(4.6, 0);
            ctx.lineTo(0, 4.8);
            ctx.lineTo(-4.6, 0);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef3c7';
            ctx.beginPath();
            ctx.arc(0, 0, 1.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (poi.kind === 'service') {
            ctx.save();
            ctx.translate(px, py);
            ctx.fillStyle = '#10b981';
            ctx.strokeStyle = '#090d1c';
            ctx.lineWidth = 1.1;
            ctx.fillRect(-3.6, -3.6, 7.2, 7.2);
            ctx.strokeRect(-3.6, -3.6, 7.2, 7.2);
            ctx.fillStyle = '#ecfdf5';
            ctx.fillRect(-2.1, -0.7, 4.2, 1.4);
            ctx.fillRect(-0.7, -2.1, 1.4, 4.2);
            ctx.restore();
          } else if (poi.kind === 'gai') {
            ctx.save();
            ctx.translate(px, py);
            // Left Blue + Right Red shield chevron for Пост ГАИ / ДПС
            ctx.fillStyle = '#2563eb';
            ctx.beginPath();
            ctx.moveTo(0, -4.6);
            ctx.lineTo(-4.2, -2.2);
            ctx.lineTo(-3.4, 2.0);
            ctx.lineTo(0, 4.8);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#ef4444';
            ctx.beginPath();
            ctx.moveTo(0, -4.6);
            ctx.lineTo(4.2, -2.2);
            ctx.lineTo(3.4, 2.0);
            ctx.lineTo(0, 4.8);
            ctx.closePath();
            ctx.fill();

            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.moveTo(0, -4.6);
            ctx.lineTo(4.2, -2.2);
            ctx.lineTo(3.4, 2.0);
            ctx.lineTo(0, 4.8);
            ctx.lineTo(-3.4, 2.0);
            ctx.lineTo(-4.2, -2.2);
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          } else if (poi.kind === 'leisure') {
            ctx.save();
            ctx.translate(px, py);
            ctx.fillStyle = '#f43f5e';
            ctx.strokeStyle = '#090d1c';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            for (let sIdx = 0; sIdx < 10; sIdx++) {
              const rad = sIdx % 2 === 0 ? 4.9 : 2.15;
              const ang = -Math.PI / 2 + (sIdx * Math.PI) / 5;
              const sx = Math.cos(ang) * rad;
              const sy = Math.sin(ang) * rad;
              if (sIdx === 0) ctx.moveTo(sx, sy);
              else ctx.lineTo(sx, sy);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fdf2f8';
            ctx.beginPath();
            ctx.arc(0, 0, 1.15, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (poi.kind === 'cathedral') {
            ctx.save();
            ctx.translate(px, py);
            // Golden Orthodox dome with cross
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = '#090d1c';
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.arc(0, 1.2, 4.4, Math.PI, 0);
            ctx.lineTo(0, -3.8);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Golden cross on top of the dome
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(0, -3.8);
            ctx.lineTo(0, -8.2);
            ctx.moveTo(-2.4, -6.6);
            ctx.lineTo(2.4, -6.6);
            ctx.moveTo(-1.2, -5.2);
            ctx.lineTo(1.2, -4.6);
            ctx.stroke();
            ctx.restore();
          } else if (poi.kind === 'restaurant') {
            ctx.save();
            ctx.translate(px, py);
            // Warm amber circular restaurant badge
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = '#090d1c';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.arc(0, 0, 4.8, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            // Distinct fork and knife
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.1;
            // Fork
            ctx.beginPath();
            ctx.moveTo(-1.6, 2.5);
            ctx.lineTo(-1.6, -2.5);
            ctx.moveTo(-2.4, -2.5);
            ctx.lineTo(-0.8, -2.5);
            ctx.stroke();
            // Knife
            ctx.beginPath();
            ctx.moveTo(1.6, 2.5);
            ctx.lineTo(1.6, -2.5);
            ctx.lineTo(2.3, -1.2);
            ctx.stroke();
            ctx.restore();
          } else if (poi.kind === 'pizzeria') {
            ctx.save();
            ctx.translate(px, py);
            // Distinct orange-red pizza slice triangle
            ctx.fillStyle = '#fb923c';
            ctx.strokeStyle = '#090d1c';
            ctx.lineWidth = 1.15;
            ctx.beginPath();
            ctx.moveTo(0, -5.2);
            ctx.lineTo(4.6, 4.2);
            ctx.lineTo(-4.6, 4.2);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            // Crust band at base + pepperoni dot
            ctx.strokeStyle = '#fef3c7';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.moveTo(-3.4, 3.0);
            ctx.lineTo(3.4, 3.0);
            ctx.stroke();
            ctx.fillStyle = '#dc2626';
            ctx.beginPath();
            ctx.arc(0, 0.4, 1.15, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          } else if (poi.kind === 'race_paddock') {
            ctx.save();
            ctx.translate(px, py);
            ctx.fillStyle = '#9333ea';
            ctx.strokeStyle = '#f8fafc';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#fef08a';
            ctx.font = 'bold 6.5px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('GP', 0, 0.4);
            ctx.restore();
          }
        }
      }

      // 6C. Always-visible Pulsing Coral-Magenta Parked Vehicle Beacon (clamped to radar edge if distant!)
      if (parkedPoi) {
        const [px, py] = projectWorld(parkedPoi.worldX, parkedPoi.worldZ);
        const relX = px - R;
        const relY = py - R;
        const rDist = Math.hypot(relX, relY);
        const clampedR = R - 11;
        const outOfRange = rDist > clampedR;
        const drawX = outOfRange ? R + (relX / rDist) * clampedR : px;
        const drawY = outOfRange ? R + (relY / rDist) * clampedR : py;
        const pulseWave = (st.elapsedSec * 1.45) % 1;
        const pulseRadius = 5.5 + pulseWave * 10.5;
        const pulseAlpha = (1 - pulseWave) * 0.85;

        ctx.save();
        ctx.translate(drawX, drawY);
        // Expanding neon coral-pink ring
        ctx.strokeStyle = `rgba(255, 46, 147, ${pulseAlpha.toFixed(2)})`;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, pulseRadius, 0, Math.PI * 2);
        ctx.stroke();

        // Solid glowing beacon core
        ctx.fillStyle = '#ff2e93';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.arc(0, 0, 5.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 7.5px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('P', 0, 0.5);
        ctx.restore();
      }

      // 6D. Always-visible Player Home Badge (🏠 on bright green badge + distance + guide line)
      if (homePoi) {
        const [px, py] = projectWorld(homePoi.worldX, homePoi.worldZ);
        const relX = px - R;
        const relY = py - R;
        const rDist = Math.hypot(relX, relY);
        const clampedR = R - 18;
        const outOfRange = rDist > clampedR;
        const hx = outOfRange ? R + (relX / rDist) * clampedR : px;
        const hy = outOfRange ? R + (relY / rDist) * clampedR : py;
        const homeDistM = Math.round(
          Math.hypot(homePoi.worldX - st.playerWorldX, homePoi.worldZ - st.playerWorldZ)
        );
        const homeDistText =
          homeDistM >= 1000 ? `${(homeDistM / 1000).toFixed(1)}км` : `${homeDistM}м`;

        // Direct emerald guide line toward home so direction is always obvious from afar
        if (!isHomeRoute && homeDistM > 14) {
          ctx.save();
          ctx.strokeStyle = outOfRange
            ? 'rgba(16, 185, 129, 0.78)'
            : 'rgba(16, 185, 129, 0.56)';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.moveTo(bikeCx, bikeCy);
          ctx.lineTo(hx, hy);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }

        ctx.save();
        ctx.translate(hx, hy);

        // Soft emerald glow halo
        ctx.fillStyle = 'rgba(16, 185, 129, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, 14.5, 0, Math.PI * 2);
        ctx.fill();

        // Bright green circular badge with crisp white outline
        ctx.fillStyle = '#10b981';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 11.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Crisp 🏠 house emoji centered inside badge
        ctx.font = '12.5px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('🏠', 0, 0.8);

        // Compact distance label positioned safely inside the circular radar rim
        const tagY = hy > cssSize - 28 ? -16.5 : 16.5;
        ctx.font = 'bold 9px monospace';
        const tagW = ctx.measureText(homeDistText).width + 7;
        ctx.fillStyle = 'rgba(5, 46, 22, 0.92)';
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
        ctx.lineWidth = 1;
        ctx.fillRect(-tagW * 0.5, tagY - 5.5, tagW, 11);
        ctx.strokeRect(-tagW * 0.5, tagY - 5.5, tagW, 11);

        ctx.fillStyle = '#dcfce7';
        ctx.fillText(homeDistText, 0, tagY + 0.5);
        ctx.restore();
      }

      // 7. Player Motorcycle Navigation Chevron (Crisp White/Cyan Arrow)
      ctx.save();
      ctx.translate(bikeCx, bikeCy);
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#00f2ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -7.5);
      ctx.lineTo(5.8, 5.5);
      ctx.lineTo(0, 2.6);
      ctx.lineTo(-5.8, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore(); // end circular clip

      // 8. Sleek Circular GPS Bezel & Rotating North ("N") Compass Indicator
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(R, R, R - 2, 0, Math.PI * 2);
      ctx.stroke();

      const northAng = -Math.PI / 2 + st.playerHeadingYaw;
      const nx = R + Math.cos(northAng) * (R - 10);
      const ny = R + Math.sin(northAng) * (R - 10);
      ctx.fillStyle = '#090d1c';
      ctx.beginPath();
      ctx.arc(nx, ny, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#ff4d6d';
      ctx.font = '800 9px "Orbitron", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', nx, ny + 0.5);

      ctx.restore();
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
    };
  }, [gpsRef]);

  const arrowGlyph = nextTurnDir === -1 ? '↰' : nextTurnDir === 1 ? '↱' : '↑';
  const maneuverText =
    nextTurnDir === -1
      ? `Налево · ${nextTurnMeters} м`
      : nextTurnDir === 1
        ? `Направо · ${nextTurnMeters} м`
        : `Точка · ${nextTurnMeters} м`;

  return (
    <div className="pointer-events-none flex flex-col items-end gap-1.5">
      <div className="relative w-34 h-34 sm:w-42 sm:h-42 rounded-full shadow-lg shadow-black/60">
        <canvas ref={canvasRef} className="w-full h-full block rounded-full" />
        {onOpenFullMap && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={onOpenFullMap}
            title="Открыть карту всего города [M / Tab]"
            className="pointer-events-auto absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-md bg-[#090d1c] hover:bg-slate-800 border border-cyan-400/50 text-[10px] font-semibold text-cyan-200 whitespace-nowrap shadow cursor-pointer transition-colors"
          >
            Карта города
          </button>
        )}
      </div>
      {/* Clean unboxed District, GPS Maneuver & Street Readout */}
      <div className="text-right leading-tight pr-1 mt-1">
        <div
          className={`flex items-center justify-end gap-1.5 text-xs font-mono-num font-bold ${
            transitTargetLabel
              ? 'text-amber-300'
              : taxiTargetLabel
                ? 'text-yellow-300'
                : pizzaTargetLabel
                  ? 'text-orange-300'
                  : customTargetLabel
                    ? 'text-lime-300'
                    : missionTargetLabel
                      ? 'text-amber-300'
                      : 'text-cyan-300'
          }`}
        >
          <span>{arrowGlyph}</span>
          <span>{maneuverText}</span>
        </div>
        <div className="text-[11px] text-slate-200 truncate max-w-48">
          {transitTargetLabel
            ? transitTargetLabel
            : taxiTargetLabel
              ? taxiTargetLabel
              : pizzaTargetLabel
                ? pizzaTargetLabel
                : customTargetLabel
                  ? `Цель: ${customTargetLabel}`
                  : missionTargetLabel
                    ? `Цель: ${missionTargetLabel}`
                    : `${districtName} · ${nextTurnDir !== 0 ? nextStreetName : currentStreet}`}
        </div>
        <div className="text-[10px] text-slate-400 whitespace-nowrap mt-0.5">
          <span className="text-amber-300">◆</span> Салон ·{' '}
          <span className="text-emerald-400">■</span> СТО ·{' '}
          <span className="text-pink-400">●</span> Байк ·{' '}
          <span className="text-emerald-300 font-semibold">🏠 Дом</span>
        </div>
      </div>
    </div>
  );
};
