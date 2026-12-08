import React, { useMemo, useState } from 'react';
import {
  AutoBusinessState,
  ConsignmentStrategyId,
  CrewJobType,
  evaluateCarMarketValuation,
  GarageLocationId,
  getConsignmentOfferParameters,
  PERSONAL_MOBILITY_ORDER,
  PERSONAL_MOBILITY_SPECS,
  PersonalMobilityId,
} from '../game/autoBusiness';
import { SHOWROOM_VEHICLE_CATALOG, ShowroomCarCatalogItem } from '../game/cityBuildings';
import { BIKE_ORDER, BIKE_SPECS, BikeId } from '../game/types';

export interface PcAutoBrowserModalProps {
  isOpen: boolean;
  credits: number;
  autoBusiness: AutoBusinessState;
  unlockedBikes: BikeId[];
  selectedBikeId: BikeId;
  onClose: () => void;
  onBuyMarketLot: (lotId: string, priceUsd: number, targetGarage: GarageLocationId) => void;
  onBuyShowroomCarOnline: (item: ShowroomCarCatalogItem, targetGarage: GarageLocationId) => void;
  onRefreshMarketLots: () => void;
  onBuyMobility: (mobilityId: PersonalMobilityId) => void;
  onSelectMobilityReady: (mobilityId: PersonalMobilityId) => void;
  onSelectBikeReady: (bikeId: BikeId) => void;
  onTransferCarGarage: (carId: string, target: GarageLocationId) => void;
  onHireCrewOnline: (
    carId: string,
    jobType: CrewJobType,
    npcId: string,
    npcName: string,
    costUsd: number,
    durationSec: number
  ) => void;
  onListCarOnline: (carId: string, priceUsd: number | undefined) => void;
  onStartConsignmentOnline: (
    carId: string,
    venueKind: 'car_dealership' | 'auto_market',
    strategy: ConsignmentStrategyId
  ) => void;
  onCancelConsignment: (carId: string) => void;
}

type BrowserTab = 'auto_portal' | 'mobility_shop' | 'my_trades';
type MarketFilter = 'all' | 'wrecked' | 'used' | 'showroom';

