import React, { useEffect, useMemo, useState } from 'react';
import {
  AutoBusinessState,
  ConsignmentStrategyId,
  CrewJobType,
  evaluateCarMarketValuation,
  evaluateNpcHaggleTurn,
  GarageLocationId,
  getConsignmentOfferParameters,
  MarketLotItem,
  OwnedCarRecord,
} from '../game/autoBusiness';
import type { AutoNpcSpec } from '../game/garageWorldSync';
import { BIKE_ORDER, BIKE_SPECS, BikeId } from '../game/types';

export interface AutoNpcDialogueModalProps {
  isOpen: boolean;
  npcSpec: AutoNpcSpec | null;
  npcActivity: string;
  credits: number;
  autoBusiness: AutoBusinessState;
  unlockedBikes: BikeId[];
  selectedBikeId: BikeId;
  initialLotId?: string | null;
  initialCarId?: string | null;
  onClose: () => void;
  onHireCrewJob: (
    carId: string,
    jobType: CrewJobType,
    npcId: string,
    npcName: string,
    costUsd: number,
    durationSec: number,
    targetLocation?: GarageLocationId
  ) => void;
  onStartCarConsignment: (
    carId: string,
    venueKind: 'car_dealership' | 'auto_market',
    strategy: ConsignmentStrategyId,
    npcId: string,
    npcName: string
  ) => void;
  onStartMotoConsignment: (
    bikeId: BikeId,
    venueKind: 'car_dealership' | 'auto_market',
    strategy: ConsignmentStrategyId,
    npcId: string,
    npcName: string
  ) => void;
  onBuyMarketLot: (
    lotId: string,
    negotiatedPriceUsd: number,
    targetGarage: GarageLocationId
  ) => void;
  onSellCarDirectToBuyer: (
    carId: string,
    agreedPriceUsd: number,
    buyerName: string
  ) => void;
  onRefreshMarketLots: () => void;
  onOpenGarageFleet: () => void;
}

const STRATEGY_META: ReadonlyArray<{ id: ConsignmentStrategyId; title: string; hint: string }> = [
  { id: 'fast', title: 'Быстрый выкуп', hint: '-6% от оценки · 7% комиссия · быстрее' },
  { id: 'market', title: 'Рыночная цена', hint: '+7% от оценки · 9% комиссия · баланс' },
  { id: 'premium', title: 'Максимальная наценка', hint: '+22% от оценки · 12% комиссия · дольше ждём клиента' },
];

