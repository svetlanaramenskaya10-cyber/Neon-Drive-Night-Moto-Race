import React, { useEffect } from 'react';
import { Car, Bike, ArrowRight } from 'lucide-react';
import {
  prefetchGameModule,
  startLauncherBackgroundPrefetch,
  stopLauncherBackgroundPrefetch,
} from '../game/launcherPrefetch';

interface GameLauncherHubProps {
  onSelectNeonDrive: () => void;
  onSelectNightMoto: () => void;
}

export const GameLauncherHub: React.FC<GameLauncherHubProps> = ({
  onSelectNeonDrive,
  onSelectNightMoto,
}) => {
  useEffect(() => {
    startLauncherBackgroundPrefetch();
    return () => {
      stopLauncherBackgroundPrefetch();
    };
  }, []);

  const handleSelectNeonDrive = () => {
    stopLauncherBackgroundPrefetch();
    onSelectNeonDrive();
  };

  const handleSelectNightMoto = () => {
    stopLauncherBackgroundPrefetch();
    onSelectNightMoto();
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#050811] text-white flex flex-col justify-between p-6 sm:p-10 select-none">
      {/* Minimal ambient depth gradient (pure CSS, zero WebGL overhead) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 22% 28%, rgba(34, 211, 238, 0.11), transparent 45%), radial-gradient(circle at 78% 72%, rgba(245, 158, 11, 0.09), transparent 48%)',
        }}
      />

      {/* Top minimal brand header */}
      <header className="relative z-10 flex items-center justify-between max-w-5xl w-full mx-auto">
        <div className="flex items-center gap-3">
          <span className="font-display font-black tracking-wider text-base sm:text-lg text-white">
            CYBER DRIVE
          </span>
          <span className="hidden sm:inline-block h-3.5 w-px bg-white/15" />
          <span className="text-[11px] font-semibold tracking-widest uppercase text-slate-400">
            by <span className="text-cyan-300/90">PlayGameFree Studio</span>
          </span>
        </div>
        <span className="text-xs text-slate-400 tracking-wide">
          Выберите режим игры
        </span>
      </header>

      {/* Main 2-Card Game Choice */}
      <main className="relative z-10 max-w-5xl w-full mx-auto my-auto grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* NEON DRIVE */}
        <button
          type="button"
          onClick={handleSelectNeonDrive}
          onPointerEnter={() => prefetchGameModule('neon_drift')}
          onFocus={() => prefetchGameModule('neon_drift')}
          onTouchStart={() => prefetchGameModule('neon_drift')}
          className="group text-left bg-[#090f20] hover:bg-[#0d152c] border border-cyan-500/25 hover:border-cyan-400/70 rounded-2xl p-7 sm:p-8 transition-all duration-200 flex flex-col justify-between min-h-[260px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-cyan-400/60"
        >
          <div>
            <div className="w-12 h-12 rounded-xl bg-cyan-500/12 border border-cyan-400/30 flex items-center justify-center text-cyan-300 mb-6">
              <Car className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black tracking-wide text-white">
              NEON DRIVE
            </h2>
            <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
              Гонки на гиперкарах, кольцевая трасса и свободный ночной дрифт
            </p>
          </div>

          <div className="mt-8 flex items-center justify-between pt-4 border-t border-white/10">
            <span className="font-display font-bold text-sm text-cyan-300 group-hover:text-cyan-200">
              Запустить гонку
            </span>
            <ArrowRight className="w-5 h-5 text-cyan-300 transition-transform duration-200 group-hover:translate-x-1" />
          </div>
        </button>

        {/* NIGHT MOTO RACE */}
        <button
          type="button"
          onClick={handleSelectNightMoto}
          onPointerEnter={() => prefetchGameModule('night_moto')}
          onFocus={() => prefetchGameModule('night_moto')}
          onTouchStart={() => prefetchGameModule('night_moto')}
          className="group text-left bg-[#090f20] hover:bg-[#0d152c] border border-amber-500/25 hover:border-amber-400/70 rounded-2xl p-7 sm:p-8 transition-all duration-200 flex flex-col justify-between min-h-[260px] cursor-pointer focus:outline-none focus:ring-2 focus:ring-amber-400/60"
        >
          <div>
            <div className="w-12 h-12 rounded-xl bg-amber-500/12 border border-amber-400/30 flex items-center justify-center text-amber-300 mb-6">
              <Bike className="w-6 h-6" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-black tracking-wide text-white">
              NIGHT MOTO RACE
            </h2>
            <p className="mt-2.5 text-sm text-slate-300 leading-relaxed">
              Открытый мегаполис на супербайке, городской трафик и доставка пиццы
            </p>
          </div>

          <div className="mt-8 flex items-center justify-between pt-4 border-t border-white/10">
            <span className="font-display font-bold text-sm text-amber-300 group-hover:text-amber-200">
              Выехать в город
            </span>
            <ArrowRight className="w-5 h-5 text-amber-300 transition-transform duration-200 group-hover:translate-x-1" />
          </div>
        </button>
      </main>

      <footer className="relative z-10 max-w-5xl w-full mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
        <span>Быстрый старт сразу в игру · 3D Гараж доступен в меню заезда</span>
        <span className="tracking-wide text-slate-400">
          PlayGameFree Studio · <span className="text-slate-300">playgamefree.app</span>
        </span>
      </footer>
    </div>
  );
};
