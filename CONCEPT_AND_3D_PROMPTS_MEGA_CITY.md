# КОНЦЕПТ-ЛИСТ I: НОЧНОЙ МЕГАПОЛИС И 44 КЛЮЧЕВЫХ 3D-АССЕТА («NIGHT MOTO RACE»)

> **Формат документа:** Производственный арт- и промпт-справочник для главной игровой локации — **открытого квартала Деловой центр / Набережная Харбор** (сетка 260×260 м, жилая, коммерческая и дорожная инфраструктура), основанный на реальных процедурных модулях `cityBuildings.ts`, `streetProps.ts`, `moto3d.ts` и `car3d.ts`.

---

## 1. ПРОМПТ КЛЮЧЕВОЙ 2D-ДИОРАМЫ КВАРТАЛА (CONCEPT SHEET)

> **Master Diorama Prompt:**  
> *«Isometric / low-angle wide diorama of a vibrant cyberpunk-meets-real-world night metropolis crossroad under deep indigo sky (#171133) with crisp glowing moon. Six-lane wet dark asphalt boulevard with glowing lane lines, dedicated red-and-amber tramway tracks on inner lane, 4-way traffic light masts with ruby/emerald lenses, raised granite curb sidewalks with lowered wheelchair/vehicle ramps. Foreground features a detailed street-food hot-dog kiosk with backlit menu, visible chef in window and sidewalk A-frame promo board; next to it stands a row of 6 colorful rental electric scooters and a classic 72-apartment residential entrance with steel intercom door and stairs. Passing through the intersection: a white-and-yellow Gazelle marshrutka "М-7", a sleek cobalt superbike Caliburn-M with cyan underglow, and a black Mayor motorcade with G-Wagen red/blue roof strobes. ACESFilmic lighting, zero grey haze, clean vivid neon bloom.»*

---

## 2. РЕЕСТР 44 КЛЮЧЕВЫХ 3D-АССЕТОВ СЦЕНЫ

### Группа А. Дорожное полотно, мосты и регуляция (01–10)
1. **Six-Lane Asphalt Segment (`ROAD_WIDTH = 28m`):** Трёхслойное полотно с эмиссивной разметкой, картами луж (для пресетов `wet`/`rain`) и переменным радиусом дуг.
2. **4-Way Traffic Light Mast:** Стальная Г-образная мачта высотой 7.2 м с синхронными зелёными, мигающими зелёными, жёлтыми и красными линзами.
3. **Tramway Track Corridor (`ix % 4 === 0`):** Стальные рельсы, бетонные шпалы и опоры контактной сети.
4. **Harbor Canal Arch Bridge (`bz = 2`):** Косинусный арочный мост длиной 208 м и подъёмом 4.25 м со стальными перилами и набережной канала.
5. **Granite Curb & Lowered Driveway Apron:** 12-сантиметровый бордюр с плавным съездом (`getSegmentRampFactor`) к дворам, переходам и заправкам.
6. **Public Transit Stop Shelter:** Стеклянный павильон остановки с жёлтой табличкой маршрутов и скамейкой.
7. **Marshrutka Route Pillar («М-7»):** Выделенный указатель остановки маршрутного такси.
8. **Speed Bump Rubber Threshold:** Жёлто-чёрный лежачий полицейский у школ №1 и детских садов.
9. **Roadworks Barrier & Flashing Cone Pack:** Временные оранжевые барьеры и конусы препятствий на маршрутах.
10. **GAI Stationary Checkpost Booth:** Модульный пост ДПС у проспекта с прожектором и полосой досмотра.

### Группа B. Игровой транспорт и трафик-ядро (11–20)
11. **Kusanagi CT-3X Hero Superbike:** Двухколёсный риг с рулевой вилкой, наклоном крена и вращением тормозных дисков.
12. **Caliburn-M Hyper Hero Bike:** Флагманский спортбайк с длинным маятником и двойным проекторным светом.
13. **Gazelle «М-7» Marshrutka:** Микроавтобус с передним/боковым LED-табло маршрута и 16 пассажирскими местами.
14. **City Tram «Неон-Лайн» T-1..T-7:** Сочленённый красно-кремовый трамвай с пантографом под проводами.
15. **Mayor Limousine (`mayor_limo`):** Удлинённый бронированный лимузин мэра с флагами на крыльях и золотым декором.
16. **Mayor Escort SUV (`mayor_escort`):** Чёрный внедорожник сопровождения со стробоскопами на крыше и решётке радиатора.
17. **Ambulance 103 & Fire Truck 101:** Модульные спецмашины экстренных вызовов во дворы.
18. **Wedding White Limousine (`wedding_limo`):** Праздничный белый лимузин с цветочным декором.
19. **Ferrari 458 GLB & Koenigsegg Jesko:** Представители топовой линейки 50 трафик-классов.
20. **Rental Electric Scooter (6 цветов):** Компактный самокат с алюминиевой декой, стойкой руля и передней фарой.

### Группа C. Архитектура 64 типов и сервис-точки (21–32)
21. **Street-Food Hot-Dog Kiosk:** Киоск «ХОТ-ДОГ • БУРГЕР • ШАУРМА» с открытым окном выдачи 1.04 м, штендером, меню и поваром.
22. **Star Burger Drive-Thru Pavilion:** Ресторан быстрого питания с полосой подъезда авто, меню-бордом и окном выдачи.
23. **HyperCharge / Apex Fuel Canopy:** Навес ночной заправки с неоновым фризом, ТРК и стойкой октан-бустера.
24. **Apex Tire & СТО Garage Box:** Сервисные ворота с подъёмником и стеллажом 4 комплектов покрышек.
25. **Aqua Wash 24/7 Tunnel:** Проездная мойка со светодиодной аркой и вращающимися щётками.
26. **72-Apartment Residential Tower:** Многоэтажный дом со светящимися окнами разной теплоты, крыльцом, пандусом и открывающейся дверью с домофоном.
27. **Player Apartment Interior Diorama:** 3D-комната игрока, шахта лифта, окно на мегаполис и выходной коридор.
28. **Pizzeria Trio + Tokyo Cyber Slice:** 4 уникальных фасада пиццерий для старта доставки.
29. **Shibuya Plaza Shopping Mall & Cinema:** Стеклянные витрины с 48-плиточным атласом вывесок.
30. **Arasaka Corporate Skyscraper:** Высотная башня техно-сектора с вертолётной разметкой крыши.
31. **Cathedral of St. Nicholas:** Архитектурный собор с куполами среди жилых кварталов.
32. **Mayor City Hall («Мэрия Города»):** Монументальное административное здание с колоннами и подсветкой.

### Группа D. Уличный быт, дворовые зоны и персонажи (33–44)
33. **Articulated Citizen Rig (10+ архетипов):** Скелетная модель человека (повар, курьер, студент, пожилой, девушка, рэпер, музыкант, инспектор, фельдшер, строитель).
34. **Hand Prop Pack:** 3D-реквизит в руках — хот-дог, бургер, стакан кофе, банка газировки, пакет из *Маркет 24*, гитара, аккордеон, метла, лопатка повара, смартфон, трость.
35. **Sidewalk Scooter Dock & QR Terminal:** Парковочная планка на 6 слотов и светящийся терминал аренды.
36. **Outdoor Café Terrace Set:** Столики, стулья и уличные зонтики для 5 сидячих гостей.
37. **Yard Football Cage & Basketball Half-Court:** Металлическая сетка поля, баскетбольный щит, кольцо и анимированные мячи.
38. **Workout Calisthenics Rig:** Высокий турник и параллельные брусья с двумя точками IK-хвата.
39. **Skate & BMX Quarter-Pipe + Funbox:** Деревянно-металлические рампы для трюков в воздухе.
40. **Tennis & Ping-Pong Outdoor Tables:** Сетка, разметка корта и два зелёных теннисных стола.
41. **Pigeon 3D Animated Flock (9 птиц):** Клюющие семечки 3D-голуби на площади сквера.
42. **Children Playground (Swing & Sandbox):** Качели на цепях и деревянная песочница под присмотром родителя.
43. **Drink Vending Bank & Payment Terminal:** Автоматы газировки и терминалы оплаты с очередями жителей.
44. **Showroom Turntable Podium:** Зеркально-глянцевый подиум 3D-гаража со спот-подсветкой.
