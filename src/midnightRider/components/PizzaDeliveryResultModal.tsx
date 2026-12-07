import React from 'react';
import { Award, Building2, Check, Flame, Gauge, Package, RotateCcw, ShieldAlert, Timer, TrendingUp, UserCheck } from 'lucide-react';
import { PizzaDeliveryResultSummary } from '../game/pizzaDelivery';
import { formatUsd } from '../game/economy';

interface PizzaDeliveryResultModalProps {
  summary: PizzaDeliveryResultSummary | null;
  agencyBrandName: string;
  onClose: () => void;
  onNextOrder: () => void;
  onRepeatOrder?: () => void;
}

export const PizzaDeliveryResultModal: React.FC<PizzaDeliveryResultModalProps> = ({
  summary,
  agencyBrandName,
  onClose,
  onNextOrder,
  onRepeatOrder,
}) => {
  if (!summary) return null;

  const gradeColors: Record<PizzaDeliveryResultSummary['grade'], string> = {
    S: 'text-amber-300 border-amber-400/60 bg-amber-500/15',
    A: 'text-emerald-300 border-emerald-400/60 bg-emerald-500/15',
    B: 'text-cyan-300 border-cyan-400/60 bg-cyan-500/15',
    C: 'text-slate-200 border-white/25 bg-white/10',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80">
      <div className="w-full max-w-md rounded-xl bg-[#0b0e18] border border-orange-400/45 shadow-2xl text-slate-100 overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 bg-[#121728] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div
              className={`text-xs font-semibold uppercase tracking-wide ${
                summary.success ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {summary.success
                ? `Задание выполнено · ${summary.pizzeriaName}`
                : `Задание провалено · ${summary.pizzeriaName}`}
            </div>
            <h3 className="text-base font-display font-bold text-white truncate">
              {summary.targetTitle} · кв. {summary.clientApartment}
            </h3>
          </div>

          {summary.success ? (
            <div
              className={`w-11 h-11 rounded-lg border flex items-center justify-center font-display text-xl font-black shrink-0 ${
                gradeColors[summary.grade]
              }`}
            >
              {summary.grade}
            </div>
          ) : (
            <ShieldAlert className="w-8 h-8 text-rose-400 shrink-0" />
          )}
        </div>

        <div className="p-4 space-y-3">
          {!summary.success && summary.failReason && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200">
              {summary.failReason}
            </div>
          )}

          {/* Client Feedback Quote */}
          <div className="p-2.5 rounded-lg bg-[#121726] border border-white/10 space-y-1 text-xs">
            <div className="flex items-center justify-between gap-2 text-slate-300">
              <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                <UserCheck className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                {summary.clientName}
              </span>
              <span className="font-mono-num text-[11px] text-amber-300 tabular-nums">
                Лояльность: Ур. {summary.clientLoyaltyPrev} → {summary.clientLoyaltyNext}
              </span>
            </div>
            <div className="text-[11px] text-slate-300 italic">«{summary.clientReactionLine}»</div>
          </div>

          {/* Evaluation Metrics Grid */}
          <div className="grid grid-cols-2 gap-2 text-xs font-mono-num tabular-nums">
            <div className="p-2.5 rounded-lg bg-[#121726] border border-white/10">
              <div className="text-slate-400 inline-flex items-center gap-1">
                <Timer className="w-3.5 h-3.5 text-orange-300" />
                <span>Время</span>
              </div>
              <div className="text-sm font-bold text-white mt-0.5">
                {summary.timeUsedSec}с / {summary.maxTimeSec}с
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-[#121726] border border-white/10">
              <div className="text-slate-400 inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-orange-400" />
                <span>Температура пиццы</span>
              </div>
              <div className="text-sm font-bold text-orange-300 mt-0.5">
                {summary.warmthFinalC}°C ({summary.warmthPct}%)
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-[#121726] border border-white/10">
              <div className="text-slate-400 inline-flex items-center gap-1">
                <Package className="w-3.5 h-3.5 text-emerald-300" />
                <span>Сохранность груза</span>
              </div>
              <div className="text-sm font-bold text-emerald-300 mt-0.5">
                {summary.integrityPct}%
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-[#121726] border border-white/10">
              <div className="text-slate-400 inline-flex items-center gap-1">
                <Check className="w-3.5 h-3.5 text-cyan-300" />
                <span>Аккуратность езды</span>
              </div>
              <div className="text-sm font-bold text-cyan-300 mt-0.5">
                {summary.smoothnessPct}%
              </div>
            </div>
          </div>

          <div className="px-3 py-2 rounded-lg bg-[#121726] border border-white/10 flex items-center justify-between text-xs font-mono-num tabular-nums">
            <span className="text-slate-400 inline-flex items-center gap-1.5">
              <Gauge className="w-3.5 h-3.5 text-amber-300" />
              <span>Средняя скорость заезда</span>
            </span>
            <span className="font-bold text-white">
              {summary.avgSpeedKmh} км/ч{' '}
              <span className="text-slate-400 font-normal">· макс. {summary.peakSpeedKmh}</span>
            </span>
          </div>

          {/* Per-Pizzeria Reputation Shift Card */}
          <div className="p-2.5 rounded-lg bg-[#121726] border border-white/10 flex items-center justify-between gap-2 text-xs font-mono-num tabular-nums">
            <div className="min-w-0">
              <div className="text-slate-400 inline-flex items-center gap-1">
                <TrendingUp className="w-3.5 h-3.5 text-orange-300 shrink-0" />
                <span className="truncate">Репутация в {summary.pizzeriaName}</span>
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5">
                {summary.pizzeriaRepPrev} → {summary.pizzeriaRepNext} · Ставка ×{summary.pizzeriaPayMult.toFixed(2)}
              </div>
            </div>
            <span
              className={`text-sm font-black shrink-0 ${
                summary.pizzeriaRepDelta >= 0 ? 'text-emerald-300' : 'text-rose-400'
              }`}
            >
              {summary.pizzeriaRepDelta >= 0 ? `+${summary.pizzeriaRepDelta}` : summary.pizzeriaRepDelta}
            </span>
          </div>

          {/* Payout & Progression Breakdown */}
          {summary.success && (
            <div className="p-3 rounded-lg bg-[#121726] border border-white/10 space-y-1.5 text-xs font-mono-num tabular-nums">
              <div className="flex justify-between text-slate-300">
                <span>Базовая ставка</span>
                <span>+{formatUsd(summary.baseCredits)}</span>
              </div>
              <div className="flex justify-between text-emerald-300">
                <span>Чаевые от жильца ({summary.grade})</span>
                <span>+{formatUsd(summary.tipCredits)}</span>
              </div>
              {summary.perfectBonusCredits > 0 && (
                <div className="flex justify-between text-amber-200 font-semibold">
                  <span>Бонус за идеальную доставку</span>
                  <span>+{formatUsd(summary.perfectBonusCredits)}</span>
                </div>
              )}
              {summary.pizzeriaBonusCredits > 0 && (
                <div className="flex justify-between text-orange-300">
                  <span>Премия пиццерии за репутацию</span>
                  <span>+{formatUsd(summary.pizzeriaBonusCredits)}</span>
                </div>
              )}
              {summary.weatherBonusCredits > 0 && (
                <div className="flex justify-between text-sky-300">
                  <span>Надбавка за непогоду</span>
                  <span>+{formatUsd(summary.weatherBonusCredits)}</span>
                </div>
              )}
              {summary.agencyBonusCredits > 0 && (
                <div className="flex justify-between text-amber-300">
                  <span>Доля службы «{agencyBrandName}»</span>
                  <span>+{formatUsd(summary.agencyBonusCredits)}</span>
                </div>
              )}
              <div className="pt-1.5 border-t border-white/10 flex justify-between text-sm font-bold text-amber-300">
                <span>Награда</span>
                <span>+{formatUsd(summary.totalCredits)}</span>
              </div>
              <div className="flex justify-between text-[11px] text-slate-400 pt-0.5">
                <span>Опыт профессии: +{summary.xpEarned} XP</span>
                <span>Репутация: +{summary.reputationEarned} · Ранг {summary.newRank}/5</span>
              </div>
            </div>
          )}

          {/* Rank Up / Agency Unlock Announcements */}
          {summary.newRank > summary.previousRank && (
            <div className="p-2.5 rounded-lg bg-amber-500/15 border border-amber-400/50 flex items-center gap-2 text-xs text-amber-200 font-semibold">
              <Award className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Повышение! Достигнут Ранг {summary.newRank} в карьере доставщика.</span>
            </div>
          )}

          {summary.agencyUnlockedNow && (
            <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-400/55 flex items-start gap-2.5 text-xs text-emerald-200">
              <Building2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold text-white">
                  Открыта собственная служба доставки «{agencyBrandName}»!
                </div>
                <div className="text-[11px] text-emerald-200/90 mt-0.5">
                  Доступны элитные VIP-заказы, переименование бренда и пассивные дивиденды.
                </div>
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              onClick={onClose}
              className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Продолжить заезд
            </button>
            {onRepeatOrder && (
              <button
                onClick={onRepeatOrder}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/45 text-xs font-bold text-cyan-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Повторить</span>
              </button>
            )}
            <button
              onClick={onNextOrder}
              className="px-3.5 py-2 rounded-lg bg-orange-400 hover:bg-orange-300 text-xs font-bold text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Новый заказ
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
