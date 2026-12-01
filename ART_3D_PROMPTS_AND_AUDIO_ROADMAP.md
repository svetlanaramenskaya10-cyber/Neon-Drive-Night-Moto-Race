# ДОРОЖНАЯ КАРТА 3D-АРТА И САУНДТРЕКА: «NIGHT MOTO RACE»

> **Технический фокус:** Конкретные визуальные спецификации PBR-материалов, ассетов Three.js, систем освещения/постобработки и процедурного звукового дизайна **Play Game Free Studio** в приложении к текущей архитектуре игры.

---

## 1. АРТ-КОНСТИТУЦИЯ И ОПТИЧЕСКИЙ ПАЙПЛАЙН THREE.JS

### 1.1. Цветовая и световая формула «Ночного Мегаполиса»
- **Ночное небо и горизонт (`highwayFogHex`):** Глубокое фиолетово-индиговое основание `#171133` с `FogExp2` плотностью `0.0031` (сухо) / `0.0034` (мокро) / `0.0045` (ливень) / `#2c1635` при `0.0029` (закат).
- **Световой баланс сцены:**
  - `AmbientLight`: `#221b3e`, интенсивность `0.68` (исключает выбеливание тёмных теней асфальта).
  - `HemisphereLight`: небо `#6c79a8`, земля `#1a1030`, интенсивность `1.12`.
  - `DirectionalLight` (лунный контурный свет): `#a8c0ff`, интенсивность `1.18`.
  - В 3D-гараже на подиуме (`#060913`): студийный `PMREMGenerator` environment map для чётких хромированных и лаковых бликов на обтекателях супербайка.
- **Тон-маппинг и HDR-свечение:**
  - `THREE.ACESFilmicToneMapping`, `toneMappingExposure = 1.25` (город) / `1.15` (гараж).
  - `UnrealBloomPass`: `strength = 0.42`, `radius = 0.32`, `threshold = 1.28` — светятся только истинные неоновые вывески, ксеноновые конусы, стоп-огни, светофоры и проблесковые маячки без «мутного ореола» на обычном бетоне.

### 1.2. Промпты для генерации 3D-ассетов и концептов (Hero Assets)

1. **Промпт: Супербайк Caliburn-M Hyper (Three.js / Blender PBR)**  
   *«Futuristic hyper-sport motorcycle, sculpted aerodynamic cobalt-blue (#0284c7) carbon fairing, glowing electric cyan (#00ffff) underglow neon tube strips, dual projector xenon headlights with crisp lens glare, twin exhaust silencers with heat-blued titanium tips, perforated brake discs and braided hydraulic lines, low-poly clean topology for 60fps Three.js PBR rendering, metallic clearcoat 0.9, zero text watermarks.»*
2. **Промпт: Уличный киоск «Хот-Дог • Бургер • Шаурма»**  
   *«Nighttime European/cyber-urban street-food kiosk booth, warm brushed stainless steel open serving window at 1.04m height, glowing back-lit menu board with hot-dog, burger and shawarma icons, chef character wearing toque apron holding spatula inside window, yellow/amber rooftop lightbox sign, portable sidewalk A-frame promo stand next to kiosk, PBR metal and painted aluminum textures.»*
3. **Промпт: Правительственный VIP-Кортеж (Limo + Black G-Wagen Escort)**  
   *«Stretched armored obsidian-black presidential sedan limousine with gold emblem, dark tinted windows, paired with boxy matte-black G-Class escort SUVs featuring roof-mounted alternating red and blue LED lightbar strobes, crisp grille strobe flashes, xenon headlight cones cutting through indigo night fog.»*
4. **Промпт: Маршрутка «ГАЗель-Сити» Линия М-7**  
   *«Urban white-and-yellow commuter minibus shuttle van, backlit yellow digital LED route display reading "М-7", large panoramic side windows showing 16-seat passenger cabin silhouettes, twin rear doors, roof ventilation hatch, realistic street-worn rubber tires.»*

---

## 2. САУНД-ДИЗАЙН И СТУДИЯ «PLAY GAME FREE STUDIO»

Подсистема звука целиком реализована программно через **Web Audio API** (`src/midnightRider/audio/synthEngine.ts`) без внешних MP3-зависимостей — мгновенный старт, ноль сетевых задержек и живая реакция на физику заезда.

### 2.1. Шесть авторских треков радиостанции (переключение `[N]`)
1. **`01. Night City Overdrive`** — Signature Synthwave · `132 BPM` · тональность `A1` (`Am – Fmaj7 – C – G`) + сольный гитарно-синтовый прорыв в Секции 4.
2. **`02. Sunset OutRun`** — Melodic OutRun Synthwave · `128 BPM` · `A1` (вдохновение классическим ретро-драйвом 80-х).
3. **`03. Club Pulse 2077`** — Night Club Bass House · `124 BPM` · `F#1` (`F#m7 – Amaj7 – E – Dmaj7`).
4. **`04. Cybernetic Rush`** — Driving Cyber-Electro · `134 BPM` · `E1` (агрессивный арпеджиатор под ночной трафик).
5. **`05. Velvet Afterhours`** — Melodic Night House · `122 BPM` · `G1` (атмосферные ночные плаки для круиза и работы на линии).
6. **`06. Starlight Autobahn`** — Euphoric Retrowave Anthem · `136 BPM` · `Bb1 / Dm` (финальный гимн скоростных рекордов).

### 2.2. Слой интерактивных эффектов фоли (Foley & Telemetry Audio)
- **Синтезатор двигателя байка:** Многогармонический осциллятор с динамическим сдвигом частоты от текущих оборотов (RPM) 6-ступенчатой КПП, отстрелами выхлопа на сбросе газа и свистом N2O.
- **Сцепление и тормоз:** Фильтрованный розовый шум визга покрышек при резких маневрах или заносе.
- **Городская акустика среды (3D-затухание по расстоянию):**
  - Механические щелчки и перезвон домофонов при входе жильцов в подъезды;
  - Акустическая гитара и аккордеон уличных музыкантов на бульварах;
  - Диспетчерский сигнал и стук баскетбольного мяча по щиту во дворах;
  - Перелив струй городских фонтанов;
  - Гул ночного ливня и шелест луж в погодном режиме `rain`.

---

## 3. СЕМЬ СПРИНТОВ РАЗВИТИЯ АРТА И ЗВУКА

1. **Спринт 1 (Завершён):** Калибровка ночной индиго-палитры (`0x171133`), порогов `UnrealBloomPass (1.28)` и эмиссивного контраста вывесок.
2. **Спринт 2 (Завершён):** Детализация уличного киоска хот-догов (повар, штендер, меню, очередь) и бесшовный цикл самокатной станции.
3. **Спринт 3 (План):** Расширение GLB-пула экзотических байков/машин с динамическим кэшем Draco-сжатия.
4. **Спринт 4 (План):** Проработанные ночные витрины с 3D-параллаксом интерьеров для торговых галерей *Шибуя-Плаза*.
5. **Спринт 5 (План):** Уникальные 3D-кабины для трамвая *«Неон-Лайн»* и троллейбуса *«Мегаполис»* с видом от первого лица.
6. **Спринт 6 (План):** Слой атмосферных звуков вертолёта ДПС и сирен кортежей с эффектом Доплера при встречном пролёте.
7. **Спринт 7 (План):** Динамическая адаптация аранжировки *Play Game Free Studio* (вход в боевую секцию Solo при скорости > 240 км/ч).
