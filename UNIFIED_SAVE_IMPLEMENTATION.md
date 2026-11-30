# Отчёт о реализации Единой Системы Сохранений (Unified Save Architecture v3)

## 1. Изменённые и созданные файлы

| Файл | Статус | Роль и назначение |
|---|---|---|
| `/src/save/unifiedSaveAdapter.ts` | **Новый** | Ядро архитектуры `UnifiedSaveProfileV3` и класс `UnifiedSaveAdapter` (алиас `SaveAdapter`). Реализует все 12 требуемых методов, двухфазную атомарную запись, зеркальный бэкап и идемпотентную миграцию. |
| `/src/save/save-manager.ts` | **Обновлён** | Обратно-совместимый адаптер Neon Drift (машины). Интегрирован с `unifiedSaveAdapter`, сохраняет зеркальную запись в `playgamefree-neon-drift-save-v2`, сохраняет named slots и данные гаража. |
| `/src/midnightRider/save/saveManager.ts` | **Обновлён** | Обратно-совместимый адаптер Night Moto Race / Midnight Rider (байки и открытый город). Читает и синхронизирует состояние в `unifiedSaveAdapter`, сохраняя зеркальную запись в `neon_overdrive_save_schema_v2`. |
| `/scripts/test-unified-save.ts` | **Новый** | Комплексный автоматизированный тестовый сценарий, проверяющий все 7 критических кейсов миграции, целостности, защиты от перезаписи и восстановления. |

---

## 2. Новые функции и методы

### В классе `UnifiedSaveAdapter` (экземпляр `unifiedSaveAdapter`):

1. **`loadUnifiedProfile(): UnifiedSaveProfileV3`**
   - Загружает единый профиль с трехуровневой защитой: `UNIFIED_SAVE_KEY` → `UNIFIED_SAVE_TMP_KEY` (незавершенная транзакция) → `UNIFIED_SAVE_BACKUP_KEY` (автоматическое восстановление при повреждении основного ключа). При отсутствии данных вызывает `migrateLegacySaves()`.
2. **`saveUnifiedProfile(reason: string, immediate = false): boolean`**
   - Атомарно сохраняет профиль с поддержкой debounce (800ms) для частых событий геймплея и немедленной записи для критических действий (покупка, чекпоинт, переключение режима).
3. **`flush(): void`**
   - Принудительно сбрасывает таймер отложенной записи и немедленно коммитит состояние из оперативной памяти на диск.
4. **`listSlots(): UnifiedNamedSlotV3[]`**
   - Возвращает единый список именованных слотов сохранений для обоих режимов, отсортированный по времени последнего обновления.
5. **`createSlot(name: string, mode: 'neon_drift' | 'night_moto', checkpoint?: any): UnifiedNamedSlotV3`**
   - Создаёт изолированный именованный слот сохранения со снепшотом текущего состояния и превью (машина/байк, валюта, дистанция, чекпоинт). Ограничение до 30 слотов для предотвращения переполнения квоты.
6. **`loadSlot(slotId: string): UnifiedNamedSlotV3 | null`**
   - Восстанавливает выбранный снепшот в активное состояние соответствующего режима.
7. **`deleteSlot(slotId: string): boolean`**
   - Безопасно удаляет слот по его ID.
8. **`resetMode(mode: 'neon_drift' | 'night_moto' | 'all'): UnifiedSaveProfileV3`**
   - Сбрасывает выбранный режим (только машины или только мотоциклы) к заводским начальным параметрам, не затрагивая второй режим, либо выполняет полный сброс профиля.
9. **`exportSave(): string`**
   - Экспортирует весь единый профиль в форматированную JSON-строку.
10. **`importSave(jsonString: string): boolean`**
    - Валидирует и импортирует внешний JSON с предварительной проверкой схемы перед записью.
11. **`validateSave(data: unknown): data is UnifiedSaveProfileV3`**
    - Полная проверка типов и структуры профиля (версия схемы, gameId, наличие обоих состояний режимов).
