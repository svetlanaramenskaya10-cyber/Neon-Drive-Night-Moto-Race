import React, { useState } from 'react';
import { Check, Compass, Crosshair, RotateCcw, X } from 'lucide-react';
import {
  getActiveMissionStepInfo,
  MISSION_CATALOG,
  MissionCategory,
  MissionState,
} from '../game/missions';
import { formatUsd } from '../game/economy';

interface MissionGaragePanelProps {
  missionState: MissionState;
  onAcceptMission: (missionId: string) => void;
  onAbandonMission: () => void;
}

const CATEGORY_LABELS: Record<MissionCategory, string> = {
  route: 'Маршрут',
  stunt: 'Трюки',
  combo: 'Комбо',
};

export const MissionGaragePanel: React.FC<MissionGaragePanelProps> = ({
  missionState,
  onAcceptMission,
  onAbandonMission,
}) => {
  const [filter, setFilter] = useState<'all' | MissionCategory>('all');

  const activeInfo = getActiveMissionStepInfo(missionState);
  const filteredMissions =
    filter === 'all'
      ? MISSION_CATALOG
      : MISSION_CATALOG.filter((m) => m.category === filter);

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-xs text-slate-400">
        <span>Закрыто контрактов: {missionState.completedMissionIds.length}/{MISSION_CATALOG.length}</span>
        <span className="font-mono-num text-amber-300 tabular-nums">
          Всего: {missionState.totalMissionsCompleted}
        </span>
      </div>

      {/* Interactive Category Segmented Filter */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0b091a] border border-white/10">
        {(
          [
            { id: 'all', label: 'Все' },
            { id: 'route', label: 'Маршрут' },
            { id: 'stunt', label: 'Трюки' },
            { id: 'combo', label: 'Комбо' },
          ] as const
        ).map((tab) => {
          const isCurrent = filter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setFilter(tab.id)}
              className={`flex-1 px-2 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isCurrent
                  ? 'bg-cyan-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Mission Catalog List */}
      <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
        {filteredMissions.map((mission) => {
          const isActive = activeInfo?.mission.id === mission.id;
          const isCompleted = missionState.completedMissionIds.includes(mission.id);

          return (
            <div
              key={mission.id}
              className={`p-3 rounded-lg border transition-colors ${
                isActive
                  ? 'bg-[#120d28] border-amber-400/70'
                  : 'bg-[#0b091a] border-white/10 hover:border-white/25'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-display font-bold text-white leading-snug">
                    {mission.title}
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-0.5 font-mono-num tabular-nums">
                    <span className={mission.category === 'route' ? 'text-cyan-300' : mission.category === 'stunt' ? 'text-fuchsia-300' : 'text-amber-300'}>
                      {CATEGORY_LABELS[mission.category]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{mission.steps.length} шага</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-300 font-semibold">
                      +{formatUsd(mission.rewardCredits)}
                    </span>
                  </div>
                </div>

                {isActive ? (
                  <button
                    onClick={onAbandonMission}
                    title="Отменить текущий контракт"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    <span>Отменить</span>
                  </button>
                ) : (
                  <button
                    onClick={() => onAcceptMission(mission.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isCompleted
                        ? 'bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200'
                        : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold'
                    }`}
                  >
                    {isCompleted ? (
                      <>
                        <RotateCcw className="w-3 h-3" />
                        <span>Повторить</span>
                      </>
                    ) : (
                      <>
                        <Compass className="w-3 h-3" />
                        <span>Принять</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              <p className="text-[11px] text-slate-300 mt-1.5 leading-relaxed">
                {mission.description}
              </p>

              {/* Step Breakdown & Saved Progress */}
              <div className="mt-2 pt-2 border-t border-white/8 space-y-1">
                {mission.steps.map((step, sIdx) => {
                  const stepDone =
                    isActive && activeInfo
                      ? sIdx < activeInfo.stepIndex
                      : isCompleted;
                  const stepCurrent =
                    isActive && activeInfo ? sIdx === activeInfo.stepIndex : false;

                  return (
                    <div
                      key={step.id}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        {stepDone ? (
                          <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                        ) : stepCurrent ? (
                          <Crosshair className="w-3 h-3 text-amber-300 shrink-0" />
                        ) : (
                          <span className="font-mono-num text-slate-500 shrink-0">
                            0{sIdx + 1}.
                          </span>
                        )}
                        <span
                          className={`truncate ${
                            stepDone
                              ? 'text-emerald-300 line-through opacity-80'
                              : stepCurrent
                                ? 'text-white font-semibold'
                                : 'text-slate-400'
                          }`}
                        >
                          {step.label}
                        </span>
                      </div>

                      {stepCurrent && activeInfo && (
                        <span className="font-mono-num text-[10px] text-amber-300 font-bold shrink-0 tabular-nums">
                          {Math.floor(activeInfo.progressValue)}/{step.targetValue}
                        </span>
                      )}
                    </div>
                  );
                })}

                {isActive && activeInfo && (
                  <div className="pt-1">
                    <div className="h-1 w-full bg-white/10 rounded overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all duration-150"
                        style={{ width: `${activeInfo.progressPct}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
