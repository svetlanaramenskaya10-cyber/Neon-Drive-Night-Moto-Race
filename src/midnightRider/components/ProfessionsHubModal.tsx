import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Bus,
  CarTaxiFront,
  CheckCircle2,
  Compass,
  Flag,
  History,
  Lock,
  MapPin,
  Pizza,
  Play,
  RotateCcw,
  Shuffle,
  Sparkles,
  Star,
  Timer,
  TrendingUp,
  Trophy,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  BUSINESS_CATALOG,
  computeProfessionLevelFromXp,
  getDriverReputationTierLabel,
  getProfessionById,
  PROFESSION_CATEGORIES,
  PROFESSION_REGISTRY,
  SKILL_CATALOG,
  VEHICLE_CATALOG,
} from '../game/professions/registry';
import {
  generateRandomProfessionJob,
  getAvailableJobsForProfession,
  PROFESSION_TEMPLATE_CONFIGS,
} from '../game/professions/jobEngine';
import type {
  CompletedMissionHistoryItem,
  Job,
  Profession,
  ProfessionCategory,
  ProfessionId,
  SaveData,
  TaxiOrderOffer,
} from '../game/professions/types';
import type { PizzaOrderOffer, PizzaProfessionState } from '../game/pizzaDelivery';
import type { WeatherPreset } from '../game/types';
import { formatUsd } from '../game/economy';
import {
  getRaceDifficultyProfile,
  MIDNIGHT_GP_STAGES,
  NightMotoRaceProgress,
  RACE_DIFFICULTIES,
  RaceDifficulty,
  RaceStageId,
} from '../game/race/nightMotoRaceTracks';

interface ProfessionsHubModalProps {
  isOpen: boolean;
  initialProfessionId?: ProfessionId;
  careerState: SaveData;
  pizzaState: PizzaProfessionState;
  pizzaOffers: PizzaOrderOffer[];
  taxiOffers?: TaxiOrderOffer[];
  raceProgress?: NightMotoRaceProgress;
  raceDifficulty?: RaceDifficulty;
  playerCredits: number;
  playerWorldX: number;
  playerWorldZ: number;
  weatherPreset: WeatherPreset;
  isAtBusStop: boolean;
  nearestStopName: string;
  onClose: () => void;
  onSelectProfession: (id: ProfessionId) => void;
  onAcceptPizzaOffer: (offerId: string) => void;
  onStartMarshrutkaRoute: (routeId: string) => void;
  onAcceptTaxiOffer: (offerId: string, job?: Job) => void;
  onOpenTaxiDispatch?: () => void;
  onOpenMidnightGp?: () => void;
  onChangeRaceDifficulty?: (difficulty: RaceDifficulty) => void;
  onStartRaceStage?: (stageId: RaceStageId, difficulty?: RaceDifficulty) => void;
  onStartRandomJob: (job: Job) => void;
  onReplayHistoryItem: (item: CompletedMissionHistoryItem) => void;
  onCancelActiveMission: () => void;
  onUpgradeSkill: (skillId: string) => void;
  onNavigateToStart: (professionId: ProfessionId) => void;
}

