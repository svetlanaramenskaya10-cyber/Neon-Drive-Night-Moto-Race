import React from 'react';
import { Flame, Navigation, Package, Timer, UserCheck, X } from 'lucide-react';
import {
  getActivePizzaTargetWorld,
  getDeliveryPointById,
  getPizzeriaById,
  ORDER_TYPE_META,
  PizzaProfessionState,
  warmthPctToCelsius,
} from '../game/pizzaDelivery';
import { formatUsd } from '../game/economy';

interface PizzaHudTrackerProps {
  pizzaState: PizzaProfessionState;
  playerWorldX: number;
  playerWorldZ: number;
  onOpenDispatch: () => void;
  onAbandonOrder: () => void;
}

function formatTimerSec(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const PizzaHudTracker: React.FC<PizzaHudTrackerProps> = ({
  pizzaState,
  playerWorldX,
  playerWorldZ,
  onOpenDispatch,
  onAbandonOrder,
}) => {
  const ao = pizzaState.activeOrder;
  if (!ao) return null;

  const target = getActivePizzaTargetWorld(pizzaState);
  const distMeters = target
    ? Math.max(0, Math.round(Math.hypot(target.worldX - playerWorldX, target.worldZ - playerWorldZ)))
    : 0;

  const pizzeria = getPizzeriaById(ao.pizzeriaId);
  const dropoff = getDeliveryPointById(ao.targetPointId);
  const tempC = warmthPctToCelsius(ao.warmthPct);
  const integrityPct = Math.round(ao.integrityPct);
  const isUrgent = ao.remainingSec <= 18;
  const typeMeta = ORDER_TYPE_META[ao.type];

  return (
    <div
      className="pointer-events-auto w-72 sm:w-84 px-3 py-2.5 rounded-lg bg-[#0b0e18]/88 backdrop-blur-sm border text-slate-100 space-y-2 shadow-lg"
      style={{ borderColor: `${pizzeria.accentHex}70` }}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Flame className="w-3.5 h-3.5 shrink-0" style={{ color: pizzeria.accentHex }} />
          <span
            className="text-[11px] font-display font-bold uppercase tracking-wide truncate"
            style={{ color: pizzeria.accentHex }}
          >
            {pizzeria.shortName} · {ao.phase === 'picking_up' ? 'Забор у официанта' : 'К подъезду'}
          </span>
        </div>

        <div
          className={`inline-flex items-center gap-1 text-xs font-mono-num font-bold tabular-nums shrink-0 ${
            isUrgent ? 'text-rose-400' : 'text-amber-300'
          }`}
        >
          <Timer className="w-3.5 h-3.5" />
          <span>{formatTimerSec(ao.remainingSec)}</span>
        </div>
      </div>

      {/* Order & Client Summary */}
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-white truncate">{ao.pizzaTitle}</span>
          <span className="px-1.5 py-0.5 rounded bg-white/8 border border-white/15 text-[10px] font-semibold text-slate-200 whitespace-nowrap shrink-0">
            {ao.isAgencyVip ? 'VIP Службы' : typeMeta.shortLabel}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-300">
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <Navigation className="w-3 h-3 shrink-0" style={{ color: pizzeria.accentHex }} />
            <span className="truncate">
              {ao.phase === 'picking_up'
                ? pizzeria.name
                : `${dropoff.title} · Подъезд ${dropoff.porchNum}`}
            </span>
          </span>
          <span className="font-mono-num font-bold text-orange-200 tabular-nums shrink-0">
            {distMeters} м
          </span>
        </div>

        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400">
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <UserCheck className="w-3 h-3 text-cyan-300 shrink-0" />
            <span className="truncate text-slate-200">
              {ao.clientName} · кв. {ao.clientApartment}
            </span>
          </span>
          <span className="font-mono-num text-cyan-300 whitespace-nowrap shrink-0">
            {ao.clientIsRepeat ? `Повтор. · Ур.${ao.clientLoyaltyLevel}` : 'Новый жилец'}
          </span>
        </div>
      </div>

      {/* Warmth & Integrity Meters */}
      <div className="grid grid-cols-2 gap-2 pt-0.5">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono-num tabular-nums">
            <span className="text-slate-400">Тепло</span>
            <span className={tempC >= 72 ? 'text-orange-300 font-bold' : 'text-amber-300 font-bold'}>
              {tempC}°C
            </span>
          </div>
          <div className="h-1.5 rounded bg-white/10 overflow-hidden">
            <div
              className="h-full bg-orange-400 transition-all duration-150"
              style={{ width: `${Math.max(8, Math.round(ao.warmthPct))}%` }}
            />
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-mono-num tabular-nums">
            <span className="text-slate-400 inline-flex items-center gap-1">
              <Package className="w-2.5 h-2.5" />
              Бокс
            </span>
            <span
              className={
                integrityPct >= 80
                  ? 'text-emerald-300 font-bold'
                  : integrityPct >= 50
                    ? 'text-amber-300 font-bold'
                    : 'text-rose-400 font-bold'
              }
            >
              {integrityPct}%
            </span>
          </div>
          <div className="h-1.5 rounded bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                integrityPct >= 80
                  ? 'bg-emerald-400'
                  : integrityPct >= 50
                    ? 'bg-amber-400'
                    : 'bg-rose-500'
              }`}
              style={{ width: `${Math.max(4, integrityPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-[11px]">
        <button
          onClick={onOpenDispatch}
          className="px-2 py-1 rounded bg-white/10 hover:bg-white/15 text-slate-200 font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          Планшет
        </button>

        <span className="font-mono-num text-amber-300 font-semibold tabular-nums truncate">
          +{formatUsd(ao.baseCredits)}
        </span>

        <button
          onClick={onAbandonOrder}
          title="Отменить заказ"
          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/35 text-rose-200 font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <X className="w-3 h-3" />
          <span>Отмена</span>
        </button>
      </div>
    </div>
  );
};
