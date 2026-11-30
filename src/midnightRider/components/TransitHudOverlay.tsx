import React from 'react';
import {
  AlertTriangle,
  Bus,
  CheckCircle2,
  Clock,
  Navigation,
  ShieldCheck,
  Users,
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
  const curStop = shift.stops[shift.currentStopIndex];
  const distMeters = curStop
    ? Math.max(0, Math.round(Math.hypot(curStop.worldX - playerWorldX, curStop.worldZ - playerWorldZ)))
    : 0;

  const latenessLabel =
    shift.latenessState === 'ahead'
      ? `Опережение ${Math.abs(shift.scheduleDeltaSec)} с`
      : shift.latenessState === 'on_time'
        ? 'По графику'
        : shift.latenessState === 'slight_delay'
          ? `Задержка +${shift.scheduleDeltaSec} с`
          : `Опоздание +${shift.scheduleDeltaSec} с`;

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
    <div
      className="pointer-events-auto w-76 sm:w-88 px-3.5 py-3 rounded-xl bg-[#070a15]/95 border text-slate-100 space-y-2.5 shadow-xl"
      style={{ borderColor: `${shift.accentHex}75` }}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="px-2 py-0.5 rounded font-display font-bold text-[11px] text-slate-950 shrink-0"
            style={{ backgroundColor: shift.accentHex }}
          >
            {shift.routeNumber}
          </span>
          <span className="text-xs font-bold text-white truncate">
            {shift.routeTitle}
          </span>
        </div>

        <span className={`inline-flex items-center gap-1 text-[11px] font-mono-num font-bold tabular-nums shrink-0 ${latenessColor}`}>
          <Clock className="w-3.5 h-3.5" />
          <span>{latenessLabel}</span>
        </span>
      </div>

      {/* Dynamic Road Obstacle Warning */}
      {shift.activeObstacleWarning && (
        <div className="px-2.5 py-1.5 rounded-lg bg-amber-500/18 border border-amber-400/50 text-[11px] font-semibold text-amber-200 flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span className="truncate">{shift.activeObstacleWarning}</span>
        </div>
      )}

      {/* Next Stop & Boarding Progress */}
      {curStop && (
        <div className="p-2.5 rounded-lg bg-[#0d1428] border border-white/10 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white min-w-0 truncate">
              <Navigation className="w-3.5 h-3.5 shrink-0" style={{ color: shift.accentHex }} />
              <span className="truncate">{curStop.name}</span>
            </span>
            <span className="font-mono-num font-bold text-amber-300 tabular-nums shrink-0">
              {distMeters} м
            </span>
          </div>

          {curStop.landmarkTag && (
            <div className="text-[10px] text-cyan-300/90 truncate">
              Ориентир: {curStop.landmarkTag}
            </div>
          )}

          {shift.isBoardingNow ? (
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-300 font-semibold">
                <span className="truncate">
                  {(shift.boardingTotal ?? 0) > 0 || (shift.alightingTotal ?? 0) > 0
                    ? `Дверь открыта · Идут: ${shift.boardingRemaining ?? 0}/${shift.boardingTotal ?? 0}${
                        (shift.alightingRemaining ?? 0) > 0
                          ? ` · Выходят: ${shift.alightingRemaining}`
                          : ''
                      }`
                    : 'Дверь открыта · Посадка и высадка...'}
                </span>
                <span className="font-mono-num tabular-nums shrink-0">
                  {Math.round(curStop.dwellProgress01 * 100)}%
                </span>
              </div>
              <div className="h-1.5 rounded bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-emerald-400 transition-all duration-100"
                  style={{ width: `${Math.max(8, Math.round(curStop.dwellProgress01 * 100))}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-slate-300 flex items-center justify-between font-mono-num tabular-nums">
              <span>На остановке: +{curStop.waitingPassengers} чел.</span>
              <span className="text-slate-400">Остановитесь (&lt; 24 км/ч)</span>
            </div>
          )}
        </div>
      )}

      {/* Passengers, Smoothness & Fare Stats */}
      <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono-num tabular-nums">
        <div className="px-2 py-1.5 rounded bg-black/35 border border-white/8">
          <div className="text-[10px] text-slate-400 inline-flex items-center gap-1">
            <Users className="w-3 h-3 text-cyan-300" />
            <span>Салон</span>
          </div>
          <div className="font-bold text-white">
            {shift.passengersOnboard}/{shift.maxCapacity}
          </div>
        </div>

        <div className="px-2 py-1.5 rounded bg-black/35 border border-white/8">
          <div className="text-[10px] text-slate-400 inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3 text-emerald-300" />
            <span>Плавность</span>
          </div>
          <div
            className={`font-bold ${
              smoothRounded >= 85
                ? 'text-emerald-300'
                : smoothRounded >= 60
                  ? 'text-amber-300'
                  : 'text-rose-400'
            }`}
          >
            {smoothRounded}%
          </div>
        </div>

        <div className="px-2 py-1.5 rounded bg-black/35 border border-white/8">
          <div className="text-[10px] text-slate-400 inline-flex items-center gap-1">
            <Bus className="w-3 h-3 text-amber-300" />
            <span>Касса</span>
          </div>
          <div className="font-bold text-amber-300">
            +{formatUsd(shift.fareEarnedCredits)}
          </div>
        </div>
      </div>

      {/* Compact Stops Timeline */}
      <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
        {shift.stops.map((st) => {
          const isCur = st.status === 'current';
          const isDone = st.status === 'completed';
          const isMissed = st.status === 'missed';
          return (
            <div
              key={st.stopId}
              className={`flex items-center justify-between gap-2 text-[11px] px-2 py-1 rounded ${
                isCur
                  ? 'bg-amber-400/15 border border-amber-400/35 text-white font-semibold'
                  : isDone
                    ? 'text-emerald-300/80'
                    : isMissed
                      ? 'text-rose-400/85'
                      : 'text-slate-400'
              }`}
            >
              <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                {isDone ? (
                  <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                ) : isMissed ? (
                  <AlertTriangle className="w-3 h-3 text-rose-400 shrink-0" />
                ) : (
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: isCur ? shift.accentHex : '#64748b' }}
                  />
                )}
                <span className="truncate">{st.name}</span>
              </span>
              <span className="font-mono-num text-[10px] shrink-0">
                {isDone ? 'Ок' : isMissed ? '-$16' : `${st.scheduledElapsedSec}с`}
              </span>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/10 text-[11px]">
        <span className="text-slate-400 font-mono-num tabular-nums">
          Штрафы: {shift.missedStopsCount > 0 ? `-${formatUsd(shift.missedStopPenaltyTotal)}` : '$0'}
        </span>
        <button
          type="button"
          onClick={onCancelShift}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-semibold whitespace-nowrap cursor-pointer transition-colors"
        >
          <X className="w-3 h-3" />
          <span>Отказаться</span>
        </button>
      </div>
    </div>
  );
};