export const ProfessionsHubModal: React.FC<ProfessionsHubModalProps> = ({
  isOpen,
  initialProfessionId,
  careerState,
  pizzaState,
  pizzaOffers,
  taxiOffers,
  raceProgress,
  raceDifficulty = 'easy',
  playerCredits,
  playerWorldX,
  playerWorldZ,
  weatherPreset,
  isAtBusStop,
  nearestStopName,
  onClose,
  onSelectProfession,
  onAcceptPizzaOffer,
  onStartMarshrutkaRoute,
  onAcceptTaxiOffer,
  onOpenTaxiDispatch,
  onOpenMidnightGp,
  onChangeRaceDifficulty,
  onStartRaceStage,
  onStartRandomJob,
  onReplayHistoryItem,
  onCancelActiveMission,
  onUpgradeSkill,
  onNavigateToStart,
}) => {
  const [category, setCategory] = useState<ProfessionCategory | 'all'>('all');
  const [rightTab, setRightTab] = useState<'jobs' | 'history'>('jobs');
  const [selectedProfId, setSelectedProfId] = useState<ProfessionId>(
    initialProfessionId || careerState.activeProfessionId || 'pizza_courier'
  );
  const [randomSeed, setRandomSeed] = useState(1);

  const selectedProf: Profession = useMemo(
    () => getProfessionById(selectedProfId),
    [selectedProfId]
  );

  const isPlayableProf = (p: Profession): boolean =>
    p.status === 'active' || Boolean(PROFESSION_TEMPLATE_CONFIGS[p.id]);

  const playableCount = useMemo(
    () => PROFESSION_REGISTRY.filter((p) => isPlayableProf(p)).length,
    []
  );
  const plannedCount = PROFESSION_REGISTRY.length - playableCount;

  const filteredProfessions = useMemo(() => {
    const base =
      category === 'all'
        ? PROFESSION_REGISTRY
        : PROFESSION_REGISTRY.filter((p) => p.category === category);
    return [...base].sort((a, b) => {
      const pa = isPlayableProf(a);
      const pb = isPlayableProf(b);
      if (pa !== pb) return pa ? -1 : 1;
      return a.minCityReputation - b.minCityReputation;
    });
  }, [category]);

  const profJobs = useMemo<Job[]>(
    () =>
      getAvailableJobsForProfession(selectedProf.id, {
        playerWorldX,
        playerWorldZ,
        pizzaOffers,
        taxiOffers,
        careerState,
        pizzaState,
        weather: weatherPreset,
        seedOffset: randomSeed,
      }),
    [
      selectedProf.id,
      pizzaOffers,
      taxiOffers,
      careerState,
      playerWorldX,
      playerWorldZ,
      pizzaState,
      weatherPreset,
      randomSeed,
    ]
  );

  const randomJob = useMemo<Job | null>(
    () =>
      generateRandomProfessionJob(
        selectedProf.id,
        playerWorldX,
        playerWorldZ,
        pizzaState,
        weatherPreset,
        randomSeed
      ),
    [selectedProf.id, playerWorldX, playerWorldZ, pizzaState, weatherPreset, randomSeed]
  );

  if (!isOpen) return null;

  const profProg = careerState.progressByProfession[selectedProf.id];
  const profRep = careerState.reputation.byProfession[selectedProf.id] ?? 0;
  const profSkills = SKILL_CATALOG.filter((s) => s.professionId === selectedProf.id);
  const profBusinesses = BUSINESS_CATALOG.filter((b) => b.professionId === selectedProf.id);
  const primaryVehicle = VEHICLE_CATALOG[selectedProf.vehicleIds[0] || 'player_superbike'];
  const activeMission = careerState.activeMission;
  const activeTransitShift = careerState.activeTransitShift;
  const activeTaxiOrder = careerState.activeTaxiOrder;
  const hasAnyActiveJob = Boolean(
    activeMission || activeTransitShift || activeTaxiOrder || pizzaState.activeOrder
  );

  const handleChooseProf = (id: ProfessionId) => {
    setSelectedProfId(id);
    onSelectProfession(id);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-5">
      <div className="w-full max-w-6xl max-h-[90vh] flex flex-col rounded-2xl bg-[#070a15] border border-cyan-400/35 text-slate-100 shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3.5 bg-[#0b1022] border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center shrink-0">
              <Briefcase className="w-5 h-5 text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-display font-bold tracking-wide text-white truncate">
                Городские профессии и карьера
              </h2>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1 text-slate-200">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{careerState.ownerDisplayName}</span>
                  <span className="text-slate-500">
                    ({careerState.isAuthenticated ? 'Профиль синхронизирован' : 'Локальный режим'})
                  </span>
                </span>
                <span className="font-mono-num tabular-nums text-amber-300 font-semibold">
                  Баланс: {formatUsd(playerCredits)}
                </span>
                <span className="font-mono-num tabular-nums text-cyan-300 font-semibold">
                  Репутация в городе: {careerState.reputation.cityReputation}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 inline-flex items-center justify-center gap-1.5 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
            <span>Закрыть</span>
          </button>
        </div>

        {/* Flagship Main Quest Banner: Midnight GP Night Moto Race */}
        {onOpenMidnightGp && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-3 bg-[#120d26] border-b border-purple-400/35">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-purple-500/20 border border-purple-400/50 flex items-center justify-center shrink-0">
                <Trophy className="w-4 h-4 text-purple-300" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs font-display font-bold text-white">
                  <span>Главный квест: Ночная мотогонка «Midnight GP»</span>
                  {raceProgress && (
                    <span className="text-[11px] font-mono-num tabular-nums text-purple-200">
                      ({raceProgress.unlockedStageNumber}/5 эт. · Побед: {raceProgress.totalWins})
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-300 truncate">
                  5 ночных трасс с поворотами, 6 цветных соперников, старт с девушками и призы до $2 800
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenMidnightGp}
              className="px-4 py-2 rounded-lg bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Открыть кубок / Выбор этапа</span>
            </button>
          </div>
        )}

        {/* Category Filter Strip */}
        <div className="flex items-center gap-1.5 px-4 sm:px-6 py-2.5 bg-[#090d1b] border-b border-white/10 overflow-x-auto">
          {PROFESSION_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors border ${
                  active
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Active Task Banner (if running) */}
        {hasAnyActiveJob && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5 bg-amber-500/10 border-b border-amber-400/25 text-xs">
            <div className="flex items-center gap-2 text-amber-200 min-w-0">
              <Timer className="w-4 h-4 shrink-0 text-amber-300" />
              <span className="font-semibold truncate">
                Активное задание:{' '}
                {activeTransitShift
                  ? `Маршрут ${activeTransitShift.routeNumber} (${activeTransitShift.routeTitle})`
                  : activeTaxiOrder
                    ? `Такси (${activeTaxiOrder.tierLabel}): ${activeTaxiOrder.pickupLabel} → ${activeTaxiOrder.dropoffLabel}`
                    : pizzaState.activeOrder
                      ? `${pizzaState.activeOrder.pizzaTitle} (${pizzaState.activeOrder.clientName})`
                      : activeMission?.title}
              </span>
            </div>
            <button
              type="button"
              onClick={onCancelActiveMission}
              className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-semibold whitespace-nowrap cursor-pointer"
            >
              Отказаться
            </button>
          </div>
        )}

        {/* Two-column Body: 32 Professions Catalog + Selected Profession & Jobs */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* Left: 32 Professions Directory */}
          <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-white/10 overflow-y-auto p-3 sm:p-4 space-y-2 bg-[#060913]">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400 px-1 pb-1">
              <span>Профессии города ({filteredProfessions.length})</span>
              <span>Доступно: {playableCount} · В плане: {plannedCount}</span>
            </div>

            {filteredProfessions.map((prof) => {
              const isSelected = prof.id === selectedProf.id;
              const isActiveRole = isPlayableProf(prof);
              const prog = careerState.progressByProfession[prof.id];
              const rep = careerState.reputation.byProfession[prof.id] ?? 0;

              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => handleChooseProf(prof.id)}
                  className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#121a35] border-cyan-400/70 shadow-md'
                      : isActiveRole
                        ? 'bg-[#0d1326] border-white/12 hover:border-white/30'
                        : 'bg-[#090d1b] border-white/8 hover:border-white/20 opacity-85'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: prof.accentHex }}
                      />
                      <span className="font-semibold text-sm text-white truncate">
                        {prof.title}
                      </span>
                    </div>
                    {isActiveRole ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300 shrink-0 whitespace-nowrap">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Доступно
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 shrink-0 whitespace-nowrap">
                        <Lock className="w-3 h-3" />
                        Скоро
                      </span>
                    )}
                  </div>

                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-400 font-mono-num tabular-nums">
                    <span className="truncate text-slate-300">{prof.categoryLabel}</span>
                    <span>
                      Ур.{prog.level} · Реп. {rep} · ~{formatUsd(prof.baseHourlyEstimate)}/ч
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right: Profession Details, Skills, Businesses & Jobs */}
          <div className="lg:col-span-7 overflow-y-auto p-4 sm:p-6 space-y-5 bg-[#080c1a]">
            {/* Profession Header Card */}
            <div
              className="rounded-xl p-4 bg-[#0d1429] border space-y-3"
              style={{ borderColor: `${selectedProf.accentHex}55` }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {selectedProf.id === 'pizza_courier' ? (
                      <Pizza className="w-5 h-5" style={{ color: selectedProf.accentHex }} />
                    ) : selectedProf.id === 'taxi_driver' ? (
                      <CarTaxiFront className="w-5 h-5" style={{ color: selectedProf.accentHex }} />
                    ) : selectedProf.id === 'racer' ? (
                      <Flag className="w-5 h-5" style={{ color: selectedProf.accentHex }} />
                    ) : selectedProf.category === 'transit' ? (
                      <Bus className="w-5 h-5" style={{ color: selectedProf.accentHex }} />
                    ) : (
                      <Briefcase className="w-5 h-5" style={{ color: selectedProf.accentHex }} />
                    )}
                    <h3 className="text-lg font-display font-bold text-white">
                      {selectedProf.title}
                    </h3>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {selectedProf.description}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateToStart(selectedProf.id)}
                  className="min-h-[40px] px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Compass className="w-4 h-4" />
                  <span>Точка старта на GPS</span>
                </button>
              </div>

              {/* 4 Core KPI Boxes */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 font-mono-num tabular-nums">
                <div className="p-2.5 rounded-lg bg-black/30 border border-white/8">
                  <div className="text-[10px] text-slate-400 uppercase">Опыт профессии</div>
                  <div className="text-sm font-bold text-cyan-300 mt-0.5">
                    Ур.{computeProfessionLevelFromXp(profProg.xp)} · {profProg.xp} XP
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-black/30 border border-white/8">
                  <div className="text-[10px] text-slate-400 uppercase">Репутация</div>
                  <div className="text-sm font-bold text-amber-300 mt-0.5">
                    {profRep}
                    {(selectedProf.id === 'marshrutka_driver' || selectedProf.id === 'taxi_driver') && (
                      <span className="block text-[10px] font-sans font-normal text-amber-200/80">
                        {getDriverReputationTierLabel(profRep)}
                      </span>
                    )}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-black/30 border border-white/8">
                  <div className="text-[10px] text-slate-400 uppercase">Выполнено</div>
                  <div className="text-sm font-bold text-emerald-300 mt-0.5">
                    {profProg.completedJobs} зак.
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-black/30 border border-white/8">
                  <div className="text-[10px] text-slate-400 uppercase">Заработано</div>
                  <div className="text-sm font-bold text-white mt-0.5">
                    {formatUsd(profProg.totalMoneyEarned)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 pt-1 border-t border-white/8">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Старт: {selectedProf.startLocationLabel}</span>
                </span>
                <span className="text-slate-400">
                  Транспорт: <strong className="text-slate-200">{primaryVehicle?.title || 'Городской'}</strong>
                </span>
              </div>
            </div>

            {/* Right Pane Sub-Navigation: Jobs vs History & Replay */}
            <div className="flex items-center gap-2 border-b border-white/10 pb-2.5">
              <button
                type="button"
                onClick={() => setRightTab('jobs')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  rightTab === 'jobs'
                    ? 'bg-cyan-500/20 border border-cyan-400 text-cyan-200'
                    : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Задания и маршруты</span>
              </button>
              <button
                type="button"
                onClick={() => setRightTab('history')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  rightTab === 'history'
                    ? 'bg-amber-400/20 border border-amber-400 text-amber-200'
                    : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'
                }`}
              >
                <History className="w-3.5 h-3.5" />
                <span>История и повтор ({careerState.history.length})</span>
              </button>
            </div>

            {rightTab === 'history' ? (
              <div className="space-y-2.5">
                {careerState.history.length === 0 ? (
                  <div className="p-4 rounded-xl bg-[#0c1224] border border-white/10 text-xs text-slate-400">
                    История пока пуста. Выполните или примите первое задание профессии — здесь появится журнал результатов с кнопкой «Повторить».
                  </div>
                ) : (
                  careerState.history.map((item) => {
                    const profMeta = getProfessionById(item.professionId);
                    const statusLabel =
                      item.status === 'completed'
                        ? 'Задание выполнено'
                        : item.status === 'failed'
                          ? 'Задание провалено'
                          : 'Отменено';
                    const statusColor =
                      item.status === 'completed'
                        ? 'text-emerald-300'
                        : item.status === 'failed'
                          ? 'text-rose-300'
                          : 'text-slate-400';

                    return (
                      <div
                        key={item.missionId}
                        className="p-3.5 rounded-xl bg-[#0c1224] border border-white/12 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            {item.status === 'completed' ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <XCircle
                                className={`w-3.5 h-3.5 shrink-0 ${
                                  item.status === 'failed' ? 'text-rose-400' : 'text-slate-400'
                                }`}
                              />
                            )}
                            <span className={`font-bold ${statusColor}`}>{statusLabel}</span>
                            <span className="text-slate-500">·</span>
                            <span className="font-semibold" style={{ color: profMeta.accentHex }}>
                              {profMeta.shortTitle}
                            </span>
                          </div>
                          <div className="text-sm font-bold text-white truncate">{item.title}</div>
                          {item.failReason && (
                            <div className="text-[11px] text-rose-300 truncate">{item.failReason}</div>
                          )}
                          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num tabular-nums text-slate-300">
                            <span className="text-amber-300">
                              Награда: +{formatUsd(item.moneyCredits)}
                            </span>
                            <span className="text-cyan-300">
                              Опыт профессии: +{item.professionXp} XP
                            </span>
                            <span
                              className={
                                item.reputationDelta >= 0 ? 'text-emerald-300' : 'text-rose-400'
                              }
                            >
                              Репутация:{' '}
                              {item.reputationDelta >= 0
                                ? `+${item.reputationDelta}`
                                : item.reputationDelta}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={hasAnyActiveJob}
                          onClick={() => onReplayHistoryItem(item)}
                          className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Повторить</span>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            ) : selectedProf.id === 'racer' ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-display font-bold text-white flex items-center gap-2">
                    <Flag className="w-4 h-4 text-purple-300" />
                    <span>Этапы кубка Midnight GP (5 трасс · 6 соперников)</span>
                  </h4>
                  {onOpenMidnightGp && (
                    <button
                      type="button"
                      onClick={onOpenMidnightGp}
                      className="px-3 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/35 border border-purple-400/45 text-xs font-semibold text-purple-200 cursor-pointer"
                    >
                      Подробный брифинг кубка
                    </button>
                  )}
                </div>

                <div className="p-3 rounded-xl bg-[#0c1224] border border-white/10 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-300">
                      Сложность соперников
                    </span>
                    <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#080d1d] border border-white/10">
                      {RACE_DIFFICULTIES.map((prof) => {
                        const active = prof.id === raceDifficulty;
                        return (
                          <button
                            key={prof.id}
                            type="button"
                            onClick={() => onChangeRaceDifficulty?.(prof.id)}
                            className={`min-h-[32px] px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                              active
                                ? 'bg-purple-500 text-white'
                                : 'text-slate-300 hover:text-white hover:bg-white/8'
                            }`}
                          >
                            {prof.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {getRaceDifficultyProfile(raceDifficulty).shortDesc}
                  </div>
                </div>

                <div className="space-y-2.5">
                  {MIDNIGHT_GP_STAGES.map((st) => {
                    const unlocked = !raceProgress || st.stageNumber <= raceProgress.unlockedStageNumber;
                    const rec = raceProgress?.stages[st.id];
                    const activeDiff = getRaceDifficultyProfile(raceDifficulty);
                    return (
                      <div
                        key={st.id}
                        className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                          unlocked
                            ? 'bg-[#0c1224] border-white/15'
                            : 'bg-[#090d1a] border-white/8 opacity-65'
                        }`}
                      >
                        <div className="min-w-0 space-y-1 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span
                              className="px-2 py-0.5 rounded font-mono-num font-bold text-slate-950"
                              style={{ backgroundColor: unlocked ? st.accentHex : '#475569' }}
                            >
                              Этап {st.stageNumber}
                            </span>
                            <span className="font-bold text-white">{st.title}</span>
                            <span className="text-slate-400 font-mono-num tabular-nums">
                              · {st.trajectoryTag} · ~{Math.round(st.rivalTargetSpeedKmh * activeDiff.speedScale)} км/ч
                            </span>
                          </div>
                          <div className="text-xs text-slate-300">{st.subtitle}</div>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono-num tabular-nums text-slate-400">
                            <span className="text-amber-300 font-semibold">
                              1 место: {formatUsd(st.prizesUsd[0])}
                            </span>
                            <span>Круги: {st.laps} ({st.approxLapKm} км/кр)</span>
                            {rec?.bestPlace && (
                              <span className="text-emerald-300">
                                Рекорд: {rec.bestPlace} место
                              </span>
                            )}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={!unlocked || hasAnyActiveJob}
                          onClick={() => onStartRaceStage?.(st.id, raceDifficulty)}
                          className="min-h-[38px] px-4 py-1.5 rounded-lg bg-purple-500 hover:bg-purple-400 disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold text-xs inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          {unlocked ? <Play className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                          <span>{unlocked ? 'Выйти на старт' : 'Подиум пред.'}</span>
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : isPlayableProf(selectedProf) ? (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-display font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span>
                      {selectedProf.id === 'marshrutka_driver'
                        ? 'Доступные маршруты общественного транспорта'
                        : 'Доступные задания профессии'}
                    </span>
                  </h4>

                  <button
                    type="button"
                    onClick={() => setRandomSeed((s) => s + 1)}
                    className="px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5 text-cyan-300" />
                    <span>Случайный маршрут</span>
                  </button>
                </div>

                {selectedProf.id === 'marshrutka_driver' && (
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {isAtBusStop
                        ? `Вы у остановки «${nearestStopName}» — можно сразу пересесть в 3D-маршрутку.`
                        : `Можно принять маршрут прямо отсюда или подъехать к «${nearestStopName}» и нажать [E].`}
                    </span>
                  </div>
                )}

                {selectedProf.id === 'taxi_driver' && (
                  <div className="p-3 rounded-xl bg-yellow-500/10 border border-yellow-400/30 text-xs text-yellow-100 flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Откройте диспетчерскую такси или примите заказ прямо здесь — мотоцикл останется припаркованным.
                    </span>
                    {onOpenTaxiDispatch && (
                      <button
                        type="button"
                        onClick={onOpenTaxiDispatch}
                        className="px-3 py-1.5 rounded-lg bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs whitespace-nowrap cursor-pointer"
                      >
                        Диспетчерская такси
                      </button>
                    )}
                  </div>
                )}

                {randomJob && (
                  <div className="p-3.5 rounded-xl bg-[#0e1730] border border-cyan-400/40 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-cyan-300 font-semibold">
                          Сгенерированный маршрут
                        </div>
                        <div className="text-sm font-bold text-white">{randomJob.title}</div>
                      </div>
                      <button
                        type="button"
                        disabled={hasAnyActiveJob}
                        onClick={() => {
                          if (selectedProf.id === 'marshrutka_driver' && randomJob.transitRouteId) {
                            onStartMarshrutkaRoute(randomJob.transitRouteId);
                          } else if (selectedProf.id === 'taxi_driver') {
                            onAcceptTaxiOffer(randomJob.sourceOrderId || '', randomJob);
                          } else {
                            onStartRandomJob(randomJob);
                          }
                        }}
                        className="min-h-[40px] px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-bold text-xs whitespace-nowrap cursor-pointer transition-colors"
                      >
                        Начать задание
                      </button>
                    </div>
                    <p className="text-xs text-slate-300">{randomJob.description}</p>
                    <div className="flex flex-wrap items-center gap-4 text-xs font-mono-num tabular-nums">
                      <span className="text-amber-300 font-semibold">
                        Награда: +{formatUsd(randomJob.reward.moneyCredits)}
                      </span>
                      <span className="text-cyan-300">
                        Опыт профессии: +{randomJob.reward.professionXp} XP
                      </span>
                      <span className="text-emerald-300">
                        Репутация: +{randomJob.reward.reputationDelta}
                      </span>
                    </div>
                  </div>
                )}

                <div className="space-y-2.5">
                  {profJobs.map((job) => (
                    <div
                      key={job.id}
                      className="p-3.5 rounded-xl bg-[#0c1224] border border-white/12 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="text-sm font-bold text-white">{job.title}</div>
                          <div className="text-xs text-slate-300">{job.description}</div>
                          <div className="text-[11px] text-slate-400">
                            Заказчик: <span className="text-slate-200">{job.customerNpc.name}</span> ·{' '}
                            {job.startLocation.label} → {job.destinationLocation.label}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={hasAnyActiveJob}
                          onClick={() => {
                            if (job.professionId === 'pizza_courier' && job.sourceOrderId) {
                              onAcceptPizzaOffer(job.sourceOrderId);
                            } else if (job.professionId === 'marshrutka_driver' && job.transitRouteId) {
                              onStartMarshrutkaRoute(job.transitRouteId);
                            } else if (job.professionId === 'taxi_driver') {
                              onAcceptTaxiOffer(job.sourceOrderId || '', job);
                            } else {
                              onStartRandomJob(job);
                            }
                          }}
                          className="min-h-[40px] px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-45 disabled:cursor-not-allowed text-slate-950 font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                        >
                          Принять заказ
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300 bg-black/25 rounded-lg p-2.5 border border-white/6">
                        <div>
                          <div className="text-emerald-300 font-semibold mb-0.5">Условия успеха:</div>
                          <ul className="space-y-0.5 list-disc list-inside text-slate-300">
                            {job.conditions.successCriteria.map((c, idx) => (
                              <li key={idx}>{c}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <div className="text-rose-300 font-semibold mb-0.5">Условия провала:</div>
                          <ul className="space-y-0.5 list-disc list-inside text-slate-400">
                            {job.conditions.failCriteria.map((c, idx) => (
                              <li key={idx}>{c}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono-num tabular-nums pt-1">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-amber-300 font-bold">
                            Награда: +{formatUsd(job.reward.moneyCredits)}
                          </span>
                          <span className="text-cyan-300">
                            Опыт профессии: +{job.reward.professionXp} XP
                          </span>
                          <span className="text-emerald-300">
                            Репутация: +{job.reward.reputationDelta}
                          </span>
                        </div>
                        <span className="text-slate-400">Таймер: {job.timerSec} сек</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-[#0c1224] border border-white/12 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-white">
                    Модуль профессии подключён к реестру
                  </span>
                  <span className="text-xs font-mono-num text-amber-300">
                    Требуется репутация: {selectedProf.minCityReputation}
                  </span>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Архитектура профессий уже хранит транспорт, точку старта ({selectedProf.startLocationLabel}), опыт, репутацию и сохранения для роли «{selectedProf.title}». Интерактивные смены подключаются через единую конфигурацию.
                </p>
              </div>
            )}

            {/* Skills & Businesses */}
            {(profSkills.length > 0 || profBusinesses.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {profSkills.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#0c1224] border border-white/10 space-y-2.5">
                    <div className="text-xs font-display font-bold uppercase tracking-wide text-cyan-300 flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Навыки профессии</span>
                    </div>
                    {profSkills.map((sk) => {
                      const lvl = careerState.skillLevels[sk.id] || 0;
                      const isMax = lvl >= sk.maxLevel;
                      const xpCost = sk.xpCostPerLevel * (lvl + 1);
                      const creditCost = xpCost;
                      return (
                        <div
                          key={sk.id}
                          className="p-2.5 rounded-lg bg-black/30 border border-white/8 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-white">{sk.title}</span>
                            <span className="font-mono-num text-cyan-300">
                              Ур. {lvl}/{sk.maxLevel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">{sk.description}</p>
                          {!isMax ? (
                            <button
                              type="button"
                              onClick={() => onUpgradeSkill(sk.id)}
                              className="w-full py-1.5 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-200 text-[11px] font-semibold cursor-pointer"
                            >
                              Улучшить ({xpCost} XP или {formatUsd(creditCost)})
                            </button>
                          ) : (
                            <div className="text-[11px] text-emerald-300 font-semibold">
                              Максимальный уровень
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {profBusinesses.length > 0 && (
                  <div className="p-3.5 rounded-xl bg-[#0c1224] border border-white/10 space-y-2.5">
                    <div className="text-xs font-display font-bold uppercase tracking-wide text-amber-300 flex items-center gap-1.5">
                      <Star className="w-3.5 h-3.5" />
                      <span>Бизнес и филиалы</span>
                    </div>
                    {profBusinesses.map((biz) => {
                      const state = careerState.businesses[biz.id];
                      return (
                        <div
                          key={biz.id}
                          className="p-2.5 rounded-lg bg-black/30 border border-white/8 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-white">{biz.title}</span>
                            <span className="font-mono-num text-[11px] text-amber-300">
                              {state?.unlocked ? `Ур. ${state.level}` : `Ур. проф. ${biz.requiredProfessionLevel}+`}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400">{biz.description}</p>
                          <div className="text-[11px] font-mono-num text-slate-300">
                            Район: {biz.districtLabel} · +{formatUsd(biz.passiveIncomePerMin)}/мин
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
