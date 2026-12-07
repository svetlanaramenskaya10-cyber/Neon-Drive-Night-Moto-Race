import React, { useEffect } from 'react';
import { Briefcase, Check, Crown, Footprints, Gem, Glasses, Shield, Shirt, Sparkles, Watch, X } from 'lucide-react';
import {
  PLAYER_BAGS,
  PLAYER_BELTS,
  PLAYER_CHAINS,
  PLAYER_GLASSES,
  PLAYER_HATS,
  PLAYER_PANTS,
  PLAYER_PERFUMES,
  PLAYER_SHIRTS,
  PLAYER_SHOES,
  PLAYER_WATCHES,
  PlayerAppearanceConfig,
  PlayerBagId,
  PlayerBeltId,
  PlayerChainId,
  PlayerGlassesId,
  PlayerHatId,
  PlayerPantsId,
  PlayerPerfumeId,
  PlayerShirtId,
  PlayerShoesId,
  PlayerWatchId,
} from '../game/types';

interface WardrobeModalProps {
  appearance: PlayerAppearanceConfig;
  onChangeHat: (hatId: PlayerHatId) => void;
  onChangeGlasses: (glassesId: PlayerGlassesId) => void;
  onChangeChain: (chainId: PlayerChainId) => void;
  onChangeShirt: (shirtId: PlayerShirtId) => void;
  onChangePants: (pantsId: PlayerPantsId) => void;
  onChangeBelt: (beltId: PlayerBeltId) => void;
  onChangeBag: (bagId: PlayerBagId) => void;
  onChangeShoes: (shoesId: PlayerShoesId) => void;
  onChangeWatch: (watchId: PlayerWatchId) => void;
  onApplyPerfume: (perfumeId: Exclude<PlayerPerfumeId, 'none'>) => void;
  onClose: () => void;
}

