import React from 'react';
import { AlertTriangle, Flag, RotateCcw, X } from 'lucide-react';
import type { ActiveMotoRaceState } from '../game/race/nightMotoRaceEngine';
import { getRaceDifficultyProfile } from '../game/race/nightMotoRaceTracks';

interface RaceHudOverlayProps {
  raceState: ActiveMotoRaceState;
  onRestart: () => void;
  onExit: () => void;
}

function formatTimer(sec: number): string {
  const safe = Math.max(0, sec);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  return `${mins}:${rem.toFixed(1).padStart(4, '0')}`;
}

export const RaceHudOverlay: React.FC<RaceHudOverlayProps> = ({
  raceState,
  onRestart,
  onExit,
}) => {
  const isCountdown = raceState.phase === 'countdown';
  const showGo = raceState.phase === 'racing' && raceState.countdownGoBannerSec > 0;
  const countdownNum = Math.max(1, Math.min(3, Math.ceil(raceState.countdownSec)));

  return (
    <div className="fixed inset-0 z-30 pointer-events-none select-none">
      {/* Top Left Race Telemetry Strip */}
      <div className="absolute top-3 left-3 sm:top-4 sm:left-4 flex flex-col gap-2 max-w-[300px]">
        <div className="rounded-xl bg-[#070b18]/92 border border-purple-400/40 px-3.5 py-2.5 text-slate-100 shadow-lg">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Flag className="w-4 h-4 shrink-0" style={{ color: raceState.accentHex }} />
              <span className="text-xs font-display font-bold truncate">
                Этап {raceState.stageNumber}: {raceState.title}
              </span>
            </div>
            <span className="text-[11px] font-mono-num tabular-nums font-bold px-1.5 py-0.5 rounded bg-white/10 text-cyan-200 shrink-0">
              КРУГ {raceState.currentLap}/{raceState.totalLaps}
            </span>
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Сложность: <span className="text-slate-200 font-semibold">{getRaceDifficultyProfile(raceState.difficulty).label}</span> · Позиция старта P4
          </div>

          <div className="mt-2 grid grid-cols-3 gap-2 pt-2 border-t border-white/10 font-mono-num tabular-nums">
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Место</div>
              <div className="text-lg font-extrabold leading-tight text-white">
                {raceState.playerRank}
                <span className="text-xs font-normal text-slate-400"> / 7</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Время</div>
              <div className="text-sm font-bold leading-tight text-cyan-200 mt-0.5">
                {formatTimer(raceState.elapsedRaceSec)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-400 uppercase">Обгоны</div>
              <div className="text-sm font-bold leading-tight text-emerald-300 mt-0.5">
                +{raceState.overtakesCount}
              </div>
            </div>
          </div>

          {raceState.bestLapSec !== null && (
            <div className="mt-1.5 text-[11px] font-mono-num tabular-nums text-amber-300">
              Лучший круг: {formatTimer(raceState.bestLapSec)}
            </div>
          )}
        </div>

        {/* Live Standings Tower (7 Racers) */}
        <div className="rounded-xl bg-[#070b18]/88 border border-white/12 px-3 py-2 text-[11px] space-y-1">
          {raceState.standings.map((row) => (
            <div
              key={row.id}
              className={`flex items-center justify-between gap-2 px-1.5 py-0.5 rounded ${
                row.isPlayer ? 'bg-cyan-500/20 text-white font-bold' : 'text-slate-300'
              }`}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-mono-num tabular-nums w-3.5 text-slate-400">
                  {row.rank}.
                </span>
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: row.bodyHex }}
                />
                <span className="font-mono-num tabular-nums text-[10px] text-slate-400">
                  #{row.number}
                </span>
                <span className="truncate">{row.isPlayer ? 'ВЫ' : row.nickname}</span>
              </div>
              <span className="font-mono-num tabular-nums text-[10px] text-slate-400 shrink-0">
                {row.rank === 1 ? 'Лидер' : `-${row.gapMeters}м`}
              </span>
            </div>
          ))}
        </div>

        {/* Race Controls */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onRestart}
            className="px-2.5 py-1.5 rounded-lg bg-[#0c1328]/95 hover:bg-[#152042] border border-white/15 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Заново</span>
          </button>
          <button
            type="button"
            onClick={onExit}
            className="px-2.5 py-1.5 rounded-lg bg-rose-950/90 hover:bg-rose-900 border border-rose-400/35 text-xs font-semibold text-rose-100 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>Выйти из гонки</span>
          </button>
        </div>
      </div>

      {/* Center Countdown / GO Lights */}
      {(isCountdown || showGo) && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
          <div className="rounded-2xl bg-[#070b18]/94 border border-purple-400/45 px-7 py-4 text-center shadow-2xl">
            {isCountdown ? (
              <>
                <div className="text-[11px] uppercase tracking-[0.2em] text-purple-300 font-semibold">
                  Стартовая решётка Midnight GP · 7 гонщиков
                </div>
                <div className="mt-2 flex items-center justify-center gap-2.5">
                  {[3, 2, 1].map((n) => {
                    const lit = countdownNum <= n;
                    return (
                      <div
                        key={n}
                        className={`w-6 h-6 rounded-full border transition-colors ${
                          lit
                            ? 'bg-red-500 border-red-300'
                            : 'bg-slate-900 border-slate-700'
                        }`}
                      />
                    );
                  })}
                </div>
                <div className="mt-2 text-4xl font-display font-black font-mono-num tabular-nums text-white">
                  {countdownNum}
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-center gap-2.5 mb-1">
                  {[0, 1, 2].map((i) => (
                    <div
                      key={i}
                      className="w-5 h-5 rounded-full bg-emerald-400 border border-emerald-200"
                    />
                  ))}
                </div>
                <div className="text-3xl font-display font-black tracking-wider text-emerald-300">
                  СТАРТ! ПОЛНЫЙ ГАЗ!
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Wrong-Way or Off-Track Alert */}
      {(raceState.wrongWayWarning || raceState.offTrackWarning) && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 rounded-xl bg-rose-950/95 border border-rose-400/60 px-4 py-2 text-rose-100 flex items-center gap-2 text-xs font-bold shadow-lg">
          <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
          <span>
            {raceState.wrongWayWarning
              ? 'ВСТРЕЧНОЕ НАПРАВЛЕНИЕ! Развернитесь к следующему чекпоинту'
              : 'ВЫЕЗД С ТРАССЫ! Вернитесь на гоночную траекторию'}
          </span>
        </div>
      )}
    </div>
  );
};