12. **`migrateLegacySaves(): UnifiedSaveProfileV3`**
    - Безопасная идемпотентная миграция из всех существующих ключей без их удаления.

---

## 3. Финальная схема сохранения `UnifiedSaveProfileV3`

```typescript
export interface UnifiedSaveProfileV3 {
  schemaVersion: 3;
  gameId: 'playgamefree-neon-drift-night-moto';
  localUserId: string; // 'guest_pilot'
  activeMode: 'neon_drift' | 'night_moto';
  createdAt: number;
  updatedAt: number;
  lastSaveReason: string;
  gameVersion: '3.0.0';

  // 1. Состояние режима Neon Drift (автомобили)
  neonDriftState: {
    selectedCar: CarChassisId;
    unlockedCars: CarChassisId[];
    carPaint: Record<CarChassisId, { body: string; neon: string }>;
    carVisuals: Record<CarChassisId, CarVisualTuning>;
    coins: number;
    usdCount: number;
    eurCount: number;
    btcCount: number;
    upgrades: {
      engine: number;
      turbo: number;
      transmission: number;
      suspension: number;
      nitro: number;
      tires: number;
      brakes: number;
      magnet: number;
    };
    raceStats: {
      bestDistance: number;
      racesWon: number;
      bestDriftScore: number;
      totalJumps: number;
      totalNearMisses: number;
    };
    claimedMissions: string[];
    selectedBiome: TrackBiomeId;
    selectedStage: number;
    activeCheckpoint?: GameplayCheckpoint | null;
  };

  // 2. Состояние режима Night Moto Race / Midnight Rider (мотоциклы и открытый город)
  nightMotoRaceState: {
    selectedBike: BikeId;
    ownedBikes: BikeId[];
    bikePaints: Record<BikeId, BikePaintConfig>;
    tuningCredits: number;
    ownedTires: TireCompoundId[];
    equippedTire: TireCompoundId;
    ownedShowroomCars: number[];
    upgradeLevels: {
      engine: number;
      transmission: number;
      brakes: number;
      armor: number;
    };
    weatherPreset: WeatherPreset;
    cameraMode: MotoCameraMode;
    dashboardStyle: DashboardStyle;
    gearboxMode: TransmissionMode;
    openCityState?: {
      worldX: number;
      worldZ: number;
      headingYaw: number;
      speed: number;
      hp: number;
      score: number;
    } | null;
    stats: {
      bestDistance: number;
      totalNearMisses: number;
    };
    leaderboard: LeaderboardEntry[];
    // Плейсхолдеры под будущие миссии и профессии:
    missionState: {
      activeMissions: any[];
      completedMissionIds: string[];
    };
    professionState: {
      currentProfession: string | null;
      reputation: Record<string, number>;
    };
  };

  // 3. Общий профиль пилота
  sharedProfileState: {
    pilotName: string;
    totalPlaytimeSeconds: number;
    achievements: string[];
    accountTier: 'bronze' | 'silver' | 'gold' | 'cyber_legend';
  };

  // 4. Слоты сохранений
  slots: UnifiedNamedSlotV3[];

  // 5. Глобальные настройки
  settings: {
    lang: Language;
    soundMuted: boolean;
    musicMuted: boolean;
    masterVolume?: number;
    cameraModeCar?: CarCameraMode;
    touchControlsVisible?: boolean;
  };
}
```

---

## 4. Поведение миграции и гарантии безопасности

1. **Неразрушаемость (Non-destructive):**
   - Ни один старый ключ (`playgamefree-neon-drift-save-v2`, `playgamefree-neon-drift-named-slots-v2`, `neon_overdrive_save_schema_v2` и др.) **не удаляется**. Они остаются в `localStorage` как неприкосновенный резервный бэкап.
