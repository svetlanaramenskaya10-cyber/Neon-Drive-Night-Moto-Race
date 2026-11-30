import React, { useEffect, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Play,
  Pause,
  Trophy,
  Compass,
  Zap,
  Shield,
  Wrench,
  Film,
  RotateCcw,
  Camera,
  Sun,
  Moon,
  Lock,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Coins,
  Music,
  Award,
  Radio,
  CloudRain,
  Bell,
  LogOut,
  Magnet,
  Save,
  RefreshCw,
  Trash2,
  UserCheck,
  FolderOpen,
  Plus,
  User,
  LogIn,
} from 'lucide-react';
import {
  saveManager,
  SaveMetadataSummary,
  GameplayCheckpoint,
  NamedSaveSlot,
  UserProfile,
} from './save/save-manager';
import { portalBridge } from './save/portal-bridge';
import { CloudSyncStatusBadge } from './components/CloudSyncStatusBadge';
import {
  BODY_COLORS,
  BODY_PART_OPTIONS,
  CAR_CATALOG,
  CarChassisId,
  CarSpec,
  CarVisualTuning,
  computeCarPhysics,
  FOREIGN_SHOWROOM_IDS,
  getDefaultSave,
  getDefaultVisualTuning,
  getStageSpec,
  getUpgradeCost,
  getUpgradeTierInfo,
  loadSaveData,
  MAX_UPGRADE_LEVEL,
  NEON_COLORS,
  PlayerSaveData,
  saveGameData,
  STAGE_PROGRESSION,
  TrackBiomeId,
  UpgradeKey,
  VISUAL_PART_COST,
  WINDOW_TINTS,
} from './game/core';
import { Language, t } from './game/i18n';
import { sdk } from './game/sdk';
import { sound } from './game/sound';
import {
  CameraMode,
  GameMode,
  HudTelemetry,
  SessionSummaryData,
  SpeedMode,
  ThreeViewport,
  TouchInputState,
} from './game/ThreeViewport';
import {
  ProgressiveLoadStatus,
  subscribeProgressiveLoader,
} from './game/loader/progressiveLoader';

const SENNA_HYPERCAR_IDS: CarChassisId[] = [
  'ferrari_458_glb',
  'mclaren_senna',
  'cyber_2099',
  'mclaren_p1',
  'mclaren_720s',
  'lambo_huracan',
  'koenigsegg_jesko',
  'pagani_huayra',
  'aston_valkyrie',
];

