import React from 'react';
import { CarTaxiFront, Clock, MapPin, Star, X } from 'lucide-react';
import { formatUsd } from '../game/economy';
import type { ActiveTaxiOrder } from '../game/professions/types';

interface TaxiHudOverlayProps {
  order: ActiveTaxiOrder;
  playerWorldX: number;
  playerWorldZ: number;
  onCancelOrder: () => void;
}

export const TaxiHudOverlay: React.FC<TaxiHudOverlayProps> = ({
  order,
  playerWorldX,
  playerWorldZ,
  onCancelOrder,
}) => {
  const isPickupSide = order.phase === 'to_pickup' || order.phase === 'boarding';
  const targetX = isPickupSide ? order.pickupWorldX : order.dropoffWorldX;
  const targetZ = isPickupSide ? order.pickupWorldZ : order.dropoffWorldZ;
  const distMeters = Math.max(
    0,
    Math.round(Math.hypot(targetX - playerWorldX, targetZ - playerWorldZ))
  );

  const phaseLabel =
    order.phase === 'to_pickup'
      ? 'Подача к клиенту'
      : order.phase === 'boarding'
        ? 'Посадка пассажира'
        : order.phase === 'in_transit'
          ? 'Везём пассажира'
          : 'Высадка у адреса';

  const targetAddress = isPickupSide ? order.pickupLabel : order.dropoffLabel;
  const comfortRounded = Math.round(order.comfortPct);
  const timerUrgent = order.remainingSec <= 15;
  const starsArr = [1, 2, 3, 4, 5];

  return (
    <div
      className="pointer-events-auto w-64 sm:w-72 px-2.5 py-2 rounded-lg bg-[#070a15]/95 border text-slate-100 space-y-1.5 shadow-lg"
      style={{ borderColor: `${order.accentHex}75` }}
    >
      {/* Row 1: Tier Badge, Phase, Timer & Cancel */}
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-display font-bold text-[10px] text-slate-950 shrink-0 leading-none"
            style={{ backgroundColor: order.accentHex }}
          >
            <CarTaxiFront className="w-3 h-3" />
            <span>{order.tierLabel}</span>
          </span>
          <span className="text-[11px] font-semibold text-white truncate">{phaseLabel}</span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-0.5 text-[11px] font-mono-num font-bold tabular-nums ${
              timerUrgent ? 'text-rose-400' : 'text-amber-300'
            }`}
          >
            <Clock className="w-3 h-3" />
            <span>{Math.ceil(order.remainingSec)}с</span>
          </span>
          <button
            type="button"
            onClick={onCancelOrder}
            title="Отказаться от заказа"
            className="p-0.5 rounded bg-rose-500/20 hover:bg-rose-500/35 text-rose-200 cursor-pointer transition-colors"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Row 2: Target Point & Distance */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 text-slate-200 min-w-0 truncate">
          <MapPin className="w-3 h-3 shrink-0" style={{ color: order.accentHex }} />
          <span className="truncate">{targetAddress}</span>
        </span>
        <span className="font-mono-num font-bold text-cyan-300 tabular-nums shrink-0">
          {distMeters} м
        </span>
      </div>

      {/* Row 3: Boarding Progress OR Live Taximeter + Comfort + Rating */}
      {order.phase === 'boarding' || order.phase === 'alighting' ? (
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[10px] font-semibold text-emerald-300">
            <span>
              {order.phase === 'boarding'
                ? `Дверь открыта · ${order.clientName} садится`
                : `Дверь открыта · ${order.clientName} выходит`}
            </span>
            <span className="font-mono-num tabular-nums">
              {Math.round(order.boardingProgress01 * 100)}%
            </span>
          </div>
          <div className="h-1.5 rounded bg-white/10 overflow-hidden">
            <div
              className="h-full bg-emerald-400 transition-all duration-100"
              style={{ width: `${Math.max(8, Math.round(order.boardingProgress01 * 100))}%` }}
            />
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 pt-0.5 border-t border-white/10 text-[11px] font-mono-num tabular-nums">
          <span className="text-yellow-300 font-bold">
            Счётчик: {formatUsd(order.meterFareCredits, true)}
          </span>
          <span
            className={
              comfortRounded >= 85
                ? 'text-emerald-300'
                : comfortRounded >= 60
                  ? 'text-amber-300'
                  : 'text-rose-400'
            }
          >
            Комф. {comfortRounded}%
          </span>
          <span className="inline-flex items-center gap-0.5">
            {starsArr.map((s) => (
              <Star
                key={s}
                className={`w-2.5 h-2.5 ${
                  s <= order.ratingStars
                    ? 'text-yellow-300 fill-yellow-300'
                    : 'text-slate-600'
                }`}
              />
            ))}
          </span>
        </div>
      )}

      {/* Row 4: Passenger Hint */}
      <div className="text-[10px] text-slate-400 truncate">
        Клиент: <span className="text-slate-300">{order.clientName}</span>
        {order.phase === 'to_pickup' ? ' · Остановитесь (< 22 км/ч) у метки' : ''}
      </div>
    </div>
  );
};
