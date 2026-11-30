import React from 'react';
import { Compass, Crosshair } from 'lucide-react';
import { getActiveMissionStepInfo, MissionState } from '../game/missions';
import { CITY_BLOCK_PITCH } from '../game/roadCurve';
import { formatUsd } from '../game/economy';

interface MissionHudTrackerProps {
  missionState: MissionState;
  playerWorldX: number;
  playerWorldZ: number;
}

export const MissionHudTracker: React.FC<MissionHudTrackerProps> = ({
  missionState,
  playerWorldX,
  playerWorldZ,
}) => {
  const info = getActiveMissionStepInfo(missionState);
  if (!info) return null;

  const { mission, step, stepIndex, totalSteps, progressValue, progressPct } = info;

  let counterText = `${Math.floor(progressValue)} / ${step.targetValue} ${step.unitLabel}`;
  let pctDisplay = progressPct;

  if (step.type === 'reach_zone' && step.targetCoord) {
    const tx = step.targetCoord.ix * CITY_BLOCK_PITCH;
    const tz = step.targetCoord.iz * CITY_BLOCK_PITCH;
    const dist = Math.max(0, Math.round(Math.hypot(tx - playerWorldX, tz - playerWorldZ)));
    counterText = `${dist} м до точки`;
    pctDisplay = Math.max(8, Math.min(99, Math.round((1 - Math.min(dist, 900) / 900) * 100)));
  } else if (step.type === 'wheelie_seconds') {
    counterText = `${progressValue.toFixed(1)} / ${step.targetValue} ${step.unitLabel}`;
  }

  return (
    <div className="pointer-events-none w-64 sm:w-72 px-3 py-2 rounded-lg bg-black/55 backdrop-blur-sm border border-amber-400/35 text-slate-100 space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1.5 font-display font-bold text-amber-300 truncate">
          {step.type === 'reach_zone' ? (
            <Compass className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Crosshair className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="truncate">{mission.title}</span>
        </span>
        <span className="font-mono-num text-slate-300 shrink-0 tabular-nums">
          Шаг {stepIndex + 1}/{totalSteps}
        </span>
      </div>

      <div className="text-xs text-white font-medium leading-tight truncate">
        {step.label}
      </div>

      <div className="space-y-1">
        <div className="h-1.5 w-full rounded bg-white/15 overflow-hidden">
          <div
            className="h-full bg-amber-400 transition-all duration-150"
            style={{ width: `${pctDisplay}%` }}
          />
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono-num tabular-nums text-slate-300">
          <span>{counterText}</span>
          <span className="text-amber-300 font-semibold">
            +{formatUsd(mission.rewardCredits)}
          </span>
        </div>
      </div>
    </div>
  );
};
