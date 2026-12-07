import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  Check,
  Clock,
  CloudRain,
  Coins,
  Flame,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Star,
  UserCheck,
  X,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_PIZZERIA_REPUTATION,
  getCareerRankDef,
  getDeliveryPointById,
  getPizzeriaById,
  getPizzeriaReputationTierLabel,
  getPizzeriaSalaryMultiplier,
  ORDER_TYPE_META,
  PIZZA_CAREER_RANKS,
  PIZZA_DELIVERY_POINTS,
  PIZZERIA_LOCATIONS,
  PizzaOrderOffer,
  PizzaOrderType,
  PizzaProfessionState,
  PizzeriaLocation,
} from '../game/pizzaDelivery';
import { formatUsd } from '../game/economy';

interface PizzaDispatchModalProps {
  isOpen: boolean;
  pizzaState: PizzaProfessionState;
  offers: PizzaOrderOffer[];
  nearbyPizzeria: PizzeriaLocation | null;
  playerWorldX: number;
  playerWorldZ: number;
  onClose: () => void;
  onRefreshOffers: () => void;
  onAcceptOffer: (offer: PizzaOrderOffer) => void;
  onAbandonOrder: () => void;
  onRenameAgency: (newBrandName: string) => void;
  onClaimAgencyDividend: () => void;
}

type DispatchTab = 'orders' | 'career' | 'points';

