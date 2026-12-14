import React from 'react';
import {
  Award,
  Compass,
  Flag,
  Lock,
  Play,
  Trophy,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { formatUsd } from '../game/economy';
import {
  getRaceDifficultyProfile,
  MIDNIGHT_GP_STAGES,
  NightMotoRaceProgress,
  RACE_DIFFICULTIES,
  RACE_PADDOCK_ANCHOR,
  RACE_RIVALS,
  RaceDifficulty,
  RaceStageId,
} from '../game/race/nightMotoRaceTracks';

interface MidnightGPModalProps {
  isOpen: boolean;
  progress: NightMotoRaceProgress;
  difficulty: RaceDifficulty;
  playerCredits: number;
  playerWorldX: number;
  playerWorldZ: number;
  hasBlockingShift: boolean;
  onClose: () => void;
  onChangeDifficulty: (difficulty: RaceDifficulty) => void;
  onStartStage: (stageId: RaceStageId, difficulty?: RaceDifficulty) => void;
  onNavigateToPaddock: () => void;
  onOpenGarageTuning?: () => void;
}

function formatRaceTime(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return '—';
  const total = Math.max(0, sec);
  const mins = Math.floor(total / 60);
  const rem = total - mins * 60;
  return `${mins}:${rem.toFixed(1).padStart(4, '0')}`;
}

export const MidnightGPModal: React.FC<MidnightGPModalProps> = ({
  isOpen,
  progress,
  difficulty,
  playerCredits,
  playerWorldX,
  playerWorldZ,
  hasBlockingShift,
  onClose,
  onChangeDifficulty,
  onStartStage,
  onNavigateToPaddock,
  onOpenGarageTuning,
}) => {
  if (!isOpen) return null;

  const activeDiffProfile = getRaceDifficultyProfile(difficulty);
  const distToPaddock = Math.round(
    Math.hypot(
      playerWorldX - RACE_PADDOCK_ANCHOR.worldX,
      playerWorldZ - RACE_PADDOCK_ANCHOR.worldZ
    )
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040710]/90 p-3 sm:p-5">
      <div className="w-full max-w-6xl max-h-[92vh] flex flex-col rounded-2xl bg-[#080c1a] border border-purple-400/35 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-4 bg-[#0d1226] border-b border-white/10">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-purple-500/20 border border-purple-400/45 flex items-center justify-center shrink-0">
              <Flag className="w-5 h-5 text-purple-300" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] uppercase tracking-[0.16em] text-purple-300 font-semibold">
                Главный квест города · 5-этапный ночной кубок
              </div>
              <h2 className="text-lg sm:text-xl font-display font-bold text-white truncate">
                Midnight GP — Ночная мотогонка
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="px-3 py-1.5 rounded-lg bg-[#111936] border border-white/10 text-xs flex items-center gap-4 font-mono-num tabular-nums">
              <span className="text-amber-300 font-semibold">
                Баланс: {formatUsd(playerCredits)}
              </span>
              <span className="text-purple-200">
                Побед: <strong className="text-white">{progress.totalWins}</strong>
              </span>
              <span className="text-cyan-200">
                Подиумов: <strong className="text-white">{progress.totalPodiums}</strong>
              </span>
              <span className="text-emerald-300">
                Этапы: <strong className="text-white">{progress.unlockedStageNumber}/5</strong>
              </span>
            </div>

            {onOpenGarageTuning && (
              <button
                type="button"
                onClick={onOpenGarageTuning}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Тюнинг / СТО</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
              <span>Закрыть</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {/* Paddock Status & Rivals Showcase */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 rounded-xl bg-[#0e152c] border border-white/10 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-purple-300 uppercase tracking-wider mb-1">
                  Регламент кубка и трасса
                </div>
                <p className="text-sm text-slate-200 leading-relaxed">
                  Старт даётся под аркой на Центральном проспекте прямо с 4-й позиции (P4) в гуще
                  шести соперников с черлидерами на решётке. На время гонки автоматически
                  включается полный спортивный газ без городского лимита, а плотность трафика
                  снижена для чистых обгонов. Попадите в <strong className="text-white">топ-3</strong>,
                  чтобы забрать приз и открыть следующий этап!
                </p>
              </div>

              {/* Difficulty Segmented Selector */}
              <div className="pt-2.5 border-t border-white/10 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Сложность соперников
                  </span>
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#080d1d] border border-white/10">
                    {RACE_DIFFICULTIES.map((prof) => {
                      const active = prof.id === difficulty;
                      return (
                        <button
                          key={prof.id}
                          type="button"
                          onClick={() => onChangeDifficulty(prof.id)}
                          className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                            active
                              ? 'bg-purple-500 text-white'
                              : 'text-slate-300 hover:text-white hover:bg-white/8'
                          }`}
                        >
                          {prof.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="text-[11px] text-slate-400">{activeDiffProfile.shortDesc}</div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-xs text-slate-300">
                <span>
                  Стартовый паддок: <strong className="text-white">{RACE_PADDOCK_ANCHOR.district}</strong>{' '}
                  <span className="font-mono-num tabular-nums text-cyan-300">
                    ({distToPaddock} м)
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onNavigateToPaddock}
                  className="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-400/40 text-indigo-200 font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Маршрут к стартовой арке</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-xl bg-[#0e152c] border border-white/10 p-4">
              <div className="text-xs font-semibold text-cyan-300 uppercase tracking-wider mb-2.5">
                6 соперников на цветных супербайках
              </div>
              <div className="grid grid-cols-2 gap-2">
                {RACE_RIVALS.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#080d1d] border border-white/8 text-xs"
                  >
                    <span
                      className="w-3 h-3 rounded-sm shrink-0 border border-white/30"
                      style={{ backgroundColor: r.bodyHex }}
                    />
                    <span className="font-mono-num tabular-nums font-bold text-slate-300">
                      #{r.number}
                    </span>
                    <span className="text-slate-100 truncate font-medium">{r.nickname}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {hasBlockingShift && (
            <div className="rounded-xl bg-amber-500/15 border border-amber-400/40 px-4 py-3 text-xs text-amber-200">
              Сейчас у вас активен другой рабочий рейс (пицца, маршрутка или такси). Завершите
              или отмените его, чтобы выйти на стартовую решётку Midnight GP.
            </div>
          )}

          {/* 5 Championship Stage Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {MIDNIGHT_GP_STAGES.map((stage) => {
              const isUnlocked = stage.stageNumber <= progress.unlockedStageNumber;
              const rec = progress.stages[stage.id];
              const hasWin = rec?.wins > 0;
              const hasPodium = rec?.podiums > 0;

              return (
                <div
                  key={stage.id}
                  className={`rounded-xl border p-4 flex flex-col justify-between gap-3.5 transition-colors ${
                    isUnlocked
                      ? 'bg-[#0d142b] border-white/15 hover:border-purple-400/50'
                      : 'bg-[#090d1b] border-white/8 opacity-75'
                  }`}
                >
                  <div className="space-y-3">
                    {/* Stage Top Row */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider">
                          <span style={{ color: stage.accentHex }}>
                            Этап {stage.stageNumber} из 5
                          </span>
                          <span className="text-slate-500">·</span>
                          <span className="text-slate-300 font-mono-num tabular-nums">
                            {stage.laps} кр. ({stage.approxLapKm} км/кр)
                          </span>
                        </div>
                        <h3 className="text-base font-display font-bold text-white mt-0.5 leading-snug">
                          {stage.title}
                        </h3>
                        <div className="text-xs text-slate-400 mt-0.5 font-mono-num tabular-nums">
                          {stage.trajectoryTag} · ~{Math.round(stage.rivalTargetSpeedKmh * activeDiffProfile.speedScale)} км/ч
                        </div>
                      </div>

                      {/* Mini SVG Track Silhouette */}
                      <div className="w-16 h-16 rounded-lg bg-[#070b18] border border-white/10 p-1.5 shrink-0 flex items-center justify-center">
                        <svg viewBox="0 0 100 100" className="w-full h-full">
                          <path
                            d={stage.svgPreviewPath}
                            fill="none"
                            stroke={isUnlocked ? stage.accentHex : '#475569'}
                            strokeWidth="6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">{stage.storyHook}</p>

                    {/* Prizes Breakdown */}
                    <div className="grid grid-cols-3 gap-1.5 text-center font-mono-num tabular-nums">
                      <div className="rounded-lg bg-[#080d1d] border border-amber-400/25 py-1.5 px-1">
                        <div className="text-[10px] text-amber-300 font-semibold">1 место</div>
                        <div className="text-xs font-bold text-white">
                          {formatUsd(stage.prizesUsd[0])}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#080d1d] border border-slate-400/20 py-1.5 px-1">
                        <div className="text-[10px] text-slate-300 font-semibold">2 место</div>
                        <div className="text-xs font-bold text-slate-100">
                          {formatUsd(stage.prizesUsd[1])}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#080d1d] border border-orange-400/20 py-1.5 px-1">
                        <div className="text-[10px] text-orange-300 font-semibold">3 место</div>
                        <div className="text-xs font-bold text-slate-100">
                          {formatUsd(stage.prizesUsd[2])}
                        </div>
                      </div>
                    </div>

                    {/* Personal Best + Bonuses */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1 border-t border-white/8">
                      <span className="inline-flex items-center gap-1">
                        {hasWin ? (
                          <Trophy className="w-3.5 h-3.5 text-amber-300" />
                        ) : hasPodium ? (
                          <Award className="w-3.5 h-3.5 text-cyan-300" />
                        ) : (
                          <Zap className="w-3.5 h-3.5 text-slate-500" />
                        )}
                        <span className="font-mono-num tabular-nums">
                          {rec?.bestPlace
                            ? `Рекорд: ${rec.bestPlace} место · ${formatRaceTime(rec.bestTotalTimeSec)}`
                            : `Цель рекорда: ${formatRaceTime(stage.targetRecordSec)}`}
                        </span>
                      </span>
                      <span className="text-emerald-300 font-mono-num tabular-nums">
                        +{formatUsd(stage.cleanRaceBonusUsd)} чисто
                      </span>
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="pt-1">
                    {isUnlocked ? (
                      <button
                        type="button"
                        disabled={hasBlockingShift}
                        onClick={() => onStartStage(stage.id, difficulty)}
                        className="w-full min-h-[42px] px-4 py-2 rounded-xl font-semibold text-xs text-white flex items-center justify-center gap-2 cursor-pointer transition-opacity disabled:opacity-45 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: stage.accentHex,
                        }}
                      >
                        <Play className="w-4 h-4 fill-current" />
                        <span>Выйти на старт · Этап {stage.stageNumber}</span>
                      </button>
                    ) : (
                      <div className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-400 text-xs font-medium flex items-center justify-center gap-2">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Нужен подиум (топ-3) на этапе {stage.stageNumber - 1}</span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
