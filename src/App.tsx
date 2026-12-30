import React, { Suspense, useEffect, useState } from 'react';
import { GameLauncherHub } from './components/GameLauncherHub';

const NeonDriftApp = React.lazy(() => import('./NeonDriftApp'));
const MidnightRiderApp = React.lazy(() => import('./midnightRider/MidnightRiderApp'));

type ActiveGameMode = 'launcher' | 'neon_drift' | 'night_moto';

function SimpleChunkLoading({ title, accent }: { title: string; accent: 'cyan' | 'amber' }) {
  return (
    <div className="w-screen h-screen bg-[#050811] flex flex-col items-center justify-center p-6 text-white select-none">
      <div className="w-full max-w-xs space-y-4 text-center">
        <div
          className={`font-display font-black tracking-wider text-xl ${
            accent === 'cyan' ? 'text-cyan-300' : 'text-amber-300'
          }`}
        >
          {title}
        </div>
        <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
          <div
            className={`h-full w-2/3 rounded-full animate-pulse ${
              accent === 'cyan' ? 'bg-cyan-400' : 'bg-amber-400'
            }`}
          />
        </div>
        <div className="text-xs text-slate-400">Загрузка...</div>
      </div>
    </div>
  );
}

export default function App() {
  const [activeGame, setActiveGame] = useState<ActiveGameMode>('launcher');

  useEffect(() => {
    if (activeGame !== 'launcher') return;
    const timer = window.setTimeout(() => {
      void import('./midnightRider/MidnightRiderApp');
    }, 150);
    return () => window.clearTimeout(timer);
  }, [activeGame]);

  if (activeGame === 'night_moto') {
    return (
      <Suspense fallback={<SimpleChunkLoading title="NIGHT MOTO RACE" accent="amber" />}>
        <MidnightRiderApp
          onBackToNeonDrift={() => setActiveGame('neon_drift')}
          onBackToLauncher={() => setActiveGame('launcher')}
        />
      </Suspense>
    );
  }

  if (activeGame === 'neon_drift') {
    return (
      <Suspense fallback={<SimpleChunkLoading title="NEON DRIVE" accent="cyan" />}>
        <NeonDriftApp
          onLaunchNightMoto={() => setActiveGame('night_moto')}
          onBackToLauncher={() => setActiveGame('launcher')}
        />
      </Suspense>
    );
  }

  return (
    <GameLauncherHub
      onSelectNeonDrive={() => setActiveGame('neon_drift')}
      onSelectNightMoto={() => setActiveGame('night_moto')}
    />
  );
}

