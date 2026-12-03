# Единый реестр документации и технических правил Night Moto Race

Эта папка — **главный центр навигации и контроля** по всем текстовым и Markdown-документам проекта (28 ранее созданных файлов + 5 документов реестра в этой папке, итого 33 файла).

Существующие файлы в корне репозитория, `franchise_canon_megacity/` и `copilot_franchise_ideas/` оставлены на своих местах, чтобы не ломать ни одну существующую перекрёстную ссылку.

---

## Навигация по документам реестра (`docs/project_registry/`)

| Файл | Назначение |
|---|---|
| [`README.md`](./README.md) | Общий индекс всех проектных `.md`/`.txt`-файлов и порядок сопровождения |
| [`NAMED_NPCS_AND_ROUTES.md`](./NAMED_NPCS_AND_ROUTES.md) | **Именной реестр жителей, экипажей 102/103/ДПС и их маршрутов** (таблица `3/3/3/1`, повара, музыканты, школьники, семьи, спортсмены, аквапарк `bz=2`) |
| [`NPC_AND_WORLD_RULES.md`](./NPC_AND_WORLD_RULES.md) | **Железный устав инвариантов прохожих, посадки, киосков и 3D-сцен** (обязателен к проверке при любых правках NPC) |
| [`IMPLEMENTATION_LEDGER.md`](./IMPLEMENTATION_LEDGER.md) | **Матрица реального внедрения**: честная сверка всех файлов и ключевых фич с текущим кодом (`Внедрено в код` / `Частично` / `Не внедрено`) |
| [`PAST_NOTES_INBOX.md`](./PAST_NOTES_INBOX.md) | Приёмник и трекер заметок из прошлых бесед (шаблон для переноса `.md`-фрагментов, не сохранённых в файлах проекта) |

---

## Полный каталог всех 28 проектных файлов

### 1. Корень проекта (12 файлов)
1. [`ART_3D_PROMPTS_AND_AUDIO_ROADMAP.md`](../../ART_3D_PROMPTS_AND_AUDIO_ROADMAP.md) — арт-конституция освещения Three.js, PBR-промпты, аудиодвижок *Play Game Free Studio* и 7 спринтов развития
2. [`ASSET_LICENSES.md`](../../ASSET_LICENSES.md) — юридический статус процедурных 3D/аудио-ассетов и заметка по внешнему `ferrari_458_glb`
3. [`AUDIT_SAVE_SYSTEM.md`](../../AUDIT_SAVE_SYSTEM.md) — исторический аудит старой двухсистемной архитектуры сохранений (до внедрения `UnifiedSaveProfileV3`)
4. [`COMPENDIUM_BIKES_VEHICLES_GEAR.md`](../../COMPENDIUM_BIKES_VEHICLES_GEAR.md) — характеристики 5 супербайков, 50 классов трафика, шин и улучшений
5. [`CONCEPT_AND_3D_PROMPTS_MEGA_CITY.md`](../../CONCEPT_AND_3D_PROMPTS_MEGA_CITY.md) — концепт-документ 3D-сцен кварталов и промпты окружения
6. [`FRANCHISE_PASSPORT_NIGHT_MOTO_RACE.md`](../../FRANCHISE_PASSPORT_NIGHT_MOTO_RACE.md) — официальный паспорт франшизы «Night Moto Race»
7. [`GAME_DESIGN_AUDIT_AND_REDESIGN.md`](../../GAME_DESIGN_AUDIT_AND_REDESIGN.md) — инженерно-геймдизайнерский аудит текущего билда и этапы 1–4 развития
8. [`STORY_AND_WORLD_BIBLE.md`](../../STORY_AND_WORLD_BIBLE.md) — библия ночного мегаполиса 10×10, районов и игровых ролей
9. [`STORY_CAMPAIGN_VOL1_1_60.md`](../../STORY_CAMPAIGN_VOL1_1_60.md) — том I сюжетной кампании (главы 1–60)
10. [`STORY_CAMPAIGN_VOL2_61_120.md`](../../STORY_CAMPAIGN_VOL2_61_120.md) — том II сюжетной кампании (главы 61–120)
11. [`UNIFIED_SAVE_IMPLEMENTATION.md`](../../UNIFIED_SAVE_IMPLEMENTATION.md) — отчёт о реализации единой системы сохранений `UnifiedSaveProfileV3`
12. [`WORLD_FACTIONS_AND_120_NPCS.md`](../../WORLD_FACTIONS_AND_120_NPCS.md) — 6 фракций мегаполиса и каталог 120 канонических персонажей

