import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Navigation,
  X,
} from 'lucide-react';
import type { ActiveTransitShiftState } from '../game/professions/types';
import { formatUsd } from '../game/economy';

interface TransitHudOverlayProps {
  shift: ActiveTransitShiftState;
  playerWorldX: number;
  playerWorldZ: number;
  onCancelShift: () => void;
}

export const TransitHudOverlay: React.FC<TransitHudOverlayProps> = ({
  shift,
  playerWorldX,
  playerWorldZ,
  onCancelShift,
}) => {
  const [expanded, setExpanded] = useState(false);

  const curStop = shift.stops[shift.currentStopIndex];
  const nextStop =
    shift.currentStopIndex + 1 < shift.stops.length
      ? shift.stops[shift.currentStopIndex + 1]
      : null;
  const distMeters = curStop
    ? Math.max(0, Math.round(Math.hypot(curStop.worldX - playerWorldX, curStop.worldZ - playerWorldZ)))
    : 0;

  const shortDeltaLabel =
    shift.latenessState === 'ahead'
      ? `-${Math.abs(shift.scheduleDeltaSec)}с`
      : shift.latenessState === 'on_time'
        ? 'Ок'
        : `+${shift.scheduleDeltaSec}с`;

  const latenessColor =
    shift.latenessState === 'ahead'
      ? 'text-cyan-300'
      : shift.latenessState === 'on_time'
        ? 'text-emerald-300'
        : shift.latenessState === 'slight_delay'
          ? 'text-amber-300'
          : 'text-rose-400';

  const smoothRounded = Math.round(shift.smoothnessPct);

  return (
    <div className="pointer-events-auto w-56 sm:w-64 px-2 py-1.5 rounded-lg bg-[#070a14]/88 border border-white/12 text-slate-100 space-y-1 shadow-md">
      {/* Compact Row 1: Route Badge + Next Stop + Distance + Schedule + Controls */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="px-1 py-0.5 rounded font-display font-bold text-[9.5px] text-slate-950 shrink-0 leading-none"
            style={{ backgroundColor: shift.accentHex }}
          >
            {shift.routeNumber}
          </span>
          <span className="text-[11px] font-medium text-slate-100 truncate">
            {curStop ? curStop.name : shift.routeTitle}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span className="text-[10.5px] font-mono-num font-semibold text-amber-200 tabular-nums">
            {distMeters} м
          </span>
          <span className={`text-[10px] font-mono-num font-semibold tabular-nums ${latenessColor}`}>
            {shortDeltaLabel}
          </span>
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title={expanded ? 'Свернуть маршрут' : 'Развернуть маршрут'}
            className="p-0.5 rounded bg-white/6 hover:bg-white/14 text-slate-300 hover:text-white cursor-pointer transition-colors"
          >
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={onCancelShift}
            title="Отказаться от рейса"
            className="p-0.5 rounded bg-white/6 hover:bg-rose-500/30 text-slate-400 hover:text-rose-200 cursor-pointer transition-colors"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Compact Row 2: Boarding Progress OR Live Occupancy (never hidden by road warnings!) */}
      {shift.isBoardingNow && curStop ? (() => {
        const boardTotal = shift.boardingTotal ?? 0;
        const boardDone = Math.max(0, boardTotal - (shift.boardingRemaining ?? 0));
        const alightTotal = shift.alightingTotal ?? 0;
        const alightDone = Math.max(0, alightTotal - (shift.alightingRemaining ?? 0));
        const dwellPct = Math.max(0, Math.min(100, Math.round(curStop.dwellProgress01 * 100)));
        return (
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-1.5 text-[10px] font-medium">
              <span className="text-emerald-300 truncate font-mono-num tabular-nums">
                {boardTotal > 0
                  ? `Зашло: ${boardDone}/${boardTotal}`
                  : alightTotal > 0
                    ? `Вышло: ${alightDone}/${alightTotal}`
                    : 'Дверь открыта · Посадка...'}
                {boardTotal > 0 && alightTotal > 0 ? ` · Вышло: ${alightDone}/${alightTotal}` : ''}
              </span>
              <span className="text-slate-300 font-mono-num tabular-nums shrink-0">
                Салон {shift.passengersOnboard}/{shift.maxCapacity} ·{' '}
                <span className="text-emerald-300">{dwellPct}%</span>
              </span>
            </div>
            <div className="h-1 rounded-full bg-white/12 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-emerald-500 to-lime-300 transition-all duration-100"
                style={{ width: `${Math.max(6, dwellPct)}%` }}
              />
            </div>
          </div>
        );
      })() : (
        <div className="flex items-center justify-between gap-2 text-[10px] font-mono-num tabular-nums text-slate-300">
          <span>
            Салон {shift.passengersOnboard}/{shift.maxCapacity}
            {curStop ? ` · Ждут +${curStop.waitingPassengers}` : ''}
          </span>
          <span
            className={
              smoothRounded >= 85
                ? 'text-emerald-300'
                : smoothRounded >= 60
                  ? 'text-amber-200'
                  : 'text-rose-400'
            }
          >
            {smoothRounded}%
          </span>
          <span className="text-amber-200 font-semibold">+{formatUsd(shift.fareEarnedCredits)}</span>
        </div>
      )}

      {/* Optional Road Obstacle Warning (independent strip so boarding progress never vanishes) */}
      {shift.activeObstacleWarning && (
        <div className="flex items-center gap-1 text-[10px] font-medium text-amber-200 truncate">
          <AlertTriangle className="w-3 h-3 text-amber-300 shrink-0" />
          <span className="truncate">{shift.activeObstacleWarning}</span>
        </div>
      )}

      {/* Always-visible compact Next Stop preview */}
      {!expanded && (
        <div className="flex items-center justify-between gap-2 text-[9.5px] text-slate-400 truncate">
          <span className="truncate">
            {nextStop ? `Далее: ${nextStop.name}` : 'Далее: Конечная остановка'}
          </span>
          <span className="font-mono-num tabular-nums shrink-0 text-slate-500">
            {shift.currentStopIndex + 1}/{shift.stops.length}
          </span>
        </div>
      )}

      {/* Optional Expanded Route Details & Timeline */}
      {expanded && (
        <div className="pt-1.5 border-t border-white/10 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
            <span className="inline-flex items-center gap-1 truncate">
              <Navigation className="w-3 h-3 shrink-0" style={{ color: shift.accentHex }} />
              <span className="truncate">{shift.routeTitle}</span>
            </span>
            <span className={`inline-flex items-center gap-1 font-mono-num shrink-0 ${latenessColor}`}>
              <Clock className="w-3 h-3" />
              <span>{shortDeltaLabel}</span>
            </span>
          </div>

          {curStop?.landmarkTag && (
            <div className="text-[10px] text-cyan-300/90 truncate">
              Ориентир: {curStop.landmarkTag} · Остановитесь (&lt; 24 км/ч)
            </div>
          )}

          <div className="space-y-0.5 max-h-24 overflow-y-auto pr-1">
            {shift.stops.map((st) => {
              const isCur = st.status === 'current';
              const isDone = st.status === 'completed';
              const isMissed = st.status === 'missed';
              return (
                <div
                  key={st.stopId}
                  className={`flex items-center justify-between gap-2 text-[10px] px-1.5 py-0.5 rounded ${
                    isCur
                      ? 'bg-amber-400/15 border border-amber-400/35 text-white font-semibold'
                      : isDone
                        ? 'text-emerald-300/80'
                        : isMissed
                          ? 'text-rose-400/85'
                          : 'text-slate-400'
                  }`}
                >
                  <span className="inline-flex items-center gap-1 min-w-0 truncate">
                    {isDone ? (
                      <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                    ) : isMissed ? (
                      <AlertTriangle className="w-2.5 h-2.5 text-rose-400 shrink-0" />
                    ) : (
                      <span
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{ backgroundColor: isCur ? shift.accentHex : '#64748b' }}
                      />
                    )}
                    <span className="truncate">{st.name}</span>
                  </span>
                  <span className="font-mono-num shrink-0">
                    {isDone ? 'Ок' : isMissed ? '-$16' : `${st.scheduledElapsedSec}с`}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-[10px]">
            <span className="text-slate-400 font-mono-num tabular-nums">
              Штрафы: {shift.missedStopsCount > 0 ? `-${formatUsd(shift.missedStopPenaltyTotal)}` : '$0'}
            </span>
            <button
              type="button"
              onClick={onCancelShift}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-semibold whitespace-nowrap cursor-pointer transition-colors"
            >
              <X className="w-2.5 h-2.5" />
              <span>Отказаться</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