export const WardrobeModal: React.FC<WardrobeModalProps> = ({
  appearance,
  onChangeHat,
  onChangeGlasses,
  onChangeChain,
  onChangeShirt,
  onChangePants,
  onChangeBelt,
  onChangeBag,
  onChangeShoes,
  onChangeWatch,
  onApplyPerfume,
  onClose,
}) => {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeHat = PLAYER_HATS.find((h) => h.id === appearance.hatId) ?? PLAYER_HATS[0];
  const activeGlasses = PLAYER_GLASSES.find((g) => g.id === appearance.glassesId) ?? PLAYER_GLASSES[0];
  const activeChain = PLAYER_CHAINS.find((c) => c.id === appearance.chainId) ?? PLAYER_CHAINS[0];
  const activeShirt = PLAYER_SHIRTS.find((s) => s.id === appearance.shirtId) ?? PLAYER_SHIRTS[0];
  const activePants = PLAYER_PANTS.find((p) => p.id === appearance.pantsId) ?? PLAYER_PANTS[0];
  const activeBelt = PLAYER_BELTS.find((b) => b.id === appearance.beltId) ?? PLAYER_BELTS[0];
  const activeBag = PLAYER_BAGS.find((b) => b.id === appearance.bagId) ?? PLAYER_BAGS[0];
  const activeShoes = PLAYER_SHOES.find((s) => s.id === appearance.shoesId) ?? PLAYER_SHOES[0];
  const activeWatch = PLAYER_WATCHES.find((w) => w.id === appearance.watchId) ?? PLAYER_WATCHES[0];
  const activePerfume = PLAYER_PERFUMES.find((f) => f.id === appearance.perfumeId) ?? null;

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center sm:justify-end bg-transparent p-3 sm:p-5 overflow-y-auto pointer-events-none"
    >
      <div className="pointer-events-auto relative w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl border border-white/15 bg-[#090d1a]/95 p-4 sm:p-5 text-slate-100 shadow-2xl space-y-4 my-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <div className="text-[11px] font-bold tracking-[0.18em] text-cyan-300 uppercase">
              ГАРДЕРОБНАЯ · ПЕНТХАУС №42
            </div>
            <h2 className="font-display text-lg sm:text-xl font-black text-white mt-0.5">
              Образ, Ремни, Сумки и Обувь
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Камера смотрит спереди — [Y] головной убор · [Z] поставить/взять сумку
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 transition hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Закрыть гардероб"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Active Look Summary Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-white/10 bg-[#0d1324] p-2.5 text-xs">
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Голова</div>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-white truncate">
              <span
                className="h-3 w-3 rounded-sm border border-white/30 shrink-0"
                style={{ backgroundColor: activeHat.swatchHex }}
              />
              <span className="truncate">{activeHat.name}</span>
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Верх</div>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-white truncate">
              <span
                className="h-3 w-3 rounded-sm border border-white/30 shrink-0"
                style={{ backgroundColor: activeShirt.swatchHex }}
              />
              <span className="truncate">{activeShirt.name}</span>
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Низ</div>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-white truncate">
              <span
                className="h-3 w-3 rounded-sm border border-white/30 shrink-0"
                style={{ backgroundColor: activePants.swatchHex }}
              />
              <span className="truncate">{activePants.name}</span>
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Обувь</div>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-white truncate">
              <span
                className="h-3 w-3 rounded-sm border border-white/30 shrink-0"
                style={{ backgroundColor: activeShoes.swatchHex }}
              />
              <span className="truncate">{activeShoes.name}</span>
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Ремень</div>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-white truncate">
              <span
                className="h-3 w-3 rounded-sm border border-white/30 shrink-0"
                style={{ backgroundColor: activeBelt.swatchHex }}
              />
              <span className="truncate">{activeBelt.name}</span>
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Сумка</div>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-white truncate">
              <span
                className="h-3 w-3 rounded-sm border border-white/30 shrink-0"
                style={{ backgroundColor: activeBag.swatchHex }}
              />
              <span className="truncate">{activeBag.name}</span>
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Часы</div>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-white truncate">
              <span
                className="h-3 w-3 rounded-full border border-white/30 shrink-0"
                style={{ backgroundColor: activeWatch.swatchHex }}
              />
              <span className="truncate">{activeWatch.name}</span>
            </div>
          </div>
          <div className="min-w-0">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Очки</div>
            <div className="mt-1 flex items-center gap-1.5 font-semibold text-white truncate">
              <span
                className="h-3 w-3 rounded-sm border border-white/30 shrink-0"
                style={{ backgroundColor: activeGlasses.swatchHex }}
              />
              <span className="truncate">{activeGlasses.name}</span>
            </div>
          </div>
          <div className="min-w-0 col-span-2 sm:col-span-4 border-t border-white/5 pt-1.5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-[10px] uppercase tracking-wider text-slate-400 shrink-0">Цепочка</span>
              <span
                className="h-3 w-3 rounded-full border border-white/30 shrink-0"
                style={{ backgroundColor: activeChain.swatchHex }}
              />
              <span className="font-semibold text-amber-200 truncate">{activeChain.name}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] uppercase tracking-wider text-slate-400">Аромат</span>
              <span className="font-semibold text-pink-300 truncate">
                {activePerfume ? activePerfume.name : 'Не нанесён'}
              </span>
            </div>
          </div>
        </div>

        {/* 1. Headwear & Baseball Caps */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <Crown className="h-3.5 w-3.5 text-sky-400" />
              <span>Головной убор и кепки</span>
            </div>
            <span className="text-[11px] text-sky-300 font-semibold">[Y] — снять / надеть</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PLAYER_HATS.map((hat) => {
              const selected = appearance.hatId === hat.id;
              return (
                <button
                  key={hat.id}
                  type="button"
                  onClick={() => onChangeHat(hat.id)}
                  className={`group relative flex flex-col justify-between rounded-xl border p-2 text-left transition cursor-pointer ${
                    selected
                      ? 'border-sky-400 bg-sky-500/15'
                      : 'border-white/10 bg-[#0e1426] hover:border-white/25 hover:bg-[#141c34]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="h-4 w-4 rounded-md border border-white/35 shadow-inner"
                      style={{
                        background: `linear-gradient(135deg, ${hat.swatchHex} 68%, ${hat.accentHex} 68%)`,
                      }}
                    />
                    {selected && <Check className="h-3.5 w-3.5 text-sky-300" />}
                  </div>
                  <div className="mt-1.5">
                    <div className="text-[11px] font-bold text-white leading-tight">{hat.name}</div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{hat.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 1B. Aviator Sunglasses */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <Glasses className="h-3.5 w-3.5 text-amber-300" />
              <span>Солнцезащитные очки</span>
            </div>
            <span className="text-[11px] text-slate-400">
              {appearance.hatId === 'moto_helmet' ? 'Скроются под шлемом' : 'Авиаторы'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {PLAYER_GLASSES.map((glasses) => {
              const selected = appearance.glassesId === glasses.id;
              return (
                <button
                  key={glasses.id}
                  type="button"
                  onClick={() => onChangeGlasses(glasses.id)}
                  className={`flex items-center gap-2 rounded-xl border p-2 text-left transition cursor-pointer ${
                    selected
                      ? 'border-amber-400 bg-amber-500/15'
                      : 'border-white/10 bg-[#0e1426] hover:border-white/25 hover:bg-[#141c34]'
                  }`}
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-md border border-white/35"
                    style={{
                      background: `linear-gradient(135deg, ${glasses.swatchHex} 55%, ${glasses.accentHex} 55%)`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold text-white truncate">{glasses.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{glasses.subtitle}</div>
                  </div>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* 1C. Neck Chains */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <Gem className="h-3.5 w-3.5 text-amber-300" />
              <span>Цепочки на шею</span>
            </div>
            <span className="text-[11px] text-slate-400">
              {appearance.hatId === 'moto_helmet' || appearance.shirtId === 'moto'
                ? 'Скрыта под мотоэкипом'
                : 'Серебро · Золото · Жетон'}
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PLAYER_CHAINS.map((chain) => {
              const selected = appearance.chainId === chain.id;
              return (
                <button
                  key={chain.id}
                  type="button"
                  onClick={() => onChangeChain(chain.id)}
                  className={`flex items-center gap-2 rounded-xl border p-2 text-left transition cursor-pointer ${
                    selected
                      ? 'border-amber-400 bg-amber-500/15'
                      : 'border-white/10 bg-[#0e1426] hover:border-white/25 hover:bg-[#141c34]'
                  }`}
                >
                  <span
                    className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                    style={{
                      background: `linear-gradient(135deg, ${chain.swatchHex} 58%, ${chain.accentHex} 58%)`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold text-white truncate">{chain.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{chain.subtitle}</div>
                  </div>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* 2. Tops: T-Shirts, Polos, Hoodies, Jackets & 3-Piece Suits */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <Shirt className="h-3.5 w-3.5 text-cyan-400" />
              <span>Верх: футболки, поло, худи, куртки, костюмы</span>
            </div>
            <span className="text-[11px] text-slate-400">{PLAYER_SHIRTS.length} моделей</span>
          </div>
          {(
            [
              { label: 'Футболки и поло', kinds: ['tshirt', 'polo'] },
              { label: 'Худи с капюшоном и куртки', kinds: ['hoodie', 'jacket', 'moto'] },
              { label: 'Классические костюмы-тройки', kinds: ['suit'] },
            ] as const
          ).map((grp) => {
            const items = PLAYER_SHIRTS.filter((s) => (grp.kinds as readonly string[]).includes(s.kind ?? 'tshirt'));
            return (
              <div key={grp.label} className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-cyan-300/85">
                  {grp.label}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {items.map((shirt) => {
                    const selected = appearance.shirtId === shirt.id;
                    return (
                      <button
                        key={shirt.id}
                        type="button"
                        onClick={() => onChangeShirt(shirt.id)}
                        className={`group relative flex flex-col justify-between rounded-xl border p-2 text-left transition cursor-pointer ${
                          selected
                            ? 'border-cyan-400 bg-cyan-500/15'
                            : 'border-white/10 bg-[#0e1426] hover:border-white/25 hover:bg-[#141c34]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="h-4 w-4 rounded-md border border-white/35 shadow-inner"
                            style={{
                              background: `linear-gradient(135deg, ${shirt.swatchHex} 65%, ${shirt.accentHex} 65%)`,
                            }}
                          />
                          {selected && <Check className="h-3.5 w-3.5 text-cyan-300" />}
                        </div>
                        <div className="mt-1.5">
                          <div className="text-[11px] font-bold text-white leading-tight truncate">{shirt.name}</div>
                          <div className="text-[10px] text-slate-400 truncate mt-0.5">{shirt.subtitle}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        {/* 3. Bottoms: Joggers, Shorts, Classic Suit Trousers & Moto */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-200">
              Низ: джоггеры, шорты и классические брюки
            </div>
            <span className="text-[11px] text-slate-400">{PLAYER_PANTS.length} моделей</span>
          </div>
          {(
            [
              { label: 'Спортивные джоггеры и мото', kinds: ['joggers', 'moto'] },
              { label: 'Летние шорты', kinds: ['shorts'] },
              { label: 'Классические брюки со стрелками', kinds: ['trousers'] },
            ] as const
          ).map((grp) => {
            const items = PLAYER_PANTS.filter((p) => (grp.kinds as readonly string[]).includes(p.kind ?? 'joggers'));
            return (
              <div key={grp.label} className="space-y-1.5">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300/85">
                  {grp.label}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {items.map((pants) => {
                    const selected = appearance.pantsId === pants.id;
                    return (
                      <button
                        key={pants.id}
                        type="button"
                        onClick={() => onChangePants(pants.id)}
                        className={`flex items-center gap-2 rounded-xl border p-2 text-left transition cursor-pointer ${
                          selected
                            ? 'border-cyan-400 bg-cyan-500/15'
                            : 'border-white/10 bg-[#0e1426] hover:border-white/25 hover:bg-[#141c34]'
                        }`}
                      >
                        <span
                          className="h-5 w-5 shrink-0 rounded-md border border-white/30"
                          style={{
                            background: `linear-gradient(135deg, ${pants.swatchHex} 65%, ${pants.accentHex} 65%)`,
                          }}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-bold text-white truncate">{pants.name}</div>
                          <div className="text-[10px] text-slate-400 truncate">{pants.subtitle}</div>
                        </div>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0 text-cyan-300" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </section>

        {/* 3B. Belts & Buckles */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <Shield className="h-3.5 w-3.5 text-emerald-300" />
              <span>Ремни и пряжки</span>
            </div>
            <span className="text-[11px] text-slate-400">Кожа · тактик · хром</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PLAYER_BELTS.map((belt) => {
              const selected = appearance.beltId === belt.id;
              return (
                <button
                  key={belt.id}
                  type="button"
                  onClick={() => onChangeBelt(belt.id)}
                  className={`flex items-center gap-2 rounded-xl border p-2 text-left transition cursor-pointer ${
                    selected
                      ? 'border-emerald-400 bg-emerald-500/15'
                      : 'border-white/10 bg-[#0e1426] hover:border-white/25 hover:bg-[#141c34]'
                  }`}
                >
                  <span
                    className="h-4 w-5 shrink-0 rounded-sm border border-white/35"
                    style={{
                      background: `linear-gradient(90deg, ${belt.swatchHex} 65%, ${belt.accentHex} 65%)`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-bold text-white truncate">{belt.name}</div>
                    <div className="text-[10px] text-slate-400 truncate">{belt.subtitle}</div>
                  </div>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0 text-emerald-300" />}
                </button>
              );
            })}
          </div>
        </section>

        {/* 3C. Wearable & Droppable Bags */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <Briefcase className="h-3.5 w-3.5 text-violet-300" />
              <span>Сумочки и мини-рюкзаки</span>
            </div>
            <span className="text-[11px] text-violet-300 font-semibold">[Z] — оставить / взять</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PLAYER_BAGS.map((bag) => {
              const selected = appearance.bagId === bag.id;
              return (
                <button
                  key={bag.id}
                  type="button"
                  onClick={() => onChangeBag(bag.id)}
                  className={`flex flex-col justify-between rounded-xl border p-2 text-left transition cursor-pointer ${
                    selected
                      ? 'border-violet-400 bg-violet-500/15'
                      : 'border-white/10 bg-[#0e1426] hover:border-white/25 hover:bg-[#141c34]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="h-4 w-4 rounded-md border border-white/35"
                      style={{
                        background: `linear-gradient(135deg, ${bag.swatchHex} 62%, ${bag.accentHex} 62%)`,
                      }}
                    />
                    {selected && <Check className="h-3.5 w-3.5 text-violet-300" />}
                  </div>
                  <div className="mt-1.5">
                    <div className="text-[11px] font-bold text-white leading-tight truncate">{bag.name}</div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{bag.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3D. Footwear: Sneakers, High-tops, Keds, Chelsea Boots */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <Footprints className="h-3.5 w-3.5 text-orange-300" />
              <span>Обувь: кроссовки, кеды, челси</span>
            </div>
            <span className="text-[11px] text-slate-400">Бренды и силуэты</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PLAYER_SHOES.map((shoe) => {
              const selected = appearance.shoesId === shoe.id;
              return (
                <button
                  key={shoe.id}
                  type="button"
                  onClick={() => onChangeShoes(shoe.id)}
                  className={`flex flex-col justify-between rounded-xl border p-2 text-left transition cursor-pointer ${
                    selected
                      ? 'border-orange-400 bg-orange-500/15'
                      : 'border-white/10 bg-[#0e1426] hover:border-white/25 hover:bg-[#141c34]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className="h-4 w-5 rounded-md border border-white/35 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${shoe.swatchHex} 60%, ${shoe.accentHex} 60%)`,
                      }}
                    />
                    {shoe.brand ? (
                      <span className="text-[9px] font-black tracking-wider uppercase text-orange-200/90 bg-white/5 px-1.5 py-0.5 rounded">
                        {shoe.brand}
                      </span>
                    ) : null}
                    {selected && <Check className="h-3.5 w-3.5 text-orange-300 shrink-0" />}
                  </div>
                  <div className="mt-1.5">
                    <div className="text-[11px] font-bold text-white leading-tight truncate">{shoe.name}</div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{shoe.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Smartwatches (6 colors) & Classic Watches */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <Watch className="h-3.5 w-3.5 text-amber-300" />
              <span>Смарт-часы и Классика</span>
            </div>
            <span className="text-[11px] text-slate-400">6 цветов OLED + хронографы</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {PLAYER_WATCHES.map((watch) => {
              const selected = appearance.watchId === watch.id;
              const isSmart = watch.id.startsWith('smart_');
              return (
                <button
                  key={watch.id}
                  type="button"
                  onClick={() => onChangeWatch(watch.id)}
                  className={`flex flex-col justify-between rounded-xl border p-2 text-left transition cursor-pointer ${
                    selected
                      ? 'border-amber-400 bg-amber-500/15'
                      : 'border-white/10 bg-[#0e1426] hover:border-white/25 hover:bg-[#141c34]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`h-4 w-4 border-2 ${isSmart ? 'rounded-[4px]' : 'rounded-full'}`}
                      style={{
                        backgroundColor: watch.swatchHex,
                        borderColor: watch.accentHex,
                      }}
                    />
                    {selected && <Check className="h-3.5 w-3.5 text-amber-300" />}
                  </div>
                  <div className="mt-1.5">
                    <div className="text-[11px] font-bold text-white leading-tight">{watch.name}</div>
                    <div className="text-[10px] text-slate-400 truncate mt-0.5">{watch.subtitle}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 5. Perfumes (Spray action) */}
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-200">
              <Sparkles className="h-3.5 w-3.5 text-pink-400" />
              <span>Парфюмерия</span>
            </div>
            <span className="text-[11px] text-pink-300">Свежесть +10 HP</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {PLAYER_PERFUMES.map((perfume) => {
              const selected = appearance.perfumeId === perfume.id;
              return (
                <button
                  key={perfume.id}
                  type="button"
                  onClick={() => onApplyPerfume(perfume.id as Exclude<PlayerPerfumeId, 'none'>)}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border p-2 text-left transition cursor-pointer ${
                    selected
                      ? 'border-pink-400 bg-pink-500/15'
                      : 'border-white/10 bg-[#0e1426] hover:border-white/25 hover:bg-[#141c34]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="h-6 w-4 shrink-0 rounded-md border border-white/40"
                      style={{
                        background: `linear-gradient(180deg, ${perfume.accentHex}, ${perfume.swatchHex})`,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-white truncate">{perfume.name}</div>
                      <div className="text-[10px] text-slate-400 truncate">{perfume.subtitle}</div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md border border-pink-400/50 bg-pink-500/20 px-2 py-1 text-[10px] font-bold text-pink-200">
                    {selected ? 'Обновить' : 'Нанести'}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 pt-3">
          <span className="text-[11px] text-slate-400">
            Вид спереди у зеркала обновляется в реальном времени
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-cyan-400 px-4 py-2 font-display text-xs font-black tracking-wide text-slate-950 transition hover:bg-cyan-300 cursor-pointer"
          >
            ГОТОВО [Esc]
          </button>
        </div>
      </div>
    </div>
  );
};


