import React from 'react';
import { Award, ChevronRight, Flag, RotateCcw, Trophy } from 'lucide-react';
import { formatUsd } from '../game/economy';
import type { RaceResultSummary } from '../game/race/nightMotoRaceEngine';
import { getRaceDifficultyProfile } from '../game/race/nightMotoRaceTracks';

interface RaceResultModalProps {
  result: RaceResultSummary | null;
  onNextStage: () => void;
  onReplay: () => void;
  onReturnToCity: () => void;
}

function formatTime(sec: number | null | undefined): string {
  if (sec === null || sec === undefined || !Number.isFinite(sec)) return '—';
  const mins = Math.floor(Math.max(0, sec) / 60);
  const rem = Math.max(0, sec) - mins * 60;
  return `${mins}:${rem.toFixed(1).padStart(4, '0')}`;
}

export const RaceResultModal: React.FC<RaceResultModalProps> = ({
  result,
  onNextStage,
  onReplay,
  onReturnToCity,
}) => {
  if (!result) return null;

  const canPlayNext = result.stageNumber < 5 && (result.isPodium || result.unlockedNextStageNumber !== null);

  const headline =
    result.playerRank === 1
      ? '1 МЕСТО — ЧЕМПИОН ЭТАПА!'
      : result.playerRank <= 3
        ? `${result.playerRank} МЕСТО — ПОДИУМ!`
        : `${result.playerRank} МЕСТО — ФИНИШ`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040710]/92 p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl bg-[#080d1e] border border-purple-400/40 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header Banner */}
        <div className="px-6 py-5 bg-[#0e1530] border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center border ${
                result.isWin
                  ? 'bg-amber-500/20 border-amber-400/60 text-amber-300'
                  : result.isPodium
                    ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-300'
                    : 'bg-slate-700/30 border-white/15 text-slate-300'
              }`}
            >
              {result.isWin ? (
                <Trophy className="w-6 h-6" />
              ) : result.isPodium ? (
                <Award className="w-6 h-6" />
              ) : (
                <Flag className="w-6 h-6" />
              )}
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider font-semibold text-purple-300">
                Midnight GP · Этап {result.stageNumber}/5 · {result.stageTitle} · {getRaceDifficultyProfile(result.difficulty).label}
              </div>
              <h2 className="text-xl sm:text-2xl font-display font-black text-white">
                {headline}
              </h2>
            </div>
          </div>

          <div className="text-right font-mono-num tabular-nums">
            <div className="text-[11px] text-slate-400 uppercase">Итоговый выигрыш</div>
            <div className="text-2xl font-black text-emerald-300">
              +{formatUsd(result.totalPrizeUsd)}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {result.unlockedNextStageNumber !== null && (
            <div className="rounded-xl bg-emerald-500/15 border border-emerald-400/40 px-4 py-3 text-sm text-emerald-200 font-semibold">
              Открыт следующий этап чемпионата: Этап {result.unlockedNextStageNumber} из 5!
            </div>
          )}

          {/* Metrics & Prize Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#0d142b] border border-white/10 p-4 space-y-2.5 text-xs">
              <div className="text-slate-400 font-semibold uppercase tracking-wider">
                Телеметрия заезда
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">Общее время</span>
                <span className="font-mono-num tabular-nums font-bold text-white">
                  {formatTime(result.totalTimeSec)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">Лучший круг</span>
                <span className="font-mono-num tabular-nums font-bold text-cyan-300">
                  {formatTime(result.bestLapSec)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">Совершено обгонов</span>
                <span className="font-mono-num tabular-nums font-bold text-emerald-300">
                  {result.overtakesCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-300">Пройдено N2O панелей</span>
                <span className="font-mono-num tabular-nums font-bold text-purple-300">
                  {result.boostPadsHit}
                </span>
              </div>
            </div>

            <div className="rounded-xl bg-[#0d142b] border border-white/10 p-4 space-y-2 text-xs font-mono-num tabular-nums">
              <div className="font-sans text-slate-400 font-semibold uppercase tracking-wider">
                Призовые и бонусы
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-slate-300">За {result.playerRank} место</span>
                <span className="font-bold text-white">+{formatUsd(result.placePrizeUsd)}</span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-slate-300">Бонус за обгоны</span>
                <span className="font-bold text-emerald-300">
                  +{formatUsd(result.overtakeBonusUsd)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-sans text-slate-300">Чистый заезд без падений</span>
                <span className="font-bold text-cyan-300">
                  +{formatUsd(result.cleanRaceBonusUsd)}
                </span>
              </div>
              {result.recordBonusUsd > 0 && (
                <div className="flex justify-between">
                  <span className="font-sans text-amber-300">Рекорд трассы!</span>
                  <span className="font-bold text-amber-300">
                    +{formatUsd(result.recordBonusUsd)}
                  </span>
                </div>
              )}
              <div className="pt-2 border-t border-white/10 flex justify-between text-slate-300">
                <span className="font-sans">Опыт / Репутация</span>
                <span className="text-purple-300 font-bold">
                  +{result.xpEarned} XP · +{result.reputationDelta} реп.
                </span>
              </div>
            </div>
          </div>

          {/* 7-Rider Leaderboard Table */}
          <div className="rounded-xl bg-[#0d142b] border border-white/10 overflow-hidden">
            <div className="px-4 py-2.5 bg-[#121b38] border-b border-white/10 text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Итоговый протокол (7 участников)
            </div>
            <div className="divide-y divide-white/8 text-xs">
              {result.standings.map((row) => (
                <div
                  key={row.id}
                  className={`flex items-center justify-between px-4 py-2 ${
                    row.isPlayer ? 'bg-cyan-500/15 text-white font-bold' : 'text-slate-300'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono-num tabular-nums w-5 text-slate-400 font-bold">
                      {row.rank}.
                    </span>
                    <span
                      className="w-3 h-3 rounded-sm shrink-0"
                      style={{ backgroundColor: row.bodyHex }}
                    />
                    <span className="font-mono-num tabular-nums text-slate-400">
                      #{row.number}
                    </span>
                    <span className="truncate">
                      {row.isPlayer ? 'ВЫ (Midnight Rider)' : `${row.name} · «${row.nickname}»`}
                    </span>
                  </div>
                  <span className="font-mono-num tabular-nums text-slate-300 shrink-0">
                    {row.finishTimeSec !== null
                      ? formatTime(row.finishTimeSec)
                      : `Отставание ${row.gapMeters}м`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Buttons */}
        <div className="px-6 py-4 bg-[#0d142b] border-t border-white/10 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onReplay}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-slate-200 inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Реванш</span>
          </button>

          {canPlayNext && (
            <button
              type="button"
              onClick={onNextStage}
              className="min-h-[42px] px-5 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer transition-opacity"
              style={{ backgroundColor: result.accentHex }}
            >
              <span>Следующий этап ({result.stageNumber + 1}/5)</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onReturnToCity}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 text-xs font-semibold text-cyan-100 cursor-pointer transition-colors"
          >
            В город / Гараж
          </button>
        </div>
      </div>
    </div>
  );
};
