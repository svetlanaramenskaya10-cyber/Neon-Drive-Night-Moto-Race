import React, { useMemo, useState } from 'react';
import {
  AutoBusinessState,
  ConsignmentStrategyId,
  evaluateCarMarketValuation,
  GarageLocationId,
  getConsignmentOfferParameters,
  OwnedCarRecord,
  PERSONAL_MOBILITY_ORDER,
  PERSONAL_MOBILITY_SPECS,
  PersonalMobilityId,
} from '../game/autoBusiness';
import { BIKE_ORDER, BIKE_SPECS, BikeId } from '../game/types';

export interface GarageFleetModalProps {
  isOpen: boolean;
  initialTab?: 'city_garage' | 'dacha_garage' | 'moto_mobility' | 'market';
  initialCarId?: string | null;
  credits: number;
  autoBusiness: AutoBusinessState;
  unlockedBikes: BikeId[];
  selectedBikeId: BikeId;
  activeOwnedCarId: string | null;
  activeVehicleMode:
    | 'bike'
    | 'marshrutka'
    | 'taxi'
    | 'car'
    | PersonalMobilityId
    | 'on_foot';
  onClose: () => void;
  onSelectDriveCar: (carId: string) => void;
  onSelectRideBike: (bikeId: BikeId) => void;
  onSelectRideMobility: (mobilityId: PersonalMobilityId) => void;
  onBuyMobility: (mobilityId: PersonalMobilityId) => void;
  onTransferCarGarage: (carId: string, target: GarageLocationId) => void;
  onInstantRepairCar: (
    carId: string,
    part: 'body' | 'engine' | 'suspension' | 'all'
  ) => void;
  onInstantWashCar: (carId: string) => void;
  onUpgradeCarPart: (
    carId: string,
    part: 'engine' | 'brakes' | 'suspension'
  ) => void;
  onPaintCar: (carId: string, paintHex: string, neonHex: string) => void;
  onListCarOnline: (carId: string, priceUsd: number | undefined) => void;
  onStartConsignment: (
    carId: string,
    venueKind: 'car_dealership' | 'auto_market',
    strategy: ConsignmentStrategyId
  ) => void;
  onCancelConsignment: (carId: string) => void;
  onQuickBuyMarketLot: (lotId: string, targetGarage: GarageLocationId) => void;
  onOpenTalkWithNpc?: (npcId: string, lotId?: string, carId?: string) => void;
}

const CAR_PAINT_SWATCHES = [
  '#0f172a',
  '#f8fafc',
  '#e11d48',
  '#0284c7',
  '#f97316',
  '#15803d',
  '#eab308',
  '#6d28d9',
];

const CAR_NEON_SWATCHES = [
  '#00ffff',
  '#fbbf24',
  '#f43f5e',
  '#4ade80',
  '#a855f7',
  '#ffffff',
];