export default function App({
  onLaunchNightMoto,
  onBackToLauncher,
}: {
  onLaunchNightMoto?: () => void;
  onBackToLauncher?: () => void;
} = {}) {
  const [lang, setLang] = useState<Language>('ru');
  const [save, setSave] = useState<PlayerSaveData>(() =>
    saveManager.toPlayerSaveData(saveManager.loadGame())
  );
  const [viewportReady, setViewportReady] = useState<boolean>(false);
  const [showLaunchProfileModal, setShowLaunchProfileModal] = useState<boolean>(false);
  const [showResetConfirmModal, setShowResetConfirmModal] = useState<boolean>(false);
  const [showProfileStatsModal, setShowProfileStatsModal] = useState<boolean>(false);
  const [showSaveWithNameModal, setShowSaveWithNameModal] = useState<boolean>(false);
  const [showSavesManagerModal, setShowSavesManagerModal] = useState<boolean>(false);
  const [showGoogleLoginModal, setShowGoogleLoginModal] = useState<boolean>(false);
  const [customSaveName, setCustomSaveName] = useState<string>('');
  const [googleEmailInput, setGoogleEmailInput] = useState<string>('musicmen1508@gmail.com');
  const [activeUser, setActiveUser] = useState<UserProfile>(() => saveManager.getActiveUser());
  const [namedSlots, setNamedSlots] = useState<NamedSaveSlot[]>(() => saveManager.getNamedSlots());
  const [activeResumeCheckpoint, setActiveResumeCheckpoint] = useState<GameplayCheckpoint | null>(null);
  const snapshotCheckpointRef = useRef<(() => GameplayCheckpoint | null) | null>(null);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [mode, setMode] = useState<GameMode>('race');
  const [sessionId, setSessionId] = useState<number>(0);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [shopTab, setShopTab] = useState<'performance' | 'visual' | 'contracts'>('performance');
  const [carFilter, setCarFilter] = useState<'all' | 'foreign' | 'senna_hypercars'>('all');
  const [previewCarId, setPreviewCarId] = useState<CarChassisId>(
    save.selectedCar
  );
  useEffect(() => {
    setPreviewCarId(save.selectedCar);
  }, [save.selectedCar]);
  const [mobileGarageTab, setMobileGarageTab] = useState<'cars' | 'tuning'>('cars');
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0)
  );
  const [streamStatus, setStreamStatus] = useState<ProgressiveLoadStatus | null>(null);
  const [hoveredUpgrade, setHoveredUpgrade] = useState<UpgradeKey | null>(null);
  const [weatherRain, setWeatherRain] = useState<boolean>(false);
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [speedMode, setSpeedMode] = useState<SpeedMode>(2);
  const [freeWorldNight, setFreeWorldNight] = useState<boolean>(false);
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [musicOn, setMusicOn] = useState<boolean>(() => sound.isMusicEnabled());

  const [respawnTrigger, setRespawnTrigger] = useState(0);
  const [reviveTrigger, setReviveTrigger] = useState(0);
  const [empTrigger, setEmpTrigger] = useState(0);
  const [hornTrigger, setHornTrigger] = useState(0);
  const [finishFreeWorldTrigger, setFinishFreeWorldTrigger] = useState(0);
  const [revivedOnce, setRevivedOnce] = useState(false);

  const [summary, setSummary] = useState<SessionSummaryData | null>(null);
  const [rewardDoubled, setRewardDoubled] = useState(false);

  const [adModal, setAdModal] = useState<{
    active: boolean;
    secondsLeft: number;
    onRewarded: () => void;
    onClose: () => void;
  } | null>(null);

  const [hud, setHud] = useState<HudTelemetry>({
    speedKmh: 0,
    speedMode: 2,
    isReversing: false,
    isParked: false,
    driftScore: 0,
    driftCombo: 1,
    isDrifting: false,
    isAirborne: false,
    isOncomingLane: false,
    countdownText: null,
    sessionCoins: 0,
    roadCoins: 0,
    driftBonusCoins: 0,
    usdCollected: 0,
    eurCollected: 0,
    btcCollected: 0,
    distanceMeters: 0,
    raceProgressPct: 0,
    position: 1,
    totalRacers: 8,
    nitroPct: 100,
    nitroActive: false,
    empPct: 100,
    hullHp: 3,
    maxHullHp: 3,
    shieldTimer: 0,
    magnetBoostTimer: 0,
    jumpsCount: 0,
    nearMissCount: 0,
    stageLevel: 1,
    difficultyFlowPct: 20,
    magnetRadiusMeters: 6,
    eventBanner: null,
    radarPoints: [],
  });

  const touchInputRef = useRef<TouchInputState>({
    left: false,
    right: false,
    up: false,
    down: false,
    drift: false,
    nitro: false,
  });

  function handleContinueProfile() {
    setShowLaunchProfileModal(false);
    setShowProfileStatsModal(false);
    sound.playUiBeep();
    portalBridge.notifyGameReady();
  }

  function handleResetToNewGame() {
    const fresh = saveManager.startNewGame(activeUser.id);
    setSave(saveManager.toPlayerSaveData(fresh));
    setNamedSlots(saveManager.getNamedSlots(activeUser.id));
    setActiveResumeCheckpoint(null);
    setShowResetConfirmModal(false);
    setShowLaunchProfileModal(false);
    setShowProfileStatsModal(false);
    setShowSavesManagerModal(false);
    setIsPaused(false);
    setSaveToast(lang === 'ru' ? 'Новая игра начата!' : 'New game started!');
    setTimeout(() => setSaveToast(null), 2500);
    sound.playUiBeep();
    portalBridge.notifyGameReady();
  }

  function handleOpenSaveWithName() {
    const curDist = hud.distanceMeters;
    const defaultName =
      mode === 'race'
        ? (lang === 'ru' ? `Гонка Этап ${hud.stageLevel} (${curDist}м)` : `Race Stage ${hud.stageLevel} (${curDist}m)`)
        : mode === 'endless'
        ? (lang === 'ru' ? `Трасса (${curDist}м)` : `Highway (${curDist}m)`)
        : (lang === 'ru' ? `Свободный мир (${curDist}м)` : `Free World (${curDist}m)`);
    setCustomSaveName(defaultName);
    setShowSaveWithNameModal(true);
    sound.playUiBeep();
  }

  function handleSaveNamedSlot(nameToUse?: string, overwriteSlotId?: string) {
    const name = nameToUse || customSaveName;
    const checkpoint = snapshotCheckpointRef.current ? snapshotCheckpointRef.current() : null;
    saveManager.saveNamedSlot(
      name,
      save,
      checkpoint,
      { lang, soundMuted: muted, musicMuted: !musicOn, cameraMode },
      mode,
      overwriteSlotId
    );
    setNamedSlots(saveManager.getNamedSlots(activeUser.id));
    setShowSaveWithNameModal(false);
    setSaveToast(t('slotSavedToast', lang));
    setTimeout(() => setSaveToast(null), 2500);
    sound.playUiBeep();
  }

  function handleLoadNamedSlot(slot: NamedSaveSlot) {
    const loaded = saveManager.loadNamedSlot(slot.id);
    if (!loaded) return;
    const pData = saveManager.toPlayerSaveData(loaded.container);
    setSave(pData);
    setNamedSlots(saveManager.getNamedSlots(activeUser.id));
    setShowSavesManagerModal(false);
    setShowLaunchProfileModal(false);
    setShowProfileStatsModal(false);
    setIsPaused(false);

    if (loaded.checkpoint && loaded.checkpoint.mode !== 'garage') {
      startMode(loaded.checkpoint.mode, loaded.checkpoint);
    } else {
      setActiveResumeCheckpoint(null);
      setMode('garage');
    }
    setSaveToast(t('slotLoadedToast', lang));
    setTimeout(() => setSaveToast(null), 2500);
    sound.playUiBeep();
  }

  function handleDeleteNamedSlot(slotId: string) {
    saveManager.deleteNamedSlot(slotId);
    setNamedSlots(saveManager.getNamedSlots(activeUser.id));
    setSaveToast(t('slotDeletedToast', lang));
    setTimeout(() => setSaveToast(null), 2000);
    sound.playUiBeep();
  }

  function handleGoogleLogin(email: string) {
    const profile = saveManager.loginWithGoogle(email);
    setActiveUser(profile);
    const container = saveManager.loadGame(profile.id);
    setSave(saveManager.toPlayerSaveData(container));
    setNamedSlots(saveManager.getNamedSlots(profile.id));
    setShowGoogleLoginModal(false);
    setSaveToast(lang === 'ru' ? `Вход выполнен: ${profile.displayName}` : `Signed in: ${profile.displayName}`);
    setTimeout(() => setSaveToast(null), 2500);
    sound.playUiBeep();
  }

  function handleLogoutToGuest() {
    const guest = saveManager.logoutToGuest();
    setActiveUser(guest);
    const container = saveManager.loadGame(guest.id);
    setSave(saveManager.toPlayerSaveData(container));
    setNamedSlots(saveManager.getNamedSlots(guest.id));
    setSaveToast(lang === 'ru' ? 'Переключено в гостевой профиль' : 'Switched to guest profile');
    setTimeout(() => setSaveToast(null), 2500);
    sound.playUiBeep();
  }

  // Reactive state save trigger
  useEffect(() => {
    saveManager.saveGame(
      'state_change',
      save,
      {
        lang,
        soundMuted: muted,
        musicMuted: !musicOn,
        cameraMode,
      },
      mode
    );
  }, [save, lang, muted, musicOn, cameraMode, mode]);

  // Browser lifecycle guarantees: save on visibility change and page unload
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        saveManager.saveGame(
          'visibility_hidden',
          save,
          {
            lang,
            soundMuted: muted,
            musicMuted: !musicOn,
            cameraMode,
          },
          mode,
          true
        );
        saveManager.flush();
      }
    };
    const onPageHide = () => {
      saveManager.saveGame(
        'pagehide',
        save,
        {
          lang,
          soundMuted: muted,
          musicMuted: !musicOn,
          cameraMode,
        },
        mode,
        true
      );
      saveManager.flush();
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [save, lang, muted, musicOn, cameraMode, mode]);

  // Periodic autosave every 10s during active driving
  useEffect(() => {
    if (mode === 'garage') return;
    const interval = setInterval(() => {
      saveManager.saveGame(
        'autosave_interval',
        save,
        {
          lang,
          soundMuted: muted,
          musicMuted: !musicOn,
          cameraMode,
        },
        mode,
        false
      );
    }, 10000);
    return () => clearInterval(interval);
  }, [mode, save, lang, muted, musicOn, cameraMode]);

  // Portal postMessage protocol bridge (playgamefree.app integration)
  useEffect(() => {
    portalBridge.init({
      onContinue: () => {
        handleContinueProfile();
      },
      onNewGame: () => {
        handleResetToNewGame();
      },
      onPause: () => {
        if (mode !== 'garage') {
          setIsPaused(true);
        }
      },
      onCarSaveLoaded: (container) => {
        setSave(saveManager.toPlayerSaveData(container));
        if (container.payload?.settings) {
          setLang(container.payload.settings.lang);
          setMuted(container.payload.settings.soundMuted);
          setMusicOn(!container.payload.settings.musicMuted);
          setCameraMode(container.payload.settings.cameraMode);
        }
        setNamedSlots(saveManager.getNamedSlots(activeUser.id));
        setSaveToast(lang === 'ru' ? 'Облачное сохранение загружено' : 'Cloud save loaded');
        setTimeout(() => setSaveToast(null), 2500);
      },
      onSaveRequested: () => {
        saveManager.saveGame(
          'portal_save_requested',
          save,
          {
            lang,
            soundMuted: muted,
            musicMuted: !musicOn,
            cameraMode,
          },
          mode,
          true
        );
      },
    });
    portalBridge.notifyGameReady();
  }, [mode, save, lang, muted, musicOn, cameraMode]);

  useEffect(() => {
    sdk.init();
    sdk.setFallbackAdModalHandler((onRewarded, onClose) => {
      setAdModal({
        active: true,
        secondsLeft: 3,
        onRewarded,
        onClose,
      });
    });
    const unsub = subscribeProgressiveLoader((st) => {
      setStreamStatus({ ...st });
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!adModal || !adModal.active) return;
    if (adModal.secondsLeft <= 0) {
      const rewardFn = adModal.onRewarded;
      const closeFn = adModal.onClose;
      setAdModal(null);
      rewardFn();
      closeFn();
      return;
    }
    const timer = setTimeout(() => {
      setAdModal((prev) =>
        prev ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : null
      );
    }, 950);
    return () => clearTimeout(timer);
  }, [adModal]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (mode === 'garage') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (!isPaused && !summary && !e.repeat) {
        if (e.code === 'Digit1' || e.code === 'Numpad1') {
          setSpeedMode(1);
          sound.playUiBeep();
          return;
        }
        if (e.code === 'Digit2' || e.code === 'Numpad2') {
          setSpeedMode(2);
          sound.playUiBeep();
          return;
        }
        if (e.code === 'Digit3' || e.code === 'Numpad3') {
          setSpeedMode(3);
          sound.playUiBeep();
          return;
        }
        if (e.code === 'Tab') {
          e.preventDefault();
          setSpeedMode((prev) => (prev === 1 ? 2 : prev === 2 ? 3 : 1));
          sound.playUiBeep();
          return;
        }
      }
      if (e.code === 'KeyC') {
        setCameraMode((prev) =>
          prev === 'chase' ? 'far' : prev === 'far' ? 'hood' : 'chase'
        );
      } else if (e.code === 'KeyR' && mode === 'circuit') {
        startMode('circuit');
      } else if (e.code === 'KeyP') {
        if (!summary) {
          setIsPaused((prev) => !prev);
        }
      } else if (e.code === 'Escape') {
        e.preventDefault();
        if (summary) {
          setSummary(null);
          setIsPaused(false);
          setMode('garage');
        } else if (isPaused) {
          setIsPaused(false);
          setMode('garage');
        } else {
          setIsPaused(true);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, summary, isPaused]);

  // In Garage, previewCarId lets you inspect any car in 360° (even before buying); in races, save.selectedCar is driven!
  const activeCarId = mode === 'garage' ? previewCarId : save.selectedCar;
  const activeCarSpec =
    CAR_CATALOG.find((c) => c.id === activeCarId) || CAR_CATALOG[0];
  const isActiveCarUnlocked =
    activeCarSpec.price === 0 || save.unlockedCars.includes(activeCarId);
  const activePaint = save.carPaint[activeCarId] || {
    body: activeCarSpec.defaultBodyColor,
    neon: activeCarSpec.defaultNeonColor,
  };
  const activeVisualTuning: CarVisualTuning =
    save.carVisuals?.[activeCarId] || getDefaultVisualTuning(activeCarSpec);
  const physicsSpec = computeCarPhysics(
    activeCarId,
    save.upgrades,
    activeVisualTuning
  );
  const previewUpgrades =
    hoveredUpgrade && save.upgrades[hoveredUpgrade] < MAX_UPGRADE_LEVEL
      ? {
          ...save.upgrades,
          [hoveredUpgrade]: save.upgrades[hoveredUpgrade] + 1,
        }
      : save.upgrades;
  const previewPhysicsSpec = computeCarPhysics(
    activeCarId,
    previewUpgrades,
    activeVisualTuning
  );

  function startMode(
    targetMode: 'race' | 'endless' | 'freeworld' | 'circuit',
    checkpoint?: GameplayCheckpoint | null
  ) {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setSummary(null);
    setRewardDoubled(false);
    setRevivedOnce(false);
    setIsPaused(false);
    setShowSaveWithNameModal(false);
    setShowSavesManagerModal(false);
    setActiveResumeCheckpoint(checkpoint || null);
    touchInputRef.current = {
      left: false,
      right: false,
      up: false,
      down: false,
      drift: false,
      nitro: false,
    };
    setHud((prev) => ({
      ...prev,
      speedKmh: checkpoint ? checkpoint.speedKmh : 0,
      speedMode,
      isReversing: false,
      isParked: false,
      driftScore: checkpoint ? checkpoint.driftScore : 0,
      driftCombo: 1,
      isDrifting: false,
      isAirborne: false,
      isOncomingLane: false,
      countdownText:
        checkpoint ? null : targetMode === 'race' || targetMode === 'endless' || targetMode === 'circuit' ? '3' : null,
      sessionCoins: checkpoint ? checkpoint.roadCoins + checkpoint.driftBonusCoins : 0,
      roadCoins: checkpoint ? checkpoint.roadCoins : 0,
      driftBonusCoins: checkpoint ? checkpoint.driftBonusCoins : 0,
      usdCollected: checkpoint ? checkpoint.usdCollected : 0,
      eurCollected: checkpoint ? checkpoint.eurCollected : 0,
      btcCollected: checkpoint ? checkpoint.btcCollected : 0,
      distanceMeters: checkpoint ? checkpoint.distanceMeters : 0,
      raceProgressPct: checkpoint ? checkpoint.raceProgressPct : 0,
      position: checkpoint ? checkpoint.position : 1,
      nitroPct: checkpoint ? checkpoint.nitroPct : 100,
      nitroActive: false,
      empPct: 100,
      hullHp: checkpoint ? checkpoint.hullHp : physicsSpec.maxHull,
      maxHullHp: physicsSpec.maxHull,
      shieldTimer: 0,
      magnetBoostTimer: 0,
      jumpsCount: 0,
      nearMissCount: 0,
      stageLevel: checkpoint ? checkpoint.stageLevel : (save.selectedStage || 1),
      difficultyFlowPct: 20,
      magnetRadiusMeters: Math.round(physicsSpec.coinMagnetRadius),
      eventBanner: checkpoint ? (lang === 'ru' ? 'Заезд продолжен с сохранения!' : 'Resumed from saved checkpoint!') : null,
      radarPoints: [],
    }));
    setSessionId((prev) => prev + 1);
    setMode(targetMode);
    portalBridge.notifyGameStarted(targetMode, checkpoint ? checkpoint.carId : save.selectedCar);
    saveManager.saveGame(
      'mode_start',
      save,
      { lang, soundMuted: muted, musicMuted: !musicOn, cameraMode },
      targetMode,
      true
    );
  }

  function handleSessionEnd(data: SessionSummaryData) {
    setSummary(data);
    setRewardDoubled(false);
    setIsPaused(false);
    portalBridge.notifyGameCompleted({
      distance: data.distanceMeters,
      coinsEarned: data.totalEarned,
      score: data.maxDriftScore,
      rivalsDefeated: Math.max(0, data.totalRacers - data.position),
    });
    setSave((prev) => {
      const wonOrPodium =
        (data.mode === 'race' || data.mode === 'circuit') && !data.crashed && data.position <= 2;
      const nextStage = wonOrPodium
        ? Math.min(5, (prev.selectedStage || 1) + 1)
        : prev.selectedStage || 1;
      return {
        ...prev,
        coins: prev.coins + data.totalEarned,
        usdCount: (prev.usdCount || 0) + data.usdCollected,
        eurCount: (prev.eurCount || 0) + data.eurCollected,
        btcCount: (prev.btcCount || 0) + data.btcCollected,
        bestDistance: Math.max(prev.bestDistance, data.distanceMeters),
        racesWon:
          (data.mode === 'race' || data.mode === 'circuit') && !data.crashed && data.position === 1
            ? prev.racesWon + 1
            : prev.racesWon,
        selectedStage: nextStage,
        bestDriftScore: Math.max(prev.bestDriftScore, data.maxDriftScore),
        totalJumps: prev.totalJumps + data.jumpsCount,
        totalNearMisses: prev.totalNearMisses + data.nearMissCount,
      };
    });
  }

  function handleReviveAd() {
    if (!summary || !summary.crashed || revivedOnce) return;
    sdk.showRewardedAd({
      onOpen: () => sound.stopEngineLoop(),
      onRewarded: () => {
        setRevivedOnce(true);
        setSummary(null);
        setReviveTrigger((v) => v + 1);
      },
    });
  }

  function handleDoubleSessionRewardAd() {
    if (!summary || rewardDoubled) return;
    const extraCoins = summary.totalEarned;
    sdk.showRewardedAd({
      onOpen: () => sound.stopEngineLoop(),
      onRewarded: () => {
        sound.playVictory();
        setRewardDoubled(true);
        setSave((prev) => ({
          ...prev,
          coins: prev.coins + extraCoins,
        }));
      },
    });
  }

  function handleGarageFreeCoinsAd() {
    sdk.showRewardedAd({
      onRewarded: () => {
        sound.playUpgrade();
        setSave((prev) => ({
          ...prev,
          coins: prev.coins + 500,
        }));
      },
    });
  }

  function handleClaimMission(missionId: string, reward: number) {
    if (save.claimedMissions.includes(missionId)) return;
    sound.playVictory();
    setSave((prev) => ({
      ...prev,
      coins: prev.coins + reward,
      claimedMissions: [...prev.claimedMissions, missionId],
    }));
  }

  function handleSelectCar(carId: CarChassisId) {
    const spec = CAR_CATALOG.find((c) => c.id === carId);
    const unlocked = !spec || spec.price === 0 || save.unlockedCars.includes(carId);
    setPreviewCarId(carId);
    sound.playCoin();
    if (unlocked) {
      setSave((prev) => ({
        ...prev,
        selectedCar: carId,
        unlockedCars: prev.unlockedCars.includes(carId)
          ? prev.unlockedCars
          : [...prev.unlockedCars, carId],
      }));
    }
  }

  function handleBuyCar(car: CarSpec, e?: React.MouseEvent) {
    if (e) e.stopPropagation();
    setPreviewCarId(car.id);
    if (save.unlockedCars.includes(car.id) || car.price === 0) {
      handleSelectCar(car.id);
      return;
    }
    if (save.coins < car.price) {
      sound.playUiBeep();
      setSaveToast(
        lang === 'ru'
          ? `${t('notEnoughCoins', lang)} (${car.price.toLocaleString()})`
          : `${t('notEnoughCoins', lang)} (${car.price.toLocaleString()})`
      );
      setTimeout(() => setSaveToast(null), 2200);
      return;
    }
    sound.playUpgrade();
    setSave((prev) => ({
      ...prev,
      coins: prev.coins - car.price,
      selectedCar: car.id,
      unlockedCars: prev.unlockedCars.includes(car.id)
        ? prev.unlockedCars
        : [...prev.unlockedCars, car.id],
    }));
    setSaveToast(
      lang === 'ru' ? `✓ В гараже: ${car.name}!` : `✓ Purchased: ${car.name}!`
    );
    setTimeout(() => setSaveToast(null), 2400);
  }

  function handleUpgrade(key: UpgradeKey) {
    const curLv = save.upgrades[key];
    if (curLv >= MAX_UPGRADE_LEVEL) return;
    const cost = getUpgradeCost(key, curLv);
    if (save.coins < cost) return;
    sound.playUpgrade();
    setSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      upgrades: {
        ...prev.upgrades,
        [key]: curLv + 1,
      },
    }));
  }

  function handlePaintChange(
    type: 'body' | 'neon' | 'vinylColor' | 'windowTint',
    hex: string
  ) {
    sound.playCoin();
    setSave((prev) => ({
      ...prev,
      carPaint:
        type === 'body' || type === 'neon'
          ? {
              ...prev.carPaint,
              [activeCarId]: {
                ...prev.carPaint[activeCarId],
                [type]: hex,
              },
            }
          : prev.carPaint,
      carVisuals: {
        ...prev.carVisuals,
        [activeCarId]: {
          ...(prev.carVisuals?.[activeCarId] ||
            getDefaultVisualTuning(activeCarSpec)),
          [type]: hex,
        },
      },
    }));
  }

  function handleVisualPartChange(
    partKey:
      | 'bodyKit'
      | 'spoiler'
      | 'hood'
      | 'roofScoop'
      | 'rimStyle'
      | 'vinylStyle',
    nextVal: number
  ) {
    const curVisual =
      save.carVisuals?.[activeCarId] || getDefaultVisualTuning(activeCarSpec);
    if (curVisual[partKey] === nextVal) return;
    const cost = nextVal === 0 ? 0 : VISUAL_PART_COST;
    if (save.coins < cost) return;
    sound.playUpgrade();
    setSave((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      carVisuals: {
        ...prev.carVisuals,
        [activeCarId]: {
          ...(prev.carVisuals?.[activeCarId] ||
            getDefaultVisualTuning(activeCarSpec)),
          [partKey]: nextVal,
        },
      },
    }));
  }

  function handleApplyM3GtrPreset() {
    sound.playVictory();
    setSave((prev) => ({
      ...prev,
      carPaint: {
        ...prev.carPaint,
        [activeCarId]: {
          body: '#f8fafc',
          neon: '#38bdf8',
        },
      },
      carVisuals: {
        ...prev.carVisuals,
        [activeCarId]: {
          body: '#f8fafc',
          neon: '#38bdf8',
          vinylColor: '#0284c7',
          windowTint: '#083344',
          bodyKit: 2,
          spoiler: 3,
          hood: 1,
          roofScoop: 1,
          rimStyle: 1,
          vinylStyle: 1,
        },
      },
    }));
  }

  function cycleSelectedCar(dir: -1 | 1) {
    const idx = CAR_CATALOG.findIndex((c) => c.id === activeCarId);
    const nextIdx = (idx + dir + CAR_CATALOG.length) % CAR_CATALOG.length;
    const nextId = CAR_CATALOG[nextIdx].id;
    handleSelectCar(nextId);
  }

  const missionsList = [
    {
      id: 'jumps_5',
      label: t('missionJumps', lang),
      current: save.totalJumps,
      target: 5,
      reward: 350,
    },
    {
      id: 'nearmiss_8',
      label: t('missionNearMiss', lang),
      current: save.totalNearMisses,
      target: 8,
      reward: 400,
    },
    {
      id: 'drift_250',
      label: t('missionDrift', lang),
      current: save.bestDriftScore,
      target: 250,
      reward: 450,
    },
  ];

  const currentStage = save.selectedStage || 1;
  const activeStageSpec = getStageSpec(currentStage);
  const filteredCars = CAR_CATALOG.filter((car) =>
    carFilter === 'all'
      ? true
      : carFilter === 'foreign'
      ? FOREIGN_SHOWROOM_IDS.includes(car.id)
      : SENNA_HYPERCAR_IDS.includes(car.id)
  );

  return (
    <div className="relative w-full h-full overflow-hidden select-none text-slate-100">
      {/* 3D WebGL Canvas Layer */}
      <ThreeViewport
        mode={mode}
        sessionId={sessionId}
        isPaused={isPaused}
        speedMode={speedMode}
        carId={activeCarId}
        bodyColor={activePaint.body}
        neonColor={activePaint.neon}
        visualTuning={activeVisualTuning}
        biome={save.selectedBiome}
        selectedStage={currentStage}
        weatherRain={weatherRain}
        physicsSpec={physicsSpec}
        cameraMode={cameraMode}
        freeWorldNight={freeWorldNight}
        respawnTrigger={respawnTrigger}
        reviveTrigger={reviveTrigger}
        empTrigger={empTrigger}
        hornTrigger={hornTrigger}
        finishFreeWorldTrigger={finishFreeWorldTrigger}
        touchInputRef={touchInputRef}
        onHudUpdate={setHud}
        onSessionEnd={handleSessionEnd}
        resumeCheckpoint={activeResumeCheckpoint}
        onSnapshotCheckpointRef={snapshotCheckpointRef}
        onReady={() => setViewportReady(true)}
      />

      {/* Simple Fast Loading Screen until first race frame renders (NO garage visible!) */}
      {!viewportReady && (
        <div className="fixed inset-0 z-50 bg-[#050811] flex flex-col items-center justify-center p-6 text-white select-none">
          <div className="w-full max-w-xs space-y-4 text-center">
            <div className="font-display font-black tracking-wider text-xl text-cyan-300">
              NEON DRIVE
            </div>
            <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-400 transition-all duration-200"
                style={{ width: `${Math.max(35, streamStatus?.percent || 55)}%` }}
              />
            </div>
            <div className="text-xs text-slate-400">
              {streamStatus?.labelRu || 'Подготовка трассы...'}
            </div>
          </div>
        </div>
      )}

      {/* ==================== TOP BAR (Strict 3-Zone Contract · Compact Portal Height) ==================== */}
      <header className="relative z-20 h-12 flex items-center justify-between gap-4 px-4 bg-[#050811]/95 border-b border-white/10">
        {/* Zone 1: Back to Launcher + NEON DRIFT Logo */}
        <div className="flex items-center gap-2.5 shrink-0">
          {onBackToLauncher && (
            <button
              type="button"
              onClick={() => {
                sound.stopEngineLoop();
                onBackToLauncher();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Выбор игры"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Игры</span>
            </button>
          )}
          <a
            href="#garage"
            onClick={(e) => {
              e.preventDefault();
              setSummary(null);
              setIsPaused(false);
              setMode('garage');
            }}
            className="group flex items-center gap-2 whitespace-nowrap shrink-0"
            aria-label="NEON DRIFT"
          >
            <span className="relative w-7 h-7 rounded-lg bg-slate-950/90 border border-cyan-400/45 flex items-center justify-center">
              <svg
                viewBox="0 0 32 32"
                className="w-4 h-4 overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="neonDriftLogoCyan" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="45%" stopColor="#22d3ee" />
                    <stop offset="100%" stopColor="#0284c7" />
                  </linearGradient>
                  <linearGradient id="neonDriftLogoAmber" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#fef08a" />
                    <stop offset="55%" stopColor="#f59e0b" />
                    <stop offset="100%" stopColor="#ef4444" />
                  </linearGradient>
                </defs>
                <path
                  d="M4 22 C10 8, 20 6, 28 10 C21 12, 15 16, 11 25 Z"
                  fill="url(#neonDriftLogoCyan)"
                />
                <path
                  d="M9 26 C15 16, 22 14, 29 16 C23 19, 18 22, 15 27 Z"
                  fill="url(#neonDriftLogoAmber)"
                />
              </svg>
            </span>

            <span className="font-display text-base md:text-lg font-black italic tracking-wider flex items-baseline gap-1">
              <span className="bg-gradient-to-b from-white via-cyan-200 to-cyan-400 bg-clip-text text-transparent">
                NEON
              </span>
              <span className="bg-gradient-to-b from-white via-amber-200 to-amber-500 bg-clip-text text-transparent">
                DRIFT
              </span>
            </span>
          </a>
        </div>

        {/* Zone 2: 4 clean single-line navigation links */}
        <nav className="hidden sm:flex items-center gap-5 text-xs md:text-sm font-medium text-slate-300">
          <a
            href="#garage"
            onClick={(e) => {
              e.preventDefault();
              setSummary(null);
              setIsPaused(false);
              setMode('garage');
            }}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              mode === 'garage'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : ''
            }`}
          >
            {t('navGarage', lang)}
          </a>
          <a
            href="#race"
            onClick={(e) => {
              e.preventDefault();
              startMode('race');
            }}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              mode === 'race'
                ? 'text-amber-400 border-b-2 border-amber-400'
                : ''
            }`}
          >
            {t('navRace', lang)}
          </a>
          {onLaunchNightMoto && (
            <a
              href="#night-moto"
              onClick={(e) => {
                e.preventDefault();
                sound.stopEngineLoop();
                sound.playUiBeep();
                onLaunchNightMoto();
              }}
              className="text-fuchsia-300 hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 font-semibold"
            >
              {lang === 'ru' ? 'Ночная мото гонка' : 'Night Moto Race'}
            </a>
          )}
          <a
            href="#circuit"
            onClick={(e) => {
              e.preventDefault();
              startMode('circuit');
            }}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              mode === 'circuit'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : ''
            }`}
          >
            {t('navCircuit', lang)}
          </a>
          <a
            href="#endless"
            onClick={(e) => {
              e.preventDefault();
              startMode('endless');
            }}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              mode === 'endless'
                ? 'text-cyan-400 border-b-2 border-cyan-400'
                : ''
            }`}
          >
            {t('navEndless', lang)}
          </a>
          <a
            href="#freeworld"
            onClick={(e) => {
              e.preventDefault();
              startMode('freeworld');
            }}
            className={`hover:text-white transition-colors whitespace-nowrap shrink-0 pb-0.5 ${
              mode === 'freeworld'
                ? 'text-emerald-400 border-b-2 border-emerald-400'
                : ''
            }`}
          >
            {t('navFreeWorld', lang)}
          </a>
        </nav>

        {/* Zone 3: 1 Primary Action + Cloud Sync Badge */}
        <div className="flex items-center gap-2.5 shrink-0">
          <CloudSyncStatusBadge compact={true} />
          <button
            onClick={() => {
              if (mode === 'garage') {
                startMode('race');
              } else {
                setSummary(null);
                setIsPaused(false);
                setMode('garage');
              }
            }}
            className="px-3.5 py-1.5 text-xs font-bold text-slate-950 bg-amber-400 rounded-lg hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {mode === 'garage' ? t('startRaceBtn', lang) : t('pauseMenuBtn', lang)}
          </button>
        </div>
      </header>

      {/* ==================== GARAGE SHOWROOM (OPEN 3D CENTER STAGE · ZERO VISUAL CLUTTER) ==================== */}
      {mode === 'garage' && (
        <main className="relative z-10 w-full h-[calc(100%-48px)] flex flex-col justify-between p-2.5 md:p-4 pointer-events-none overflow-hidden">
          {/* TOP STRIP: Left Balance + Right Selected Vehicle Badge & Quick Toggles */}
          <div className="flex items-center justify-between gap-2 pointer-events-auto">
            {/* Compact Wallet Pill */}
            <div className="flex items-center gap-2.5 bg-[#060913]/85 backdrop-blur-xl border border-white/15 rounded-xl px-3 py-1.5">
              <div className="flex items-center gap-1.5">
                <Coins className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-mono-num text-sm md:text-base font-black text-amber-400">
                  {save.coins.toLocaleString()}
                </span>
              </div>
              <span className="text-slate-700 hidden sm:inline">·</span>
              <div className="hidden sm:flex items-center gap-2 text-[11px] font-mono-num text-slate-300">
                <span className="text-emerald-400 font-bold">${save.usdCount || 0}</span>
                <span className="text-cyan-400 font-bold">€{save.eurCount || 0}</span>
                <span className="text-amber-400 font-bold">₿{save.btcCount || 0}</span>
              </div>
              <button
                onClick={handleGarageFreeCoinsAd}
                className="flex items-center gap-1 px-2 py-1 text-[11px] font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/35 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                <Film className="w-3 h-3" />
                +500
              </button>
            </div>

            {/* CENTER-TOP FLOATING ACTIVE VEHICLE BADGE WITH GREEN CHECKMARK OR BUY BUTTON */}
            <div
              className={`flex items-center gap-2 bg-[#060913]/90 backdrop-blur-xl border rounded-xl px-3 py-1.5 ${
                isActiveCarUnlocked
                  ? 'border-emerald-400/50 shadow-[0_0_24px_rgba(16,185,129,0.2)]'
                  : 'border-amber-400/60 shadow-[0_0_24px_rgba(245,158,11,0.2)]'
              }`}
            >
              <button
                onClick={() => cycleSelectedCar(-1)}
                className="p-1 hover:bg-white/10 rounded-md text-slate-300 hover:text-white transition-colors cursor-pointer"
                title={lang === 'ru' ? 'Предыдущая машина' : 'Previous vehicle'}
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2">
                {isActiveCarUnlocked ? (
                  <span className="w-5 h-5 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(52,211,153,0.8)]">
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                ) : (
                  <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                    <Lock className="w-3 h-3 stroke-[2.5]" />
                  </span>
                )}
                <div className="text-left">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        isActiveCarUnlocked ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {isActiveCarUnlocked
                        ? lang === 'ru'
                          ? 'ВЫБРАНА ДЛЯ ГОНКИ'
                          : 'LOCKED FOR RACE'
                        : lang === 'ru'
                        ? 'ПРЕДПРОСМОТР 3D'
                        : '3D SHOWROOM PREVIEW'}
                    </span>
                    <span className="text-[10px] font-mono-num text-cyan-300 font-bold">
                      · {physicsSpec.maxSpeedKmh} {t('speedUnit', lang)}
                    </span>
                  </div>
                  <div className="font-display text-xs md:text-sm font-black text-white tracking-wide leading-tight">
                    {activeCarSpec.name}
                  </div>
                </div>
                {!isActiveCarUnlocked && (
                  <button
                    onClick={(e) => handleBuyCar(activeCarSpec, e)}
                    className="ml-1 px-2.5 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-display font-extrabold whitespace-nowrap cursor-pointer"
                  >
                    {t('buyCar', lang)} {activeCarSpec.price}
                  </button>
                )}
              </div>

              <button
                onClick={() => cycleSelectedCar(1)}
                className="p-1 hover:bg-white/10 rounded-md text-slate-300 hover:text-white transition-colors cursor-pointer"
                title={lang === 'ru' ? 'Следующая машина' : 'Next vehicle'}
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Compact Right Utility Icons */}
            <div className="flex items-center gap-1 bg-[#060913]/85 backdrop-blur-xl border border-white/15 rounded-xl p-1">
              {streamStatus && !streamStatus.done && (
                <span className="hidden lg:inline px-2 text-[10px] font-mono-num text-cyan-300">
                  {streamStatus.percent}%
                </span>
              )}
              <button
                onClick={() => setWeatherRain((prev) => !prev)}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  weatherRain
                    ? 'text-cyan-300 bg-cyan-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-white/10'
                }`}
                title={weatherRain ? t('weatherRain', lang) : t('weatherClear', lang)}
              >
                <CloudRain className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setMusicOn(sound.toggleMusic())}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  musicOn
                    ? 'text-cyan-400 bg-cyan-500/15'
                    : 'text-slate-500 hover:text-white hover:bg-white/10'
                }`}
                title={t('musicBtn', lang)}
              >
                <Music className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setMuted(sound.toggleMute())}
                className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
                title="Mute / Unmute"
              >
                {muted ? (
                  <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                )}
              </button>
              <button
                onClick={() => setLang(lang === 'ru' ? 'en' : 'ru')}
                className="px-2 py-1 text-[11px] font-bold text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
              >
                {lang.toUpperCase()}
              </button>
              <button
                onClick={() => setShowSavesManagerModal(true)}
                className="flex items-center gap-1.5 px-2.5 py-1 bg-cyan-500/15 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-300 rounded-lg transition-colors cursor-pointer text-[11px] font-bold"
                title={t('savesManagerTitle', lang)}
              >
                <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">
                  {lang === 'ru' ? 'Слоты' : 'Saves'} ({namedSlots.length})
                </span>
              </button>
              <button
                onClick={() => setShowProfileStatsModal(true)}
                className="flex items-center gap-1.5 px-2 py-1 bg-slate-900/90 hover:bg-slate-800 border border-white/20 text-slate-200 rounded-lg transition-colors cursor-pointer text-[11px] font-bold"
                title={t('garageProfileBtn', lang)}
              >
                {activeUser.provider === 'google' ? (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block shadow-[0_0_6px_#34d399]" />
                ) : (
                  <User className="w-3 h-3 text-slate-400" />
                )}
                <span className="hidden md:inline truncate max-w-[100px]">
                  {activeUser.displayName}
                </span>
              </button>
            </div>
          </div>

          {/* MIDDLE AREA: Left Compact Vehicle List | 100% OPEN CENTER FOR 3D CAR | Right Compact Tuning */}
          <div className="flex-1 min-h-0 flex items-stretch justify-between gap-3 my-2 overflow-hidden">
            {/* LEFT SIDEBAR: Vehicle Selection List with Green Checkmarks + Compact Paint */}
            <section
              className={`${
                mobileGarageTab === 'cars' ? 'flex' : 'hidden md:flex'
              } w-full md:w-60 lg:w-64 bg-[#060913]/82 backdrop-blur-xl border border-white/15 rounded-2xl p-3 pointer-events-auto flex-col gap-2 overflow-hidden shrink-0`}
            >
              {/* Filter Tabs: All vs Foreign Cars (16) vs Hypercars */}
              <div className="flex items-center gap-1 p-1 bg-slate-950/90 border border-white/10 rounded-xl shrink-0">
                <button
                  onClick={() => setCarFilter('all')}
                  className={`flex-1 py-1 px-1.5 rounded-lg text-[10px] font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    carFilter === 'all'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lang === 'ru'
                    ? `Все (${CAR_CATALOG.length})`
                    : `All (${CAR_CATALOG.length})`}
                </button>
                <button
                  onClick={() => {
                    setCarFilter('foreign');
                    if (!FOREIGN_SHOWROOM_IDS.includes(activeCarId)) {
                      handleSelectCar('ferrari_458_glb');
                    }
                  }}
                  className={`flex-1 py-1 px-1.5 rounded-lg text-[10px] font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    carFilter === 'foreign'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'text-emerald-300/90 hover:text-emerald-200'
                  }`}
                >
                  {lang === 'ru'
                    ? `Иномарки (${FOREIGN_SHOWROOM_IDS.length})`
                    : `Foreign (${FOREIGN_SHOWROOM_IDS.length})`}
                </button>
                <button
                  onClick={() => {
                    setCarFilter('senna_hypercars');
                    if (!SENNA_HYPERCAR_IDS.includes(activeCarId)) {
                      handleSelectCar('mclaren_senna');
                    }
                  }}
                  className={`flex-1 py-1 px-1.5 rounded-lg text-[10px] font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    carFilter === 'senna_hypercars'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-amber-300/90 hover:text-amber-200'
                  }`}
                >
                  {lang === 'ru'
                    ? `Гипер (${SENNA_HYPERCAR_IDS.length})`
                    : `Hyper (${SENNA_HYPERCAR_IDS.length})`}
                </button>
              </div>

              {/* Scrollable Vehicle List — Click to preview/select, or Buy locked foreign cars! */}
              <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                {filteredCars.map((car) => {
                  const isPreviewed = activeCarId === car.id;
                  const isEquipped = save.selectedCar === car.id;
                  const isUnlocked =
                    car.price === 0 || save.unlockedCars.includes(car.id);
                  return (
                    <div
                      key={car.id}
                      onClick={() => handleSelectCar(car.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSelectCar(car.id);
                        }
                      }}
                      className={`w-full px-2.5 py-2 rounded-xl text-left border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                        isEquipped
                          ? 'bg-emerald-500/20 border-emerald-400 text-white shadow-[0_0_16px_rgba(16,185,129,0.25)]'
                          : isPreviewed
                          ? 'bg-amber-500/15 border-amber-400/75 text-white'
                          : 'bg-slate-900/75 border-white/10 text-slate-300 hover:border-white/25 hover:text-white'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-display text-xs font-bold truncate">
                          {car.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {car.brand.split('·')[0].trim()} · {car.classLabel}
                        </div>
                      </div>

                      {isEquipped ? (
                        <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-400 text-slate-950 text-[10px] font-extrabold shrink-0">
                          <Check className="w-3 h-3 stroke-[3]" />
                          {lang === 'ru' ? 'Выбрана' : 'Selected'}
                        </span>
                      ) : isUnlocked ? (
                        <span className="w-5 h-5 rounded-full border border-white/20 flex items-center justify-center text-slate-500 shrink-0">
                          <Check className="w-3 h-3 opacity-30" />
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => handleBuyCar(car, e)}
                          className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono-num font-extrabold shrink-0 transition-colors cursor-pointer ${
                            save.coins >= car.price
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-800 text-amber-300/80 border border-amber-400/30'
                          }`}
                        >
                          <Coins className="w-2.5 h-2.5" />
                          {car.price}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Compact 2-Row Paint & Neon Picker */}
              <div className="pt-2 border-t border-white/10 space-y-1.5 shrink-0">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] text-slate-400">
                    {t('bodyColorLabel', lang)}
                  </span>
                  <div className="flex items-center gap-1">
                    {BODY_COLORS.slice(0, 7).map((c) => (
                      <button
                        key={c.hex}
                        onClick={() => handlePaintChange('body', c.hex)}
                        className={`w-3.5 h-3.5 rounded-full border transition-transform cursor-pointer ${
                          activePaint.body === c.hex
                            ? 'scale-125 border-white'
                            : 'border-white/20 hover:scale-110'
                        }`}
                        style={{ backgroundColor: c.hex }}
                        title={c.name}
                      />
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] text-slate-400">
                    {t('neonColorLabel', lang)}
                  </span>
                  <div className="flex items-center gap-1">
                    {NEON_COLORS.map((c) => (
                      <button
                        key={c.hex}
                        onClick={() => handlePaintChange('neon', c.hex)}
                        className={`w-3.5 h-3.5 rounded-full border transition-transform cursor-pointer ${
                          activePaint.neon === c.hex
                            ? 'scale-125 border-white'
                            : 'border-white/20 hover:scale-110'
                        }`}
                        style={{ backgroundColor: c.hex }}
                        title={c.name}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* OPEN CENTER STAGE: Completely unobstructed so the 3D Car / Motorcycle is 100% visible! */}
            <div className="hidden md:flex flex-1 flex-col items-center justify-end pb-1 pointer-events-none">
              <span className="text-[10px] text-slate-400/80 bg-black/35 backdrop-blur-sm px-2.5 py-0.5 rounded-md">
                {lang === 'ru'
                  ? 'Потяните мышью для вращения 3D модели на 360°'
                  : 'Drag horizontally to rotate 3D vehicle 360°'}
              </span>
            </div>

            {/* RIGHT SIDEBAR: Compact Telemetry & Upgrades (Magnet, Engine, Visuals, Missions) */}
            <section
              className={`${
                mobileGarageTab === 'tuning' ? 'flex' : 'hidden md:flex'
              } w-full md:w-60 lg:w-64 bg-[#060913]/82 backdrop-blur-xl border border-white/15 rounded-2xl p-3 pointer-events-auto flex-col gap-2 overflow-hidden shrink-0`}
            >
              {/* Compact 3-Bar Vehicle Stats */}
              <div className="bg-slate-900/85 border border-white/10 rounded-xl p-2 space-y-1 shrink-0">
                {(
                  [
                    {
                      label: t('statTopSpeed', lang),
                      cur: +(physicsSpec.topSpeedRating / 10).toFixed(1),
                      next: +(previewPhysicsSpec.topSpeedRating / 10).toFixed(1),
                      color: 'bg-amber-400',
                    },
                    {
                      label: t('statAccel', lang),
                      cur: +(physicsSpec.accelRating / 10).toFixed(1),
                      next: +(previewPhysicsSpec.accelRating / 10).toFixed(1),
                      color: 'bg-cyan-400',
                    },
                    {
                      label: t('statHandling', lang),
                      cur: +(physicsSpec.handlingRating / 10).toFixed(1),
                      next: +(previewPhysicsSpec.handlingRating / 10).toFixed(1),
                      color: 'bg-emerald-400',
                    },
                  ] as const
                ).map((bar) => {
                  const delta = Math.max(0, +(bar.next - bar.cur).toFixed(1));
                  return (
                    <div key={bar.label} className="space-y-0.5">
                      <div className="flex items-center justify-between text-[10px] font-mono-num">
                        <span className="text-slate-300 font-semibold">
                          {bar.label}
                        </span>
                        <span className="text-white font-bold">
                          {bar.cur.toFixed(1)}/10
                          {delta > 0 && (
                            <span className="text-emerald-400 ml-1">
                              +{delta.toFixed(1)}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="grid grid-cols-10 gap-0.5 h-1.5">
                        {Array.from({ length: 10 }).map((_, idx) => {
                          const segNum = idx + 1;
                          const isFilled = bar.cur >= segNum - 0.25;
                          return (
                            <div
                              key={idx}
                              className={`h-full rounded-[1px] ${
                                isFilled ? bar.color : 'bg-slate-800'
                              }`}
                            />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* 3 Compact Tabs: Tuning | Body Kit | Tasks */}
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950/90 rounded-xl border border-white/10 shrink-0">
                <button
                  onClick={() => setShopTab('performance')}
                  className={`py-1 px-1.5 rounded-lg text-[10px] font-display font-bold transition-colors cursor-pointer truncate ${
                    shopTab === 'performance'
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lang === 'ru' ? 'Апгрейд' : 'Upgrades'}
                </button>
                <button
                  onClick={() => setShopTab('visual')}
                  className={`py-1 px-1.5 rounded-lg text-[10px] font-display font-bold transition-colors cursor-pointer truncate ${
                    shopTab === 'visual'
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lang === 'ru' ? 'Обвес' : 'Body Kit'}
                </button>
                <button
                  onClick={() => setShopTab('contracts')}
                  className={`py-1 px-1.5 rounded-lg text-[10px] font-display font-bold transition-colors cursor-pointer truncate ${
                    shopTab === 'contracts'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {lang === 'ru' ? 'Задания' : 'Missions'}
                </button>
              </div>

              {/* Tab 1: Performance & Coin Magnet */}
              {shopTab === 'performance' && (
                <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                  {(
                    [
                      {
                        key: 'magnet' as UpgradeKey,
                        title: t('upgMagnet', lang),
                        isMagnet: true,
                      },
                      {
                        key: 'suspension' as UpgradeKey,
                        title: t('upgSuspension', lang),
                        isMagnet: false,
                      },
                      {
                        key: 'engine' as UpgradeKey,
                        title: t('upgEngine', lang),
                        isMagnet: false,
                      },
                      {
                        key: 'nitro' as UpgradeKey,
                        title: t('upgNitro', lang),
                        isMagnet: false,
                      },
                      {
                        key: 'brakes' as UpgradeKey,
                        title: t('upgBrakes', lang),
                        isMagnet: false,
                      },
                    ] as const
                  ).map((item) => {
                    const lv = save.upgrades[item.key] || 1;
                    const isMax = lv >= MAX_UPGRADE_LEVEL;
                    const cost = getUpgradeCost(item.key, lv);
                    const canAfford = save.coins >= cost && !isMax;
                    const magnetMeters = 6 + (lv - 1) * 6;

                    return (
                      <div
                        key={item.key}
                        onMouseEnter={() => setHoveredUpgrade(item.key)}
                        onMouseLeave={() => setHoveredUpgrade(null)}
                        className="rounded-xl p-2 bg-slate-900/80 border border-white/10 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-white truncate">
                              {item.title}
                            </span>
                            <span className="text-[10px] font-mono-num text-amber-300 shrink-0">
                              {item.isMagnet ? `${magnetMeters}m` : `Ур.${lv}/5`}
                            </span>
                          </div>
                          <div className="grid grid-cols-5 gap-1 h-1 mt-1">
                            {Array.from({ length: MAX_UPGRADE_LEVEL }).map(
                              (_, sIdx) => (
                                <div
                                  key={sIdx}
                                  className={`h-full rounded-sm ${
                                    lv >= sIdx + 1
                                      ? 'bg-cyan-400'
                                      : 'bg-slate-800'
                                  }`}
                                />
                              )
                            )}
                          </div>
                        </div>

                        <button
                          onClick={() => handleUpgrade(item.key)}
                          disabled={!canAfford}
                          className={`px-2 py-1 rounded-lg text-[10px] font-mono-num font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                            isMax
                              ? 'bg-white/5 text-amber-300 cursor-default'
                              : canAfford
                              ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isMax ? 'MAX' : `${cost} $`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Tab 2: 3D Visual Body Parts */}
              {shopTab === 'visual' && (
                <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                  <button
                    onClick={handleApplyM3GtrPreset}
                    className="w-full py-1.5 px-2.5 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 rounded-xl text-[11px] font-bold text-sky-200 flex items-center justify-between cursor-pointer"
                  >
                    <span>BMW M3 GTR Kit</span>
                    <span className="text-amber-300 font-mono-num">FREE</span>
                  </button>
                  {(
                    [
                      {
                        key: 'bodyKit' as const,
                        label: t('partBodyKit', lang),
                        options: BODY_PART_OPTIONS.bodyKit,
                      },
                      {
                        key: 'spoiler' as const,
                        label: t('partSpoiler', lang),
                        options: BODY_PART_OPTIONS.spoiler,
                      },
                      {
                        key: 'rimStyle' as const,
                        label: t('partRims', lang),
                        options: BODY_PART_OPTIONS.rimStyle,
                      },
                      {
                        key: 'vinylStyle' as const,
                        label: t('partVinyl', lang),
                        options: BODY_PART_OPTIONS.vinylStyle,
                      },
                    ] as const
                  ).map((part) => {
                    const currentIdx = activeVisualTuning[part.key] || 0;
                    const nextIdx = (currentIdx + 1) % part.options.length;
                    const prevIdx =
                      (currentIdx - 1 + part.options.length) %
                      part.options.length;
                    const currentOption =
                      part.options[currentIdx] || part.options[0];

                    return (
                      <div
                        key={part.key}
                        className="bg-slate-900/80 border border-white/10 rounded-xl p-2 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-[10px] text-cyan-400 font-semibold">
                            {part.label}
                          </div>
                          <div className="text-xs font-bold text-white truncate">
                            {lang === 'ru'
                              ? currentOption.ru
                              : currentOption.en}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            onClick={() =>
                              handleVisualPartChange(part.key, prevIdx)
                            }
                            className="p-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-md cursor-pointer"
                          >
                            <ChevronLeft className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-[10px] font-mono-num text-slate-300 px-1">
                            {currentIdx + 1}/{part.options.length}
                          </span>
                          <button
                            onClick={() =>
                              handleVisualPartChange(part.key, nextIdx)
                            }
                            className="p-1 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-md cursor-pointer"
                          >
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Tab 3: Missions */}
              {shopTab === 'contracts' && (
                <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1">
                  {missionsList.map((m) => {
                    const claimed = save.claimedMissions.includes(m.id);
                    const ready = m.current >= m.target && !claimed;
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between text-xs bg-slate-900/80 border border-white/10 rounded-xl px-2.5 py-2"
                      >
                        <div className="truncate pr-2">
                          <div className="font-semibold text-slate-100 truncate">
                            {m.label}
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono-num">
                            {Math.min(m.current, m.target)} / {m.target}
                          </div>
                        </div>
                        {claimed ? (
                          <span className="text-emerald-400 text-[11px] font-bold shrink-0">
                            ✓
                          </span>
                        ) : ready ? (
                          <button
                            onClick={() => handleClaimMission(m.id, m.reward)}
                            className="px-2 py-1 bg-amber-400 text-slate-950 text-[11px] font-bold rounded-lg shrink-0 cursor-pointer font-mono-num"
                          >
                            +{m.reward}
                          </button>
                        ) : (
                          <span className="text-amber-400 text-[11px] font-mono-num font-bold shrink-0">
                            +{m.reward}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* BOTTOM DOCK: Difficulty Stage Selector + Track Biome + Primary Mode Launch Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#060913]/90 backdrop-blur-xl border border-white/15 rounded-2xl px-3 py-2 pointer-events-auto">
            {/* Mobile Switcher between Cars & Tuning */}
            <div className="flex md:hidden items-center gap-1">
              <button
                onClick={() => setMobileGarageTab('cars')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  mobileGarageTab === 'cars'
                    ? 'bg-emerald-400 text-slate-950'
                    : 'bg-slate-900 text-slate-300'
                }`}
              >
                {lang === 'ru' ? 'Машины' : 'Vehicles'}
              </button>
              <button
                onClick={() => setMobileGarageTab('tuning')}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  mobileGarageTab === 'tuning'
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-slate-900 text-slate-300'
                }`}
              >
                {lang === 'ru' ? 'Тюнинг' : 'Tuning'}
              </button>
            </div>

            {/* Stage 1..5 Difficulty Selector */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-400 font-semibold hidden sm:inline">
                {lang === 'ru' ? 'Сложность:' : 'Stage:'}
              </span>
              <div className="flex items-center gap-1 bg-slate-950/90 p-1 rounded-xl border border-white/10">
                {STAGE_PROGRESSION.map((st) => {
                  const isSelected = currentStage === st.stage;
                  return (
                    <button
                      key={st.stage}
                      onClick={() =>
                        setSave((prev) => ({
                          ...prev,
                          selectedStage: st.stage,
                        }))
                      }
                      className={`px-2 py-1 rounded-lg text-[11px] font-display font-bold transition-colors cursor-pointer whitespace-nowrap ${
                        isSelected
                          ? st.stage === 1
                            ? 'bg-emerald-400 text-slate-950'
                            : st.stage <= 3
                            ? 'bg-cyan-400 text-slate-950'
                            : 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {lang === 'ru' ? `Ур.${st.stage}` : `Lv.${st.stage}`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Track Biome Selector */}
            <div className="hidden lg:flex items-center gap-1 bg-slate-950/90 p-1 rounded-xl border border-white/10">
              {(
                [
                  { id: 'night_city' as TrackBiomeId, label: t('biomeNightCity', lang) },
                  { id: 'synth_sunset' as TrackBiomeId, label: t('biomeSunset', lang) },
                  { id: 'acid_sector' as TrackBiomeId, label: t('biomeToxic', lang) },
                ] as const
              ).map((b) => (
                <button
                  key={b.id}
                  onClick={() =>
                    setSave((prev) => ({ ...prev, selectedBiome: b.id }))
                  }
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    save.selectedBiome === b.id
                      ? 'bg-cyan-400 text-slate-950 font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            {/* Launch Buttons: Race, Circuit, Endless, Free World 3D */}
            <div className="flex items-center gap-2 ml-auto">
              <button
                onClick={() => startMode('circuit')}
                className="py-2 px-3.5 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-400 hover:to-blue-400 text-slate-950 font-display font-bold text-xs md:text-sm rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer shadow-[0_0_20px_rgba(6,182,212,0.4)]"
                title={t('modeCircuitDesc', lang)}
              >
                <Flame className="w-3.5 h-3.5 fill-current text-slate-950" />
                {t('navCircuit', lang)}
              </button>
              <button
                onClick={() => startMode('race')}
                className="py-2 px-3.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-xs md:text-sm rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer shadow-[0_0_20px_rgba(245,158,11,0.35)]"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                {t('navRace', lang)}
              </button>
              {onLaunchNightMoto && (
                <button
                  onClick={() => {
                    sound.stopEngineLoop();
                    sound.playUiBeep();
                    onLaunchNightMoto();
                  }}
                  className="py-2 px-3.5 bg-gradient-to-r from-fuchsia-500 to-cyan-400 hover:from-fuchsia-400 hover:to-cyan-300 text-slate-950 font-display font-bold text-xs md:text-sm rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer shadow-[0_0_20px_rgba(217,70,239,0.4)]"
                  title={
                    lang === 'ru'
                      ? 'Открытый ночной мегаполис на спортбайке от 1-го лица (Midnight Rider)'
                      : '1st-Person Open Night City Superbike Simulator (Midnight Rider)'
                  }
                >
                  <Zap className="w-3.5 h-3.5 fill-current text-slate-950" />
                  {lang === 'ru' ? 'Ночная мото гонка' : 'Night Moto Race'}
                </button>
              )}
              <button
                onClick={() => startMode('endless')}
                className="py-2 px-3 bg-slate-900 hover:bg-slate-800 border border-white/15 text-slate-200 font-semibold text-xs rounded-xl transition-colors whitespace-nowrap cursor-pointer"
              >
                {t('navEndless', lang)}
              </button>
              <button
                onClick={() => startMode('freeworld')}
                className="py-2 px-3 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display font-bold text-xs md:text-sm rounded-xl flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                {t('navFreeWorld', lang)}
              </button>
            </div>
          </div>
        </main>
      )}

      {/* ==================== MINIMALIST IN-GAME 3D HUD (PORTAL-OPTIMIZED · ZERO VISUAL NOISE) ==================== */}
      {mode !== 'garage' && (
        <div className="fixed inset-0 top-12 pointer-events-none z-10 flex flex-col justify-between p-3 md:p-4">
          {/* 3-2-1-GO Apple Chronometer & Hypercar Launch Control Overlay */}
          {hud.countdownText && (
            <div className="fixed inset-0 flex items-center justify-center pointer-events-none z-20">
              <div
                className="relative w-44 h-44 md:w-52 md:h-52 rounded-full bg-[#050811]/80 backdrop-blur-2xl border border-white/20 flex flex-col items-center justify-center"
                style={{
                  boxShadow:
                    hud.countdownText === 'GO!'
                      ? '0 20px 60px rgba(6,182,212,0.5)'
                      : '0 20px 60px rgba(245,158,11,0.4)',
                }}
              >
                <span className="text-[9px] font-semibold uppercase tracking-[0.25em] text-slate-400 mb-1">
                  {lang === 'ru' ? 'СТАРТ' : 'LAUNCH'}
                </span>
                <div
                  className={`font-display font-black text-6xl md:text-7xl tracking-tighter leading-none font-mono-num bg-clip-text text-transparent ${
                    hud.countdownText === 'GO!'
                      ? 'bg-gradient-to-b from-white via-cyan-200 to-emerald-400'
                      : 'bg-gradient-to-b from-white via-amber-100 to-amber-500'
                  }`}
                >
                  {hud.countdownText === 'GO!' && lang === 'ru'
                    ? 'ВПЕРЁД!'
                    : hud.countdownText}
                </div>
              </div>
            </div>
          )}

          {/* TOP HUD BAR: Single Clean Row (Left Micro-Icons | Center Slim Telemetry | Right Coin Pill) */}
          <div className="flex items-center justify-between gap-2">
            {/* Top-Left: Compact Icon-Only Action Bar (No giant text box or button wall!) */}
            <div className="flex items-center gap-1.5 pointer-events-auto bg-[#060913]/75 backdrop-blur-md border border-white/15 rounded-xl p-1">
              <button
                onClick={() => setIsPaused((prev) => !prev)}
                className="p-1.5 rounded-lg text-amber-300 hover:bg-white/10 transition-colors cursor-pointer"
                title={t('pauseBtn', lang)}
              >
                <Pause className="w-4 h-4" />
              </button>
              <button
                onClick={() =>
                  setCameraMode((prev) =>
                    prev === 'chase' ? 'far' : prev === 'far' ? 'hood' : 'chase'
                  )
                }
                className="p-1.5 rounded-lg text-cyan-300 hover:bg-white/10 transition-colors cursor-pointer"
                title={`Camera (${cameraMode.toUpperCase()})`}
              >
                <Camera className="w-4 h-4" />
              </button>
              <button
                onClick={() => setRespawnTrigger((v) => v + 1)}
                className="p-1.5 rounded-lg text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                title={t('respawnBtn', lang)}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setHornTrigger((v) => v + 1)}
                className="p-1.5 rounded-lg text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
                title={t('hornLabel', lang)}
              >
                <Bell className="w-4 h-4" />
              </button>
              <button
                onClick={() => setShowTouchControls((prev) => !prev)}
                className={`px-2 py-1 rounded-lg text-[10px] font-bold transition-colors cursor-pointer ${
                  showTouchControls
                    ? 'bg-cyan-400 text-slate-950'
                    : 'text-slate-400 hover:text-white hover:bg-white/10'
                }`}
                title={
                  lang === 'ru'
                    ? 'Показать/скрыть экранные педали'
                    : 'Toggle on-screen touch pedals'
                }
              >
                {lang === 'ru' ? 'Педали' : 'Touch'}
              </button>

              {mode === 'freeworld' && (
                <>
                  <button
                    onClick={() => setFreeWorldNight((prev) => !prev)}
                    className="p-1.5 rounded-lg text-amber-300 hover:bg-white/10 transition-colors cursor-pointer"
                    title={
                      freeWorldNight
                        ? t('worldThemeDay', lang)
                        : t('worldThemeNight', lang)
                    }
                  >
                    {freeWorldNight ? (
                      <Sun className="w-4 h-4" />
                    ) : (
                      <Moon className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    onClick={() => setFinishFreeWorldTrigger((v) => v + 1)}
                    className="px-2.5 py-1 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                  >
                    +{hud.sessionCoins} $
                  </button>
                </>
              )}
            </div>

            {/* Top-Center: Slim 1-Line Race Telemetry Capsule */}
            <div className="flex flex-col items-center gap-1.5 mx-auto">
              {(mode === 'race' || mode === 'endless') && (
                <div className="bg-[#060913]/80 backdrop-blur-xl border border-white/15 rounded-xl px-3.5 py-1.5 flex items-center gap-3.5 text-xs whitespace-nowrap">
                  <span className="font-mono-num font-bold text-cyan-300">
                    {lang === 'ru' ? `Ур.${hud.stageLevel}` : `Lv.${hud.stageLevel}`}
                  </span>

                  {mode === 'race' && (
                    <>
                      <span className="text-slate-600">·</span>
                      <span className="font-mono-num font-black text-amber-400">
                        #{hud.position}
                        <span className="text-slate-400 font-normal">
                          /{hud.totalRacers}
                        </span>
                      </span>
                    </>
                  )}

                  <span className="text-slate-600">·</span>
                  <span className="font-mono-num font-bold text-white">
                    {hud.distanceMeters}m
                  </span>

                  {mode === 'race' && (
                    <div className="hidden sm:flex items-center gap-1.5">
                      <div className="w-20 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-amber-400 to-cyan-400"
                          style={{ width: `${hud.raceProgressPct}%` }}
                        />
                      </div>
                      <span className="font-mono-num text-[11px] text-amber-300 font-bold">
                        {hud.raceProgressPct}%
                      </span>
                    </div>
                  )}

                  <span className="text-slate-600">·</span>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: hud.maxHullHp }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`w-2.5 h-2 rounded-xs ${
                          idx < hud.hullHp ? 'bg-emerald-400' : 'bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {mode === 'circuit' && (
                <div className="bg-[#060913]/85 backdrop-blur-xl border border-cyan-500/30 rounded-xl px-3.5 py-1.5 flex items-center gap-3.5 text-xs whitespace-nowrap shadow-[0_0_15px_rgba(6,182,212,0.25)]">
                  <span className="font-mono-num font-bold text-cyan-300">
                    {lang === 'ru' ? 'КРУГ' : 'LAP'} {hud.lapCurrent || 1}/{hud.lapTotal || 2}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="font-mono-num font-black text-amber-400">
                    #{hud.position}
                    <span className="text-slate-400 font-normal">/{hud.totalRacers}</span>
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="font-mono-num font-bold text-emerald-400">
                    {hud.driftScore.toLocaleString()} PTS
                  </span>
                  <span className="text-slate-600">·</span>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: hud.maxHullHp }).map((_, idx) => (
                      <div
                        key={idx}
                        className={`w-2.5 h-2 rounded-xs ${
                          idx < hud.hullHp ? 'bg-cyan-400' : 'bg-slate-800'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Transient Event / Powerup Notification Pill */}
              {(hud.eventBanner ||
                hud.isAirborne ||
                hud.shieldTimer > 0 ||
                hud.magnetBoostTimer > 0) && (
                <div className="flex items-center gap-2">
                  {hud.eventBanner && (
                    <div className="px-3 py-1 bg-amber-400 text-slate-950 font-display font-bold text-xs rounded-lg shadow">
                      {hud.eventBanner}
                    </div>
                  )}
                  {hud.isAirborne && !hud.eventBanner && (
                    <div className="px-3 py-1 bg-cyan-400 text-slate-950 font-display font-bold text-xs rounded-lg">
                      {t('airborneLabel', lang)}
                    </div>
                  )}
                  {hud.shieldTimer > 0 && (
                    <div className="px-2.5 py-0.5 bg-cyan-500/30 border border-cyan-400 rounded-md text-[11px] font-bold text-cyan-200">
                      {hud.shieldTimer.toFixed(0)}s
                    </div>
                  )}
                  {hud.magnetBoostTimer > 0 && (
                    <div className="px-2.5 py-0.5 bg-amber-500/30 border border-amber-400 rounded-md text-[11px] font-bold text-amber-200">
                      ×2 ({hud.magnetBoostTimer.toFixed(0)}s)
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Top-Right: Slim 1-Line Session Coins Capsule */}
            <div className="bg-[#060913]/80 backdrop-blur-xl border border-white/15 rounded-xl px-3 py-1.5 flex items-center gap-2.5 whitespace-nowrap">
              <div className="flex items-center gap-1">
                <Coins className="w-4 h-4 text-amber-400" />
                <span className="font-mono-num text-sm md:text-base font-black text-amber-400">
                  +{hud.sessionCoins}
                </span>
              </div>
              <div className="hidden md:flex items-center gap-1.5 text-[11px] font-mono-num border-l border-white/10 pl-2">
                <span className="text-emerald-400 font-bold">${hud.usdCollected}</span>
                <span className="text-cyan-400 font-bold">€{hud.eurCollected}</span>
                <span className="text-amber-400 font-bold">₿{hud.btcCollected}</span>
              </div>
            </div>
          </div>

          {/* BOTTOM HUD ROW: Compact Drift Score (Left) | Slim Nitro Strip (Center) | Compact Speedometer (Right) */}
          <div className="flex items-end justify-between gap-3">
            {/* Bottom-Left: Compact Apple Spatial-Glass Drift Readout */}
            <div
              className={`bg-[#060913]/78 backdrop-blur-xl border rounded-2xl px-3.5 py-2 transition-all duration-150 ${
                hud.isDrifting
                  ? 'border-amber-400/60 shadow-[0_8px_24px_rgba(245,158,11,0.35)]'
                  : 'border-white/15 opacity-80'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  {t('driftLabel', lang)}
                </span>
                <span className="text-[11px] font-mono-num font-bold text-amber-300">
                  ×{hud.driftCombo.toFixed(1)}
                </span>
              </div>
              <div
                className={`font-display text-2xl md:text-3xl font-black tracking-tight leading-none font-mono-num bg-clip-text text-transparent mt-0.5 ${
                  hud.isDrifting
                    ? 'bg-gradient-to-b from-white via-amber-100 to-amber-500'
                    : 'bg-gradient-to-b from-white via-slate-200 to-slate-400'
                }`}
              >
                {hud.driftScore.toLocaleString()}
              </div>
            </div>

            {/* Bottom-Center: 3-Speed-Mode Selector + Nitro & EMP Micro-Bar + Touch Pedals */}
            <div className="flex flex-col items-center gap-1.5 pointer-events-auto">
              {/* 3 Speed Modes Selector (1 Плавный · 2 Средний · 3 Быстрый) */}
              <div className="flex items-center gap-1 bg-[#060913]/92 border border-white/15 rounded-xl p-1">
                {(
                  [
                    {
                      m: 1 as SpeedMode,
                      ru: '1 Плавный',
                      en: '1 Smooth',
                    },
                    {
                      m: 2 as SpeedMode,
                      ru: '2 Средний',
                      en: '2 Medium',
                    },
                    {
                      m: 3 as SpeedMode,
                      ru: '3 Быстрый',
                      en: '3 Fast',
                    },
                  ] as const
                ).map((opt) => {
                  const active = speedMode === opt.m;
                  return (
                    <button
                      key={opt.m}
                      type="button"
                      onClick={() => {
                        setSpeedMode(opt.m);
                        sound.playUiBeep();
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-tight whitespace-nowrap shrink-0 tabular-nums transition-colors cursor-pointer ${
                        active
                          ? opt.m === 3
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-cyan-400 text-slate-950'
                          : 'text-slate-300 hover:text-white hover:bg-white/10'
                      }`}
                      title={
                        lang === 'ru'
                          ? 'Клавиши 1 / 2 / 3 или Tab · Тормоз S — полная остановка и задний ход'
                          : 'Keys 1 / 2 / 3 or Tab · Brake S for full stop & reverse'
                      }
                    >
                      {lang === 'ru' ? opt.ru : opt.en}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 bg-[#060913]/92 border border-white/15 rounded-xl px-3 py-1.5">
                <Flame
                  className={`w-3.5 h-3.5 shrink-0 ${
                    hud.nitroActive ? 'text-cyan-300' : 'text-cyan-500'
                  }`}
                />
                <div className="w-28 sm:w-36 h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-100 ${
                      hud.nitroActive ? 'bg-white' : 'bg-cyan-400'
                    }`}
                    style={{ width: `${hud.nitroPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono-num font-bold text-cyan-300 whitespace-nowrap shrink-0 tabular-nums">
                  N2O {hud.nitroPct}%
                </span>

                {(mode === 'race' || mode === 'endless') && hud.empPct >= 100 && (
                  <button
                    onClick={() => setEmpTrigger((v) => v + 1)}
                    className="ml-1 px-2 py-0.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-extrabold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    EMP (E)
                  </button>
                )}
              </div>

              {showTouchControls && (
                <div className="flex items-center gap-1.5">
                  <button
                    onMouseDown={() => (touchInputRef.current.left = true)}
                    onMouseUp={() => (touchInputRef.current.left = false)}
                    onMouseLeave={() => (touchInputRef.current.left = false)}
                    onTouchStart={() => (touchInputRef.current.left = true)}
                    onTouchEnd={() => (touchInputRef.current.left = false)}
                    className="w-10 h-9 bg-[#060913]/90 active:bg-cyan-500/40 border border-white/15 rounded-xl flex items-center justify-center text-white shrink-0 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onMouseDown={() => (touchInputRef.current.right = true)}
                    onMouseUp={() => (touchInputRef.current.right = false)}
                    onMouseLeave={() => (touchInputRef.current.right = false)}
                    onTouchStart={() => (touchInputRef.current.right = true)}
                    onTouchEnd={() => (touchInputRef.current.right = false)}
                    className="w-10 h-9 bg-[#060913]/90 active:bg-cyan-500/40 border border-white/15 rounded-xl flex items-center justify-center text-white shrink-0 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    onMouseDown={() => (touchInputRef.current.down = true)}
                    onMouseUp={() => (touchInputRef.current.down = false)}
                    onMouseLeave={() => (touchInputRef.current.down = false)}
                    onTouchStart={() => (touchInputRef.current.down = true)}
                    onTouchEnd={() => (touchInputRef.current.down = false)}
                    className="px-2.5 h-9 bg-rose-500/25 active:bg-rose-500 active:text-white border border-rose-400/45 rounded-xl text-[11px] font-bold text-rose-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {lang === 'ru' ? 'ТОРМОЗ / R' : 'BRAKE / R'}
                  </button>
                  <button
                    onMouseDown={() => (touchInputRef.current.drift = true)}
                    onMouseUp={() => (touchInputRef.current.drift = false)}
                    onMouseLeave={() => (touchInputRef.current.drift = false)}
                    onTouchStart={() => (touchInputRef.current.drift = true)}
                    onTouchEnd={() => (touchInputRef.current.drift = false)}
                    className="px-3 h-9 bg-amber-500/25 active:bg-amber-400 active:text-slate-950 border border-amber-400/40 rounded-xl text-[11px] font-bold text-amber-300 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    DRIFT
                  </button>
                  <button
                    onMouseDown={() => (touchInputRef.current.up = true)}
                    onMouseUp={() => (touchInputRef.current.up = false)}
                    onMouseLeave={() => (touchInputRef.current.up = false)}
                    onTouchStart={() => (touchInputRef.current.up = true)}
                    onTouchEnd={() => (touchInputRef.current.up = false)}
                    className="px-3.5 h-9 bg-emerald-500/25 active:bg-emerald-400 active:text-slate-950 border border-emerald-400/40 rounded-xl text-[11px] font-bold text-emerald-300 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    GAS
                  </button>
                  <button
                    onMouseDown={() => (touchInputRef.current.nitro = true)}
                    onMouseUp={() => (touchInputRef.current.nitro = false)}
                    onMouseLeave={() => (touchInputRef.current.nitro = false)}
                    onTouchStart={() => (touchInputRef.current.nitro = true)}
                    onTouchEnd={() => (touchInputRef.current.nitro = false)}
                    className="px-3 h-9 bg-cyan-500/25 active:bg-cyan-400 active:text-slate-950 border border-cyan-400/40 rounded-xl text-[11px] font-bold text-cyan-300 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Zap className="w-3 h-3" />
                    N2O
                  </button>
                </div>
              )}
            </div>

            {/* Bottom-Right: Compact Portal-Sized Hypercar Speedometer */}
            {(() => {
              const maxDialSpeed = Math.max(
                320,
                Math.round(physicsSpec.maxSpeedKmh * 1.25)
              );
              const speedPct = Math.min(
                1,
                Math.max(0, hud.speedKmh / maxDialSpeed)
              );
              const radius = 80;
              const circumference = 2 * Math.PI * radius;
              const arcLength = circumference * (240 / 360);
              const dashOffset = arcLength * (1 - speedPct);

              const gearBadge = hud.nitroActive
                ? 'N2O'
                : hud.isReversing
                ? 'R'
                : hud.isParked || hud.speedKmh < 2
                ? 'N'
                : `G${Math.min(7, Math.max(1, Math.ceil(hud.speedKmh / 48)))}`;
              const rpmPct =
                hud.speedKmh < 2
                  ? 0.08
                  : hud.nitroActive
                  ? 1
                  : hud.isReversing
                  ? Math.min(0.85, 0.25 + (hud.speedKmh / 95) * 0.6)
                  : Math.min(1, 0.25 + ((hud.speedKmh % 48) / 48) * 0.75);
              const totalTicks = 29;
              const activeTicks = Math.round(speedPct * totalTicks);

              const needleDeg = 150 + speedPct * 240;
              const needleRad = (needleDeg * Math.PI) / 180;
              const needleTipX = 100 + Math.cos(needleRad) * 68;
              const needleTipY = 100 + Math.sin(needleRad) * 68;
              const needleTailX = 100 - Math.cos(needleRad) * 14;
              const needleTailY = 100 - Math.sin(needleRad) * 14;

              const scaleMarks = [0, 60, 120, 180, 240, 300, 360];

              return (
                <div className="relative w-32 h-32 md:w-36 md:h-36 flex items-center justify-center shrink-0 select-none">
                  <svg
                    viewBox="0 0 200 200"
                    className="w-full h-full overflow-visible drop-shadow-[0_8px_20px_rgba(0,0,0,0.8)]"
                  >
                    <defs>
                      <linearGradient
                        id="heroHypercarSpeedGrad"
                        x1="0%"
                        y1="100%"
                        x2="100%"
                        y2="0%"
                      >
                        <stop offset="0%" stopColor={activePaint.neon} />
                        <stop offset="50%" stopColor="#38bdf8" />
                        <stop offset="78%" stopColor="#f59e0b" />
                        <stop offset="100%" stopColor="#f43f5e" />
                      </linearGradient>
                      <radialGradient id="hypercarCarbonFace" cx="50%" cy="45%" r="55%">
                        <stop offset="0%" stopColor="#0f172a" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#020409" stopOpacity="0.95" />
                      </radialGradient>
                    </defs>

                    <circle
                      cx="100"
                      cy="100"
                      r="94"
                      fill="url(#hypercarCarbonFace)"
                      stroke="rgba(226, 232, 240, 0.22)"
                      strokeWidth="2"
                    />

                    <circle
                      cx="100"
                      cy="100"
                      r={radius}
                      fill="none"
                      stroke="rgba(15, 23, 42, 0.95)"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={`${arcLength} ${circumference}`}
                      transform="rotate(150 100 100)"
                    />

                    <circle
                      cx="100"
                      cy="100"
                      r={radius}
                      fill="none"
                      stroke="url(#heroHypercarSpeedGrad)"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={`${arcLength} ${circumference}`}
                      strokeDashoffset={dashOffset}
                      transform="rotate(150 100 100)"
                    />

                    {Array.from({ length: totalTicks }).map((_, i) => {
                      const frac = i / (totalTicks - 1);
                      const deg = 150 + frac * 240;
                      const rad = (deg * Math.PI) / 180;
                      const isMajor = i % 4 === 0;
                      const rInner = isMajor ? 62 : 66;
                      const rOuter = 71;
                      const x1 = 100 + Math.cos(rad) * rInner;
                      const y1 = 100 + Math.sin(rad) * rInner;
                      const x2 = 100 + Math.cos(rad) * rOuter;
                      const y2 = 100 + Math.sin(rad) * rOuter;
                      const lit = i <= activeTicks && hud.speedKmh > 0;
                      const strokeColor = !lit
                        ? 'rgba(148, 163, 184, 0.3)'
                        : frac > 0.8
                        ? '#f43f5e'
                        : frac > 0.6
                        ? '#f59e0b'
                        : activePaint.neon;

                      return (
                        <line
                          key={i}
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={strokeColor}
                          strokeWidth={isMajor ? 2.4 : 1.2}
                          strokeLinecap="round"
                        />
                      );
                    })}

                    {scaleMarks.map((spdVal, idx) => {
                      const frac = idx / (scaleMarks.length - 1);
                      const deg = 150 + frac * 240;
                      const rad = (deg * Math.PI) / 180;
                      const tx = 100 + Math.cos(rad) * 50;
                      const ty = 100 + Math.sin(rad) * 50;
                      const isPassed = hud.speedKmh >= spdVal;
                      return (
                        <text
                          key={spdVal}
                          x={tx}
                          y={ty}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill={isPassed ? '#f8fafc' : 'rgba(148, 163, 184, 0.5)'}
                          fontSize="8"
                          fontWeight="800"
                          fontFamily="JetBrains Mono, monospace"
                        >
                          {spdVal}
                        </text>
                      );
                    })}

                    <line
                      x1={needleTailX}
                      y1={needleTailY}
                      x2={needleTipX}
                      y2={needleTipY}
                      stroke={hud.nitroActive ? '#22d3ee' : '#f43f5e'}
                      strokeWidth="2.5"
                      strokeLinecap="round"
                    />
                    <circle
                      cx="100"
                      cy="100"
                      r="34"
                      fill="rgba(5, 8, 18, 0.92)"
                      stroke={activePaint.neon}
                      strokeOpacity="0.4"
                      strokeWidth="1.4"
                    />
                  </svg>

                  <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[8px] font-display font-bold tracking-wider border mb-0.5 ${
                        hud.isReversing
                          ? 'bg-rose-500/25 text-rose-200 border-rose-400/50'
                          : hud.isParked
                          ? 'bg-amber-500/20 text-amber-200 border-amber-400/40'
                          : 'bg-slate-900/90 text-cyan-300 border-white/15'
                      }`}
                    >
                      {gearBadge}
                    </span>

                    <div className="font-display font-black text-2xl md:text-3xl tracking-tight leading-none font-mono-num text-white tabular-nums">
                      {hud.speedKmh}
                    </div>

                    <div
                      className="text-[8px] tracking-[2.5px] mt-0.5 font-extrabold"
                      style={{ color: activePaint.neon }}
                    >
                      {t('speedUnit', lang)}
                    </div>

                    <div className="flex items-center gap-0.5 mt-1">
                      {Array.from({ length: 8 }).map((_, idx) => {
                        const segActive = idx / 8 < rpmPct;
                        return (
                          <div
                            key={idx}
                            className={`w-1.5 h-1 rounded-[1px] ${
                              segActive ? 'bg-cyan-400' : 'bg-slate-800'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* ==================== PAUSE & ESC MENU MODAL ==================== */}
      {isPaused && !summary && mode !== 'garage' && (
        <div className="fixed inset-0 z-30 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-950 border border-white/15 rounded-2xl p-6 flex flex-col gap-4 text-center shadow-2xl">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">
                {t('pauseTitle', lang)}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                {t('pauseSubtitle', lang)}
              </p>
            </div>

            <button
              onClick={() => setIsPaused(false)}
              className="w-full py-3 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm rounded-xl transition-colors cursor-pointer"
            >
              {t('resumeBtn', lang)}
            </button>

            {/* Dedicated Save Run with Name button right on Pause! */}
            <button
              onClick={handleOpenSaveWithName}
              className="w-full py-2.5 px-4 bg-cyan-500/20 hover:bg-cyan-500/35 border border-cyan-400/50 text-cyan-300 font-display font-bold text-sm rounded-xl shadow-[0_0_20px_rgba(6,182,212,0.25)] flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Save className="w-4 h-4 text-cyan-400" />
              <span>{t('pauseSaveBtn', lang)}</span>
            </button>

            {/* Load Saved Runs & Checkpoints */}
            <button
              onClick={() => setShowSavesManagerModal(true)}
              className="w-full py-2.5 px-4 bg-slate-900/90 hover:bg-slate-800 border border-white/20 text-slate-200 font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <FolderOpen className="w-4 h-4 text-amber-400" />
              <span>{t('pauseLoadBtn', lang)} ({namedSlots.length})</span>
            </button>

            <button
              onClick={() => startMode(mode)}
              className="w-full py-2 px-4 bg-slate-900 hover:bg-slate-800 border border-white/10 text-slate-300 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
            >
              {t('restartBtn', lang)}
            </button>

            <button
              onClick={() => {
                setIsPaused(false);
                setMode('garage');
              }}
              className="w-full py-2.5 px-4 bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-rose-200 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
            >
              {t('backToGarageBtn', lang)} (ESC)
            </button>
          </div>
        </div>
      )}

      {/* ==================== SESSION SUMMARY, REVIVE AD & X2 AD REWARD MODAL ==================== */}
      {summary && (
        <div className="fixed inset-0 z-30 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-950 border border-white/15 rounded-2xl p-6 flex flex-col gap-4 shadow-2xl">
            <div className="text-center">
              <p className="text-xs font-semibold text-cyan-400">
                {activeCarSpec.brand} · {activeCarSpec.name}
              </p>
              <h2 className="font-display text-2xl font-bold text-white mt-1">
                {summary.mode === 'freeworld'
                  ? t('freeWorldDoneTitle', lang)
                  : summary.crashed
                  ? t('raceCrashedTitle', lang)
                  : t('raceFinishedTitle', lang)}
              </h2>
            </div>

            {/* Second Chance / Revive Ad Button when crashed! */}
            {summary.crashed && !revivedOnce && (
              <button
                onClick={handleReviveAd}
                className="w-full py-3 px-4 bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-display font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Shield className="w-4 h-4" />
                {t('reviveAdBtn', lang)}
              </button>
            )}

            <div className="space-y-2 bg-slate-900/80 border border-white/10 rounded-xl p-4 text-sm">
              {(summary.mode === 'race' || summary.mode === 'circuit') && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">{t('yourPlace', lang)}</span>
                  <span className="font-mono-num font-bold text-amber-400">
                    #{summary.position} / {summary.totalRacers}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-400">
                  {t('distanceCovered', lang)}
                </span>
                <span className="font-mono-num font-semibold text-white">
                  {summary.distanceMeters} m
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">
                  {t('jumpsPerformed', lang)}
                </span>
                <span className="font-mono-num font-semibold text-cyan-300">
                  {summary.jumpsCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">
                  {t('coinsCollected', lang)}
                </span>
                <span className="font-mono-num font-semibold text-amber-300">
                  +{summary.roadCoins}
                </span>
              </div>

              {/* Separate Collected Currencies Breakdown ($ / € / ₿) */}
              <div className="flex items-center justify-between text-xs bg-slate-950/80 border border-white/10 rounded-lg px-3 py-2">
                <span className="text-slate-400">
                  {lang === 'ru' ? 'По валютам ($ / € / ₿)' : 'By Currency ($ / € / ₿)'}
                </span>
                <div className="flex items-center gap-3 font-mono-num font-bold">
                  <span className="text-emerald-400">
                    $ {summary.usdCollected}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-cyan-400">
                    € {summary.eurCollected}
                  </span>
                  <span className="text-slate-600">·</span>
                  <span className="text-amber-400">
                    ₿ {summary.btcCollected}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">
                  {t('driftBonusCoins', lang)}
                </span>
                <span className="font-mono-num font-semibold text-cyan-300">
                  +{summary.driftBonusCoins}
                </span>
              </div>
              {summary.placePrizeCoins > 0 && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">
                    {t('placePrizeCoins', lang)}
                  </span>
                  <span className="font-mono-num font-semibold text-emerald-300">
                    +{summary.placePrizeCoins}
                  </span>
                </div>
              )}

              <div className="pt-2.5 border-t border-white/10 flex items-center justify-between text-base font-bold">
                <span className="text-white">{t('totalReward', lang)}</span>
                <span className="font-mono-num text-xl text-amber-400">
                  +
                  {rewardDoubled
                    ? summary.totalEarned * 2
                    : summary.totalEarned}{' '}
                  <Coins className="w-4 h-4 inline -mt-1" />
                </span>
              </div>
            </div>

            {!rewardDoubled && summary.totalEarned > 0 ? (
              <button
                onClick={handleDoubleSessionRewardAd}
                className="w-full py-3 px-4 bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Film className="w-4 h-4" />
                {t('doubleRewardAdBtn', lang)} (+{summary.totalEarned * 2})
              </button>
            ) : (
              rewardDoubled && (
                <div className="w-full py-2.5 px-4 bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-center text-xs font-bold rounded-xl">
                  {t('rewardDoubledBadge', lang)}
                </div>
              )
            )}

            <div className="flex items-center gap-3">
              <button
                onClick={() => startMode(summary.mode)}
                className="flex-1 py-2.5 px-4 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm rounded-xl transition-colors cursor-pointer"
              >
                {t('playAgainBtn', lang)}
              </button>
              <button
                onClick={() => {
                  setSummary(null);
                  setMode('garage');
                }}
                className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm rounded-xl transition-colors cursor-pointer"
              >
                {t('backToGarageBtn', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== REWARDED AD VIDEO SIMULATOR OVERLAY ==================== */}
      {adModal && adModal.active && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-lg flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-slate-900 border border-amber-400/40 rounded-2xl p-6 text-center flex flex-col items-center gap-4">
            <Film className="w-10 h-10 text-amber-400" />
            <h3 className="font-display text-lg font-bold text-white">
              {t('adModalTitle', lang)}
            </h3>
            <p className="text-xs text-slate-300">
              {t('adModalSubtitle', lang)}
            </p>
            <div className="w-16 h-16 rounded-full bg-amber-400/20 border-2 border-amber-400 flex items-center justify-center font-mono-num text-2xl font-bold text-amber-300">
              {adModal.secondsLeft}
            </div>
            <span className="text-xs text-slate-400">
              {t('adModalSec', lang)}
            </span>
          </div>
        </div>
      )}

      {/* ==================== LAUNCH PROFILE SELECTION SCREEN ==================== */}
      {showLaunchProfileModal && !showResetConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-2xl flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#070b16]/95 border border-cyan-500/40 rounded-2xl p-6 shadow-[0_0_60px_rgba(6,182,212,0.25)] flex flex-col gap-5 text-center">
            {/* Header Badge */}
            <div className="flex flex-col items-center gap-1.5">
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center shadow-[0_0_20px_rgba(34,211,238,0.4)]">
                <UserCheck className="w-6 h-6 text-cyan-300" />
              </div>
              <h2 className="font-display text-lg md:text-xl font-black text-white tracking-wide">
                {t('launchProfileTitle', lang)}
              </h2>
              <p className="text-xs text-slate-300">
                {t('launchProfileSubtitle', lang)}
              </p>
            </div>

            {/* Profile Overview Card */}
            <div className="bg-[#04060d]/90 border border-white/10 rounded-xl p-4 text-left flex flex-col gap-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
                <span className="text-xs text-slate-400">{t('activeCarLabel', lang)}</span>
                <span className="font-display text-sm font-bold text-amber-400">
                  {activeCarSpec.name}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-white/5 rounded-lg p-2.5 flex flex-col">
                  <span className="text-[11px] text-slate-400">Баланс монет</span>
                  <span className="font-mono-num text-sm font-bold text-amber-300 flex items-center gap-1 mt-0.5">
                    <Coins className="w-3.5 h-3.5 text-amber-400" />
                    {save.coins.toLocaleString()}
                  </span>
                </div>
                <div className="bg-white/5 rounded-lg p-2.5 flex flex-col">
                  <span className="text-[11px] text-slate-400">{t('racesWonLabel', lang)}</span>
                  <span className="font-mono-num text-sm font-bold text-emerald-300 mt-0.5">
                    {save.racesWon}
                  </span>
                </div>
                <div className="bg-white/5 rounded-lg p-2.5 flex flex-col">
                  <span className="text-[11px] text-slate-400">{t('bestDriftLabel', lang)}</span>
                  <span className="font-mono-num text-sm font-bold text-cyan-300 mt-0.5">
                    {save.bestDriftScore.toLocaleString()}
                  </span>
                </div>
                <div className="bg-white/5 rounded-lg p-2.5 flex flex-col">
                  <span className="text-[11px] text-slate-400">{t('distanceRecordLabel', lang)}</span>
                  <span className="font-mono-num text-sm font-bold text-purple-300 mt-0.5">
                    {(save.bestDistance / 1000).toFixed(1)} км
                  </span>
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                <span>{t('profileLastSaved', lang)}</span>
                <span className="font-mono-num text-slate-300 font-medium">
                  {saveManager.getSaveInfo().savedAtFormatted}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col gap-2.5">
              <button
                onClick={handleContinueProfile}
                className="w-full py-3.5 px-4 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-display font-black text-sm tracking-wide rounded-xl shadow-[0_0_24px_rgba(6,182,212,0.4)] transition-all flex flex-col items-center justify-center cursor-pointer"
              >
                <span>{t('continueCareerBtn', lang)}</span>
                <span className="text-[10px] font-normal opacity-85">
                  {t('continueCareerDesc', lang)}
                </span>
              </button>

              {namedSlots.length > 0 && (
                <button
                  onClick={() => {
                    setShowLaunchProfileModal(false);
                    setShowSavesManagerModal(true);
                  }}
                  className="w-full py-2.5 px-4 bg-slate-900/90 hover:bg-slate-800 border border-cyan-400/30 hover:border-cyan-400/60 text-cyan-300 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
                  <span>{t('savesManagerTitle', lang)} ({namedSlots.length})</span>
                </button>
              )}

              <button
                onClick={() => setShowResetConfirmModal(true)}
                className="w-full py-2.5 px-4 bg-slate-900/80 hover:bg-rose-950/40 border border-white/15 hover:border-rose-500/50 text-slate-300 hover:text-rose-200 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-400" />
                <span>{t('startNewGameBtn', lang)}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== RESET CONFIRMATION DIALOG ==================== */}
      {showResetConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-2xl flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#090b14] border border-rose-500/50 rounded-2xl p-6 shadow-[0_0_50px_rgba(244,63,94,0.3)] flex flex-col gap-4 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-500/20 border border-rose-500/50 mx-auto flex items-center justify-center text-rose-400">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="flex flex-col gap-1.5">
              <h3 className="font-display text-lg font-bold text-white">
                {t('startNewGameConfirmTitle', lang)}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t('startNewGameConfirmDesc', lang)}
              </p>
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setShowResetConfirmModal(false)}
                className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer"
              >
                {t('cancelBtn', lang)}
              </button>
              <button
                onClick={handleResetToNewGame}
                className="flex-1 py-2.5 px-4 bg-rose-600 hover:bg-rose-500 text-white font-display font-bold text-xs rounded-xl shadow-[0_0_20px_rgba(225,29,72,0.4)] transition-colors cursor-pointer"
              >
                {t('confirmResetBtn', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== IN-GARAGE PROFILE STATS MODAL ==================== */}
      {showProfileStatsModal && !showResetConfirmModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xl flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#070b16]/95 border border-cyan-500/40 rounded-2xl p-6 shadow-[0_0_50px_rgba(6,182,212,0.25)] flex flex-col gap-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <UserCheck className="w-5 h-5 text-cyan-400" />
                <h3 className="font-display text-base font-bold text-white">
                  {t('careerStats', lang)}
                </h3>
              </div>
              <button
                onClick={() => setShowProfileStatsModal(false)}
                className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer text-sm"
              >
                ✕
              </button>
            </div>

            <div className="bg-[#04060d]/90 border border-white/10 rounded-xl p-4 flex flex-col gap-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">{t('activeCarLabel', lang)}</span>
                <span className="font-bold text-amber-400">{activeCarSpec.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Гараж (открыто машин):</span>
                <span className="font-mono-num font-bold text-white">
                  {save.unlockedCars.length} / {CAR_CATALOG.length}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">{t('racesWonLabel', lang)}</span>
                <span className="font-mono-num font-bold text-emerald-400">{save.racesWon}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">{t('bestDriftLabel', lang)}</span>
                <span className="font-mono-num font-bold text-cyan-400">{save.bestDriftScore.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">{t('distanceRecordLabel', lang)}</span>
                <span className="font-mono-num font-bold text-purple-400">{(save.bestDistance / 1000).toFixed(1)} км</span>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                <span>{t('profileLastSaved', lang)}</span>
                <span className="font-mono-num text-slate-300 font-medium">
                  {saveManager.getSaveInfo().savedAtFormatted}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                setShowProfileStatsModal(false);
                setShowSavesManagerModal(true);
              }}
              className="w-full py-2 px-3 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 text-cyan-300 font-semibold text-xs rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <FolderOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>{t('savesManagerTitle', lang)} ({namedSlots.length})</span>
            </button>

            <div className="flex items-center gap-3 pt-1">
              <button
                onClick={() => setShowResetConfirmModal(true)}
                className="flex-1 py-2.5 px-3 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs font-semibold rounded-xl flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                {t('startNewGameBtn', lang)}
              </button>
              <button
                onClick={() => setShowProfileStatsModal(false)}
                className="flex-1 py-2.5 px-3 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs rounded-xl transition-colors cursor-pointer"
              >
                {lang === 'ru' ? 'Закрыть' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== SAVE RUN WITH NAME MODAL (PAUSE SAVE) ==================== */}
      {showSaveWithNameModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-2xl flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-[#070b16]/95 border border-cyan-500/50 rounded-2xl p-6 shadow-[0_0_60px_rgba(6,182,212,0.3)] flex flex-col gap-4 text-left">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
                  <Save className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm md:text-base font-bold text-white">
                    {t('saveWithNameTitle', lang)}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {t('saveWithNameSubtitle', lang)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSaveWithNameModal(false)}
                className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer text-sm"
              >
                ✕
              </button>
            </div>

            {/* Current Snapshot Telemetry Pill */}
            <div className="bg-[#04060e] border border-white/10 rounded-xl p-3 flex items-center justify-between text-xs">
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
                  {mode.toUpperCase()} · {activeCarSpec.name}
                </span>
                <span className="font-mono-num font-bold text-amber-300">
                  {hud.distanceMeters.toLocaleString()} м · {hud.speedKmh} км/ч
                </span>
              </div>
              <div className="text-right">
                <span className="text-[10px] text-slate-400 block">Монеты заезда</span>
                <span className="font-mono-num font-bold text-emerald-400">
                  +{hud.sessionCoins} <Coins className="w-3 h-3 inline -mt-0.5" />
                </span>
              </div>
            </div>

            {/* Custom Name Input */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-300">
                {t('saveNameInputLabel', lang)}
              </label>
              <input
                type="text"
                value={customSaveName}
                onChange={(e) => setCustomSaveName(e.target.value)}
                placeholder={t('saveNamePlaceholder', lang)}
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-cyan-500/40 focus:border-cyan-400 rounded-xl text-white text-xs font-medium focus:outline-none focus:ring-1 focus:ring-cyan-400 transition-all"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveNamedSlot();
                }}
              />
            </div>

            {/* Quick Overwrite List if slots exist */}
            {namedSlots.length > 0 && (
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">
                  {lang === 'ru' ? 'Или перезаписать существующий слот:' : 'Or overwrite existing slot:'}
                </span>
                <div className="max-h-28 overflow-y-auto space-y-1 pr-1">
                  {namedSlots.slice(0, 4).map((s) => (
                    <button
                      key={s.id}
                      onClick={() => handleSaveNamedSlot(s.name, s.id)}
                      className="w-full text-left p-2 bg-slate-900/60 hover:bg-slate-800 border border-white/10 hover:border-cyan-400/30 rounded-lg text-xs flex items-center justify-between text-slate-300 hover:text-white transition-all cursor-pointer"
                    >
                      <span className="truncate max-w-[200px]">{s.name}</span>
                      <span className="text-[10px] text-cyan-400 shrink-0">
                        {lang === 'ru' ? 'Перезаписать' : 'Overwrite'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setShowSaveWithNameModal(false)}
                className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer"
              >
                {t('cancelBtn', lang)}
              </button>
              <button
                onClick={() => handleSaveNamedSlot()}
                className="flex-1 py-2.5 px-4 bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-display font-black text-xs rounded-xl shadow-[0_0_20px_rgba(6,182,212,0.4)] transition-all cursor-pointer"
              >
                {t('saveSlotBtn', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ALL NAMED SAVES & PROFILES MANAGER MODAL ==================== */}
      {showSavesManagerModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-2xl flex items-center justify-center p-4">
          <div className="w-full max-w-lg bg-[#070b16]/95 border border-cyan-500/40 rounded-2xl p-6 shadow-[0_0_60px_rgba(6,182,212,0.3)] flex flex-col gap-4 text-left max-h-[90vh]">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    {t('savesManagerTitle', lang)}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {t('savesManagerSubtitle', lang)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSavesManagerModal(false)}
                className="p-1 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer text-sm"
              >
                ✕
              </button>
            </div>

            {/* Active User Account Strip with Google login option */}
            <div className="bg-[#04060e] border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-slate-800 border border-white/15 flex items-center justify-center shrink-0">
                  {activeUser.provider === 'google' ? (
                    <span className="font-bold text-emerald-400 text-xs">G</span>
                  ) : (
                    <User className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                      {activeUser.provider === 'google' ? t('googleUserBadge', lang) : t('guestUserBadge', lang)}
                    </span>
                    {activeUser.provider === 'google' && (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block" />
                    )}
                  </div>
                  <div className="font-bold text-white truncate max-w-[200px]">
                    {activeUser.displayName}
                  </div>
                </div>
              </div>

              {activeUser.provider === 'google' ? (
                <button
                  onClick={handleLogoutToGuest}
                  className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[11px] font-semibold rounded-lg border border-white/10 transition-colors whitespace-nowrap cursor-pointer"
                >
                  {t('logoutGuestBtn', lang)}
                </button>
              ) : (
                <button
                  onClick={() => setShowGoogleLoginModal(true)}
                  className="px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-400/40 text-[11px] font-bold rounded-lg transition-colors whitespace-nowrap flex items-center gap-1 cursor-pointer"
                >
                  <LogIn className="w-3 h-3" />
                  {t('loginGoogleBtn', lang)}
                </button>
              )}
            </div>

            {/* Slots List */}
            <div className="flex-1 min-h-[160px] max-h-[340px] overflow-y-auto space-y-2 pr-1">
              {namedSlots.length === 0 ? (
                <div className="h-40 flex flex-col items-center justify-center text-center p-4 border border-dashed border-white/15 rounded-xl text-slate-400 text-xs gap-2">
                  <Save className="w-8 h-8 text-slate-600" />
                  <span>{t('emptySlotsNotice', lang)}</span>
                  {mode !== 'garage' && (
                    <button
                      onClick={handleOpenSaveWithName}
                      className="mt-1 px-3 py-1.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-400/40 rounded-lg text-xs font-semibold cursor-pointer"
                    >
                      {t('pauseSaveBtn', lang)}
                    </button>
                  )}
                </div>
              ) : (
                namedSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="bg-[#050812] border border-white/10 hover:border-cyan-400/40 rounded-xl p-3 flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-display text-xs md:text-sm font-bold text-white truncate">
                          {slot.name}
                        </span>
                        {slot.checkpoint ? (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 shrink-0">
                            {t('checkpointTag', lang)}
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-slate-800 text-slate-400 border border-white/10 shrink-0">
                            {t('garageTag', lang)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono-num">
                        <span className="text-amber-400 font-medium">
                          {slot.preview.carName}
                        </span>
                        <span>·</span>
                        <span>{slot.preview.coins.toLocaleString()} 🪙</span>
                        {slot.preview.distanceMeters > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-cyan-300">{slot.preview.distanceMeters} м</span>
                          </>
                        )}
                        <span>·</span>
                        <span className="text-slate-500">
                          {slot.preview.dateFormatted} {slot.preview.timeFormatted}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => handleLoadNamedSlot(slot)}
                        className="px-3 py-1.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs rounded-lg transition-colors cursor-pointer"
                      >
                        {slot.checkpoint ? t('resumeCheckpointBtn', lang) : t('continueCareerBtn', lang)}
                      </button>
                      <button
                        onClick={() => handleDeleteNamedSlot(slot.id)}
                        className="p-1.5 hover:bg-rose-950/40 text-slate-400 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                        title={t('deleteSlotBtn', lang)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer Actions */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
              <button
                onClick={() => {
                  setShowSavesManagerModal(false);
                  setShowResetConfirmModal(true);
                }}
                className="px-3 py-2 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t('startNewGameBtn', lang)}</span>
              </button>

              <button
                onClick={() => setShowSavesManagerModal(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer"
              >
                {lang === 'ru' ? 'Закрыть' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== GOOGLE USER AUTH MODAL ==================== */}
      {showGoogleLoginModal && (
        <div className="fixed inset-0 z-50 bg-black/90 backdrop-blur-2xl flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-[#070b16] border border-emerald-500/40 rounded-2xl p-6 shadow-[0_0_50px_rgba(16,185,129,0.3)] flex flex-col gap-4 text-left">
            <div className="flex items-center gap-2.5 pb-2 border-b border-white/10">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-400 font-bold text-sm">
                G
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-white">
                  {t('googleLoginModalTitle', lang)}
                </h3>
                <p className="text-[11px] text-slate-400">
                  {t('googleLoginModalSubtitle', lang)}
                </p>
              </div>
            </div>

            {/* Quick Email Selection Chip */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] text-slate-400">Быстрый выбор аккаунта:</span>
              <button
                type="button"
                onClick={() => setGoogleEmailInput('musicmen1508@gmail.com')}
                className="px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-emerald-400/30 text-emerald-300 rounded-xl text-xs font-medium text-left truncate flex items-center justify-between cursor-pointer"
              >
                <span>musicmen1508@gmail.com</span>
                <span className="text-[10px] text-slate-400 font-normal">Выбрать</span>
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-300">
                Google Email:
              </label>
              <input
                type="email"
                value={googleEmailInput}
                onChange={(e) => setGoogleEmailInput(e.target.value)}
                placeholder="user@gmail.com"
                className="w-full px-3.5 py-2.5 bg-slate-900 border border-white/20 focus:border-emerald-400 rounded-xl text-white text-xs font-medium focus:outline-none focus:ring-1 focus:ring-emerald-400"
              />
            </div>

            <div className="flex items-center gap-3 pt-2">
              <button
                onClick={() => setShowGoogleLoginModal(false)}
                className="flex-1 py-2.5 px-4 bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs rounded-xl transition-colors cursor-pointer"
              >
                {t('cancelBtn', lang)}
              </button>
              <button
                onClick={() => handleGoogleLogin(googleEmailInput)}
                className="flex-1 py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xs rounded-xl shadow-[0_0_20px_rgba(16,185,129,0.4)] transition-all cursor-pointer"
              >
                {t('googleLoginSubmit', lang)}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {saveToast && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 bg-[#060a14]/90 backdrop-blur-md border border-cyan-400/40 px-4 py-2 rounded-xl text-xs font-semibold text-cyan-300 shadow-[0_0_20px_rgba(6,182,212,0.4)] pointer-events-none transition-all">
          {saveToast}
        </div>
      )}
    </div>
  );
}
