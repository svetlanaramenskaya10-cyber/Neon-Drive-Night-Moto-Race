import React, { useState, useEffect } from 'react';
import {
  X,
  Save,
  FolderOpen,
  Plus,
  Trash2,
  Edit2,
  Download,
  Copy,
  Check,
  AlertTriangle,
  RotateCcw,
  Upload,
  Clock,
  Coins,
  Compass,
  Play,
  Pin,
  RefreshCw,
} from 'lucide-react';
import {
  saveManager,
  MISSION_AUTOSAVE_SLOT_ID,
  NightMotoSaveSlot,
  SaveProfileV2,
} from '../save/saveManager';
import { formatSaveReasonLabel } from './SaveToastNotification';
import { formatUsd } from '../game/economy';

interface Props {
  isOpen: boolean;
  initialTab?: 'slots' | 'json' | 'reset';
  onClose: () => void;
  onProfileRestored?: (profile: SaveProfileV2) => void;
  onContinueGame?: (profile: SaveProfileV2) => void;
}

export const NightMotoSavesModal: React.FC<Props> = ({
  isOpen,
  initialTab = 'slots',
  onClose,
  onProfileRestored,
  onContinueGame,
}) => {
  const [activeTab, setActiveTab] = useState<'slots' | 'json' | 'reset'>(initialTab);
  const [slots, setSlots] = useState<NightMotoSaveSlot[]>([]);
  const [hasSaved, setHasSaved] = useState(false);
  const [lastSaveMeta, setLastSaveMeta] = useState<{ updatedAt: number; reason: string }>(() => {
    const p = saveManager.load();
    return { updatedAt: p.savedAt, reason: p.lastSaveReason || 'initial_profile' };
  });
  const [newSlotName, setNewSlotName] = useState('');
  const [showCreateInput, setShowCreateInput] = useState(false);

  // Rename state
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  // Delete confirmation
  const [slotToDelete, setSlotToDelete] = useState<NightMotoSaveSlot | null>(null);

  // Reset confirmation
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // JSON Export / Import state
  const [exportJsonText, setExportJsonText] = useState('');
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState(false);

  const refreshSlots = () => {
    setSlots(saveManager.listSlots());
    setExportJsonText(saveManager.exportJson());
    setHasSaved(saveManager.hasSavedGame());
    const p = saveManager.load();
    setLastSaveMeta({
      updatedAt: p.savedAt,
      reason: p.lastSaveReason || 'initial_profile',
    });
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      refreshSlots();
      setImportError(null);
      setImportSuccess(false);
      setCopyFeedback(false);
    }
  }, [isOpen, initialTab]);

  useEffect(() => {
    const unsub = saveManager.onSaveNotify(({ updatedAt, reason }) => {
      setLastSaveMeta({ updatedAt, reason });
      if (isOpen) {
        setSlots(saveManager.listSlots());
        setExportJsonText(saveManager.exportJson());
        setHasSaved(saveManager.hasSavedGame());
      }
    });
    return unsub;
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCreateSlot = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const created = saveManager.createSlot(newSlotName);
    setNewSlotName('');
    setShowCreateInput(false);
    refreshSlots();
  };

  const handleStartRename = (slot: NightMotoSaveSlot) => {
    setEditingSlotId(slot.id);
    setEditingName(slot.name);
  };

  const handleSaveRename = (slotId: string) => {
    if (editingName.trim()) {
      saveManager.renameSlot(slotId, editingName.trim());
      setEditingSlotId(null);
      refreshSlots();
    }
  };

  const handleConfirmDelete = () => {
    if (slotToDelete) {
      saveManager.deleteSlot(slotToDelete.id);
      setSlotToDelete(null);
      refreshSlots();
    }
  };

  const handleLoadSlot = (slot: NightMotoSaveSlot) => {
    const loaded = saveManager.loadSlot(slot.id);
    if (loaded && onProfileRestored) {
      onProfileRestored(loaded);
    }
    onClose();
  };

  const handleCopyJson = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(exportJsonText);
      setCopyFeedback(true);
      setTimeout(() => setCopyFeedback(false), 2000);
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([exportJsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `night_moto_race_save_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportJson = () => {
    setImportError(null);
    setImportSuccess(false);
    const res = saveManager.importJson(importJsonText);
    if (res.success) {
      setImportSuccess(true);
      setImportJsonText('');
      refreshSlots();
      const current = saveManager.load();
      if (onProfileRestored) {
        onProfileRestored(current);
      }
      setTimeout(() => {
        onClose();
      }, 1200);
    } else {
      setImportError(res.error || 'Ошибка проверки структуры сохранения');
    }
  };

  const handlePerformReset = () => {
    const fresh = saveManager.startNewGame();
    setConfirmResetOpen(false);
    if (onProfileRestored) {
      onProfileRestored(fresh);
    }
    onClose();
  };

  const handleContinueClick = () => {
    const profile = saveManager.continueGame();
    if (onProfileRestored) {
      onProfileRestored(profile);
    }
    if (onContinueGame) {
      onContinueGame(profile);
    }
    onClose();
  };

  const formattedUpdatedAt = new Date(lastSaveMeta.updatedAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 font-mono select-none">
      <div
        className="relative w-full max-w-2xl bg-[#050811] border border-cyan-500/40 text-slate-200 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden"
        style={{
          boxShadow: '0 8px 32px rgba(0, 0, 0, 0.9), 0 0 24px rgba(6, 182, 212, 0.2)',
        }}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-cyan-500/20 bg-slate-950/70 shrink-0 gap-3">
          <div className="flex items-center gap-2 text-cyan-400 min-w-0">
            <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-bold tracking-wider text-xs uppercase text-slate-100 truncate">
              СИСТЕМА СОХРАНЕНИЙ · NIGHT MOTO RACE
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {hasSaved && (
              <button
                type="button"
                onClick={handleContinueClick}
                className="flex items-center gap-1.5 px-3 py-1 bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-[11px] font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Продолжить</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
              aria-label="Закрыть"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-slate-800 bg-slate-950/40 px-4 gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('slots')}
            className={`py-2 px-3 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
              activeTab === 'slots'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Слоты ({slots.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('json')}
            className={`py-2 px-3 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
              activeTab === 'json'
                ? 'border-cyan-400 text-cyan-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Экспорт / Импорт JSON
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reset')}
            className={`py-2 px-3 text-xs font-bold uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
              activeTab === 'reset'
                ? 'border-rose-400 text-rose-300'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Новая игра
          </button>
        </div>

        {/* Modal Content Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* ==================== TAB 1: SLOTS ==================== */}
          {activeTab === 'slots' && (
            <div className="space-y-3">
              {/* Top Action Bar */}
              <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                <span className="text-[11px] text-slate-400 uppercase tracking-wider">
                  Закреплённое автосохранение + до 10 ручных слотов
                </span>
                {!showCreateInput && (
                  <button
                    type="button"
                    onClick={() => setShowCreateInput(true)}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-300 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Создать слот</span>
                  </button>
                )}
              </div>

              {/* Create Slot Input Form */}
              {showCreateInput && (
                <form
                  onSubmit={handleCreateSlot}
                  className="p-3 bg-slate-900/80 border border-cyan-500/30 flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={newSlotName}
                    onChange={(e) => setNewSlotName(e.target.value)}
                    placeholder="Название слота (например, Перед боссом)"
                    className="flex-1 bg-black/60 border border-slate-700 px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Сохранить
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCreateInput(false)}
                    className="px-2 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs cursor-pointer"
                  >
                    Отмена
                  </button>
                </form>
              )}

              {/* Slot Cards List */}
              {slots.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-xs border border-dashed border-slate-800">
                  Слотов сохранения пока нет. Нажмите «Создать слот», чтобы зафиксировать состояние.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {slots.map((slot) => {
                    const isAutosaveSlot =
                      slot.id === MISSION_AUTOSAVE_SLOT_ID || Boolean(slot.isAutosave);
                    return (
                      <div
                        key={slot.id}
                        className={`p-3 border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isAutosaveSlot
                            ? 'bg-emerald-950/25 border-emerald-400/50 hover:border-emerald-300/70'
                            : 'bg-slate-950/60 border-slate-800/80 hover:border-cyan-500/40'
                        }`}
                      >
                        {/* Left: Slot Name & Stats */}
                        <div className="flex-1 space-y-1">
                          {editingSlotId === slot.id && !isAutosaveSlot ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={editingName}
                                onChange={(e) => setEditingName(e.target.value)}
                                className="bg-black border border-cyan-400 px-2 py-1 text-xs text-white"
                                autoFocus
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveRename(slot.id)}
                                className="px-2 py-1 bg-cyan-500 text-slate-950 text-[10px] font-bold"
                              >
                                ОК
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSlotId(null)}
                                className="px-2 py-1 bg-slate-800 text-slate-300 text-[10px]"
                              >
                                Отмена
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2">
                              {isAutosaveSlot && (
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 text-[9px] font-bold uppercase tracking-wider">
                                  <Pin className="w-2.5 h-2.5" />
                                  ЗАКРЕПЛЕНО · АВТО
                                </span>
                              )}
                              <span
                                className={`font-bold text-xs ${
                                  isAutosaveSlot ? 'text-emerald-200' : 'text-slate-100'
                                }`}
                              >
                                {slot.name}
                              </span>
                              {!isAutosaveSlot && (
                                <button
                                  type="button"
                                  onClick={() => handleStartRename(slot)}
                                  className="text-slate-500 hover:text-cyan-400 transition-colors p-0.5 cursor-pointer"
                                  title="Переименовать слот"
                                >
                                  <Edit2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}

                          {isAutosaveSlot && (
                            <div className="flex items-center gap-1.5 text-[10px] text-emerald-300/90">
                              <RefreshCw className="w-3 h-3 shrink-0" />
                              <span>
                                Обновляется автоматически после миссий
                                {slot.preview.missionTitle
                                  ? ` · ${slot.preview.missionTitle}`
                                  : ''}
                              </span>
                            </div>
                          )}

                          {/* Metadata row */}
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-slate-400">
                            <span className="flex items-center gap-1 text-cyan-400">
                              <Clock className="w-3 h-3" />
                              {slot.preview.dateFormatted} {slot.preview.timeFormatted}
                            </span>
                            <span>
                              Мотоцикл: <b className="text-slate-200">{slot.preview.bikeName}</b>
                            </span>
                            <span className="flex items-center gap-1 text-amber-300 tabular-nums">
                              <Coins className="w-3 h-3" />
                              {formatUsd(slot.preview.tuningCredits)}
                            </span>
                            <span className="flex items-center gap-1 text-emerald-400 tabular-nums">
                              <Compass className="w-3 h-3" />
                              {slot.preview.bestDistance} м
                            </span>
                          </div>
                          {slot.preview.careerSummary && (
                            <div className="text-[10px] text-amber-300/95 font-medium">
                              {slot.preview.careerSummary}
                            </div>
                          )}
                        </div>

                        {/* Right: Actions */}
                        <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                          <button
                            type="button"
                            onClick={() => handleLoadSlot(slot)}
                            className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer border ${
                              isAutosaveSlot
                                ? 'bg-emerald-500/20 hover:bg-emerald-500/35 border-emerald-400/50 text-emerald-200'
                                : 'bg-cyan-500/15 hover:bg-cyan-500/30 border-cyan-400/40 text-cyan-300'
                            }`}
                          >
                            Загрузить
                          </button>
                          {!isAutosaveSlot && (
                            <button
                              type="button"
                              onClick={() => setSlotToDelete(slot)}
                              className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-rose-950/30 border border-transparent hover:border-rose-500/30 transition-colors cursor-pointer"
                              title="Удалить слот"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ==================== TAB 2: EXPORT / IMPORT ==================== */}
          {activeTab === 'json' && (
            <div className="space-y-4">
              {/* Export Box */}
              <div className="p-3 bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5 text-cyan-400" />
                    Экспорт текущего сохранения
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyJson}
                      className="flex items-center gap-1 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs cursor-pointer border border-slate-700"
                    >
                      {copyFeedback ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span className="text-emerald-300">Скопировано!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Копировать</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadJson}
                      className="flex items-center gap-1 px-2.5 py-1 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/40 text-cyan-300 text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>Скачать .json</span>
                    </button>
                  </div>
                </div>
                <textarea
                  readOnly
                  value={exportJsonText}
                  rows={4}
                  className="w-full bg-black/80 border border-slate-800 p-2 text-[10px] text-slate-300 font-mono resize-none focus:outline-none"
                />
              </div>

              {/* Import Box */}
              <div className="p-3 bg-slate-950/60 border border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    Импорт сохранения JSON
                  </span>
                </div>
                <p className="text-[10px] text-slate-400">
                  Вставьте валидный JSON-дамп для восстановления байков, баланса USD ($) и слотов.
                </p>
                <textarea
                  value={importJsonText}
                  onChange={(e) => setImportJsonText(e.target.value)}
                  placeholder="Вставьте JSON-дамп сохранения сюда..."
                  rows={4}
                  className="w-full bg-black/80 border border-slate-700 p-2 text-[10px] text-slate-200 font-mono resize-none focus:outline-none focus:border-cyan-400"
                />
                {importError && (
                  <div className="p-2 bg-rose-950/40 border border-rose-500/40 text-rose-300 text-[11px] flex items-center gap-2">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{importError}</span>
                  </div>
                )}
                {importSuccess && (
                  <div className="p-2 bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-[11px] flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>Сохранение успешно импортировано!</span>
                  </div>
                )}
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!importJsonText.trim()}
                    onClick={handleImportJson}
                    className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-bold uppercase tracking-wider cursor-pointer"
                  >
                    Применить сохранение
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ==================== TAB 3: RESET / NEW GAME ==================== */}
          {activeTab === 'reset' && (
            <div className="p-4 bg-slate-950/60 border border-rose-500/30 space-y-3">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-xs uppercase tracking-wider">
                <AlertTriangle className="w-4 h-4 text-rose-400" />
                <span>Сброс прогресса и Новая Игра</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Начало новой игры сбросит ваш текущий мотоцикл к базовому Kusanagi CT-3X, установит баланс $3,500 и обнулит улучшения.
              </p>
              <div className="p-2.5 bg-black/50 border border-slate-800 text-[11px] text-slate-400">
                Перед сбросом игра автоматически создаст резервный слот вашего текущего прогресса, чтобы вы всегда могли к нему вернуться.
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Начать новую игру
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-4 py-2.5 border-t border-slate-800/80 bg-slate-950/80 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-cyan-300 font-bold">updatedAt: {formattedUpdatedAt}</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>
              lastSaveReason:{' '}
              <span className="text-slate-200">{formatSaveReasonLabel(lastSaveMeta.reason)}</span>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            Закрыть
          </button>
        </div>

        {/* ==================== SUB-MODAL: CONFIRM DELETE SLOT ==================== */}
        {slotToDelete && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/85">
            <div className="w-full max-w-sm bg-[#050811] border border-rose-500/50 p-4 space-y-3 text-slate-200">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-xs uppercase">
                <Trash2 className="w-4 h-4" />
                <span>Удалить слот сохранения?</span>
              </div>
              <p className="text-xs text-slate-300">
                Вы действительно хотите удалить слот «<b>{slotToDelete.name}</b>»? Это действие необратимо.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSlotToDelete(null)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                >
                  Удалить слот
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== SUB-MODAL: CONFIRM NEW GAME RESET ==================== */}
        {confirmResetOpen && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-black/85">
            <div className="w-full max-w-sm bg-[#050811] border border-rose-500/60 p-4 space-y-3 text-slate-200">
              <div className="flex items-center gap-2 text-rose-400 font-bold text-xs uppercase">
                <RotateCcw className="w-4 h-4" />
                <span>Подтверждение новой игры</span>
              </div>
              <p className="text-xs text-slate-300">
                Вы собираетесь начать новую игру. Текущее состояние будет сохранено в автоматический слот резервной копии.
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="button"
                  onClick={handlePerformReset}
                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                >
                  Сбросить и начать
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