export const AutoNpcDialogueModal: React.FC<AutoNpcDialogueModalProps> = ({
  isOpen,
  npcSpec,
  npcActivity,
  credits,
  autoBusiness,
  unlockedBikes,
  selectedBikeId,
  initialLotId,
  initialCarId,
  onClose,
  onHireCrewJob,
  onStartCarConsignment,
  onStartMotoConsignment,
  onBuyMarketLot,
  onSellCarDirectToBuyer,
  onRefreshMarketLots,
  onOpenGarageFleet,
}) => {
  const [selectedCarId, setSelectedCarId] = useState<string>('');
  const [selectedLotId, setSelectedLotId] = useState<string>('');
  const [selectedBikeForSale, setSelectedBikeForSale] = useState<BikeId | ''>('');
  const [targetGarage, setTargetGarage] = useState<GarageLocationId>('city_garage');
  const [consignStrategy, setConsignStrategy] = useState<ConsignmentStrategyId>('market');

  // Interactive haggle state
  const [offerUsd, setOfferUsd] = useState<number>(1500);
  const [moodPct, setMoodPct] = useState<number>(78);
  const [attemptNum, setAttemptNum] = useState<number>(0);
  const [walkedAwayKey, setWalkedAwayKey] = useState<string | null>(null);
  const [npcReply, setNpcReply] = useState<string>('');
  const [agreedCounterUsd, setAgreedCounterUsd] = useState<number | null>(null);

  const serviceableCars = useMemo(
    () =>
      autoBusiness.ownedCars.filter(
        (c) => c.location !== 'on_consignment' && c.location !== 'crew_in_service'
      ),
    [autoBusiness.ownedCars]
  );

  const sellableCars = useMemo(
    () =>
      autoBusiness.ownedCars.filter(
        (c) => c.location !== 'on_consignment' && c.location !== 'crew_in_service'
      ),
    [autoBusiness.ownedCars]
  );

  const selectedCar: OwnedCarRecord | undefined = useMemo(
    () => autoBusiness.ownedCars.find((c) => c.id === selectedCarId) || serviceableCars[0],
    [autoBusiness.ownedCars, selectedCarId, serviceableCars]
  );

  const selectedLot: MarketLotItem | undefined = useMemo(
    () => autoBusiness.marketLots.find((l) => l.lotId === selectedLotId) || autoBusiness.marketLots[0],
    [autoBusiness.marketLots, selectedLotId]
  );

  useEffect(() => {
    if (!isOpen || !npcSpec) return;
    const firstCar =
      (initialCarId && autoBusiness.ownedCars.find((c) => c.id === initialCarId)) ||
      serviceableCars[0];
    setSelectedCarId(firstCar?.id || '');
    const firstLot =
      (initialLotId && autoBusiness.marketLots.find((l) => l.lotId === initialLotId)) ||
      autoBusiness.marketLots[0];
    setSelectedLotId(firstLot?.lotId || '');
    const extraBikes = unlockedBikes.filter((b) => b !== selectedBikeId);
    setSelectedBikeForSale(extraBikes[0] || '');
    setAttemptNum(0);
    setWalkedAwayKey(null);
    setAgreedCounterUsd(null);

    if (npcSpec.roleKind === 'mechanic_city' || npcSpec.roleKind === 'mechanic_dacha') {
      setNpcReply(
        'Загоняй на яму или выбирай машину из списка — вытянем кузов, переберём мотор и сделаем конфетку под продажу.'
      );
    } else if (npcSpec.roleKind === 'washer') {
      setNpcReply(
        'Чистый блестящий кузов сразу накидывает 15% к цене на рынке! Выбирай машину на пену и воск.'
      );
    } else if (npcSpec.roleKind === 'assistant') {
      setNpcReply(
        'Все байки, самокат, квадрик и скейт под присмотром. Могу перегнать твою машину на дачу или обратно к дому.'
      );
    } else if (npcSpec.roleKind === 'dealer_manager') {
      setNpcReply(
        'Добро пожаловать в Prestige Auto! Ставим вашу машину или спортбайк на подиум комиссии. Когда придёт покупатель — деньги сразу зачислятся на счёт.'
      );
    } else if (npcSpec.roleKind === 'market_broker') {
      setNpcReply(
        'На «Ночном Базаре» всегда кипит спрос! Могу выставить ваш авто на площадку комиссии или обновить свежую доску лотов.'
      );
    } else if (npcSpec.roleKind === 'market_seller') {
      setNpcReply(
        'Смотри, какие варианты пригнал из гаражей — есть битые под восстановление и бодрые б/у. Поторгуемся по-честному.'
      );
    } else if (npcSpec.roleKind === 'market_buyer_flipper') {
      setNpcReply(
        'Ищу живые и битые варианты по хорошей цене. Покажи, что продаёшь — назови цену, прикинем маржу.'
      );
    } else if (npcSpec.roleKind === 'market_buyer_clean') {
      setNpcReply(
        'Мне нужна чистая, аккуратная машина без серьёзных вмятин и грязи. За ухоженный вариант заплачу честно!'
      );
    } else {
      setNpcReply(
        'Интересуют эффектные авто, блестящий лак и хороший тюнинг. Покажите лучший экземпляр из вашего гаража.'
      );
    }
  }, [isOpen, npcSpec?.id]);

  // Reset offer defaults when target car or lot switches
  useEffect(() => {
    if (!npcSpec) return;
    if (npcSpec.roleKind === 'market_seller' && selectedLot) {
      setOfferUsd(Math.round((selectedLot.askingPriceUsd * 0.88) / 10) * 10);
      setMoodPct(selectedLot.sellerMoodPct);
      setAttemptNum(0);
      setAgreedCounterUsd(null);
    } else if (
      (npcSpec.roleKind === 'market_buyer_flipper' ||
        npcSpec.roleKind === 'market_buyer_clean' ||
        npcSpec.roleKind === 'vip_buyer') &&
      selectedCar
    ) {
      const val = evaluateCarMarketValuation(selectedCar);
      const personaBias = computeBuyerValuationBias(npcSpec.roleKind, selectedCar, val);
      setOfferUsd(Math.round((personaBias * 1.08) / 10) * 10);
      setMoodPct(80);
      setAttemptNum(0);
      setAgreedCounterUsd(null);
    }
  }, [selectedCar?.id, selectedLot?.lotId, npcSpec?.roleKind]);

  if (!isOpen || !npcSpec) return null;

  const isMechanic = npcSpec.roleKind === 'mechanic_city' || npcSpec.roleKind === 'mechanic_dacha';
  const isWasher = npcSpec.roleKind === 'washer';
  const isAssistant = npcSpec.roleKind === 'assistant';
  const isBroker = npcSpec.roleKind === 'dealer_manager' || npcSpec.roleKind === 'market_broker';
  const isSeller = npcSpec.roleKind === 'market_seller';
  const isBuyer =
    npcSpec.roleKind === 'market_buyer_flipper' ||
    npcSpec.roleKind === 'market_buyer_clean' ||
    npcSpec.roleKind === 'vip_buyer';

  const selectedCarVal = selectedCar ? evaluateCarMarketValuation(selectedCar) : null;
  const venueKind: 'car_dealership' | 'auto_market' =
    npcSpec.roleKind === 'dealer_manager' ? 'car_dealership' : 'auto_market';

  const handleHaggleWithSeller = () => {
    if (!selectedLot) return;
    if (walkedAwayKey === selectedLot.lotId) return;
    const nextAttempt = attemptNum + 1;
    const res = evaluateNpcHaggleTurn({
      mode: 'buy_from_seller',
      fairValueUsd: selectedLot.baseMarketValueUsd * 0.72,
      npcTargetPriceUsd: selectedLot.askingPriceUsd,
      playerProposalUsd: offerUsd,
      currentMoodPct: moodPct,
      attemptNum: nextAttempt,
    });
    setAttemptNum(nextAttempt);
    setMoodPct(res.nextMoodPct);
    setNpcReply(res.npcReply);
    if (res.walkedAway) {
      setWalkedAwayKey(selectedLot.lotId);
      setAgreedCounterUsd(null);
      return;
    }
    if (res.accepted) {
      if (credits >= res.counterOfferUsd) {
        onBuyMarketLot(selectedLot.lotId, res.counterOfferUsd, targetGarage);
        setNpcReply(`По рукам за $${res.counterOfferUsd.toLocaleString('ru-RU')}! Авто отправлено в ваш гараж.`);
      } else {
        setAgreedCounterUsd(res.counterOfferUsd);
        setNpcReply(`Согласен за $${res.counterOfferUsd}, но у вас не хватает наличных ($${credits}).`);
      }
    } else {
      setAgreedCounterUsd(res.counterOfferUsd);
    }
  };

  const handleHaggleWithBuyer = () => {
    if (!selectedCar || !selectedCarVal) return;
    if (walkedAwayKey === selectedCar.id) return;
    const nextAttempt = attemptNum + 1;
    const buyerFairUsd = computeBuyerValuationBias(npcSpec.roleKind, selectedCar, selectedCarVal);
    const res = evaluateNpcHaggleTurn({
      mode: 'sell_to_buyer',
      fairValueUsd: buyerFairUsd,
      npcTargetPriceUsd: buyerFairUsd,
      playerProposalUsd: offerUsd,
      currentMoodPct: moodPct,
      attemptNum: nextAttempt,
    });
    setAttemptNum(nextAttempt);
    setMoodPct(res.nextMoodPct);
    setNpcReply(res.npcReply);
    if (res.walkedAway) {
      setWalkedAwayKey(selectedCar.id);
      setAgreedCounterUsd(null);
      return;
    }
    if (res.accepted) {
      onSellCarDirectToBuyer(selectedCar.id, res.counterOfferUsd, npcSpec.name);
      setAgreedCounterUsd(null);
    } else {
      setAgreedCounterUsd(res.counterOfferUsd);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-4 text-slate-100 select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-3xl rounded-2xl border border-cyan-400/35 bg-[#070d1b] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header: Named NPC Profile */}
        <header className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10 bg-[#0b1326]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-400" />
              <h2 className="text-lg font-display font-bold text-white">{npcSpec.name}</h2>
            </div>
            <p className="text-xs text-cyan-300 mt-0.5">{npcSpec.roleLabel}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Занятие: {npcActivity}</p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs font-bold tabular-nums text-amber-300">
              Баланс: ${credits.toLocaleString('ru-RU')}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
            >
              Закрыть [Esc]
            </button>
          </div>
        </header>

        {/* Dialogue Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* NPC Speech Bubble */}
          <div className="rounded-xl border border-cyan-500/30 bg-slate-900/90 p-3.5 text-sm text-slate-100 leading-relaxed">
            «{npcReply}»
          </div>

          {/* 1. MECHANIC / WASHER / ASSISTANT CAR SELECTOR */}
          {(isMechanic || isWasher || isAssistant || isBroker || isBuyer) && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Выберите ваш автомобиль ({serviceableCars.length} доступно)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGarageFleet();
                  }}
                  className="text-xs font-semibold text-cyan-300 hover:text-cyan-200 cursor-pointer"
                >
                  Открыть весь автопарк →
                </button>
              </div>
              {serviceableCars.length === 0 ? (
                <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4 text-xs text-slate-400">
                  Свободных автомобилей в гаражах сейчас нет — проверьте авто на комиссии или купите лот на рынке.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {serviceableCars.map((car) => {
                    const active = selectedCar?.id === car.id;
                    const v = evaluateCarMarketValuation(car);
                    return (
                      <button
                        key={car.id}
                        type="button"
                        onClick={() => setSelectedCarId(car.id)}
                        className={`text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/15'
                            : 'border-white/10 bg-slate-900/70 hover:bg-slate-900'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">
                            {car.brand} {car.modelName}
                          </span>
                          <span className="text-[11px] font-bold tabular-nums text-emerald-300 shrink-0">
                            ~${v.fairMarketUsd.toLocaleString('ru-RU')}
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                          <span>
                            {car.location === 'dacha_garage' ? 'Дача' : 'У дома'} · Сост. {v.overallConditionPct}%
                          </span>
                          <span>Чистота {car.condition.cleanliness}%</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* MECHANIC JOBS */}
          {isMechanic && selectedCar && selectedCarVal && (
            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 space-y-3">
              <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div className="rounded-lg bg-slate-950/80 p-2.5 border border-white/5">
                  <div className="text-slate-400">Кузов</div>
                  <div className="font-bold text-white mt-0.5">{selectedCar.condition.bodyHealth}%</div>
                </div>
                <div className="rounded-lg bg-slate-950/80 p-2.5 border border-white/5">
                  <div className="text-slate-400">Двигатель</div>
                  <div className="font-bold text-white mt-0.5">{selectedCar.condition.engineHealth}%</div>
                </div>
                <div className="rounded-lg bg-slate-950/80 p-2.5 border border-white/5">
                  <div className="text-slate-400">Подвеска</div>
                  <div className="font-bold text-white mt-0.5">{selectedCar.condition.suspensionHealth}%</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {(() => {
                  const scale = Math.max(0.55, selectedCar.baseMarketValueUsd / 3200);
                  const bodyCost = Math.max(40, Math.round((100 - selectedCar.condition.bodyHealth) * 4.2 * scale));
                  const engCost = Math.max(45, Math.round((100 - selectedCar.condition.engineHealth) * 4.6 * scale));
                  const suspCost = Math.max(35, Math.round((100 - selectedCar.condition.suspensionHealth) * 3.1 * scale));
                  const fullCost = Math.max(60, selectedCarVal.estimatedFullRepairCostUsd);
                  const tuneCost = 420 + (selectedCar.upgrades.engine + selectedCar.upgrades.brakes) * 140;
                  const canTune =
                    selectedCar.upgrades.engine < 3 ||
                    selectedCar.upgrades.brakes < 3 ||
                    selectedCar.upgrades.suspension < 3;

                  return (
                    <>
                      <ActionJobButton
                        label="Рихтовка и покраска кузова"
                        sub="~12 сек · Кузов до 100%"
                        costUsd={bodyCost}
                        disabled={selectedCar.condition.bodyHealth >= 98 || credits < bodyCost}
                        onClick={() =>
                          onHireCrewJob(selectedCar.id, 'repair_body', npcSpec.id, npcSpec.name, bodyCost, 12)
                        }
                      />
                      <ActionJobButton
                        label="Капремонт двигателя"
                        sub="~15 сек · ДВС до 100%"
                        costUsd={engCost}
                        disabled={selectedCar.condition.engineHealth >= 98 || credits < engCost}
                        onClick={() =>
                          onHireCrewJob(selectedCar.id, 'repair_engine', npcSpec.id, npcSpec.name, engCost, 15)
                        }
                      />
                      <ActionJobButton
                        label="Восстановление подвески"
                        sub="~11 сек · Ходовая до 100%"
                        costUsd={suspCost}
                        disabled={selectedCar.condition.suspensionHealth >= 98 || credits < suspCost}
                        onClick={() =>
                          onHireCrewJob(selectedCar.id, 'repair_suspension', npcSpec.id, npcSpec.name, suspCost, 11)
                        }
                      />
                      <ActionJobButton
                        label="Полная реставрация (под ключ)"
                        sub="~20 сек · Всё до 100% + полировка"
                        costUsd={fullCost}
                        accent="emerald"
                        disabled={!selectedCarVal.isDamaged || credits < fullCost}
                        onClick={() =>
                          onHireCrewJob(selectedCar.id, 'full_restore', npcSpec.id, npcSpec.name, fullCost, 20)
                        }
                      />
                      <ActionJobButton
                        label="Спорт-тюнинг +1 ур."
                        sub="~14 сек · Поднимает цену и динамику"
                        costUsd={tuneCost}
                        accent="amber"
                        disabled={!canTune || credits < tuneCost}
                        onClick={() =>
                          onHireCrewJob(selectedCar.id, 'upgrade_tune', npcSpec.id, npcSpec.name, tuneCost, 14)
                        }
                      />
                    </>
                  );
                })()}
              </div>
            </div>
          )}

          {/* WASHER / DETAILER */}
          {isWasher && selectedCar && selectedCarVal && (
            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-sm font-bold text-white">
                  Детейлинг-мойка и защитный воск
                </div>
                <div className="text-xs text-slate-400">
                  Текущая чистота: <span className="text-cyan-300 font-bold">{selectedCar.condition.cleanliness}%</span> → станет 100% за 9 секунд.
                </div>
              </div>
              <button
                type="button"
                disabled={selectedCar.condition.cleanliness >= 97 || credits < Math.max(30, selectedCarVal.washCostUsd)}
                onClick={() =>
                  onHireCrewJob(
                    selectedCar.id,
                    'wash_detail',
                    npcSpec.id,
                    npcSpec.name,
                    Math.max(30, selectedCarVal.washCostUsd),
                    9
                  )
                }
                className="px-4 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 text-xs font-bold tabular-nums cursor-pointer shrink-0"
              >
                Отдать на мойку · ${Math.max(30, selectedCarVal.washCostUsd)}
              </button>
            </div>
          )}

          {/* ASSISTANT LOGISTICS */}
          {isAssistant && selectedCar && (
            <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-white">Перегон между гаражами (У дома ↔ Дача)</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  Сейчас авто находится: {selectedCar.location === 'dacha_garage' ? 'Загородная дача' : 'Гараж у дома'}
                </div>
              </div>
              <button
                type="button"
                disabled={credits < 25}
                onClick={() => {
                  const dest: GarageLocationId =
                    selectedCar.location === 'dacha_garage' ? 'city_garage' : 'dacha_garage';
                  onHireCrewJob(selectedCar.id, 'relocate', npcSpec.id, npcSpec.name, 25, 8, dest);
                }}
                className="px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 text-xs font-bold tabular-nums cursor-pointer shrink-0"
              >
                Перегнать в {selectedCar.location === 'dacha_garage' ? 'городской гараж' : 'дачный бокс'} · $25
              </button>
            </div>
          )}

          {/* CONSIGNMENT BROKER / DEALERSHIP MANAGER */}
          {isBroker && (
            <div className="space-y-4">
              <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Условия приёма на реализацию ({venueKind === 'car_dealership' ? 'Автосалон' : 'Авторынок'})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {STRATEGY_META.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setConsignStrategy(s.id)}
                      className={`text-left rounded-xl border p-3 cursor-pointer transition-colors ${
                        consignStrategy === s.id
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-white/10 bg-slate-950/70 hover:bg-slate-900'
                      }`}
                    >
                      <div className="text-xs font-bold text-white">{s.title}</div>
                      <div className="text-[11px] text-slate-400 mt-1">{s.hint}</div>
                    </button>
                  ))}
                </div>

                {selectedCar && selectedCarVal && (
                  <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    {(() => {
                      const offer = getConsignmentOfferParameters(
                        selectedCarVal.fairMarketUsd,
                        consignStrategy
                      );
                      const netPayout = Math.round(
                        offer.listedPriceUsd * (1 - offer.commissionPct / 100)
                      );
                      return (
                        <>
                          <div className="text-xs space-y-0.5">
                            <div className="text-slate-200 font-semibold">
                              {selectedCar.brand} {selectedCar.modelName} · Состояние {selectedCarVal.overallConditionPct}%
                            </div>
                            <div className="text-slate-400 tabular-nums">
                              Ценник: <span className="text-amber-300 font-bold">${offer.listedPriceUsd.toLocaleString('ru-RU')}</span> · На руки после продажи:{' '}
                              <span className="text-emerald-300 font-bold">~${netPayout.toLocaleString('ru-RU')}</span>
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Сделка произойдёт в случайный момент — мы сразу оповестим и переведём деньги.
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onStartCarConsignment(
                                selectedCar.id,
                                venueKind,
                                consignStrategy,
                                npcSpec.id,
                                npcSpec.name
                              )
                            }
                            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
                          >
                            Отдать авто на продажу
                          </button>
                        </>
                      );
                    })()}
                  </div>
                )}

                {/* Motorcycle Consignment option when player owns >1 motorcycle */}
                {unlockedBikes.length > 1 && (
                  <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-slate-300">Продать мотоцикл:</span>
                      <select
                        value={selectedBikeForSale}
                        onChange={(e) => setSelectedBikeForSale(e.target.value as BikeId)}
                        className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                      >
                        {unlockedBikes
                          .filter(
                            (b) =>
                              b !== selectedBikeId &&
                              !autoBusiness.motoConsignments.some((mc) => mc.bikeId === b)
                          )
                          .map((b) => {
                            const approxVal = 950 + Math.max(0, BIKE_ORDER.indexOf(b)) * 480;
                            return (
                              <option key={b} value={b}>
                                {BIKE_SPECS[b].name} (~${Math.round(approxVal * 0.85)})
                              </option>
                            );
                          })}
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={!selectedBikeForSale}
                      onClick={() => {
                        if (!selectedBikeForSale) return;
                        onStartMotoConsignment(
                          selectedBikeForSale,
                          venueKind,
                          consignStrategy,
                          npcSpec.id,
                          npcSpec.name
                        );
                      }}
                      className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-cyan-200 border border-cyan-500/30 cursor-pointer shrink-0"
                    >
                      Выставить байк на комиссию
                    </button>
                  </div>
                )}
              </div>

              {npcSpec.roleKind === 'market_broker' && (
                <div className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-900/50 px-4 py-3">
                  <span className="text-xs text-slate-300">
                    На площадке сейчас {autoBusiness.marketLots.length} свежих лотов от частников
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshMarketLots}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                  >
                    Запросить новые завозы
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MARKET SELLER (Николай Петрович — buy & haggle used/wrecked lots) */}
          {isSeller && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Лоты на авторынке ({autoBusiness.marketLots.length})
                </span>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400">Куда поставить:</span>
                  <button
                    type="button"
                    onClick={() => setTargetGarage('city_garage')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      targetGarage === 'city_garage'
                        ? 'bg-cyan-400 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    Гараж у дома
                  </button>
                  <button
                    type="button"
                    onClick={() => setTargetGarage('dacha_garage')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer ${
                      targetGarage === 'dacha_garage'
                        ? 'bg-emerald-400 text-slate-950 font-bold'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    На дачу
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {autoBusiness.marketLots.map((lot) => {
                  const active = selectedLot?.lotId === lot.lotId;
                  return (
                    <button
                      key={lot.lotId}
                      type="button"
                      onClick={() => setSelectedLotId(lot.lotId)}
                      className={`text-left rounded-xl border p-3 cursor-pointer transition-colors ${
                        active
                          ? 'border-amber-400 bg-amber-500/15'
                          : 'border-white/10 bg-slate-900/70 hover:bg-slate-900'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white truncate">
                          {lot.brand} {lot.modelName} ({lot.year})
                        </span>
                        <span className="text-xs font-bold tabular-nums text-amber-300 shrink-0">
                          ${lot.askingPriceUsd.toLocaleString('ru-RU')}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px]">
                        <span className={lot.isWrecked ? 'text-rose-400 font-semibold' : 'text-emerald-400'}>
                          {lot.isWrecked ? 'Битая · под ремонт' : 'С пробегом · на ходу'}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          Кузов {lot.condition.bodyHealth}% · ДВС {lot.condition.engineHealth}%
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {selectedLot && (
                <div className="rounded-xl border border-amber-500/30 bg-slate-900/80 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="text-slate-300">{selectedLot.defectSummary}</div>
                    <div className="text-emerald-300 font-semibold tabular-nums">
                      Рыночная после ремонта: ~${selectedLot.baseMarketValueUsd.toLocaleString('ru-RU')}
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-slate-400">Настрой продавца:</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-amber-400 transition-all"
                        style={{ width: `${moodPct}%` }}
                      />
                    </div>
                    <span className="tabular-nums font-bold text-white">{moodPct}%</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="number"
                      step={50}
                      min={200}
                      value={offerUsd}
                      onChange={(e) => setOfferUsd(Math.max(200, Number(e.target.value) || 0))}
                      className="w-32 rounded-lg bg-slate-950 border border-white/15 px-3 py-2 text-xs font-bold tabular-nums text-white"
                    />
                    <button
                      type="button"
                      disabled={walkedAwayKey === selectedLot.lotId}
                      onClick={handleHaggleWithSeller}
                      className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Предложить цену
                    </button>
                    {agreedCounterUsd !== null && credits >= agreedCounterUsd && (
                      <button
                        type="button"
                        onClick={() => onBuyMarketLot(selectedLot.lotId, agreedCounterUsd, targetGarage)}
                        className="px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer tabular-nums"
                      >
                        Согласиться на ${agreedCounterUsd.toLocaleString('ru-RU')}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={credits < selectedLot.askingPriceUsd}
                      onClick={() =>
                        onBuyMarketLot(selectedLot.lotId, selectedLot.askingPriceUsd, targetGarage)
                      }
                      className="ml-auto px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer tabular-nums"
                    >
                      Взять без торга · ${selectedLot.askingPriceUsd.toLocaleString('ru-RU')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* DIRECT BUYER HAGGLING (Денис, Оксана, Кристина) */}
          {isBuyer && selectedCar && selectedCarVal && (
            <div className="rounded-xl border border-emerald-500/30 bg-slate-900/80 p-4 space-y-3">
              {(() => {
                const personaFair = computeBuyerValuationBias(
                  npcSpec.roleKind,
                  selectedCar,
                  selectedCarVal
                );
                return (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="text-slate-300">
                        Предварительная оценка покупателя:{' '}
                        <strong className="text-emerald-300 tabular-nums">
                          ~${personaFair.toLocaleString('ru-RU')}
                        </strong>
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        Вложено в авто: ${(selectedCar.purchasePriceUsd + selectedCar.investedRepairUsd).toLocaleString('ru-RU')}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="text-slate-400">Готовность к сделке:</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-emerald-400 transition-all"
                          style={{ width: `${moodPct}%` }}
                        />
                      </div>
                      <span className="tabular-nums font-bold text-white">{moodPct}%</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <input
                        type="number"
                        step={50}
                        min={300}
                        value={offerUsd}
                        onChange={(e) => setOfferUsd(Math.max(300, Number(e.target.value) || 0))}
                        className="w-32 rounded-lg bg-slate-950 border border-white/15 px-3 py-2 text-xs font-bold tabular-nums text-white"
                      />
                      <button
                        type="button"
                        disabled={walkedAwayKey === selectedCar.id || sellableCars.length === 0}
                        onClick={handleHaggleWithBuyer}
                        className="px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Назвать цену покупателю
                      </button>
                      {agreedCounterUsd !== null && (
                        <button
                          type="button"
                          onClick={() =>
                            onSellCarDirectToBuyer(selectedCar.id, agreedCounterUsd, npcSpec.name)
                          }
                          className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer tabular-nums"
                        >
                          Продать за ${agreedCounterUsd.toLocaleString('ru-RU')}
                        </button>
                      )}
                    </div>
                  </>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

function computeBuyerValuationBias(
  roleKind: AutoNpcSpec['roleKind'],
  car: OwnedCarRecord,
  val: ReturnType<typeof evaluateCarMarketValuation>
): number {
  let mult = 1.0;
  if (roleKind === 'market_buyer_flipper') {
    // Likes cheap/project cars, pays less for pristine supercars
    mult = car.sourceType === 'wrecked' || val.isDamaged ? 1.04 : 0.94;
  } else if (roleKind === 'market_buyer_clean') {
    // Rewards clean non-damaged cars
    mult =
      car.condition.cleanliness >= 85 && car.condition.bodyHealth >= 85
        ? 1.08
        : val.isDirty || val.isDamaged
          ? 0.82
          : 0.98;
  } else if (roleKind === 'vip_buyer') {
    // Loves high-tier shiny tuned showroom cars
    const upgCount = car.upgrades.engine + car.upgrades.brakes + car.upgrades.suspension;
    mult =
      car.condition.cleanliness >= 85 && (car.sourceType === 'showroom' || upgCount >= 2)
        ? 1.12
        : 0.96;
  }
  return Math.max(380, Math.round((val.fairMarketUsd * mult) / 10) * 10);
}

const ActionJobButton: React.FC<{
  label: string;
  sub: string;
  costUsd: number;
  disabled?: boolean;
  accent?: 'cyan' | 'emerald' | 'amber';
  onClick: () => void;
}> = ({ label, sub, costUsd, disabled, accent = 'cyan', onClick }) => {
  const borderCls =
    accent === 'emerald'
      ? 'border-emerald-400/40 hover:bg-emerald-500/15'
      : accent === 'amber'
        ? 'border-amber-400/40 hover:bg-amber-500/15'
        : 'border-cyan-400/30 hover:bg-cyan-500/15';
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-xl border bg-slate-950/80 p-3 text-left transition-colors disabled:opacity-40 cursor-pointer flex items-center justify-between gap-2 ${borderCls}`}
    >
      <div>
        <div className="text-xs font-bold text-white">{label}</div>
        <div className="text-[11px] text-slate-400 mt-0.5">{sub}</div>
      </div>
      <span className="text-xs font-bold tabular-nums text-amber-300 shrink-0">
        ${costUsd.toLocaleString('ru-RU')}
      </span>
    </button>
  );
};
