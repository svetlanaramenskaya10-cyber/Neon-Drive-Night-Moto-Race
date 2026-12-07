import React from 'react';
import {
  Award,
  CarTaxiFront,
  CheckCircle2,
  Gauge,
  RotateCcw,
  Star,
  Timer,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { formatUsd } from '../game/economy';
import { getDriverReputationTierLabel } from '../game/professions/registry';
import type { TaxiOrderResultSummary, TaxiTierId } from '../game/professions/types';

interface TaxiResultModalProps {
  summary: TaxiOrderResultSummary | null;
  driverReputation: number;
  onRepeatTier: (tier: TaxiTierId) => void;
  onOpenDispatch: () => void;
  onClose: () => void;
}

export const TaxiResultModal: React.FC<TaxiResultModalProps> = ({
  summary,
  driverReputation,
  onRepeatTier,
  onOpenDispatch,
  onClose,
}) => {
  if (!summary) return null;

  const starsArr = [1, 2, 3, 4, 5];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div
        className={`w-full max-w-lg rounded-2xl bg-[#070a15] border p-5 sm:p-6 text-slate-100 shadow-2xl space-y-4 ${
          summary.success ? 'border-yellow-400/50' : 'border-rose-400/50'
        }`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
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
                {summary.success ? 'Задание выполнено · Такси' : 'Задание провалено · Такси'}
              </h2>
              <p className="text-xs text-slate-300 truncate">
                {summary.tierLabel} · {summary.carTitle}
              </p>
              <p className="text-[11px] text-slate-400 truncate">
                {summary.pickupLabel} → {summary.dropoffLabel}
              </p>
            </div>
          </div>

          <div className="px-2.5 py-1.5 rounded-lg bg-[#0c1224] border border-white/10 text-right shrink-0">
            <div className="flex items-center gap-0.5">
              {starsArr.map((s) => (
                <Star
                  key={s}
                  className={`w-3.5 h-3.5 ${
                    s <= summary.ratingStars
                      ? 'text-yellow-300 fill-yellow-300'
                      : 'text-slate-600'
                  }`}
                />
              ))}
            </div>
            <div className="text-[10px] font-mono-num text-slate-400 mt-0.5">
              Оценка {summary.ratingStars}/5
            </div>
          </div>
        </div>

        {!summary.success && summary.failReason && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200">
            {summary.failReason}
          </div>
        )}

        {/* Passenger Review */}
        <div className="p-3 rounded-xl bg-[#0c1224] border border-white/10 space-y-1 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <UserCheck className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
            <span>{summary.clientName}</span>
          </div>
          <p className="text-[11px] text-slate-300 italic">«{summary.clientReviewLine}»</p>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-num tabular-nums">
          <div className="p-2.5 rounded-lg bg-[#0c1224] border border-white/10">
            <div className="text-[10px] text-slate-400 uppercase inline-flex items-center gap-1">
              <CarTaxiFront className="w-3 h-3 text-yellow-300" />
              <span>Дистанция</span>
            </div>
            <div className="text-sm font-bold text-white mt-0.5">
              {(summary.distanceDrivenMeters / 1000).toFixed(2)} км
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-[#0c1224] border border-white/10">
            <div className="text-[10px] text-slate-400 uppercase inline-flex items-center gap-1">
              <Timer className="w-3 h-3 text-cyan-300" />
              <span>Время</span>
            </div>
            <div className="text-sm font-bold text-white mt-0.5">
              {summary.tripElapsedSec} с
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-[#0c1224] border border-white/10">
            <div className="text-[10px] text-slate-400 uppercase inline-flex items-center gap-1">
              <Gauge className="w-3 h-3 text-amber-300" />
              <span>Ср. скор.</span>
            </div>
            <div className="text-sm font-bold text-white mt-0.5">
              {summary.avgSpeedKmh} км/ч
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-[#0c1224] border border-white/10">
            <div className="text-[10px] text-slate-400 uppercase">Комфорт</div>
            <div
              className={`text-sm font-bold mt-0.5 ${
                summary.comfortPct >= 85
                  ? 'text-emerald-300'
                  : summary.comfortPct >= 60
                    ? 'text-amber-300'
                    : 'text-rose-400'
              }`}
            >
              {summary.comfortPct}%
            </div>
          </div>
        </div>

        {/* Fare & Reward Breakdown */}
        <div className="p-3.5 rounded-xl bg-[#0b1021] border border-white/10 space-y-1.5 text-xs font-mono-num tabular-nums">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Подача такси:</span>
            <span className="text-white">+{formatUsd(summary.boardingFeeUsd)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">По таксометру (пробег):</span>
            <span className="text-cyan-300">+{formatUsd(summary.distanceFareUsd)}</span>
          </div>
          {summary.comfortBonusUsd > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Бонус за плавность езды:</span>
              <span className="text-emerald-300">+{formatUsd(summary.comfortBonusUsd)}</span>
            </div>
          )}
          {summary.vipTipUsd > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-slate-400">VIP-чаевые пассажира:</span>
              <span className="text-yellow-300">+{formatUsd(summary.vipTipUsd)}</span>
            </div>
          )}
          {summary.fuelCostUsd > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Расход топлива:</span>
              <span className="text-rose-300">-{formatUsd(summary.fuelCostUsd, true)}</span>
            </div>
          )}

          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
            <span className="text-yellow-300">
              Доход: +{formatUsd(summary.totalCredits)}
              {summary.fuelCostUsd > 0 && (
                <span className="block text-[11px] font-normal text-emerald-300">
                  Чистыми: {formatUsd(summary.netProfitUsd, true)}
                </span>
              )}
            </span>
            <span className="text-cyan-300">Опыт: +{summary.xpEarned} XP</span>
            <span className={summary.reputationDelta >= 0 ? 'text-emerald-300' : 'text-rose-400'}>
              Репутация:{' '}
              {summary.reputationDelta >= 0
                ? `+${summary.reputationDelta}`
                : summary.reputationDelta}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-300 pt-1">
            <Award className="w-3.5 h-3.5 text-yellow-300" />
            <span>
              Статус таксиста:{' '}
              <strong>{getDriverReputationTierLabel(driverReputation)}</strong> (Ур.{' '}
              {summary.newDriverLevel})
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-slate-100 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            Закрыть
          </button>
          <button
            type="button"
            onClick={() => onRepeatTier(summary.tier)}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 text-cyan-200 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Повторить</span>
          </button>
          <button
            type="button"
            onClick={onOpenDispatch}
            className="min-h-[40px] px-5 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            Новый заказ
          </button>
        </div>
      </div>
    </div>
  );
};