export const GarageFleetModal: React.FC<GarageFleetModalProps> = ({
  isOpen,
  initialTab = 'city_garage',
  initialCarId,
  credits,
  autoBusiness,
  unlockedBikes,
  selectedBikeId,
  activeOwnedCarId,
  activeVehicleMode,
  onClose,
  onSelectDriveCar,
  onSelectRideBike,
  onSelectRideMobility,
  onBuyMobility,
  onTransferCarGarage,
  onInstantRepairCar,
  onInstantWashCar,
  onUpgradeCarPart,
  onPaintCar,
  onListCarOnline,
  onStartConsignment,
  onCancelConsignment,
  onQuickBuyMarketLot,
  onOpenTalkWithNpc,
}) => {
  const [tab, setTab] = useState<'city_garage' | 'dacha_garage' | 'moto_mobility' | 'market'>(
    initialTab
  );
  const [selectedCarId, setSelectedCarId] = useState<string>(initialCarId || '');
  const [customOnlinePrice, setCustomOnlinePrice] = useState<number>(2000);
  const [consignVenue, setConsignVenue] = useState<'car_dealership' | 'auto_market'>('auto_market');
  const [consignStrategy, setConsignStrategy] = useState<ConsignmentStrategyId>('market');

  const cityCars = useMemo(
    () => autoBusiness.ownedCars.filter((c) => c.location === 'city_garage'),
    [autoBusiness.ownedCars]
  );
  const dachaCars = useMemo(
    () => autoBusiness.ownedCars.filter((c) => c.location === 'dacha_garage'),
    [autoBusiness.ownedCars]
  );
  const marketOrServiceCars = useMemo(
    () =>
      autoBusiness.ownedCars.filter(
        (c) => c.location === 'on_consignment' || c.location === 'crew_in_service'
      ),
    [autoBusiness.ownedCars]
  );

  const selectedCar: OwnedCarRecord | undefined = useMemo(
    () =>
      autoBusiness.ownedCars.find((c) => c.id === selectedCarId) ||
      (tab === 'dacha_garage' ? dachaCars[0] : cityCars[0]) ||
      autoBusiness.ownedCars[0],
    [autoBusiness.ownedCars, selectedCarId, tab, dachaCars, cityCars]
  );

  if (!isOpen) return null;

  const selectedVal = selectedCar ? evaluateCarMarketValuation(selectedCar) : null;

  const renderCarCard = (car: OwnedCarRecord) => {
    const val = evaluateCarMarketValuation(car);
    const active = selectedCar?.id === car.id;
    const isDriving =
      (activeVehicleMode === 'car' || activeVehicleMode === 'taxi') &&
      activeOwnedCarId === car.id;
    return (
      <button
        key={car.id}
        type="button"
        onClick={() => {
          setSelectedCarId(car.id);
          setCustomOnlinePrice(val.fairMarketUsd);
        }}
        className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
          active
            ? 'border-cyan-400 bg-cyan-500/15'
            : 'border-white/10 bg-slate-900/70 hover:bg-slate-900'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-white truncate">
            {car.brand} {car.modelName}
          </span>
          <span className="text-xs font-bold tabular-nums text-emerald-300 shrink-0">
            ${val.fairMarketUsd.toLocaleString('ru-RU')}
          </span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
          <span>
            {car.sourceType === 'taxi'
              ? 'Такси'
              : car.sourceType === 'showroom'
                ? 'Салон'
                : car.sourceType === 'wrecked'
                  ? 'После ремонта'
                  : 'С пробегом'}
            {isDriving ? ' · За рулём' : ''}
          </span>
          <span>
            Сост. {val.overallConditionPct}% · Чист. {car.condition.cleanliness}%
          </span>
        </div>
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/84 p-4 text-slate-100 select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-5xl h-[86vh] rounded-2xl border border-cyan-400/35 bg-[#070d1b] shadow-2xl overflow-hidden flex flex-col">
        {/* Top Bar */}
        <header className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10 bg-[#0b1326]">
          <div className="flex items-center gap-3 overflow-x-auto">
            <h2 className="text-base font-display font-bold text-white whitespace-nowrap shrink-0">
              Гаражи и автопарк
            </h2>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'city_garage', label: `Автогараж у дома (${cityCars.length})` },
                  { id: 'dacha_garage', label: `Дача на окраине (${dachaCars.length})` },
                  { id: 'moto_mobility', label: 'Мото и самокаты' },
                  { id: 'market', label: `Авторынок и комиссия (${autoBusiness.marketLots.length})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    tab === item.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="px-3 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-xs font-bold tabular-nums text-amber-300">
              ${credits.toLocaleString('ru-RU')}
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

        {/* Workspace */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row">
          {(tab === 'city_garage' || tab === 'dacha_garage') && (
            <>
              {/* Left Car Fleet List */}
              <aside className="w-full md:w-80 border-b md:border-b-0 md:border-r border-white/10 p-4 overflow-y-auto space-y-2.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {tab === 'city_garage' ? 'Боксы у дома (Город)' : 'Загородная дача (2 бокса)'}
                </div>
                {(tab === 'city_garage' ? cityCars : dachaCars).length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-slate-900/50 p-4 text-xs text-slate-400">
                    В этом гараже пока пусто. Перегоните сюда автомобиль или купите лот на Авторынке.
                  </div>
                ) : (
                  (tab === 'city_garage' ? cityCars : dachaCars).map(renderCarCard)
                )}

                {marketOrServiceCars.length > 0 && (
                  <div className="pt-3 border-t border-white/10 space-y-2">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                      На комиссии / в сервисе ({marketOrServiceCars.length})
                    </div>
                    {marketOrServiceCars.map(renderCarCard)}
                  </div>
                )}
              </aside>

              {/* Right Car Inspector & Tuning / Sale Controls */}
              <main className="flex-1 p-5 overflow-y-auto">
                {!selectedCar || !selectedVal ? (
                  <div className="h-full flex items-center justify-center text-sm text-slate-400">
                    Выберите автомобиль слева для осмотра, ремонта, тюнинга или продажи.
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                      <div>
                        <h3 className="text-xl font-display font-bold text-white">
                          {selectedCar.brand} {selectedCar.modelName}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          {selectedCar.categoryLabel} · Вложено: $
                          {(selectedCar.purchasePriceUsd + selectedCar.investedRepairUsd).toLocaleString('ru-RU')}{' '}
                          · Рыночная оценка:{' '}
                          <span className="text-emerald-300 font-bold tabular-nums">
                            ${selectedVal.fairMarketUsd.toLocaleString('ru-RU')}
                          </span>
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {selectedCar.location !== 'on_consignment' &&
                          selectedCar.location !== 'crew_in_service' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectDriveCar(selectedCar.id);
                                  onClose();
                                }}
                                className="px-4 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold cursor-pointer"
                              >
                                Сесть за руль
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onTransferCarGarage(
                                    selectedCar.id,
                                    selectedCar.location === 'dacha_garage'
                                      ? 'city_garage'
                                      : 'dacha_garage'
                                  )
                                }
                                className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                              >
                                В {selectedCar.location === 'dacha_garage' ? 'Городской гараж' : 'Гараж дачи'}
                              </button>
                            </>
                          )}
                        {selectedCar.location === 'on_consignment' && (
                          <button
                            type="button"
                            onClick={() => onCancelConsignment(selectedCar.id)}
                            className="px-4 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200 text-xs font-bold cursor-pointer"
                          >
                            Снять с комиссии и вернуть в гараж
                          </button>
                        )}
                      </div>
                    </div>

                    {/* 4 Condition Bars */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <ConditionBarCard label="Кузов" pct={selectedCar.condition.bodyHealth} />
                      <ConditionBarCard label="Двигатель" pct={selectedCar.condition.engineHealth} />
                      <ConditionBarCard label="Подвеска" pct={selectedCar.condition.suspensionHealth} />
                      <ConditionBarCard label="Чистота" pct={selectedCar.condition.cleanliness} accent="cyan" />
                    </div>

                    {/* Instant Repair, Wash & Paint */}
                    {selectedCar.location !== 'on_consignment' &&
                      selectedCar.location !== 'crew_in_service' && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 space-y-3">
                            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                              Восстановление и мойка
                            </div>
                            <div className="flex flex-wrap gap-2">
                              <button
                                type="button"
                                disabled={!selectedVal.isDamaged || credits < Math.max(40, selectedVal.estimatedFullRepairCostUsd)}
                                onClick={() => onInstantRepairCar(selectedCar.id, 'all')}
                                className="px-3.5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 text-xs font-bold tabular-nums cursor-pointer"
                              >
                                Починить всё · ${Math.max(40, selectedVal.estimatedFullRepairCostUsd)}
                              </button>
                              <button
                                type="button"
                                disabled={selectedCar.condition.cleanliness >= 97 || credits < Math.max(25, selectedVal.washCostUsd)}
                                onClick={() => onInstantWashCar(selectedCar.id)}
                                className="px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 text-xs font-bold tabular-nums cursor-pointer"
                              >
                                Помыть и отполировать · ${Math.max(25, selectedVal.washCostUsd)}
                              </button>
                            </div>

                            <div className="pt-2 border-t border-white/10 space-y-2">
                              <div className="text-xs text-slate-300 font-semibold">Тюнинг-пакеты</div>
                              <div className="grid grid-cols-3 gap-2">
                                {(
                                  [
                                    { key: 'engine', label: 'ДВС', lv: selectedCar.upgrades.engine },
                                    { key: 'brakes', label: 'Тормоза', lv: selectedCar.upgrades.brakes },
                                    { key: 'suspension', label: 'Подвеска', lv: selectedCar.upgrades.suspension },
                                  ] as const
                                ).map((u) => {
                                  const cost = 280 + u.lv * 190;
                                  return (
                                    <button
                                      key={u.key}
                                      type="button"
                                      disabled={u.lv >= 3 || credits < cost}
                                      onClick={() => onUpgradeCarPart(selectedCar.id, u.key)}
                                      className="rounded-lg border border-white/10 bg-slate-950 p-2 text-left hover:border-amber-400/50 disabled:opacity-40 cursor-pointer"
                                    >
                                      <div className="text-[11px] font-bold text-white">
                                        {u.label} · {u.lv}/3
                                      </div>
                                      <div className="text-[11px] text-amber-300 tabular-nums mt-0.5">
                                        {u.lv >= 3 ? 'МАКС' : `+$${cost}`}
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-4 space-y-3">
                            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                              Покраска и неон ($75)
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {CAR_PAINT_SWATCHES.map((hex) => (
                                <button
                                  key={hex}
                                  type="button"
                                  disabled={credits < 75}
                                  onClick={() => onPaintCar(selectedCar.id, hex, selectedCar.upgrades.neonHex)}
                                  className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                                    selectedCar.upgrades.paintHex === hex
                                      ? 'border-white scale-110'
                                      : 'border-white/25'
                                  }`}
                                  style={{ backgroundColor: hex }}
                                  aria-label={`Цвет ${hex}`}
                                />
                              ))}
                            </div>
                            <div className="flex flex-wrap gap-2 pt-1">
                              {CAR_NEON_SWATCHES.map((hex) => (
                                <button
                                  key={hex}
                                  type="button"
                                  disabled={credits < 75}
                                  onClick={() => onPaintCar(selectedCar.id, selectedCar.upgrades.paintHex, hex)}
                                  className={`w-6 h-6 rounded-md border-2 cursor-pointer ${
                                    selectedCar.upgrades.neonHex === hex
                                      ? 'border-white scale-110'
                                      : 'border-white/25'
                                  }`}
                                  style={{ backgroundColor: hex }}
                                  aria-label={`Неон ${hex}`}
                                />
                              ))}
                            </div>

                            {/* Put on Consignment or Online Sale */}
                            <div className="pt-2 border-t border-white/10 space-y-2">
                              <div className="text-xs font-semibold text-amber-300">
                                Выставить на комиссию или АвтоНочь.com
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <select
                                  value={consignVenue}
                                  onChange={(e) =>
                                    setConsignVenue(e.target.value as 'car_dealership' | 'auto_market')
                                  }
                                  className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                                >
                                  <option value="auto_market">Авторынок «Ночной Базар»</option>
                                  <option value="car_dealership">Шоурум Prestige Auto</option>
                                </select>
                                <select
                                  value={consignStrategy}
                                  onChange={(e) =>
                                    setConsignStrategy(e.target.value as ConsignmentStrategyId)
                                  }
                                  className="rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs text-white"
                                >
                                  <option value="fast">Быстро (-6%)</option>
                                  <option value="market">Рынок (+7%)</option>
                                  <option value="premium">Наценка (+22%)</option>
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    onStartConsignment(selectedCar.id, consignVenue, consignStrategy)
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer tabular-nums"
                                >
                                  На комиссию (~$
                                  {getConsignmentOfferParameters(
                                    selectedVal.fairMarketUsd,
                                    consignStrategy
                                  ).listedPriceUsd.toLocaleString('ru-RU')}
                                  )
                                </button>
                              </div>
                              <div className="flex items-center gap-2">
                                <input
                                  type="number"
                                  step={50}
                                  value={customOnlinePrice}
                                  onChange={(e) =>
                                    setCustomOnlinePrice(Math.max(300, Number(e.target.value) || 0))
                                  }
                                  className="w-28 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs tabular-nums text-white"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    onListCarOnline(
                                      selectedCar.id,
                                      selectedCar.onlineListingPriceUsd ? undefined : customOnlinePrice
                                    )
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                                >
                                  {selectedCar.onlineListingPriceUsd
                                    ? 'Снять с объявления'
                                    : 'Разместить в интернете'}
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                  </div>
                )}
              </main>
            </>
          )}

          {/* MOTO & 4 PERSONAL MOBILITY TAB */}
          {tab === 'moto_mobility' && (
            <div className="flex-1 p-5 overflow-y-auto space-y-6">
              <div>
                <h3 className="text-sm font-display font-bold text-white mb-3">
                  Мотоциклы в Мотогараже
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {BIKE_ORDER.filter((id) => unlockedBikes.includes(id)).map((bId) => {
                    const spec = BIKE_SPECS[bId];
                    const active = activeVehicleMode === 'bike' && selectedBikeId === bId;
                    return (
                      <div
                        key={bId}
                        className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                          active
                            ? 'border-cyan-400 bg-cyan-500/15'
                            : 'border-white/10 bg-slate-900/75'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold text-white">{spec.name}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{spec.tagline}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectRideBike(bId);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
                        >
                          {active ? 'Выбран' : 'Сесть'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-display font-bold text-white mb-3">
                  Лёгкий транспорт (Мопед, Квадроцикл, Самокат, Скейтборд)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {PERSONAL_MOBILITY_ORDER.map((mId) => {
                    const spec = PERSONAL_MOBILITY_SPECS[mId];
                    const unit = autoBusiness.ownedMobility[mId];
                    const ridingNow = activeVehicleMode === mId;
                    return (
                      <div
                        key={mId}
                        className="rounded-xl border border-white/10 bg-slate-900/75 p-4 flex flex-col justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-white">{spec.name}</span>
                            <span className="text-xs font-bold tabular-nums text-emerald-300">
                              до {spec.maxSpeedKmh} км/ч
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1">{spec.tagline}</p>
                          {mId === 'skateboard' && unit?.owned && (
                            <p className="text-[11px] text-amber-300 mt-1 tabular-nums">
                              Рекорд комбо: {unit.bestTrickComboScore} очк. · Трюков приземлено: {unit.totalTricksLanded}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center justify-end gap-2">
                          {unit?.owned ? (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectRideMobility(mId);
                                onClose();
                              }}
                              className="px-4 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer"
                            >
                              {ridingNow ? 'Сейчас используете' : 'Взять и поехать'}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={credits < spec.priceUsd}
                              onClick={() => onBuyMobility(mId)}
                              className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs font-bold tabular-nums cursor-pointer"
                            >
                              Купить · ${spec.priceUsd.toLocaleString('ru-RU')}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* AUTO MARKET & CONSIGNMENT STATUS TAB */}
          {tab === 'market' && (
            <div className="flex-1 p-5 overflow-y-auto space-y-5">
              {autoBusiness.dealsHistory.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-slate-900/60 p-3.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Последние сделки (Прибыль перепродаж: ${autoBusiness.totalFlipProfitUsd.toLocaleString('ru-RU')})
                  </div>
                  <div className="space-y-1 max-h-28 overflow-y-auto text-xs">
                    {autoBusiness.dealsHistory.slice(0, 6).map((d) => (
                      <div key={d.id} className="flex items-center justify-between gap-2 text-slate-300">
                        <span className="truncate">{d.title}</span>
                        <span
                          className={`font-bold tabular-nums shrink-0 ${
                            d.amountUsd >= 0 ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {d.amountUsd >= 0 ? `+$${d.amountUsd}` : `-$${Math.abs(d.amountUsd)}`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {autoBusiness.marketLots.map((lot) => (
                  <div
                    key={lot.lotId}
                    className="rounded-xl border border-white/10 bg-slate-900/75 p-4 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">
                          {lot.brand} {lot.modelName} ({lot.year})
                        </div>
                        <div className="text-[11px] text-slate-400">
                          Продавец: {lot.sellerName} ·{' '}
                          <span className={lot.isWrecked ? 'text-rose-400' : 'text-emerald-400'}>
                            {lot.isWrecked ? 'Битая под восстановление' : 'Б/У с пробегом'}
                          </span>
                        </div>
                      </div>
                      <span className="text-sm font-bold tabular-nums text-amber-300">
                        ${lot.askingPriceUsd.toLocaleString('ru-RU')}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300">{lot.defectSummary}</div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                      <span>
                        Кузов {lot.condition.bodyHealth}% · ДВС {lot.condition.engineHealth}% · Подв.{' '}
                        {lot.condition.suspensionHealth}%
                      </span>
                      <span className="text-emerald-300">
                        После ремонта: ~${lot.baseMarketValueUsd}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={credits < lot.askingPriceUsd}
                        onClick={() => onQuickBuyMarketLot(lot.lotId, 'city_garage')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Купить в гараж у дома
                      </button>
                      <button
                        type="button"
                        disabled={credits < lot.askingPriceUsd}
                        onClick={() => onQuickBuyMarketLot(lot.lotId, 'dacha_garage')}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-xs font-semibold text-white cursor-pointer"
                      >
                        На дачу
                      </button>
                      {onOpenTalkWithNpc && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onOpenTalkWithNpc('market_nikolay_petrovich', lot.lotId);
                          }}
                          className="ml-auto px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/50 text-amber-200 text-xs font-semibold cursor-pointer"
                        >
                          Торговаться
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ConditionBarCard: React.FC<{ label: string; pct: number; accent?: 'cyan' }> = ({
  label,
  pct,
  accent,
}) => {
  const barColor = accent === 'cyan'
    ? 'bg-cyan-400'
    : pct >= 75
      ? 'bg-emerald-400'
      : pct >= 45
        ? 'bg-amber-400'
        : 'bg-rose-500';
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/75 p-3">
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="text-slate-400">{label}</span>
        <span className="font-bold tabular-nums text-white">{pct}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
        <div className={`h-full ${barColor} transition-all`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
};
