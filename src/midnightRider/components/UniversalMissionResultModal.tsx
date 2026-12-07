import React from 'react';
import { CheckCircle2, MapPin, RotateCcw, UserCheck, XCircle } from 'lucide-react';
import type { Job, ProfessionId } from '../game/professions/types';
import { formatUsd } from '../game/economy';

export interface UniversalMissionResultSummary {
  success: boolean;
  professionId: ProfessionId;
  professionTitle: string;
  title: string;
  customerName: string;
  destinationLabel: string;
  failReason?: string;
  moneyCredits: number;
  professionXp: number;
  reputationDelta: number;
  newLevel: number;
  jobForReplay: Job;
}

interface UniversalMissionResultModalProps {
  summary: UniversalMissionResultSummary | null;
  onRepeat: (job: Job) => void;
  onClose: () => void;
}

export const UniversalMissionResultModal: React.FC<UniversalMissionResultModalProps> = ({
  summary,
  onRepeat,
  onClose,
}) => {
  if (!summary) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div
        className={`w-full max-w-md rounded-2xl bg-[#070a15] border p-5 sm:p-6 text-slate-100 shadow-2xl space-y-4 ${
          summary.success ? 'border-emerald-400/50' : 'border-rose-400/50'
        }`}
      >
        {/* Header */}
        <div className="flex items-center gap-3">
          {summary.success ? (
            <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-400/45 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6 text-emerald-300" />
            </div>
          ) : (
            <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-400/45 flex items-center justify-center shrink-0">
              <XCircle className="w-6 h-6 text-rose-300" />
            </div>
          )}
          <div className="min-w-0">
            <h2
              className={`text-lg font-display font-bold ${
                summary.success ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {summary.success ? 'Задание выполнено' : 'Задание провалено'}
            </h2>
            <p className="text-xs text-slate-300 truncate">
              {summary.professionTitle} · {summary.title}
            </p>
          </div>
        </div>

        {!summary.success && summary.failReason && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/35 text-xs text-rose-200">
            {summary.failReason}
          </div>
        )}

        {/* Mission Details */}
        <div className="p-3 rounded-xl bg-[#0c1224] border border-white/10 space-y-1.5 text-xs">
          <div className="flex items-center gap-2 text-slate-200">
            <UserCheck className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span className="truncate">Заказчик: {summary.customerName}</span>
          </div>
          <div className="flex items-center gap-2 text-slate-300">
            <MapPin className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">Точка: {summary.destinationLabel}</span>
          </div>
        </div>

        {/* Reward / XP / Reputation Breakdown */}
        <div className="p-3.5 rounded-xl bg-[#0b1021] border border-white/10 space-y-2 text-xs font-mono-num tabular-nums">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Награда:</span>
            <span className={summary.success ? 'text-amber-300 font-bold' : 'text-slate-400'}>
              {summary.success ? `+${formatUsd(summary.moneyCredits)}` : '$0'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Опыт профессии:</span>
            <span className="text-cyan-300 font-semibold">
              +{summary.professionXp} XP (Ур. {summary.newLevel})
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Репутация:</span>
            <span
              className={
                summary.reputationDelta >= 0 ? 'text-emerald-300 font-semibold' : 'text-rose-400 font-semibold'
              }
            >
              {summary.reputationDelta >= 0
                ? `+${summary.reputationDelta}`
                : summary.reputationDelta}
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-slate-100 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            Закрыть
          </button>
          <button
            type="button"
            onClick={() => onRepeat(summary.jobForReplay)}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Повторить</span>
          </button>
        </div>
      </div>
    </div>
  );
};
