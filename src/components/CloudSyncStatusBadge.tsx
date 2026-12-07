import React, { useEffect, useState, useRef } from 'react';
import {
  Cloud,
  CloudOff,
  Check,
  AlertTriangle,
  RefreshCw,
  HardDrive,
  User,
  ShieldCheck,
  X,
} from 'lucide-react';
import { cloudSaveAdapter, CloudSessionInfo, CloudSyncState } from '../save/cloudSaveAdapter';
import { saveManager } from '../save/save-manager';
import { portalBridge } from '../save/portal-bridge';

interface Props {
  className?: string;
  compact?: boolean;
}

export const CloudSyncStatusBadge: React.FC<Props> = ({ className = '', compact = false }) => {
  const [session, setSession] = useState<CloudSessionInfo>(cloudSaveAdapter.getSession());
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const unsubscribe = cloudSaveAdapter.subscribe((updated) => {
      setSession(updated);
      if (updated.syncState === 'conflict') {
        setIsOpen(true);
      }
    });
    return () => {
      unsubscribe();
    };
  }, []);

  // Close popover on outside click
  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

  const handleManualRetry = () => {
    try {
      const current = saveManager.loadGame();
      cloudSaveAdapter.syncToCloud(current, 'manual_user_retry', true);
    } catch (err) {
      console.warn('[CloudSyncStatusBadge] Retry error:', err);
    }
  };

  const handleResolveConflictUseCloud = () => {
    portalBridge.sendToParent('PLAYGAMEFREE_CONFLICT_RESOLVE', {
      choice: 'use_cloud',
      userId: session.userId,
    });
    setIsOpen(false);
  };

  const handleResolveConflictKeepLocal = () => {
    portalBridge.sendToParent('PLAYGAMEFREE_CONFLICT_RESOLVE', {
      choice: 'keep_local',
      userId: session.userId,
    });
    const current = saveManager.loadGame();
    cloudSaveAdapter.syncToCloud(current, 'overwrite_conflict_with_local', true);
    setIsOpen(false);
  };

  // Status visual configurations
  const getBadgeConfig = (state: CloudSyncState) => {
    switch (state) {
      case 'loading':
        return {
          icon: <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />,
          label: 'Связь...',
          shortLabel: 'SYNC',
          borderClass: 'border-cyan-500/40 hover:border-cyan-400',
          bgClass: 'bg-slate-950/90 text-cyan-300',
          badgeText: 'ПОДКЛЮЧЕНИЕ',
        };
      case 'saving':
        return {
          icon: <Cloud className="w-3.5 h-3.5 animate-pulse text-amber-400" />,
          label: 'Сохранение...',
          shortLabel: 'SAVING',
          borderClass: 'border-amber-500/50 hover:border-amber-400',
          bgClass: 'bg-slate-950/90 text-amber-300',
          badgeText: 'ОБЛАКО: СИНХР...',
        };
      case 'saved':
        return {
          icon: <Cloud className="w-3.5 h-3.5 text-emerald-400" />,
          label: 'Облако активно',
          shortLabel: 'CLOUD OK',
          borderClass: 'border-emerald-500/50 hover:border-emerald-400',
          bgClass: 'bg-slate-950/90 text-emerald-300',
          badgeText: 'ОБЛАКО: СИНХРОНИЗИРОВАНО',
        };
      case 'conflict':
        return {
          icon: <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />,
          label: 'Конфликт!',
          shortLabel: 'CONFLICT',
          borderClass: 'border-amber-500 hover:border-amber-400',
          bgClass: 'bg-slate-950/90 text-amber-300',
          badgeText: 'КОНФЛИКТ ВЕРСИЙ',
        };
      case 'error':
        return {
          icon: <CloudOff className="w-3.5 h-3.5 text-rose-400" />,
          label: 'Ошибка синхр.',
          shortLabel: 'ERR',
          borderClass: 'border-rose-500/60 hover:border-rose-400',
          bgClass: 'bg-slate-950/90 text-rose-300',
          badgeText: 'ОШИБКА ОБЛАКА',
        };
      case 'offline':
      default:
        return {
          icon: <HardDrive className="w-3.5 h-3.5 text-slate-400" />,
          label: 'Локально',
          shortLabel: 'LOCAL',
          borderClass: 'border-slate-700 hover:border-slate-500',
          bgClass: 'bg-slate-950/90 text-slate-300',
          badgeText: 'ЛОКАЛЬНЫЙ РЕЖИМ',
        };
    }
  };

  const config = getBadgeConfig(session.syncState);

  return (
    <div ref={containerRef} className={`relative inline-block font-mono text-xs select-none ${className}`}>
      {/* Trigger Button - Cyber HUD Style with zero-pill discipline */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-2.5 py-1.5 border transition-all duration-150 backdrop-blur-md cursor-pointer ${config.borderClass} ${config.bgClass}`}
        title={session.statusMessage}
        aria-label="Статус облачного сохранения"
      >
        <span className="flex items-center justify-center">{config.icon}</span>
        <span className="font-semibold tracking-wider uppercase text-[11px]">
          {compact ? config.shortLabel : config.label}
        </span>
        {session.isAuthenticated && (
          <span className="hidden sm:inline-block text-[10px] text-cyan-400/80 border-l border-slate-700 pl-2">
            {session.displayName}
          </span>
        )}
      </button>

      {/* Detail Popover Panel */}
      {isOpen && (
        <div
          className="absolute right-0 top-full mt-2 w-80 sm:w-96 p-4 z-50 border border-cyan-500/40 bg-slate-950/95 shadow-2xl backdrop-blur-xl text-slate-200"
          style={{
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.8), 0 0 16px rgba(6, 182, 212, 0.15)',
          }}
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-cyan-500/20">
            <div className="flex items-center gap-2">
              <span className="text-cyan-400">
                {session.isAuthenticated ? (
                  <ShieldCheck className="w-4 h-4 text-cyan-400" />
                ) : (
                  <HardDrive className="w-4 h-4 text-slate-400" />
                )}
              </span>
              <span className="font-bold tracking-wider text-xs uppercase text-cyan-300">
                PlayGameFree Cloud Save v3
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Status Banner */}
          <div className={`p-2.5 mb-3 border ${config.borderClass} ${config.bgClass} flex items-start gap-2.5`}>
            <div className="mt-0.5">{config.icon}</div>
            <div className="flex-1">
              <div className="font-bold tracking-wider text-[11px] uppercase">
                {config.badgeText}
              </div>
              <div className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">
                {session.statusMessage}
              </div>
              {session.errorMessage && (
                <div className="text-[10px] text-rose-400 mt-1">
                  {session.errorMessage}
                </div>
              )}
            </div>
          </div>

          {/* Account & Session Details */}
          <div className="space-y-1.5 text-[11px] py-1 border-y border-slate-800 text-slate-300">
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Профиль:</span>
              <span className="font-semibold text-cyan-300 flex items-center gap-1">
                <User className="w-3 h-3 text-cyan-400" />
                {session.displayName}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">ID игрока:</span>
              <span className="text-slate-400 font-mono text-[10px]">
                {session.userId}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Провайдер:</span>
              <span className="uppercase text-[10px] text-slate-300 font-semibold">
                {session.isAuthenticated ? 'PlayGameFree Cloud' : 'Локальный браузер (Guest)'}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">Последняя синхр.:</span>
              <span className="text-slate-300 text-[10px]">
                {session.lastSavedAt
                  ? new Date(session.lastSavedAt).toLocaleTimeString()
                  : 'только локально'}
              </span>
            </div>
          </div>

          {/* Conflict Actions */}
          {session.syncState === 'conflict' && (
            <div className="mt-3 p-2.5 border border-amber-500/40 bg-amber-950/20">
              <div className="text-[11px] text-amber-300 font-semibold mb-2">
                Обнаружено более свежее сохранение в облаке!
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleResolveConflictUseCloud}
                  className="flex-1 py-1.5 px-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-200 text-[10px] font-semibold tracking-wider uppercase cursor-pointer"
                >
                  Загрузить из облака
                </button>
                <button
                  type="button"
                  onClick={handleResolveConflictKeepLocal}
                  className="flex-1 py-1.5 px-2 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[10px] font-semibold tracking-wider uppercase cursor-pointer"
                >
                  Оставить локальное
                </button>
              </div>
            </div>
          )}

          {/* Retry on Error */}
          {session.syncState === 'error' && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={handleManualRetry}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/50 text-rose-200 text-[10px] font-semibold tracking-wider uppercase cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" />
                Повторить отправку
              </button>
            </div>
          )}

          {/* Guest Explanation */}
          {!session.isAuthenticated && (
            <div className="mt-3 p-2 bg-slate-900/60 border border-slate-800 text-[10px] text-slate-400 leading-normal">
              Локальный прогресс надежно хранится на этом устройстве. Чтобы играть с сохранением прогресса на телефоне и ПК, откройте игру через портал{' '}
              <span className="text-cyan-400 font-semibold">PlayGameFree.app</span>.
            </div>
          )}

          {/* Footer note */}
          <div className="mt-3 text-[9px] text-slate-400 text-right uppercase tracking-wider">
            Atomic Commit · Local + postMessage Bridge
          </div>
        </div>
      )}
    </div>
  );
};
