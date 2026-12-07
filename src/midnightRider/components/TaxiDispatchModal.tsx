import React, { useState } from 'react';
import {
  CarTaxiFront,
  Clock,
  MapPin,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { formatUsd } from '../game/economy';
import { getDriverReputationTierLabel } from '../game/professions/registry';
import type { SaveData, TaxiOrderOffer } from '../game/professions/types';

interface TaxiDispatchModalProps {
  isOpen: boolean;
  standName: string;
  careerState: SaveData;
  taxiOffers: TaxiOrderOffer[];
  hasActiveJob: boolean;
  onRefreshOffers: () => void;
  onAcceptOffer: (offer: TaxiOrderOffer) => void;
  onClose: () => void;
}

export const TaxiDispatchModal: React.FC<TaxiDispatchModalProps> = ({
  isOpen,
  standName,
  careerState,
  taxiOffers,
  hasActiveJob,
  onRefreshOffers,
  onAcceptOffer,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!isOpen) return null;

  const prog = careerState.progressByProfession.taxi_driver;
  const rep = careerState.reputation.byProfession.taxi_driver ?? 0;
  const activeOffer =
    taxiOffers.find((o) => o.offerId === selectedId) ?? taxiOffers[0] ?? null;

  const handlePickRandom = () => {
    if (taxiOffers.length === 0 || hasActiveJob) return;
    const chosen = taxiOffers[Math.floor(Math.random() * taxiOffers.length)] ?? taxiOffers[0];
    if (chosen) {
      onAcceptOffer(chosen);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col rounded-2xl bg-[#070a15] border border-yellow-400/45 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#0c1122] border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-yellow-400/15 border border-yellow-400/45 flex items-center justify-center shrink-0">
              <CarTaxiFront className="w-5 h-5 text-yellow-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-display font-bold text-white truncate">
                Диспетчерская таксопарка
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 font-mono-num tabular-nums">
                <span className="inline-flex items-center gap-1 text-yellow-200 font-sans">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{standName || 'Стоянка такси'}</span>
                </span>
                <span className="text-cyan-300">
                  Ур.{prog.level} ({prog.xp} XP)
                </span>
                <span className="text-emerald-300">
                  Реп. {rep} · {getDriverReputationTierLabel(rep)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onRefreshOffers}
              title="Обновить заказы в эфире"
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-cyan-300" />
              <span className="hidden sm:inline">Обновить</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Закрыть</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          <div className="p-3 rounded-xl bg-yellow-500/10 border border-yellow-400/30 text-xs text-yellow-100 leading-relaxed">
            Выберите тарифный класс и выезжайте на линию на 3D-седане такси (ваш мотоцикл останется
            припаркован на точке старта). Подъезжайте к клиенту со скоростью ниже 22 км/ч, открывайте
            правую дверь для посадки 3D-пассажира и везите аккуратно ради 5★ чаевых.
          </div>

          {hasActiveJob && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/40 text-xs text-rose-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose-300" />
              <span>Сначала завершите или отмените текущее активное задание.</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {taxiOffers.map((offer) => {
              const isSelected = activeOffer?.offerId === offer.offerId;
              const distKm = (offer.distanceMeters / 1000).toFixed(2);
              const totalEst = offer.estimatedFareUsd + offer.estimatedTipUsd;
              const sensLabel =
                offer.comfortSensitivity >= 1.25
                  ? 'Высокая требовательность'
                  : offer.comfortSensitivity >= 1.0
                    ? 'Средний комфорт'
                    : 'Лояльный клиент';

              return (
                <div
                  key={offer.offerId}
                  onClick={() => setSelectedId(offer.offerId)}
                  className={`p-3.5 rounded-xl border transition-colors cursor-pointer space-y-2.5 ${
                    isSelected
                      ? 'bg-[#121a36] border-yellow-400 shadow-lg'
                      : 'bg-[#0b1022] border-white/12 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="px-2.5 py-1 rounded-md font-display font-bold text-xs text-slate-950"
                      style={{ backgroundColor: offer.accentHex }}
                    >
                      {offer.tierLabel}
                    </span>
                    <span className="text-[11px] font-mono-num text-slate-300 tabular-nums">
                      {distKm} км · до {offer.maxTimeSec}с
                    </span>
                  </div>

                  <div>
                    <div className="text-sm font-bold text-white leading-snug">
                      {offer.pickupLabel} → {offer.dropoffLabel}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                      {offer.carTitle} · {offer.pickupDistrict} → {offer.dropoffDistrict}
                    </div>
                  </div>

                  <div className="p-2 rounded-lg bg-black/30 border border-white/8 text-[11px] space-y-1">
                    <div className="flex items-center justify-between gap-2 text-slate-200">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        <UserCheck className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                        <span>{offer.clientName}</span>
                      </span>
                      <span className="text-slate-400">{sensLabel}</span>
                    </div>
                    <div className="text-slate-300/90 truncate">{offer.clientMoodTag}</div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/10 text-[11px] font-mono-num tabular-nums">
                    <div>
                      <div className="text-slate-400 text-[10px]">Подача</div>
                      <div className="text-white font-semibold">
                        {formatUsd(offer.boardingFeeUsd)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Тариф/км</div>
                      <div className="text-cyan-300 font-semibold">
                        {formatUsd(offer.ratePerKmUsd)}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">Ожидаемо</div>
                      <div className="text-yellow-300 font-bold">~{formatUsd(totalEst)}</div>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={hasActiveJob}
                    onClick={(e) => {
                      e.stopPropagation();
                      onAcceptOffer(offer);
                    }}
                    className="w-full min-h-[40px] py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-bold text-xs whitespace-nowrap cursor-pointer transition-colors"
                  >
                    Принять заказ · На линию
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 bg-[#0c1122] border-t border-white/10">
          <button
            type="button"
            disabled={hasActiveJob || taxiOffers.length === 0}
            onClick={handlePickRandom}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-45 disabled:cursor-not-allowed border border-cyan-400/40 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>Случайный заказ</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-slate-400 font-mono-num">
              <Clock className="w-3.5 h-3.5" />
              <span>Точка [E] или запуск из хаба</span>
            </span>
            {activeOffer && (
              <button
                type="button"
                disabled={hasActiveJob}
                onClick={() => onAcceptOffer(activeOffer)}
                className="min-h-[40px] px-5 py-2 rounded-lg bg-yellow-400 hover:bg-yellow-300 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
              >
                Выехать на {activeOffer.tierLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