function formatTimerSec(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const PizzaDispatchModal: React.FC<PizzaDispatchModalProps> = ({
  isOpen,
  pizzaState,
  offers,
  nearbyPizzeria,
  playerWorldX,
  playerWorldZ,
  onClose,
  onRefreshOffers,
  onAcceptOffer,
  onAbandonOrder,
  onRenameAgency,
  onClaimAgencyDividend,
}) => {
  const [activeTab, setActiveTab] = useState<DispatchTab>('orders');
  const [orderFilter, setOrderFilter] = useState<'all' | PizzaOrderType>('all');
  const [brandInput, setBrandInput] = useState(pizzaState.deliveryAgency.brandName);
  const [brandSaved, setBrandSaved] = useState(false);

  const currentRankDef = getCareerRankDef(pizzaState.rank);
  const nextRankDef =
    PIZZA_CAREER_RANKS.find((r) => r.rank === pizzaState.rank + 1) || null;

  const filteredOffers = useMemo(() => {
    if (orderFilter === 'all') return offers;
    return offers.filter((o) => o.type === orderFilter);
  }, [offers, orderFilter]);

  if (!isOpen) return null;

  const xpProgressPct = nextRankDef
    ? Math.max(
        6,
        Math.min(
          100,
          Math.round(
            ((pizzaState.xp - currentRankDef.minXp) /
              Math.max(1, nextRankDef.minXp - currentRankDef.minXp)) *
              100
          )
        )
      )
    : 100;

  const handleSaveBrand = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = brandInput.trim();
    if (!trimmed) return;
    onRenameAgency(trimmed);
    setBrandSaved(true);
    setTimeout(() => setBrandSaved(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80">
      <div className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl bg-[#0b0e18] border border-orange-400/40 shadow-2xl text-slate-100 overflow-hidden">
        {/* Top Modal Header */}
        <div className="flex items-start justify-between gap-3 px-4 py-3.5 bg-[#121728] border-b border-white/10">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Flame className="w-5 h-5 text-orange-400 shrink-0" />
              <h2 className="text-base sm:text-lg font-display font-bold text-white truncate">
                {pizzaState.deliveryAgency.unlocked
                  ? pizzaState.deliveryAgency.brandName
                  : nearbyPizzeria
                    ? nearbyPizzeria.name
                    : 'Диспетчерская доставки пиццы'}
              </h2>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {nearbyPizzeria
                ? `Вы у входа: ${nearbyPizzeria.name} · Подъезжайте и нажимайте [E] для передачи`
                : '4 сети пиццерий города · Репутация повышает ставку и премию'}
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="Закрыть планшет доставки"
            className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-slate-300 hover:text-white cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Career Summary Strip */}
        <div className="px-4 py-2.5 bg-[#0e1322] border-b border-white/10 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-orange-300">
              <Award className="w-4 h-4 shrink-0" />
              <span>
                Ранг {pizzaState.rank}/5 · {currentRankDef.title}
              </span>
            </div>
            <div className="flex items-center gap-3 font-mono-num tabular-nums text-[11px] text-slate-300">
              <span>XP: {pizzaState.xp}</span>
              <span>Пост. клиентов: {pizzaState.clientRegistry.length}</span>
              <span>Домов: {pizzaState.completedPointIds.length}/{PIZZA_DELIVERY_POINTS.length}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex-1 h-1.5 rounded bg-white/10 overflow-hidden">
              <div
                className="h-full bg-orange-400 transition-all duration-200"
                style={{ width: `${xpProgressPct}%` }}
              />
            </div>
            <span className="text-[10px] font-mono-num text-slate-400 tabular-nums shrink-0">
              {nextRankDef
                ? `До ранга ${nextRankDef.rank}: ${Math.max(0, nextRankDef.minXp - pizzaState.xp)} XP / ${Math.max(0, nextRankDef.minDeliveries - pizzaState.totalDeliveries)} дост.`
                : 'Макс. уровень карьеры'}
            </span>
          </div>
        </div>

        {/* Main View Tabs */}
        <div className="flex items-center gap-1 px-4 pt-3 pb-2 border-b border-white/10 bg-[#0b0e18]">
          {(
            [
              { id: 'orders', label: 'Заказы на смену' },
              { id: 'career', label: 'Репутация и служба' },
              { id: 'points', label: 'Дома и жильцы' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === t.id
                  ? 'bg-orange-400 text-slate-950 font-bold'
                  : 'bg-white/5 text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {activeTab === 'orders' && (
            <>
              {/* Active Order Alert Banner */}
              {pizzaState.activeOrder && (
                <div className="p-3 rounded-lg bg-orange-500/12 border border-orange-400/50 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-orange-300">
                      В работе: {pizzaState.activeOrder.pizzaTitle} ({getPizzeriaById(pizzaState.activeOrder.pizzeriaId).shortName})
                    </div>
                    <div className="text-[11px] text-slate-300 truncate">
                      {pizzaState.activeOrder.phase === 'picking_up'
                        ? `Подъезжайте к ${getPizzeriaById(pizzaState.activeOrder.pizzeriaId).name} и нажмите [E]`
                        : `Доставьте: ${getDeliveryPointById(pizzaState.activeOrder.targetPointId).title} · кв. ${pizzaState.activeOrder.clientApartment}`}
                    </div>
                  </div>
                  <button
                    onClick={onAbandonOrder}
                    className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs text-rose-200 font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Отказаться
                  </button>
                </div>
              )}

              {/* Order Type Filter + Refresh */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'all', label: 'Все' },
                      { id: 'standard', label: 'Обычные' },
                      { id: 'express', label: 'Срочные' },
                      { id: 'night', label: 'Ночные' },
                      { id: 'bad_weather', label: 'Непогода' },
                      { id: 'far_district', label: 'Дальний район' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setOrderFilter(f.id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        orderFilter === f.id
                          ? 'bg-cyan-400 text-slate-950 font-bold'
                          : 'bg-[#151b2e] text-slate-300 hover:text-white border border-white/10'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                <button
                  onClick={onRefreshOffers}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#151b2e] hover:bg-[#1e2640] border border-white/15 text-[11px] font-semibold text-slate-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Обновить</span>
                </button>
              </div>

              {/* Order Cards */}
              <div className="space-y-2.5">
                {filteredOffers.map((offer) => {
                  const pizzeria = getPizzeriaById(offer.pizzeriaId);
                  const point = getDeliveryPointById(offer.targetPointId);
                  const meta = ORDER_TYPE_META[offer.type];
                  const isAtPickup = nearbyPizzeria?.id === offer.pizzeriaId;
                  const repEntry = pizzaState.pizzeriaReputations?.[pizzeria.id];
                  const repScore = repEntry?.reputation ?? DEFAULT_PIZZERIA_REPUTATION;
                  const repMult = getPizzeriaSalaryMultiplier(repScore);

                  const distRoute = Math.round(
                    Math.hypot(point.worldX - pizzeria.worldX, point.worldZ - pizzeria.worldZ)
                  );
                  const distToPickup = Math.round(
                    Math.hypot(pizzeria.worldX - playerWorldX, pizzeria.worldZ - playerWorldZ)
                  );

                  return (
                    <div
                      key={offer.offerId}
                      className={`p-3 rounded-lg border transition-colors ${
                        offer.isAgencyVip
                          ? 'bg-[#191229] border-amber-400/55'
                          : 'bg-[#121726] border-white/10 hover:border-orange-400/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${
                                offer.isAgencyVip
                                  ? 'bg-amber-400/20 border border-amber-400/50 text-amber-300'
                                  : offer.type === 'express'
                                    ? 'bg-rose-500/20 border border-rose-400/40 text-rose-200'
                                    : offer.type === 'bad_weather'
                                      ? 'bg-sky-500/20 border border-sky-400/40 text-sky-200'
                                      : offer.type === 'night'
                                        ? 'bg-indigo-500/20 border border-indigo-400/40 text-indigo-200'
                                        : offer.type === 'far_district'
                                          ? 'bg-purple-500/20 border border-purple-400/40 text-purple-200'
                                          : 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                              }`}
                            >
                              {offer.isAgencyVip ? 'VIP Службы' : meta.shortLabel}
                            </span>

                            <span className="text-sm font-display font-bold text-white">
                              {offer.pizzaTitle}
                            </span>
                          </div>

                          <div className="text-xs text-slate-300 space-y-0.5">
                            <div className="flex items-center gap-1.5">
                              <Flame className="w-3.5 h-3.5 shrink-0" style={{ color: pizzeria.accentHex }} />
                              <span className="truncate">
                                Бренд: <strong className="text-white">{pizzeria.name}</strong>{' '}
                                <span className="text-slate-400 font-mono-num text-[11px]">
                                  (Реп. {repScore} · ×{repMult.toFixed(2)})
                                  {!isAtPickup ? ` · ${distToPickup} м` : ''}
                                </span>
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
                              <span className="truncate">
                                Дом: <strong className="text-white">{point.title}</strong> ·{' '}
                                <span className="text-slate-400">{point.addressLabel}</span>
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 text-[11px]">
                              <UserCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                              <span className="truncate text-slate-300">
                                Жилец: <strong className="text-white">{offer.clientName}</strong> · кв.{' '}
                                {offer.clientApartment}{' '}
                                <span
                                  className={
                                    offer.clientIsRepeat ? 'text-amber-300 font-semibold' : 'text-slate-400'
                                  }
                                >
                                  ·{' '}
                                  {offer.clientIsRepeat
                                    ? `Постоянный клиент (Лояльность ${offer.clientLoyaltyLevel}/5)`
                                    : 'Новый жилец'}
                                </span>
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <div className="text-right font-mono-num tabular-nums">
                            <div className="text-sm font-bold text-amber-300">
                              +{formatUsd(offer.baseCredits)}
                            </div>
                            <div className="text-[10px] text-emerald-300">
                              чаевые до +{formatUsd(offer.estimatedTipCredits)}
                            </div>
                          </div>

                          <button
                            onClick={() => onAcceptOffer(offer)}
                            className="px-3 py-1.5 rounded-lg bg-orange-400 hover:bg-orange-300 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                          >
                            {isAtPickup ? 'Взять у официанта' : 'Принять заказ'}
                          </button>
                        </div>
                      </div>

                      <div className="mt-2 pt-2 border-t border-white/10 flex flex-wrap items-center gap-3 text-[11px] font-mono-num tabular-nums text-slate-400">
                        <span className="inline-flex items-center gap-1 text-slate-200">
                          <Clock className="w-3 h-3 text-orange-300" />
                          Лимит: {formatTimerSec(offer.maxTimeSec)}
                        </span>
                        <span>Маршрут: {distRoute} м</span>
                        <span style={{ color: pizzeria.accentHex }}>{pizzeria.logoMotif}</span>
                        {offer.type === 'express' && (
                          <span className="inline-flex items-center gap-1 text-rose-300">
                            <Zap className="w-3 h-3" />
                            Жёсткий таймер
                          </span>
                        )}
                        {offer.type === 'far_district' && (
                          <span className="inline-flex items-center gap-1 text-purple-300">
                            <MapPin className="w-3 h-3" />
                            Дальний район · ×1.75 ставка
                          </span>
                        )}
                        {offer.requiresWeather === 'rain' && (
                          <span className="inline-flex items-center gap-1 text-sky-300">
                            <CloudRain className="w-3 h-3" />
                            Дождь + бонус непогоды
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {activeTab === 'career' && (
            <div className="space-y-3">
              {/* 4 Pizzeria Chains Per-Brand Reputation & Salary Multipliers */}
              <div>
                <h3 className="text-xs font-display font-bold uppercase tracking-wide text-slate-300 mb-2">
                  Репутация в 4 пиццериях города
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PIZZERIA_LOCATIONS.map((pz) => {
                    const entry = pizzaState.pizzeriaReputations?.[pz.id] || {
                      reputation: DEFAULT_PIZZERIA_REPUTATION,
                      deliveries: 0,
                      failed: 0,
                      bonusEarnedTotal: 0,
                    };
                    const mult = getPizzeriaSalaryMultiplier(entry.reputation);
                    const pct = Math.max(0, Math.min(100, Math.round(((entry.reputation + 20) / 120) * 100)));
                    return (
                      <div
                        key={pz.id}
                        className="p-2.5 rounded-lg bg-[#121726] border border-white/10 space-y-1.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-display font-bold truncate" style={{ color: pz.accentHex }}>
                              {pz.name}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {getPizzeriaReputationTierLabel(entry.reputation)} · {pz.logoMotif}
                            </div>
                          </div>
                          <span className="font-mono-num text-xs font-bold text-amber-300 tabular-nums shrink-0">
                            ×{mult.toFixed(2)}
                          </span>
                        </div>

                        <div className="h-1.5 rounded bg-white/10 overflow-hidden">
                          <div
                            className="h-full transition-all duration-200"
                            style={{ width: `${pct}%`, backgroundColor: pz.accentHex }}
                          />
                        </div>

                        <div className="flex items-center justify-between text-[10px] font-mono-num text-slate-400 tabular-nums">
                          <span>Реп.: {entry.reputation}/100</span>
                          <span>Доставок: {entry.deliveries}</span>
                          <span>Премии: +{formatUsd(entry.bonusEarnedTotal)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Own Delivery Service Panel */}
              <div
                className={`p-3.5 rounded-lg border ${
                  pizzaState.deliveryAgency.unlocked
                    ? 'bg-[#14192b] border-amber-400/50'
                    : 'bg-[#121624] border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2
                      className={`w-5 h-5 shrink-0 ${
                        pizzaState.deliveryAgency.unlocked ? 'text-amber-300' : 'text-slate-400'
                      }`}
                    />
                    <div>
                      <div className="text-sm font-display font-bold text-white">
                        Собственная служба доставки
                      </div>
                      <div className="text-xs text-slate-400">
                        {pizzaState.deliveryAgency.unlocked
                          ? 'Открыта · VIP-контракты и бонус к доходу активны'
                          : 'Финал карьеры: откроется на 5 ранге (1000 XP, 14 доставок и 1 заказ в непогоду)'}
                      </div>
                    </div>
                  </div>
                </div>

                {pizzaState.deliveryAgency.unlocked ? (
                  <div className="mt-3 pt-3 border-t border-white/10 space-y-3">
                    <form onSubmit={handleSaveBrand} className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        maxLength={28}
                        value={brandInput}
                        onChange={(e) => setBrandInput(e.target.value)}
                        placeholder="Название вашей службы доставки"
                        className="flex-1 min-w-44 px-3 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {brandSaved ? 'Сохранено' : 'Сохранить бренд'}
                      </button>
                    </form>

                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-lg bg-black/35 border border-white/10">
                      <div className="text-xs">
                        <div className="text-slate-400">Накопленные дивиденды курьеров</div>
                        <div className="text-sm font-mono-num font-bold text-emerald-300 tabular-nums">
                          +{formatUsd(pizzaState.deliveryAgency.passiveDividendPool)}
                        </div>
                      </div>
                      <button
                        onClick={onClaimAgencyDividend}
                        disabled={pizzaState.deliveryAgency.passiveDividendPool <= 0}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:bg-white/10 disabled:text-slate-500 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed transition-colors"
                      >
                        <Coins className="w-3.5 h-3.5" />
                        <span>Забрать доход</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11px] font-mono-num tabular-nums">
                    <div className="p-2 rounded bg-black/35 border border-white/10">
                      <div className="text-slate-400">Опыт XP</div>
                      <div className="font-bold text-white">{pizzaState.xp} / 1000</div>
                    </div>
                    <div className="p-2 rounded bg-black/35 border border-white/10">
                      <div className="text-slate-400">Доставки</div>
                      <div className="font-bold text-white">{pizzaState.totalDeliveries} / 14</div>
                    </div>
                    <div className="p-2 rounded bg-black/35 border border-white/10">
                      <div className="text-slate-400">В непогоду</div>
                      <div className="font-bold text-white">
                        {pizzaState.completedOrdersByType.bad_weather} / 1
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 5 Career Ranks Progression */}
              <div className="space-y-2">
                {PIZZA_CAREER_RANKS.map((r) => {
                  const unlocked = pizzaState.rank >= r.rank;
                  const isCurrent = pizzaState.rank === r.rank;
                  return (
                    <div
                      key={r.rank}
                      className={`p-2.5 rounded-lg border flex items-start justify-between gap-2 ${
                        isCurrent
                          ? 'bg-[#171d31] border-orange-400/55'
                          : unlocked
                            ? 'bg-[#111625] border-emerald-400/30'
                            : 'bg-[#0e121e] border-white/8 opacity-75'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                          {unlocked ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          ) : (
                            <ShieldCheck className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                          <span>
                            Ранг {r.rank}: {r.title}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-300 mt-0.5">{r.perkSummary}</div>
                      </div>

                      <div className="text-right font-mono-num text-[10px] text-slate-400 tabular-nums shrink-0">
                        <div>{r.minXp} XP</div>
                        <div>{r.minDeliveries} дост.</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'points' && (
            <div className="space-y-3">
              {/* Breakdown by order type */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {(
                  ['standard', 'express', 'night', 'bad_weather', 'far_district'] as PizzaOrderType[]
                ).map((t) => (
                  <div
                    key={t}
                    className="p-2.5 rounded-lg bg-[#121726] border border-white/10 text-xs"
                  >
                    <div className="text-slate-400">{ORDER_TYPE_META[t].shortLabel}</div>
                    <div className="text-base font-mono-num font-bold text-white tabular-nums">
                      {pizzaState.completedOrdersByType[t] || 0}
                    </div>
                  </div>
                ))}
              </div>

              {/* 8 Real Multi-Story Residential Dropoff Houses */}
              <div>
                <h3 className="text-xs font-display font-bold uppercase tracking-wide text-slate-300 mb-2">
                  Жилые многоэтажки с подъездами и домофоном ({pizzaState.completedPointIds.length}/{PIZZA_DELIVERY_POINTS.length})
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {PIZZA_DELIVERY_POINTS.map((pt) => {
                    const visited = pizzaState.completedPointIds.includes(pt.id);
                    return (
                      <div
                        key={pt.id}
                        className={`p-2.5 rounded-lg border text-xs flex items-start justify-between gap-2 ${
                          visited
                            ? 'bg-[#101c20] border-emerald-400/35'
                            : 'bg-[#111522] border-white/10'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{pt.title}</div>
                          <div className="text-[11px] text-slate-400 truncate">
                            {pt.districtLabel} · {pt.addressLabel}
                          </div>
                        </div>
                        {visited ? (
                          <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <MapPin className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Client Loyalty Registry */}
              <div>
                <h3 className="text-xs font-display font-bold uppercase tracking-wide text-slate-300 mb-2">
                  Знакомые жильцы и постоянные клиенты ({pizzaState.clientRegistry.length})
                </h3>
                {pizzaState.clientRegistry.length === 0 ? (
                  <div className="p-3 rounded-lg bg-[#111522] border border-white/10 text-xs text-slate-400">
                    Выполните доставку до подъезда жилого дома — жилец сохранится в базе, начнёт узнавать вас и оставлять повышенные чаевые.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {pizzaState.clientRegistry.slice(0, 10).map((c) => {
                      const pt = getDeliveryPointById(c.pointId);
                      return (
                        <div
                          key={c.clientId}
                          className="px-2.5 py-2 rounded-lg bg-[#121726] border border-white/10 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-white truncate">
                              {c.name} · кв. {c.apartment}
                            </div>
                            <div className="text-[10px] text-slate-400 truncate">
                              {pt.title} · заказов: {c.ordersCount}
                            </div>
                          </div>
                          <div className="text-right font-mono-num tabular-nums shrink-0">
                            <div className="text-[11px] font-bold text-amber-300">
                              Лояльность {c.loyaltyLevel}/5
                            </div>
                            <div className="text-[10px] text-emerald-300">
                              чаевые {formatUsd(c.totalTipsCredits)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Recent Delivered Orders History */}
              <div>
                <h3 className="text-xs font-display font-bold uppercase tracking-wide text-slate-300 mb-2">
                  История выполненных заказов
                </h3>
                {pizzaState.orderHistory.length === 0 ? (
                  <div className="p-3 rounded-lg bg-[#111522] border border-white/10 text-xs text-slate-400">
                    Пока нет выполненных заказов. Выберите первый заказ во вкладке «Заказы на смену».
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {pizzaState.orderHistory.map((h) => (
                      <div
                        key={h.orderId}
                        className="px-3 py-2 rounded-lg bg-[#121726] border border-white/10 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">
                            {h.pizzaTitle} ({getPizzeriaById(h.pizzeriaId).shortName}) → {h.targetTitle}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono-num tabular-nums">
                            {h.clientName} · {h.timeUsedSec}с · Бокс {h.integrityPct}% · Реп.{' '}
                            {h.pizzeriaRepDelta >= 0 ? `+${h.pizzeriaRepDelta}` : h.pizzeriaRepDelta}
                          </div>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0 font-mono-num tabular-nums">
                          <span className="inline-flex items-center gap-0.5 font-bold text-amber-300">
                            <Star className="w-3 h-3" />
                            {h.grade}
                          </span>
                          <span className="font-bold text-emerald-300">
                            +{formatUsd(h.totalCredits)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