2. **Идемпотентность (Idempotency):**
   - Миграцию можно запускать любое количество раз подряд.
   - Списки слотов дедуплицируются по их уникальным `id`.
   - Разблокированные машины объединяются в единое множество (`Set`), исключая повторы.
   - Пройденные миссии объединяются без дублирования.
   - Валюта переносится один в один без умножения или начисления повторных бонусов.
3. **Двухфазная запись (Atomic Two-Phase Commit):**
   - Сначала JSON пишется в `unified_cyber_drive_save_v3_tmp`.
   - Проверяется длина и целостность записанной строки.
   - Только после верификации строка переносится в `unified_cyber_drive_save_v3` и дублируется в `unified_cyber_drive_save_v3_backup`.
4. **Автоматическое самовосстановление (Auto-healing from backup):**
   - Если основной ключ окажется повреждён (например, в результате внезапного закрытия вкладки или сбоя парсинга), адаптер автоматически перехватывает исключение и восстанавливает данные из зеркального бэкапа `unified_cyber_drive_save_v3_backup`.

---

## 5. Результаты тестирования (все 7 обязательных кейсов)

Тестовый прогон выполнен через автоматический тест-раннер: `npx tsx scripts/test-unified-save.ts`.

| № | Тестовый сценарий | Результат | Подробности проверки |
|---|---|---|---|
| **1** | Существующие данные гаража Neon Drift остаются без изменений | **PASSED** | Выбранная машина `gtr_r35`, список открытых авто, баланс 245,000 монет, валюты USD/EUR/BTC, уровни прокачки и завершённые миссии перенесены 1 в 1. Старый ключ остался нетронутым. |
| **2** | Существующие именованные слоты Neon Drift остаются доступными | **PASSED** | Слот `slot_123` со всеми метаданными, превью, расстоянием 3800м и чекпоинтом корректно импортирован в общий реестр `slots`. |
| **3** | Существующие данные байка и тюнинга Night Moto Race остаются без изменений | **PASSED** | Выбранный байк `shinobi`, 18,400 кредитов тюнинга, рекорд 7420м, 42 опасных сближения, установленные полуслики `track_slick`, приборная панель `moto_neon`, КПП `manual` сохранены. |
| **4** | Перезагрузка страницы восстанавливает оба режима | **PASSED** | Смоделирован полный перезапуск страницы с повторной инициализацией адаптера из хранилища. Балансы и прогресс обоих режимов восстановились без потерь. |
| **5** | Миграция выполняется повторно без дублирования данных | **PASSED** | Запуск миграции 2 раза подряд дал идентичное количество слотов (1 === 1), неизменное количество авто (23 === 23) и неизменный баланс (245,000 === 245,000). |
| **6** | Повреждение основного ключа не уничтожает валидный бэкап | **PASSED** | При искусственном повреждении JSON основного ключа `UNIFIED_SAVE_KEY` адаптер обнаружил сбой, успешно восстановил состояние из `UNIFIED_SAVE_BACKUP_KEY` и восстановил целостность. |
| **7** | Neon Drift и Night Moto Race не перезаписывают друг друга | **PASSED** | Модификация состояния автомобиля (смена на `bmw_m3_cyber`, начисление 45,000 монет) оставила байки нетронутыми. Последующая гонка на байке `caliburn` оставила состояние автомобиля полностью сохранным. |

---

## 6. Известные ограничения текущего шага (Шаг 1)

1. **Хранилище остаётся локальным (Local Storage):**
   - Настоящая облачная синхронизация (Firestore / Cloud SQL / Cloudflare) в рамках данного шага не подключалась в соответствии с техническим заданием.
2. **Гостевой идентификатор:**
   - Локальный пользователь остаётся `guest_pilot`. Настоящий Google OAuth и привязка к облачному аккаунту вынесены на последующие этапы.
3. **Плейсхолдеры будущих расширений:**
   - Поля `missionState` (активные задания) и `professionState` (профессии курьера, инкассатора, стритрейсера и репутация фракций) заложены в типизацию и схему, но их геймплейная логика будет активирована на следующих шагах дорожной карты.
