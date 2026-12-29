import React, { useEffect, useState } from 'react';
import { LoadingMetrics, stagedLoader } from '../game/loading/stagedLoader';

interface CyberLoadingOverlayProps {
  onDismissToGarage?: () => void;
  isHighwayMode?: boolean;
  isReady?: boolean;
}

export const CyberLoadingOverlay: React.FC<CyberLoadingOverlayProps> = ({
  isReady = false,
}) => {
  const [metrics, setMetrics] = useState<LoadingMetrics>(() => stagedLoader.getMetrics());

  useEffect(() => {
    return stagedLoader.subscribe(setMetrics);
  }, []);

  if (isReady) {
    return null;
  }

  const pct = Math.max(12, Math.min(100, metrics.progressPct || 12));

  return (
    <div className="fixed inset-0 z-50 bg-[#050811] flex flex-col items-center justify-center p-6 text-white select-none">
      <div className="w-full max-w-xs space-y-4 text-center">
        <div className="font-display font-black tracking-wider text-xl text-amber-300">
          NIGHT MOTO RACE
        </div>
        <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
          <div
            className="h-full bg-amber-400 rounded-full transition-all duration-200 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="text-xs text-slate-400">
          {metrics.stageName || 'Загрузка ночного города...'}
        </div>
      </div>
    </div>
  );
};
