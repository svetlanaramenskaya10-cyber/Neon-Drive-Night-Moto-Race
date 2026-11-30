import React, { useMemo, useState } from 'react';
import {
  Award,
  Bus,
  CheckCircle2,
  Clock,
  MapPin,
  Shuffle,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { getDriverReputationTierLabel } from '../game/professions/registry';
import {
  getMarshrutkaRoutes,
  NearestStopAnchor,
} from '../game/professions/transitEngine';
import type { SaveData, TransitShiftResultSummary } from '../game/professions/types';
import { formatUsd } from '../game/economy';

interface TransitRouteModalProps {
  isOpen: boolean;
  stopAnchor: NearestStopAnchor | null;
  careerState: SaveData;
  onSelectRoute: (routeId: string) => void;
  onClose: () => void;
}

export const TransitRouteModal: React.FC<TransitRouteModalProps> = ({
  isOpen,
  stopAnchor,
  careerState,
  onSelectRoute,
  onClose,
}) => {
  const routes = useMemo(() => getMarshrutkaRoutes(), []);
  const [selectedId, setSelectedId] = useState<string>(routes[0]?.id || 'marsh_7');

  if (!isOpen) return null;

  const prog = careerState.progressByProfession.marshrutka_driver;
  const rep = careerState.reputation.byProfession.marshrutka_driver ?? 0;

  const handlePickRandom = () => {
    const idx = Math.floor(Math.random() * routes.length);
    const chosen = routes[idx] ?? routes[0];
    if (chosen) {
      setSelectedId(chosen.id);
      onSelectRoute(chosen.id);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5">
      <div className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-2xl bg-[#070a15] border border-amber-400/45 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 bg-[#0c1122] border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-400/15 border border-amber-400/45 flex items-center justify-center shrink-0">
              <Bus className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-display font-bold text-white truncate">
                Диспетчерская маршрутных такси
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1 text-amber-200">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{stopAnchor?.stopName || 'Городская остановка'}</span>
                </span>
                <span className="font-mono-num text-cyan-300">
                  Опыт профессии: Ур.{prog.level} ({prog.xp} XP)
                </span>
                <span className="font-mono-num text-emerald-300">
                  Репутация: {rep} · {getDriverReputationTierLabel(rep)}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Отказаться</span>
          </button>
        </div>

        {/* Routes List */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-100 leading-relaxed">
            После принятия маршрута вы пересядете в 3D-маршрутку <strong>«ГАЗель-Сити»</strong> (ваш байк сохранится на точке старта). Останавливайтесь на каждой остановке (менее 24 км/ч) для посадки и высадки пассажиров.
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {routes.map((route) => {
              const stopsCount = route.legs
                ? route.legs.reduce((sum, l) => sum + l.stops.length, 0)
                : route.spanBlocks === 6
                  ? 6
                  : 5;
              const basePay = route.legs
                ? stopsCount >= 8
                  ? 165
                  : 145
                : route.spanBlocks === 6
                  ? 115
                  : 85;
              const estTotal = basePay + stopsCount * 12 + 30;
              const targetTimeSec = route.legs
                ? Math.round((route.approxDistanceKm ?? 2.8) * 76)
                : route.spanBlocks === 6
                  ? 123
                  : 102;
              const active = selectedId === route.id;

              return (
                <div
                  key={route.id}
                  onClick={() => setSelectedId(route.id)}
                  className={`p-3.5 rounded-xl border transition-all cursor-pointer space-y-2 ${
                    active
                      ? 'bg-[#121a36] border-amber-400 shadow-lg'
                      : 'bg-[#0b1022] border-white/12 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="px-2.5 py-1 rounded-md font-display font-bold text-xs text-slate-950"
                      style={{ backgroundColor: route.accentHex }}
                    >
                      Маршрут {route.number}
                    </span>
                    <span className="text-[11px] font-mono-num text-slate-300 tabular-nums">
                      {stopsCount} ост. · {route.approxDistanceKm ? `${route.approxDistanceKm} км` : `~${targetTimeSec}с`}
                    </span>
                  </div>

                  <div className="text-sm font-bold text-white leading-snug">
                    {route.terminalA} ↔ {route.terminalB}
                  </div>

                  {route.landmarksSummary && (
                    <div className="text-[11px] text-slate-300/90 leading-snug">
                      {route.landmarksSummary}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num tabular-nums pt-1 border-t border-white/10">
                    <span className="text-amber-300 font-bold">
                      Награда: ~{formatUsd(estTotal)}
                    </span>
                    <span className="text-cyan-300">
                      +{route.legs ? 190 : route.spanBlocks === 6 ? 145 : 105} XP
                    </span>
                    <span className="text-emerald-300">
                      +{route.legs ? 32 : route.spanBlocks === 6 ? 26 : 18} Реп.
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRoute(route.id);
                    }}
                    className="w-full min-h-[40px] py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs whitespace-nowrap cursor-pointer transition-colors"
                  >
                    Принять заказ · Начать задание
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
            onClick={handlePickRandom}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Shuffle className="w-4 h-4" />
            <span>Случайный маршрут</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectRoute(selectedId)}
            className="min-h-[40px] px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            Начать задание
          </button>
        </div>
      </div>
    </div>
  );
};

interface TransitResultModalProps {
  summary: TransitShiftResultSummary | null;
  driverReputation: number;
  onRepeatRoute: (routeId: string) => void;
  onReturnToBike: () => void;
}

export const TransitResultModal: React.FC<TransitResultModalProps> = ({
  summary,
  driverReputation,
  onRepeatRoute,
  onReturnToBike,
}) => {
  if (!summary) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div
        className={`w-full max-w-lg rounded-2xl bg-[#070a15] border p-5 sm:p-6 text-slate-100 shadow-2xl space-y-4 ${
          summary.success ? 'border-emerald-400/50' : 'border-rose-400/50'
        }`}
      >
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
          <div>
            <h2
              className={`text-lg font-display font-bold ${
                summary.success ? 'text-emerald-300' : 'text-rose-300'
              }`}
            >
              {summary.success ? 'Задание выполнено' : 'Задание провалено'}
            </h2>
            <p className="text-xs text-slate-300">
              Маршрут {summary.routeNumber}: {summary.routeTitle}
            </p>
          </div>
        </div>

        {!summary.success && summary.failReason && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-400/30 text-xs text-rose-200">
            {summary.failReason}
          </div>
        )}

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono-num tabular-nums">
          <div className="p-2.5 rounded-lg bg-[#0c1224] border border-white/10">
            <div className="text-[10px] text-slate-400 uppercase">Остановки</div>
            <div className="text-sm font-bold text-white mt-0.5">
              {summary.stopsServiced} / {summary.totalStops}
              {summary.missedStopsCount > 0 && (
                <span className="text-rose-400 ml-1">(-{summary.missedStopsCount})</span>
              )}
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-[#0c1224] border border-white/10">
            <div className="text-[10px] text-slate-400 uppercase inline-flex items-center gap-1">
              <Users className="w-3 h-3" />
              Пассажиры
            </div>
            <div className="text-sm font-bold text-cyan-300 mt-0.5">
              {summary.passengersCarried} чел.
            </div>
          </div>
          <div className="p-2.5 rounded-lg bg-[#0c1224] border border-white/10">
            <div className="text-[10px] text-slate-400 uppercase inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Расписание
            </div>
            <div
              className={`text-sm font-bold mt-0.5 ${
                summary.scheduleDeltaSec <= 8 ? 'text-emerald-300' : 'text-amber-300'
              }`}
            >
              {summary.scheduleDeltaSec <= 0
                ? `${summary.scheduleDeltaSec} с`
                : `+${summary.scheduleDeltaSec} с`}
            </div>
          </div>
        </div>

        {/* Reward & Reputation Breakdown */}
        <div className="p-3.5 rounded-xl bg-[#0b1021] border border-white/10 space-y-2 text-xs font-mono-num tabular-nums">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Оклад за рейс:</span>
            <span className="text-white">+{formatUsd(summary.baseCredits)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">Оплата проезда пассажиров:</span>
            <span className="text-cyan-300">+{formatUsd(summary.fareCredits)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-400">
              Бонус за аккуратную езду ({summary.smoothnessPct}%):
            </span>
            <span className="text-emerald-300">
              +{formatUsd(summary.smoothBonusCredits)}
            </span>
          </div>
          {summary.missedPenaltyCredits > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-rose-300">Штраф за пропущенные остановки:</span>
              <span className="text-rose-400">
                -{formatUsd(summary.missedPenaltyCredits)}
              </span>
            </div>
          )}
          {(summary.fuelCostUsd ?? 0) > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Чеки на топливо (АЗС):</span>
              <span className="text-rose-300">-{formatUsd(summary.fuelCostUsd ?? 0, true)}</span>
            </div>
          )}

          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
            <span className="text-amber-300">
              Зарплата: +{formatUsd(summary.totalCredits)}
              {(summary.fuelCostUsd ?? 0) > 0 && (
                <span className="block text-[11px] font-normal text-emerald-300">
                  Чистыми после АЗС: {formatUsd(summary.netProfitUsd ?? (summary.totalCredits - (summary.fuelCostUsd ?? 0)), true)}
                </span>
              )}
            </span>
            <span className="text-cyan-300">
              Опыт профессии: +{summary.xpEarned} XP
            </span>
            <span className={summary.reputationDelta >= 0 ? 'text-emerald-300' : 'text-rose-400'}>
              Репутация: {summary.reputationDelta >= 0 ? `+${summary.reputationDelta}` : summary.reputationDelta}
            </span>
          </div>

          <div className="flex items-center gap-1.5 text-[11px] text-slate-300 pt-1">
            <Award className="w-3.5 h-3.5 text-amber-300" />
            <span>
              Статус водителя: <strong>{getDriverReputationTierLabel(driverReputation)}</strong> (Ур.{' '}
              {summary.newDriverLevel})
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
          <button
            type="button"
            onClick={onReturnToBike}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-slate-100 text-xs font-semibold whitespace-nowrap cursor-pointer"
          >
            Вернуться на байк
          </button>
          <button
            type="button"
            onClick={() => onRepeatRoute(summary.routeId)}
            className="min-h-[44px] px-5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            Начать задание
          </button>
        </div>
      </div>
    </div>
  );
};