### 2. Канон вселенной — `franchise_canon_megacity/` (7 файлов)
13. [`franchise_canon_megacity/README.md`](../../franchise_canon_megacity/README.md) — главная навигация по канону
14. [`franchise_canon_megacity/01_10_Eras_20_Events_and_Street_Legends.md`](../../franchise_canon_megacity/01_10_Eras_20_Events_and_Street_Legends.md) — 10 эпох, 20 событий и городские легенды
15. [`franchise_canon_megacity/02_10_Driving_Styles_and_City_Districts.md`](../../franchise_canon_megacity/02_10_Driving_Styles_and_City_Districts.md) — 10 стилей вождения и районы карты
16. [`franchise_canon_megacity/03_10_Year_Franchise_and_20_Story_Arcs.md`](../../franchise_canon_megacity/03_10_Year_Franchise_and_20_Story_Arcs.md) — 10-летняя франшизная линейка и 20 сюжетных арок
17. [`franchise_canon_megacity/04_Cinematic_Intro_and_Pacing_Lab.md`](../../franchise_canon_megacity/04_Cinematic_Intro_and_Pacing_Lab.md) — режиссура первых 3 минут и 3D-гаража
18. [`franchise_canon_megacity/05_New_Game_30s_Intro_Trailer_Spec.md`](../../franchise_canon_megacity/05_New_Game_30s_Intro_Trailer_Spec.md) — раскадровка 30-секундного трейлера
19. [`franchise_canon_megacity/06_Trailer_Synthesized_Music_PlayGameFreeStudio.md`](../../franchise_canon_megacity/06_Trailer_Synthesized_Music_PlayGameFreeStudio.md) — спецификация 6 синтезированных треков в `synthEngine.ts`

### 3. Архив черновиков и заметок — `copilot_franchise_ideas/` (9 файлов)
20. [`copilot_franchise_ideas/02_World_Bible_Night_Moto_Race.md`](../../copilot_franchise_ideas/02_World_Bible_Night_Moto_Race.md) — ранний каркас мироустройства
21. [`copilot_franchise_ideas/03_Lore_Master_Plan_Night_Moto_Race.md`](../../copilot_franchise_ideas/03_Lore_Master_Plan_Night_Moto_Race.md) — пошаговый мастер-план лора (уровни 0–4)
22. [`copilot_franchise_ideas/04_Factions_Characters_Contracts.md`](../../copilot_franchise_ideas/04_Factions_Characters_Contracts.md) — матрица 6 контрактов `MISSION_CATALOG` и фракций
23. [`copilot_franchise_ideas/05_Competitor_Analysis_Cyberpunk_MidnightClub_NFS.md`](../../copilot_franchise_ideas/05_Competitor_Analysis_Cyberpunk_MidnightClub_NFS.md) — конкурентный анализ жанра
24. [`copilot_franchise_ideas/06_Franchise_Roadmap_Night_Moto_Race.md`](../../copilot_franchise_ideas/06_Franchise_Roadmap_Night_Moto_Race.md) — ранняя дорожная карта v1.0–v3.0
25. [`copilot_franchise_ideas/Copilot_Franchise_Ideas_Notes.txt`](../../copilot_franchise_ideas/Copilot_Franchise_Ideas_Notes.txt) — текстовые правила привязки лора к реальным данным кода
26. [`copilot_franchise_ideas/Night_Moto_Race_Franchise_Draft.md`](../../copilot_franchise_ideas/Night_Moto_Race_Franchise_Draft.md) — черновик объединения режимов
27. [`copilot_franchise_ideas/Night_Moto_Race_Franchise.md`](../../copilot_franchise_ideas/Night_Moto_Race_Franchise.md) — краткая презентация концепции
28. [`copilot_franchise_ideas/NIGHT_MOTO_RACE_MASTER_BIBLE.md`](../../copilot_franchise_ideas/NIGHT_MOTO_RACE_MASTER_BIBLE.md) — обзорный прототип мастер-библии

---

## Регламент обновления документации

1. При добавлении нового `.md`-документа или фиксации новой идеи из чата сразу заносите строку в [`IMPLEMENTATION_LEDGER.md`](./IMPLEMENTATION_LEDGER.md) и [`PAST_NOTES_INBOX.md`](./PAST_NOTES_INBOX.md).
2. При любых изменениях в уличных NPC, киосках, терминалах, скамейках, подъездах или кварталах обязательно соблюдайте [`NPC_AND_WORLD_RULES.md`](./NPC_AND_WORLD_RULES.md) и запускайте автоматический аудит сцены.