export const PcAutoBrowserModal: React.FC<PcAutoBrowserModalProps> = ({
  isOpen,
  credits,
  autoBusiness,
  unlockedBikes,
  selectedBikeId,
  onClose,
  onBuyMarketLot,
  onBuyShowroomCarOnline,
  onRefreshMarketLots,
  onBuyMobility,
  onSelectMobilityReady,
  onSelectBikeReady,
  onTransferCarGarage,
  onHireCrewOnline,
  onListCarOnline,
  onStartConsignmentOnline,
  onCancelConsignment,
}) => {
  const [tab, setTab] = useState<BrowserTab>('auto_portal');
  const [marketFilter, setMarketFilter] = useState<MarketFilter>('all');
  const [targetGarage, setTargetGarage] = useState<GarageLocationId>('city_garage');
  const [priceInputs, setPriceInputs] = useState<Record<string, number>>({});

  const filteredLots = useMemo(() => {
    if (marketFilter === 'showroom') return [];
    return autoBusiness.marketLots.filter((l) => {
      if (marketFilter === 'wrecked') return l.isWrecked;
      if (marketFilter === 'used') return !l.isWrecked;
      return true;
    });
  }, [autoBusiness.marketLots, marketFilter]);

  if (!isOpen) return null;

  const addressBarUrl =
    tab === 'auto_portal'
      ? 'https://autonight.ru/market?filter=' + marketFilter
      : tab === 'mobility_shop'
        ? 'https://motoskate.market/catalog'
        : 'https://mygarage.city/cabinet';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/86 p-3 sm:p-6 text-slate-100 select-none"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-6xl h-[88vh] rounded-2xl border border-cyan-400/40 bg-[#060a14] shadow-2xl overflow-hidden flex flex-col">
        {/* Browser Chrome Header */}
        <div className="bg-[#0d1424] border-b border-white/10 px-4 py-2.5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <span className="w-3 h-3 rounded-full bg-rose-500 inline-block" />
            <span className="w-3 h-3 rounded-full bg-amber-400 inline-block" />
            <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block" />
            <span className="ml-2 text-xs font-bold text-slate-300 hidden sm:inline">
              NeonBrowser v4.2 · Пентхаус №42
            </span>
          </div>

          <div className="flex-1 max-w-xl rounded-lg bg-[#050811] border border-white/10 px-3 py-1.5 text-xs font-mono text-cyan-300 truncate">
            {addressBarUrl}
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="px-3 py-1 rounded-lg bg-slate-900 border border-amber-400/30 text-xs font-bold tabular-nums text-amber-300">
              ${credits.toLocaleString('ru-RU')}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-400/40 text-xs font-bold text-rose-100 cursor-pointer"
            >
              Выйти с ПК [Esc]
            </button>
          </div>
        </div>

        {/* Website Bookmarks Tabs */}
        <nav className="bg-[#09101f] border-b border-white/10 px-4 py-2 flex items-center gap-2 overflow-x-auto">
          {(
            [
              { id: 'auto_portal', label: '🌐 АвтоНочь.ру (Битые и Б/У авто)' },
              { id: 'mobility_shop', label: '⚡ МотоСкейт Маркет (Самокаты, Скейт, Квадро, Мото)' },
              { id: 'my_trades', label: `📊 Мой Гараж и Торги (${autoBusiness.ownedCars.length})` },
            ] as const
          ).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setTab(b.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === b.id
                  ? 'bg-cyan-400 text-slate-950'
                  : 'bg-slate-900 text-slate-300 hover:bg-slate-800 border border-white/10'
              }`}
            >
              {b.label}
            </button>
          ))}
        </nav>

        {/* TAB 1: AUTONIGHT.RU */}
        {tab === 'auto_portal' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'Все объявления' },
                    { id: 'wrecked', label: 'Битые / под проект' },
                    { id: 'used', label: 'С пробегом' },
                    { id: 'showroom', label: 'Автосалон (Новые)' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setMarketFilter(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                      marketFilter === f.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-900 text-slate-300 border border-white/10 hover:bg-slate-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-slate-400">Доставка в:</span>
                <button
                  type="button"
                  onClick={() => setTargetGarage('city_garage')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                    targetGarage === 'city_garage'
                      ? 'bg-cyan-400 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-300 border border-white/10'
                  }`}
                >
                  Гараж у дома
                </button>
                <button
                  type="button"
                  onClick={() => setTargetGarage('dacha_garage')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs cursor-pointer ${
                    targetGarage === 'dacha_garage'
                      ? 'bg-emerald-400 text-slate-950 font-bold'
                      : 'bg-slate-900 text-slate-300 border border-white/10'
                  }`}
                >
                  Загородная дача
                </button>
                <button
                  type="button"
                  onClick={onRefreshMarketLots}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white cursor-pointer"
                >
                  Обновить объявления
                </button>
              </div>
            </div>

            {marketFilter !== 'showroom' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredLots.map((lot) => {
                  const estRepair = Math.round(
                    ((100 - lot.condition.bodyHealth) * 4.2 +
                      (100 - lot.condition.engineHealth) * 4.6 +
                      (100 - lot.condition.suspensionHealth) * 3.1) *
                      Math.max(0.55, lot.baseMarketValueUsd / 3200)
                  );
                  const estNetGain = Math.round(
                    lot.baseMarketValueUsd * 1.12 - lot.askingPriceUsd - estRepair
                  );
                  return (
                    <div
                      key={lot.lotId}
                      className="rounded-xl border border-white/10 bg-[#0b1325] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-bold text-white">
                              {lot.brand} {lot.modelName}
                            </div>
                            <div className="text-[11px] text-slate-400 tabular-nums">
                              {lot.year} г. · {lot.mileageKm.toLocaleString('ru-RU')} км · {lot.sellerName}
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                              lot.isWrecked
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            }`}
                          >
                            {lot.isWrecked ? 'БИТАЯ' : 'НА ХОДУ'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-300 leading-snug">{lot.defectSummary}</p>
                        <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular-nums text-center">
                          <div className="rounded bg-slate-950/75 py-1 text-slate-300">
                            Кузов {lot.condition.bodyHealth}%
                          </div>
                          <div className="rounded bg-slate-950/75 py-1 text-slate-300">
                            ДВС {lot.condition.engineHealth}%
                          </div>
                          <div className="rounded bg-slate-950/75 py-1 text-slate-300">
                            Подв. {lot.condition.suspensionHealth}%
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          Ремонт ~${estRepair} · После ремонта:{' '}
                          <span className="text-emerald-300 font-bold">
                            ~${Math.round(lot.baseMarketValueUsd * 1.12).toLocaleString('ru-RU')}
                          </span>{' '}
                          ({estNetGain >= 0 ? `+$${estNetGain}` : `$${estNetGain}`})
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-2">
                        <span className="text-base font-bold tabular-nums text-amber-300">
                          ${lot.askingPriceUsd.toLocaleString('ru-RU')}
                        </span>
                        <button
                          type="button"
                          disabled={credits < lot.askingPriceUsd}
                          onClick={() => onBuyMarketLot(lot.lotId, lot.askingPriceUsd, targetGarage)}
                          className="px-3.5 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          Заказать доставку
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {(marketFilter === 'showroom' || marketFilter === 'all') && (
              <div className="space-y-3 pt-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Официальный онлайн-шоурум Prestige Auto (Новые с завода)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {SHOWROOM_VEHICLE_CATALOG.slice(0, 8).map((item) => (
                    <div
                      key={item.index}
                      className="rounded-xl border border-white/10 bg-[#0b1325] p-3.5 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-white">
                          {item.brand} {item.modelName}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          {item.hp} л.с. · 0–100 за {item.zeroToHundredSec}с · {item.topSpeedKmh} км/ч
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold tabular-nums text-amber-300">
                          ${item.cost.toLocaleString('ru-RU')}
                        </span>
                        <button
                          type="button"
                          disabled={credits < item.cost}
                          onClick={() => onBuyShowroomCarOnline(item, targetGarage)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          Купить
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: MOBILITY & BIKES */}
        {tab === 'mobility_shop' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-6">
            <div>
              <h3 className="text-sm font-display font-bold text-white mb-3">
                Лёгкий личный транспорт для дворов, набережных и дачи
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {PERSONAL_MOBILITY_ORDER.map((mId) => {
                  const spec = PERSONAL_MOBILITY_SPECS[mId];
                  const unit = autoBusiness.ownedMobility[mId];
                  return (
                    <div
                      key={mId}
                      className="rounded-xl border border-white/10 bg-[#0b1325] p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="text-base font-bold text-white">{spec.name}</span>
                          <span className="text-xs font-bold text-cyan-300 tabular-nums">
                            {spec.maxSpeedKmh} км/ч
                          </span>
                        </div>
                        <div className="text-xs text-slate-300">{spec.tagline}</div>
                        {mId === 'skateboard' && (
                          <div className="text-[11px] text-amber-300">
                            Трюки: [Space] Олли · [Q] Кикфлип · [R] Хилфлип · [A/D] 360 Спин · [Shift] Грэб · Бордюры: Грайнды!
                          </div>
                        )}
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-white/10">
                        <span className="text-sm font-bold tabular-nums text-amber-300">
                          {unit?.owned ? 'В вашем Мотогараже' : `$${spec.priceUsd.toLocaleString('ru-RU')}`}
                        </span>
                        {unit?.owned ? (
                          <button
                            type="button"
                            onClick={() => onSelectMobilityReady(mId)}
                            className="px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            Подготовить к выезду
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={credits < spec.priceUsd}
                            onClick={() => onBuyMobility(mId)}
                            className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            Купить в гараж
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-display font-bold text-white mb-3">
                Коллекция мотоциклов в Мотогараже
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {BIKE_ORDER.map((bId) => {
                  const spec = BIKE_SPECS[bId];
                  const unlocked = unlockedBikes.includes(bId);
                  const active = selectedBikeId === bId;
                  return (
                    <div
                      key={bId}
                      className={`rounded-xl border p-3.5 flex items-center justify-between gap-2 ${
                        unlocked ? 'border-white/15 bg-[#0b1325]' : 'border-white/5 bg-slate-950/60 opacity-60'
                      }`}
                    >
                      <div>
                        <div className="text-xs font-bold text-white">{spec.name}</div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          до {spec.maxBoostSpeed} км/ч · ${(950 + Math.max(0, BIKE_ORDER.indexOf(bId)) * 480).toLocaleString('ru-RU')}
                        </div>
                      </div>
                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => onSelectBikeReady(bId)}
                          className="px-3 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
                        >
                          {active ? 'Основной' : 'Выбрать'}
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-500">В мотосалоне</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: MY GARAGE, CREW & ONLINE SALES */}
        {tab === 'my_trades' && (
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-xl border border-white/10 bg-[#0b1325] p-3.5">
                <div className="text-xs text-slate-400">Всего авто в собственности</div>
                <div className="text-xl font-bold tabular-nums text-white mt-0.5">
                  {autoBusiness.ownedCars.length}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0b1325] p-3.5">
                <div className="text-xs text-slate-400">Продано автомобилей</div>
                <div className="text-xl font-bold tabular-nums text-cyan-300 mt-0.5">
                  {autoBusiness.totalFlippedCarsCount}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#0b1325] p-3.5">
                <div className="text-xs text-slate-400">Чистая прибыль перепродаж</div>
                <div className="text-xl font-bold tabular-nums text-emerald-300 mt-0.5">
                  ${autoBusiness.totalFlipProfitUsd.toLocaleString('ru-RU')}
                </div>
              </div>
            </div>

            {autoBusiness.crewJobs.length > 0 && (
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-4 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                  Активные задачи мастеров ({autoBusiness.crewJobs.length})
                </div>
                {autoBusiness.crewJobs.map((job) => {
                  const secLeft = Math.max(0, Math.ceil((job.completesAtTs - Date.now()) / 1000));
                  return (
                    <div key={job.id} className="flex items-center justify-between text-xs text-white">
                      <span>
                        {job.npcName}: {job.vehicleLabel} ({job.jobType})
                      </span>
                      <span className="tabular-nums text-amber-300 font-bold">~{secLeft} сек</span>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="space-y-3">
              {autoBusiness.ownedCars.map((car) => {
                const val = evaluateCarMarketValuation(car);
                const inputPrice = priceInputs[car.id] ?? car.onlineListingPriceUsd ?? val.fairMarketUsd;
                const onConsign = car.location === 'on_consignment';
                const inService = car.location === 'crew_in_service';
                return (
                  <div
                    key={car.id}
                    className="rounded-xl border border-white/10 bg-[#0b1325] p-4 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-bold text-white">
                          {car.brand} {car.modelName}{' '}
                          <span className="text-xs font-normal text-slate-400">
                            (
                            {car.location === 'city_garage'
                              ? 'Гараж у дома'
                              : car.location === 'dacha_garage'
                                ? 'Дача на окраине'
                                : car.location === 'on_consignment'
                                  ? `На комиссии: ${car.consignmentOrder?.venueName}`
                                  : 'В работе у мастера'}
                            )
                          </span>
                        </div>
                        <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                          Кузов {car.condition.bodyHealth}% · ДВС {car.condition.engineHealth}% · Подв.{' '}
                          {car.condition.suspensionHealth}% · Чистота {car.condition.cleanliness}% · Оценка:{' '}
                          <strong className="text-emerald-300">${val.fairMarketUsd.toLocaleString('ru-RU')}</strong>
                        </div>
                      </div>

                      {onConsign ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-amber-300">
                            Ищем покупателя (${car.consignmentOrder?.listedPriceUsd.toLocaleString('ru-RU')})
                          </span>
                          <button
                            type="button"
                            onClick={() => onCancelConsignment(car.id)}
                            className="px-3 py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-xs font-semibold text-rose-200 cursor-pointer"
                          >
                            Отозвать
                          </button>
                        </div>
                      ) : inService ? (
                        <span className="text-xs font-semibold text-cyan-300">Обслуживается командой...</span>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              onTransferCarGarage(
                                car.id,
                                car.location === 'dacha_garage' ? 'city_garage' : 'dacha_garage'
                              )
                            }
                            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white cursor-pointer"
                          >
                            ↔ {car.location === 'dacha_garage' ? 'В город' : 'На дачу'}
                          </button>
                          {val.isDamaged && (
                            <button
                              type="button"
                              disabled={credits < Math.max(50, val.estimatedFullRepairCostUsd)}
                              onClick={() =>
                                onHireCrewOnline(
                                  car.id,
                                  'full_restore',
                                  'crew_artem_gromov',
                                  'Артём «Ключ» Громов',
                                  Math.max(50, val.estimatedFullRepairCostUsd),
                                  16
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 disabled:opacity-40 text-slate-950 text-xs font-bold tabular-nums cursor-pointer"
                            >
                              Починить мастером (${Math.max(50, val.estimatedFullRepairCostUsd)})
                            </button>
                          )}
                          {val.isDirty && (
                            <button
                              type="button"
                              disabled={credits < Math.max(25, val.washCostUsd)}
                              onClick={() =>
                                onHireCrewOnline(
                                  car.id,
                                  'wash_detail',
                                  'crew_ruslan_karimov',
                                  'Руслан «Пена» Каримов',
                                  Math.max(25, val.washCostUsd),
                                  8
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 text-xs font-bold tabular-nums cursor-pointer"
                            >
                              Помыть (${Math.max(25, val.washCostUsd)})
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {!onConsign && !inService && (
                      <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-2 text-xs">
                        <input
                          type="number"
                          step={50}
                          value={inputPrice}
                          onChange={(e) =>
                            setPriceInputs((prev) => ({
                              ...prev,
                              [car.id]: Math.max(300, Number(e.target.value) || 0),
                            }))
                          }
                          className="w-28 rounded-lg bg-slate-950 border border-white/15 px-2.5 py-1.5 text-xs tabular-nums text-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onListCarOnline(
                              car.id,
                              car.onlineListingPriceUsd ? undefined : inputPrice
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                            car.onlineListingPriceUsd
                              ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                              : 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                          }`}
                        >
                          {car.onlineListingPriceUsd
                            ? `Снять объявление ($${car.onlineListingPriceUsd})`
                            : 'Выставить в интернет'}
                        </button>

                        <button
                          type="button"
                          onClick={() => onStartConsignmentOnline(car.id, 'auto_market', 'market')}
                          className="ml-auto px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold cursor-pointer tabular-nums"
                        >
                          На комиссию в Авторынок (~$
                          {getConsignmentOfferParameters(val.fairMarketUsd, 'market').listedPriceUsd.toLocaleString('ru-RU')}
                          )
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
