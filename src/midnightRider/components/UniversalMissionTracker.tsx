import React from 'react';
import { Briefcase, Navigation, Timer, UserCheck, X } from 'lucide-react';
import { getProfessionById } from '../game/professions/registry';
import type { Mission } from '../game/professions/types';
import { formatUsd } from '../game/economy';

interface UniversalMissionTrackerProps {
  mission: Mission;
  playerWorldX: number;
  playerWorldZ: number;
  onCancelMission: () => void;
}

function formatTimerSec(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const UniversalMissionTracker: React.FC<UniversalMissionTrackerProps> = ({
  mission,
  playerWorldX,
  playerWorldZ,
  onCancelMission,
}) => {
  if (mission.status !== 'active') return null;

  const prof = getProfessionById(mission.professionId);
  const distMeters = Math.max(
    0,
    Math.round(
      Math.hypot(
        mission.destinationLocation.worldX - playerWorldX,
        mission.destinationLocation.worldZ - playerWorldZ
      )
    )
  );
  const isUrgent = mission.timerRemainingSec <= 15;
  const pctDisplay = Math.max(4, Math.min(100, Math.round(mission.progressPct)));

  return (
    <div
      className="pointer-events-auto w-64 sm:w-72 px-2.5 py-2 rounded-lg bg-[#080a16]/94 border text-slate-100 space-y-1.5 shadow-lg"
      style={{ borderColor: `${prof.accentHex}70` }}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <Briefcase className="w-3.5 h-3.5 shrink-0" style={{ color: prof.accentHex }} />
          <span
            className="text-[10px] font-display font-bold uppercase tracking-wide truncate"
            style={{ color: prof.accentHex }}
          >
            {prof.shortTitle}
          </span>
        </div>

        <div
          className={`inline-flex items-center gap-1 text-[11px] font-mono-num font-bold tabular-nums shrink-0 ${
            isUrgent ? 'text-rose-400' : 'text-amber-300'
          }`}
        >
          <Timer className="w-3 h-3" />
          <span>{formatTimerSec(mission.timerRemainingSec)}</span>
        </div>
      </div>

      {/* Title & Destination */}
      <div className="space-y-0.5">
        <div className="text-[11px] font-semibold text-white truncate">{mission.title}</div>

        <div className="flex items-center justify-between gap-1.5 text-[10px] text-slate-300">
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <Navigation className="w-2.5 h-2.5 shrink-0" style={{ color: prof.accentHex }} />
            <span className="truncate">{mission.destinationLocation.label}</span>
          </span>
          <span className="font-mono-num font-bold text-amber-200 tabular-nums shrink-0">
            {distMeters} м
          </span>
        </div>

        <div className="flex items-center gap-1 text-[10px] text-slate-400 truncate">
          <UserCheck className="w-2.5 h-2.5 text-cyan-300 shrink-0" />
          <span className="truncate text-slate-300">
            {mission.customerNpc.name} · {mission.customerNpc.role}
          </span>
        </div>
      </div>

      {/* Progress */}
      <div className="h-1 w-full rounded bg-white/10 overflow-hidden">
        <div
          className="h-full transition-all duration-150"
          style={{ width: `${pctDisplay}%`, backgroundColor: prof.accentHex }}
        />
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-white/10 text-[10px]">
        <span className="font-mono-num text-amber-300 font-semibold tabular-nums truncate">
          Награда: +{formatUsd(mission.reward.moneyCredits)}
        </span>

        {mission.canCancel && (
          <button
            type="button"
            onClick={onCancelMission}
            title="Отказаться от задания"
            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-2.5 h-2.5" />
            <span>Отказаться</span>
          </button>
        )}
      </div>
    </div>
  );
};
