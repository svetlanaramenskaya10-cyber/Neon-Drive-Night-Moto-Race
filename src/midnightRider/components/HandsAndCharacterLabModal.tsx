import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Copy,
  Download,
  RotateCcw,
  Save,
  Upload,
  Check,
  AlertTriangle,
  Pause,
  Play,
} from 'lucide-react';
import {
  PLAYER_BAGS,
  PLAYER_BELTS,
  PLAYER_CHAINS,
  PLAYER_GLASSES,
  PLAYER_HATS,
  PLAYER_PANTS,
  PLAYER_SHIRTS,
  PLAYER_SHOES,
  PLAYER_WATCHES,
  PlayerAppearanceConfig,
} from '../game/types';
import {
  CharacterLabTuning,
  cloneCharacterTuning,
  cloneLabStore,
  cloneVehicleTuning,
  FingerPoseConfig,
  hasCharacterDiff,
  hasStoreDiff,
  hasVehicleDiff,
  LAB_BASE_CHARACTER,
  LAB_BASE_VEHICLES,
  LAB_FINGER_LABELS,
  LAB_FINGER_ORDER,
  LAB_VEHICLE_META,
  LAB_VEHICLE_ORDER,
  LabFingerName,
  LabMode,
  LabVehicleCategory,
  LabVehicleId,
  RigLabStore,
  validateAndMergeLabImport,
  Vec3,
  VehicleHandTuning,
} from '../game/lab/labTypesAndDefaults';
import {
  generateCharacterCode,
  generateVehicleHandCode,
  LAB_CODE_SECTIONS,
  LabCodeSectionId,
} from '../game/lab/labCodeGenerator';
import {
  LabCameraPresetId,
  LabCharAnimId,
  LabHandAnimId,
  LabViewport3D,
} from './LabViewport3D';

type InspectorTab = 'pose' | 'fingers' | 'code' | 'export';

interface HandsAndCharacterLabModalProps {
  initialStore: RigLabStore;
  initialVehicleId?: LabVehicleId;
  onApply: (nextStore: RigLabStore) => void;
  onClose: () => void;
}

const SliderRow: React.FC<{
  label: string;
  value: number;
  base: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  onChange: (val: number) => void;
}> = ({ label, value, base, min, max, step, unit = '', onChange }) => {
  const modified = Math.abs(value - base) > 1e-4;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className={modified ? 'text-amber-300 font-medium' : 'text-slate-300'}>
          {label}
        </span>
        <div className="flex items-center gap-1.5">
          {modified && (
            <button
              type="button"
              onClick={() => onChange(base)}
              title={`Сбросить к базе (${base})`}
              className="text-[10px] text-slate-400 hover:text-amber-300 cursor-pointer"
            >
              ↺
            </button>
          )}
          <span className="font-mono tabular-nums text-[11px] text-white w-14 text-right">
            {Number(value).toFixed(step >= 1 ? 0 : step >= 0.1 ? 1 : step >= 0.01 ? 2 : 3)}
            {unit}
          </span>
        </div>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full h-1.5 bg-slate-700/80 rounded-lg appearance-none cursor-pointer accent-amber-500"
      />
    </div>
  );
};

const Accordion: React.FC<{
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ title, defaultOpen = true, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-slate-800 rounded-lg bg-[#0d121c] overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full px-3 py-2 flex items-center justify-between text-left text-[11px] font-semibold tracking-wide text-slate-200 hover:bg-slate-800/50 cursor-pointer"
      >
        <span>{title}</span>
        {open ? (
          <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        )}
      </button>
      {open && <div className="px-3 pb-3 pt-1.5 space-y-2.5 border-t border-slate-800/80">{children}</div>}
    </div>
  );
};

const CAMERA_PRESETS: ReadonlyArray<{
  id: LabCameraPresetId;
  label: string;
  charLabel?: string;
}> = [
  { id: 'fpv', label: '1-е лицо' },
  { id: 'orbit360', label: '360° Обзор' },
  { id: 'threeQuarter', label: '3/4 Справа' },
  { id: 'left', label: 'Слева' },
  { id: 'top', label: 'Сверху' },
  { id: 'closeup', label: 'Кисти', charLabel: 'Лицо' },
];

const HAND_ANIMS: ReadonlyArray<{ id: LabHandAnimId; label: string }> = [
  { id: 'idle', label: 'Покой' },
  { id: 'left', label: 'Влево' },
  { id: 'right', label: 'Вправо' },
  { id: 'accel', label: 'Разгон' },
  { id: 'brake', label: 'Тормоз' },
  { id: 'slalom', label: 'Змейка' },
];

const CHAR_ANIMS: ReadonlyArray<{ id: LabCharAnimId; label: string }> = [
  { id: 'idle', label: 'Покой' },
  { id: 'walk', label: 'Идёт прямо' },
  { id: 'run', label: 'Бежит' },
  { id: 'jump', label: 'Прыгает' },
  { id: 'crouch', label: 'Приседает' },
  { id: 'turn', label: 'Разворот' },
];

export const HandsAndCharacterLabModal: React.FC<HandsAndCharacterLabModalProps> = ({
  initialStore,
  initialVehicleId = 'moto',
  onApply,
  onClose,
}) => {
  const [appliedStore, setAppliedStore] = useState<RigLabStore>(() =>
    cloneLabStore(initialStore)
  );
  const [draft, setDraft] = useState<RigLabStore>(() => cloneLabStore(initialStore));
  const [mode, setMode] = useState<LabMode>('hands');
  const [category, setCategory] = useState<LabVehicleCategory>('all');
  const [vehicleId, setVehicleId] = useState<LabVehicleId>(initialVehicleId);
  const [activeTab, setActiveTab] = useState<InspectorTab>('pose');
  const [wideCode, setWideCode] = useState(false);

  const [cameraPreset, setCameraPreset] = useState<LabCameraPresetId>('orbit360');
  const [cameraPresetSeq, setCameraPresetSeq] = useState(0);

  const [animBarOpen, setAnimBarOpen] = useState(true);
  const [handAnim, setHandAnim] = useState<LabHandAnimId>('idle');
  const [manualSteer, setManualSteer] = useState<number | null>(null);
  const [previewSpeedKmh, setPreviewSpeedKmh] = useState(65);

  const [charAnim, setCharAnim] = useState<LabCharAnimId>('idle');
  const [charSpeedMul, setCharSpeedMul] = useState(1);
  const [charPaused, setCharPaused] = useState(false);

  const [handSide, setHandSide] = useState<'right' | 'left' | 'both'>('right');
  const [activeFinger, setActiveFinger] = useState<LabFingerName>('index');

  const [codeSections, setCodeSections] = useState<Set<LabCodeSectionId>>(
    () => new Set(LAB_CODE_SECTIONS.map((s) => s.id))
  );
  const [copiedFlash, setCopiedFlash] = useState(false);
  const [appliedFlash, setAppliedFlash] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmExitOpen, setConfirmExitOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredVehicles = useMemo(
    () =>
      LAB_VEHICLE_ORDER.filter((id) =>
        category === 'all' ? true : LAB_VEHICLE_META[id].category === category
      ),
    [category]
  );

  const curVehicle = draft.vehicles[vehicleId];
  const baseVehicle = LAB_BASE_VEHICLES[vehicleId];
  const curChar = draft.character;
  const baseChar = LAB_BASE_CHARACTER;

  const isDirty = useMemo(() => hasStoreDiff(draft, appliedStore), [draft, appliedStore]);
  const isCurrentVehicleModified = useMemo(
    () => hasVehicleDiff(curVehicle, baseVehicle),
    [curVehicle, baseVehicle]
  );
  const isCharModified = useMemo(
    () => hasCharacterDiff(curChar, baseChar),
    [curChar, baseChar]
  );

  const generatedCode = useMemo(() => {
    if (mode === 'character') {
      return generateCharacterCode(curChar, codeSections);
    }
    return generateVehicleHandCode(vehicleId, curVehicle, codeSections);
  }, [mode, vehicleId, curVehicle, curChar, codeSections]);

  const updateCurrentVehicle = (mutator: (next: VehicleHandTuning) => void) => {
    setDraft((prev) => {
      const nextStore = cloneLabStore(prev);
      mutator(nextStore.vehicles[vehicleId]);
      return nextStore;
    });
  };

  const updateCurrentChar = (mutator: (next: CharacterLabTuning) => void) => {
    setDraft((prev) => {
      const nextStore = cloneLabStore(prev);
      mutator(nextStore.character);
      return nextStore;
    });
  };

  const updateFinger = (mutator: (f: FingerPoseConfig, side: 'left' | 'right') => void) => {
    updateCurrentVehicle((v) => {
      const targets: Array<'left' | 'right'> =
        handSide === 'both' ? ['left', 'right'] : [handSide];
      for (const s of targets) {
        const ff = s === 'right' ? v.fingers.rightFingers : v.fingers.leftFingers;
        mutator(ff[activeFinger], s);
      }
    });
  };

  const updateIK = (
    key: 'upperLen' | 'foreLen' | 'bendShift' | 'cuffOffsetZ' | 'sleeveScale',
    val: number
  ) => {
    updateCurrentVehicle((v) => {
      const targets: Array<'left' | 'right'> =
        handSide === 'both' ? ['left', 'right'] : [handSide];
      for (const s of targets) {
        v.ik[s][key] = val;
      }
    });
  };

  const updateIKVec = (
    field: 'shoulderLocal' | 'poleDir' | 'wristOffset',
    axis: 0 | 1 | 2,
    val: number
  ) => {
    updateCurrentVehicle((v) => {
      const targets: Array<'left' | 'right'> =
        handSide === 'both' ? ['left', 'right'] : [handSide];
      for (const s of targets) {
        const sign = axis === 0 && handSide === 'both' ? (s === 'left' ? -1 : 1) : 1;
        v.ik[s][field][axis] = axis === 0 && handSide === 'both' ? Math.abs(val) * sign : val;
      }
    });
  };

  const updatePalmVec = (
    field: 'palmPitchYawRoll' | 'palmScaleXYZ' | 'cuffPosOffset',
    axis: 0 | 1 | 2,
    val: number
  ) => {
    updateCurrentVehicle((v) => {
      const targets: Array<'left' | 'right'> =
        handSide === 'both' ? ['left', 'right'] : [handSide];
      for (const s of targets) {
        const p = s === 'right' ? v.palms.rightPalm : v.palms.leftPalm;
        const mirror =
          handSide === 'both' && field === 'palmPitchYawRoll' && (axis === 1 || axis === 2)
            ? s === 'left'
              ? -1
              : 1
            : 1;
        p[field][axis] =
          mirror !== 1 ? Math.abs(val) * mirror * (axis === 2 ? -1 : 1) : val;
      }
    });
  };

  const updateHandPos = (axis: 0 | 1 | 2, val: number) => {
    updateCurrentVehicle((v) => {
      const targets: Array<'left' | 'right'> =
        handSide === 'both' ? ['left', 'right'] : [handSide];
      for (const s of targets) {
        const h = s === 'right' ? v.grip.rightHand : v.grip.leftHand;
        if (handSide === 'both' && axis === 0) {
          h.position[0] = s === 'left' ? -Math.abs(val) : Math.abs(val);
        } else {
          h.position[axis] = val;
        }
      }
    });
  };

  const activeSideKey: 'left' | 'right' = handSide === 'left' ? 'left' : 'right';
  const curHandPlacement =
    activeSideKey === 'right' ? curVehicle.grip.rightHand : curVehicle.grip.leftHand;
  const baseHandPlacement =
    activeSideKey === 'right' ? baseVehicle.grip.rightHand : baseVehicle.grip.leftHand;
  const curPalm =
    activeSideKey === 'right' ? curVehicle.palms.rightPalm : curVehicle.palms.leftPalm;
  const basePalm =
    activeSideKey === 'right' ? baseVehicle.palms.rightPalm : baseVehicle.palms.leftPalm;
  const curIK = curVehicle.ik[activeSideKey];
  const baseIK = baseVehicle.ik[activeSideKey];
  const curFinger =
    (activeSideKey === 'right'
      ? curVehicle.fingers.rightFingers
      : curVehicle.fingers.leftFingers)[activeFinger];
  const baseFinger =
    (activeSideKey === 'right'
      ? baseVehicle.fingers.rightFingers
      : baseVehicle.fingers.leftFingers)[activeFinger];

  const selectCameraPreset = (id: LabCameraPresetId) => {
    setCameraPreset(id);
    setCameraPresetSeq((n) => n + 1);
  };

  const cycleVehicle = (dir: -1 | 1) => {
    if (filteredVehicles.length === 0) return;
    const idx = filteredVehicles.indexOf(vehicleId);
    const nextIdx =
      idx === -1
        ? 0
        : (idx + dir + filteredVehicles.length) % filteredVehicles.length;
    setVehicleId(filteredVehicles[nextIdx]);
  };

  const handleApplyToGame = () => {
    const committed = cloneLabStore(draft);
    onApply(committed);
    setAppliedStore(committed);
    setAppliedFlash(true);
    window.setTimeout(() => setAppliedFlash(false), 1800);
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCopiedFlash(true);
      window.setTimeout(() => setCopiedFlash(false), 1600);
    } catch {
      // Fallback ignored inside restricted frames
    }
  };

  const handleDownloadTs = () => {
    const filename =
      mode === 'character' ? 'player_character_spec.ts' : `hands_spec_${vehicleId}.ts`;
    const blob = new Blob([generatedCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(draft, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rig_lab_presets.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        setDraft(validateAndMergeLabImport(parsed));
      } catch {
        setImportError('Не удалось прочитать JSON-файл.');
      }
    };
    reader.readAsText(file);
  };

  const handleResetCurrent = () => {
    if (mode === 'character') {
      setDraft((prev) => ({
        ...cloneLabStore(prev),
        character: cloneCharacterTuning(LAB_BASE_CHARACTER),
      }));
    } else {
      setDraft((prev) => {
        const next = cloneLabStore(prev);
        next.vehicles[vehicleId] = cloneVehicleTuning(LAB_BASE_VEHICLES[vehicleId]);
        return next;
      });
    }
  };

  const handleResetAll = () => {
    setDraft((prev) => {
      const next = cloneLabStore(prev);
      for (const id of LAB_VEHICLE_ORDER) {
        next.vehicles[id] = cloneVehicleTuning(LAB_BASE_VEHICLES[id]);
      }
      next.character = cloneCharacterTuning(LAB_BASE_CHARACTER);
      return next;
    });
  };

  const handleBackClick = () => {
    if (isDirty) setConfirmExitOpen(true);
    else onClose();
  };

  const toggleCodeSection = (id: LabCodeSectionId) => {
    setCodeSections((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        if (next.size > 1) next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const inspectorWidthClass =
    wideCode && activeTab === 'code' ? 'w-[560px] max-w-[54vw]' : 'w-[372px] max-w-[44vw]';

  const setAppearanceField = <K extends keyof PlayerAppearanceConfig>(
    key: K,
    val: PlayerAppearanceConfig[K]
  ) => {
    updateCurrentChar((c) => {
      c.appearance[key] = val;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#080c13] text-slate-100 select-none overflow-hidden">
      {/* ====================================================================
          TOP HEADER BAR
          ==================================================================== */}
      <header className="shrink-0 h-14 px-3 flex items-center justify-between gap-2 bg-[#0c111a] border-b border-slate-800">
        {/* Left: Back + Title */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={handleBackClick}
            className="shrink-0 h-9 px-3 rounded-lg bg-[#141b27] hover:bg-[#1c2636] border border-slate-700 text-xs font-bold tracking-wide text-slate-200 flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>В МЕНЮ</span>
          </button>
          <div className="min-w-0">
            <div className="text-sm font-black tracking-wide text-amber-400 truncate leading-tight">
              {mode === 'hands' ? 'ЛАБОРАТОРИЯ РУК' : 'ЛАБОРАТОРИЯ ПЕРСОНАЖА'}
            </div>
            <div className="text-[11px] text-slate-400 truncate leading-tight">
              {mode === 'hands'
                ? `${LAB_VEHICLE_META[vehicleId].label} · ${isDirty ? 'Черновик (не применено)' : 'Совпадает с игрой'}`
                : `PLAYER_CHARACTER_3D · ${isDirty ? 'Черновик (не применено)' : 'Совпадает с игрой'}`}
            </div>
          </div>
        </div>

        {/* Center: Mode Switch + Vehicle Selector */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center bg-[#080c13] border border-slate-700 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setMode('hands')}
              className={`h-7 px-3 rounded-md text-xs font-bold whitespace-nowrap cursor-pointer ${
                mode === 'hands'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Руки
            </button>
            <button
              type="button"
              onClick={() => setMode('character')}
              className={`h-7 px-3 rounded-md text-xs font-bold whitespace-nowrap cursor-pointer ${
                mode === 'character'
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Персонаж
            </button>
          </div>

          {mode === 'hands' && (
            <>
              <select
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as LabVehicleCategory;
                  setCategory(nextCat);
                  const allowed = LAB_VEHICLE_ORDER.filter((id) =>
                    nextCat === 'all' ? true : LAB_VEHICLE_META[id].category === nextCat
                  );
                  if (allowed.length > 0 && !allowed.includes(vehicleId)) {
                    setVehicleId(allowed[0]);
                  }
                }}
                className="h-8 px-2.5 rounded-lg bg-[#141b27] border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <option value="all">ВСЕ</option>
                <option value="wheel">РУЛЬ-КОЛЕСО</option>
                <option value="bar">РУЛЬ-ПАЛКА</option>
              </select>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => cycleVehicle(-1)}
                  className="h-8 w-8 rounded-lg bg-[#141b27] hover:bg-[#1c2636] border border-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <select
                  value={vehicleId}
                  onChange={(e) => setVehicleId(e.target.value as LabVehicleId)}
                  className="h-8 px-3 rounded-lg bg-[#141b27] border border-amber-500/70 text-xs font-bold text-amber-300 cursor-pointer"
                >
                  {filteredVehicles.map((id) => (
                    <option key={id} value={id}>
                      {LAB_VEHICLE_META[id].label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => cycleVehicle(1)}
                  className="h-8 w-8 rounded-lg bg-[#141b27] hover:bg-[#1c2636] border border-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          )}
          {mode === 'character' && (
            <button
              type="button"
              onClick={() => {
                setMode('hands');
                setCategory('all');
                setVehicleId('bus');
                setActiveTab('pose');
                selectCameraPreset('orbit360');
              }}
              className="h-8 px-3 rounded-lg bg-[#141b27] hover:bg-[#1c2636] border border-sky-500/70 text-xs font-bold text-sky-300 whitespace-nowrap cursor-pointer"
            >
              Руки за автобусом
            </button>
          )}
        </div>

        {/* Right: Camera Presets */}
        <div className="hidden xl:flex items-center gap-1 bg-[#080c13] border border-slate-700 rounded-lg p-0.5 shrink-0">
          {CAMERA_PRESETS.map((p) => {
            const active = cameraPreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => selectCameraPreset(p.id)}
                className={`h-7 px-2.5 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                {mode === 'character' && p.charLabel ? p.charLabel : p.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* ====================================================================
          MAIN SPLIT BODY: 3D VIEWPORT + RIGHT INSPECTOR
          ==================================================================== */}
      <div className="flex-1 min-h-0 flex">
        {/* Left: 3D Viewport */}
        <div className="relative flex-1 min-w-0">
          <LabViewport3D
            mode={mode}
            vehicleId={vehicleId}
            vehicleTuning={curVehicle}
            characterTuning={curChar}
            cameraPreset={cameraPreset}
            cameraPresetSeq={cameraPresetSeq}
            handAnim={handAnim}
            charAnim={charAnim}
            manualSteer={manualSteer}
            previewSpeedKmh={previewSpeedKmh}
            charSpeedMul={charSpeedMul}
            charPaused={charPaused}
          />

          {/* Compact hint pill in bottom-left */}
          <div className="absolute bottom-3 left-3 z-10 px-2.5 py-1.5 rounded-md bg-[#0b0f17]/90 border border-slate-700/80 text-[11px] text-slate-300 pointer-events-none">
            ЛКМ — вращать 360° · Колесо — зум · ПКМ — панорама
          </div>

          {/* Mobile/medium camera presets overlay */}
          <div className="xl:hidden absolute top-3 left-3 z-10 flex flex-wrap gap-1">
            {CAMERA_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => selectCameraPreset(p.id)}
                className={`h-7 px-2 rounded text-[11px] font-semibold cursor-pointer ${
                  cameraPreset === p.id
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-[#0b0f17]/90 border border-slate-700 text-slate-200'
                }`}
              >
                {mode === 'character' && p.charLabel ? p.charLabel : p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Inspector Panel */}
        <aside
          className={`shrink-0 ${inspectorWidthClass} flex flex-col bg-[#0b0f17] border-l border-slate-800`}
        >
          {/* Tabs */}
          <div className="shrink-0 grid grid-cols-4 border-b border-slate-800 bg-[#0c111a]">
            {(
              [
                { id: 'pose', label: mode === 'hands' ? 'Положение/IK' : 'Поза и тело' },
                { id: 'fingers', label: mode === 'hands' ? '5 пальцев' : 'Внешность' },
                { id: 'code', label: 'Код' },
                { id: 'export', label: 'Экспорт' },
              ] as ReadonlyArray<{ id: InspectorTab; label: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`h-10 px-1 text-[11px] font-bold border-b-2 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-amber-500 text-amber-400 bg-[#111824]'
                      : 'border-transparent text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2.5">
            {/* ==================== TAB 1: POSE / IK ==================== */}
            {activeTab === 'pose' && mode === 'hands' && (
              <>
                <div className="flex items-center gap-1 bg-[#080c13] border border-slate-800 rounded-lg p-0.5">
                  {(
                    [
                      { id: 'right', label: 'Правая' },
                      { id: 'left', label: 'Левая' },
                      { id: 'both', label: 'Синхронно' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setHandSide(s.id)}
                      className={`flex-1 h-7 rounded text-[11px] font-semibold cursor-pointer ${
                        handSide === s.id
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <Accordion title="1. Ракурс от 1-го лица и масштаб">
                  <SliderRow
                    label="FOV камеры"
                    value={curVehicle.framing.cameraFovDeg}
                    base={baseVehicle.framing.cameraFovDeg}
                    min={30}
                    max={95}
                    step={1}
                    unit="°"
                    onChange={(v) =>
                      updateCurrentVehicle((d) => {
                        d.framing.cameraFovDeg = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Масштаб кокпита"
                    value={curVehicle.framing.scale}
                    base={baseVehicle.framing.scale}
                    min={0.6}
                    max={1.5}
                    step={0.01}
                    onChange={(v) =>
                      updateCurrentVehicle((d) => {
                        d.framing.scale = v;
                      })
                    }
                  />
                  {vehicleId === 'moto' && (
                    <>
                      <SliderRow
                        label="Сдвиг X"
                        value={curVehicle.framing.rootPos[0]}
                        base={baseVehicle.framing.rootPos[0]}
                        min={-0.6}
                        max={0.6}
                        step={0.01}
                        onChange={(v) =>
                          updateCurrentVehicle((d) => {
                            d.framing.rootPos[0] = v;
                          })
                        }
                      />
                      <SliderRow
                        label="Сдвиг Y"
                        value={curVehicle.framing.rootPos[1]}
                        base={baseVehicle.framing.rootPos[1]}
                        min={-0.9}
                        max={0.2}
                        step={0.01}
                        onChange={(v) =>
                          updateCurrentVehicle((d) => {
                            d.framing.rootPos[1] = v;
                          })
                        }
                      />
                      <SliderRow
                        label="Сдвиг Z"
                        value={curVehicle.framing.rootPos[2]}
                        base={baseVehicle.framing.rootPos[2]}
                        min={-1.4}
                        max={-0.2}
                        step={0.01}
                        onChange={(v) =>
                          updateCurrentVehicle((d) => {
                            d.framing.rootPos[2] = v;
                          })
                        }
                      />
                    </>
                  )}
                </Accordion>

                <Accordion title="2. Позиция кисти на руле">
                  <SliderRow
                    label="Кисть X"
                    value={curHandPlacement.position[0]}
                    base={baseHandPlacement.position[0]}
                    min={-0.8}
                    max={0.8}
                    step={0.005}
                    onChange={(v) => updateHandPos(0, v)}
                  />
                  <SliderRow
                    label="Кисть Y"
                    value={curHandPlacement.position[1]}
                    base={baseHandPlacement.position[1]}
                    min={-0.4}
                    max={0.4}
                    step={0.005}
                    onChange={(v) => updateHandPos(1, v)}
                  />
                  <SliderRow
                    label="Кисть Z"
                    value={curHandPlacement.position[2]}
                    base={baseHandPlacement.position[2]}
                    min={-0.6}
                    max={0.4}
                    step={0.005}
                    onChange={(v) => updateHandPos(2, v)}
                  />
                  <SliderRow
                    label="Масштаб кисти"
                    value={curHandPlacement.scaleMultiplier}
                    base={baseHandPlacement.scaleMultiplier}
                    min={0.6}
                    max={1.6}
                    step={0.01}
                    onChange={(v) =>
                      updateCurrentVehicle((d) => {
                        const targets: Array<'left' | 'right'> =
                          handSide === 'both' ? ['left', 'right'] : [handSide];
                        for (const s of targets) {
                          (s === 'right' ? d.grip.rightHand : d.grip.leftHand).scaleMultiplier = v;
                        }
                      })
                    }
                  />
                </Accordion>

                <Accordion title="3. Ладонь и манжета" defaultOpen={false}>
                  <SliderRow
                    label="Поджим ладони (curlBias)"
                    value={curPalm.curlBias}
                    base={basePalm.curlBias}
                    min={-0.8}
                    max={0.8}
                    step={0.02}
                    onChange={(v) =>
                      updateCurrentVehicle((d) => {
                        const targets: Array<'left' | 'right'> =
                          handSide === 'both' ? ['left', 'right'] : [handSide];
                        for (const s of targets) {
                          (s === 'right' ? d.palms.rightPalm : d.palms.leftPalm).curlBias = v;
                        }
                      })
                    }
                  />
                  <SliderRow
                    label="Наклон (Pitch)"
                    value={curPalm.palmPitchYawRoll[0]}
                    base={basePalm.palmPitchYawRoll[0]}
                    min={-1.8}
                    max={1.8}
                    step={0.02}
                    onChange={(v) => updatePalmVec('palmPitchYawRoll', 0, v)}
                  />
                  <SliderRow
                    label="Поворот (Yaw)"
                    value={curPalm.palmPitchYawRoll[1]}
                    base={basePalm.palmPitchYawRoll[1]}
                    min={-1.8}
                    max={1.8}
                    step={0.02}
                    onChange={(v) => updatePalmVec('palmPitchYawRoll', 1, v)}
                  />
                  <SliderRow
                    label="Крен (Roll)"
                    value={curPalm.palmPitchYawRoll[2]}
                    base={basePalm.palmPitchYawRoll[2]}
                    min={-2.2}
                    max={2.2}
                    step={0.02}
                    onChange={(v) => updatePalmVec('palmPitchYawRoll', 2, v)}
                  />
                  <SliderRow
                    label="Ширина ладони"
                    value={curPalm.palmScaleXYZ[0]}
                    base={basePalm.palmScaleXYZ[0]}
                    min={0.6}
                    max={1.6}
                    step={0.02}
                    onChange={(v) => updatePalmVec('palmScaleXYZ', 0, v)}
                  />
                  <SliderRow
                    label="Сдвиг манжеты Z"
                    value={curPalm.cuffPosOffset[2]}
                    base={basePalm.cuffPosOffset[2]}
                    min={-0.12}
                    max={0.12}
                    step={0.005}
                    onChange={(v) => updatePalmVec('cuffPosOffset', 2, v)}
                  />
                </Accordion>

                <Accordion title="4. Плечи, локти и предплечья IK">
                  <SliderRow
                    label="Плечо X"
                    value={curIK.shoulderLocal[0]}
                    base={baseIK.shoulderLocal[0]}
                    min={-0.65}
                    max={0.65}
                    step={0.01}
                    onChange={(v) => updateIKVec('shoulderLocal', 0, v)}
                  />
                  <SliderRow
                    label="Плечо Y"
                    value={curIK.shoulderLocal[1]}
                    base={baseIK.shoulderLocal[1]}
                    min={-0.8}
                    max={0.1}
                    step={0.01}
                    onChange={(v) => updateIKVec('shoulderLocal', 1, v)}
                  />
                  <SliderRow
                    label="Плечо Z"
                    value={curIK.shoulderLocal[2]}
                    base={baseIK.shoulderLocal[2]}
                    min={-0.4}
                    max={0.5}
                    step={0.01}
                    onChange={(v) => updateIKVec('shoulderLocal', 2, v)}
                  />
                  <SliderRow
                    label="Длина плеча"
                    value={curIK.upperLen}
                    base={baseIK.upperLen}
                    min={0.16}
                    max={0.6}
                    step={0.01}
                    onChange={(v) => updateIK('upperLen', v)}
                  />
                  <SliderRow
                    label="Длина предплечья"
                    value={curIK.foreLen}
                    base={baseIK.foreLen}
                    min={0.14}
                    max={0.6}
                    step={0.01}
                    onChange={(v) => updateIK('foreLen', v)}
                  />
                  <SliderRow
                    label="Вектор локтя X (poleX)"
                    value={curIK.poleDir[0]}
                    base={baseIK.poleDir[0]}
                    min={-1.6}
                    max={1.6}
                    step={0.02}
                    onChange={(v) => updateIKVec('poleDir', 0, v)}
                  />
                  <SliderRow
                    label="Вектор локтя Y (вниз)"
                    value={curIK.poleDir[1]}
                    base={baseIK.poleDir[1]}
                    min={-1.6}
                    max={0.6}
                    step={0.02}
                    onChange={(v) => updateIKVec('poleDir', 1, v)}
                  />
                  <SliderRow
                    label="Вынос локтя при рулении (bendShift)"
                    value={curIK.bendShift}
                    base={baseIK.bendShift}
                    min={-1.8}
                    max={1.8}
                    step={0.05}
                    onChange={(v) => updateIK('bendShift', v)}
                  />
                  <SliderRow
                    label="Толщина рукава"
                    value={curIK.sleeveScale}
                    base={baseIK.sleeveScale}
                    min={0.6}
                    max={1.6}
                    step={0.02}
                    onChange={(v) => updateIK('sleeveScale', v)}
                  />
                </Accordion>
              </>
            )}

            {/* ==================== TAB 1 (CHAR): POSE & BODY ==================== */}
            {activeTab === 'pose' && mode === 'character' && (
              <>
                <div className="p-3 rounded-lg border border-sky-500/40 bg-[#0d1522] flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-sky-300 truncate">
                      Лаборатория рук за автобусом
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Руль городского автобуса, плечи IK и 5 пальцев
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('hands');
                      setCategory('all');
                      setVehicleId('bus');
                      setActiveTab('pose');
                      selectCameraPreset('orbit360');
                    }}
                    className="shrink-0 h-8 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] whitespace-nowrap cursor-pointer"
                  >
                    Открыть
                  </button>
                </div>

                <Accordion title="1. Масштаб и пропорции тела">
                  <SliderRow
                    label="Общий рост / масштаб"
                    value={curChar.framing.rootScale}
                    base={baseChar.framing.rootScale}
                    min={0.7}
                    max={1.35}
                    step={0.01}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.framing.rootScale = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Масштаб головы"
                    value={curChar.framing.headScale}
                    base={baseChar.framing.headScale}
                    min={0.7}
                    max={1.4}
                    step={0.01}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.framing.headScale = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Ширина торса X"
                    value={curChar.framing.torsoScaleXYZ[0]}
                    base={baseChar.framing.torsoScaleXYZ[0]}
                    min={0.75}
                    max={1.35}
                    step={0.01}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.framing.torsoScaleXYZ[0] = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Ширина плеч"
                    value={curChar.grip.shoulderWidthMul}
                    base={baseChar.grip.shoulderWidthMul}
                    min={0.75}
                    max={1.35}
                    step={0.01}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.grip.shoulderWidthMul = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Длина рук (IK)"
                    value={curChar.grip.armLengthMul}
                    base={baseChar.grip.armLengthMul}
                    min={0.75}
                    max={1.35}
                    step={0.01}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.grip.armLengthMul = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Размер кистей"
                    value={curChar.grip.handScaleMul}
                    base={baseChar.grip.handScaleMul}
                    min={0.7}
                    max={1.45}
                    step={0.01}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.grip.handScaleMul = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Размер стоп / обуви"
                    value={curChar.grip.footSizeMul}
                    base={baseChar.grip.footSizeMul}
                    min={0.75}
                    max={1.4}
                    step={0.01}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.grip.footSizeMul = v;
                      })
                    }
                  />
                </Accordion>

                <Accordion title="2. Руки в покое и изгиб локтей">
                  <SliderRow
                    label="Сдвиг рук X"
                    value={curChar.palms.idleArmOffsetX}
                    base={baseChar.palms.idleArmOffsetX}
                    min={-0.12}
                    max={0.14}
                    step={0.005}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.palms.idleArmOffsetX = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Сдвиг рук Y"
                    value={curChar.palms.idleArmOffsetY}
                    base={baseChar.palms.idleArmOffsetY}
                    min={-0.14}
                    max={0.14}
                    step={0.005}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.palms.idleArmOffsetY = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Сдвиг рук Z"
                    value={curChar.palms.idleArmOffsetZ}
                    base={baseChar.palms.idleArmOffsetZ}
                    min={-0.14}
                    max={0.14}
                    step={0.005}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.palms.idleArmOffsetZ = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Сгиб локтя в покое"
                    value={curChar.palms.idleElbowBend}
                    base={baseChar.palms.idleElbowBend}
                    min={0.1}
                    max={1.4}
                    step={0.02}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.palms.idleElbowBend = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Вынос локтя наружу"
                    value={curChar.palms.elbowOutwardPole}
                    base={baseChar.palms.elbowOutwardPole}
                    min={-0.15}
                    max={0.85}
                    step={0.02}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.palms.elbowOutwardPole = v;
                      })
                    }
                  />
                </Accordion>

                <Accordion title="3. Анимации (шаг, бег, прыжок, присед)">
                  <SliderRow
                    label="Длина шага"
                    value={curChar.anim.strideLenMul}
                    base={baseChar.anim.strideLenMul}
                    min={0.5}
                    max={1.6}
                    step={0.02}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.anim.strideLenMul = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Подъём колена"
                    value={curChar.anim.strideLiftMul}
                    base={baseChar.anim.strideLiftMul}
                    min={0.5}
                    max={1.8}
                    step={0.02}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.anim.strideLiftMul = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Мах руками"
                    value={curChar.anim.armSwingMul}
                    base={baseChar.anim.armSwingMul}
                    min={0}
                    max={2}
                    step={0.05}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.anim.armSwingMul = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Сгиб локтей на бегу"
                    value={curChar.anim.runArmBendAdd}
                    base={baseChar.anim.runArmBendAdd}
                    min={-0.4}
                    max={0.6}
                    step={0.02}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.anim.runArmBendAdd = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Глубина приседа"
                    value={curChar.anim.crouchDepthMul}
                    base={baseChar.anim.crouchDepthMul}
                    min={0.5}
                    max={1.4}
                    step={0.02}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.anim.crouchDepthMul = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Высота прыжка"
                    value={curChar.anim.jumpHeightMeters}
                    base={baseChar.anim.jumpHeightMeters}
                    min={0.3}
                    max={1.5}
                    step={0.02}
                    unit=" м"
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.anim.jumpHeightMeters = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Дыхание в покое"
                    value={curChar.anim.idleBreathMul}
                    base={baseChar.anim.idleBreathMul}
                    min={0}
                    max={2.5}
                    step={0.05}
                    onChange={(v) =>
                      updateCurrentChar((c) => {
                        c.anim.idleBreathMul = v;
                      })
                    }
                  />
                </Accordion>
              </>
            )}

            {/* ==================== TAB 2: 5 FINGERS (HANDS) ==================== */}
            {activeTab === 'fingers' && mode === 'hands' && (
              <>
                <div className="flex items-center gap-1 bg-[#080c13] border border-slate-800 rounded-lg p-0.5">
                  {(
                    [
                      { id: 'right', label: 'Правая' },
                      { id: 'left', label: 'Левая' },
                      { id: 'both', label: 'Синхронно' },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setHandSide(s.id)}
                      className={`flex-1 h-7 rounded text-[11px] font-semibold cursor-pointer ${
                        handSide === s.id
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-5 gap-1">
                  {LAB_FINGER_ORDER.map((fn) => (
                    <button
                      key={fn}
                      type="button"
                      onClick={() => setActiveFinger(fn)}
                      className={`py-1.5 px-1 rounded-md border text-[10px] font-bold truncate cursor-pointer ${
                        activeFinger === fn
                          ? 'bg-amber-500/20 border-amber-500 text-amber-300'
                          : 'bg-[#0d121c] border-slate-800 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {LAB_FINGER_LABELS[fn]}
                    </button>
                  ))}
                </div>

                <Accordion title={`Суставы: ${LAB_FINGER_LABELS[activeFinger]}`}>
                  <SliderRow
                    label="c1_MCP (базовый сгиб)"
                    value={curFinger.c1_MCP}
                    base={baseFinger.c1_MCP}
                    min={-1.8}
                    max={1.8}
                    step={0.02}
                    onChange={(v) =>
                      updateFinger((f) => {
                        f.c1_MCP = v;
                      })
                    }
                  />
                  <SliderRow
                    label="c2_PIP / IP (средний сустав)"
                    value={curFinger.c2_PIP_or_IP}
                    base={baseFinger.c2_PIP_or_IP}
                    min={-1.8}
                    max={1.8}
                    step={0.02}
                    onChange={(v) =>
                      updateFinger((f) => {
                        f.c2_PIP_or_IP = v;
                      })
                    }
                  />
                  <SliderRow
                    label="c3_DIP (кончик)"
                    value={curFinger.c3_DIP_or_BaseRoll}
                    base={baseFinger.c3_DIP_or_BaseRoll}
                    min={-1.6}
                    max={1.6}
                    step={0.02}
                    onChange={(v) =>
                      updateFinger((f) => {
                        f.c3_DIP_or_BaseRoll = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Разворот (yaw)"
                    value={curFinger.yaw}
                    base={baseFinger.yaw}
                    min={-1.2}
                    max={1.2}
                    step={0.02}
                    onChange={(v) =>
                      updateFinger((f) => {
                        f.yaw = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Крен (roll)"
                    value={curFinger.roll}
                    base={baseFinger.roll}
                    min={-1.2}
                    max={1.2}
                    step={0.02}
                    onChange={(v) =>
                      updateFinger((f) => {
                        f.roll = v;
                      })
                    }
                  />
                </Accordion>

                <Accordion title="Смещение MCP, длина и толщина">
                  <SliderRow
                    label="MCP X"
                    value={curFinger.mcpPos[0]}
                    base={baseFinger.mcpPos[0]}
                    min={-0.12}
                    max={0.12}
                    step={0.002}
                    onChange={(v) =>
                      updateFinger((f, s) => {
                        const mirror = handSide === 'both' ? (s === 'left' ? -1 : 1) : 1;
                        f.mcpPos[0] = mirror !== 1 ? Math.abs(v) * mirror : v;
                      })
                    }
                  />
                  <SliderRow
                    label="MCP Y"
                    value={curFinger.mcpPos[1]}
                    base={baseFinger.mcpPos[1]}
                    min={-0.08}
                    max={0.08}
                    step={0.002}
                    onChange={(v) =>
                      updateFinger((f) => {
                        f.mcpPos[1] = v;
                      })
                    }
                  />
                  <SliderRow
                    label="MCP Z"
                    value={curFinger.mcpPos[2]}
                    base={baseFinger.mcpPos[2]}
                    min={-0.12}
                    max={0.08}
                    step={0.002}
                    onChange={(v) =>
                      updateFinger((f) => {
                        f.mcpPos[2] = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Длина прокс. фаланги"
                    value={curFinger.phalanxLengths.proximal}
                    base={baseFinger.phalanxLengths.proximal}
                    min={0.012}
                    max={0.08}
                    step={0.001}
                    onChange={(v) =>
                      updateFinger((f) => {
                        f.phalanxLengths.proximal = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Длина дист. фаланги"
                    value={curFinger.phalanxLengths.distal}
                    base={baseFinger.phalanxLengths.distal}
                    min={0.008}
                    max={0.06}
                    step={0.001}
                    onChange={(v) =>
                      updateFinger((f) => {
                        f.phalanxLengths.distal = v;
                      })
                    }
                  />
                  <SliderRow
                    label="Толщина пальца"
                    value={curFinger.thicknessScale}
                    base={baseFinger.thicknessScale}
                    min={0.5}
                    max={1.8}
                    step={0.02}
                    onChange={(v) =>
                      updateFinger((f) => {
                        f.thicknessScale = v;
                      })
                    }
                  />
                </Accordion>
              </>
            )}

            {/* ==================== TAB 2 (CHAR): APPEARANCE ==================== */}
            {activeTab === 'fingers' && mode === 'character' && (
              <Accordion title="Одежда и аксессуары (превью черновика)">
                {(
                  [
                    ['hatId', 'Голова / шлем', PLAYER_HATS],
                    ['shirtId', 'Верх', PLAYER_SHIRTS],
                    ['pantsId', 'Низ', PLAYER_PANTS],
                    ['shoesId', 'Обувь', PLAYER_SHOES],
                    ['glassesId', 'Очки', PLAYER_GLASSES],
                    ['watchId', 'Часы', PLAYER_WATCHES],
                    ['beltId', 'Ремень', PLAYER_BELTS],
                    ['bagId', 'Сумка / рюкзак', PLAYER_BAGS],
                    ['chainId', 'Цепь', PLAYER_CHAINS],
                  ] as ReadonlyArray<
                    [keyof PlayerAppearanceConfig, string, ReadonlyArray<{ id: string; name: string }>]
                  >
                ).map(([key, label, list]) => (
                  <div key={key} className="space-y-1">
                    <div className="text-[11px] text-slate-300">{label}</div>
                    <select
                      value={curChar.appearance[key]}
                      onChange={(e) =>
                        setAppearanceField(key, e.target.value as any)
                      }
                      className="w-full h-8 px-2.5 rounded-lg bg-[#141b27] border border-slate-700 text-xs text-slate-100 cursor-pointer"
                    >
                      {list.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </Accordion>
            )}

            {/* ==================== TAB 3: LIVE .TS CODE ==================== */}
            {activeTab === 'code' && (
              <div className="flex flex-col h-full gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-amber-400 truncate">
                    {mode === 'hands'
                      ? `Код хвата: ${LAB_VEHICLE_META[vehicleId].shortLabel}`
                      : 'Код персонажа'}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setWideCode((w) => !w)}
                      className="h-7 px-2 rounded bg-[#141b27] hover:bg-[#1c2636] border border-slate-700 text-[11px] font-semibold text-slate-200 cursor-pointer"
                    >
                      {wideCode ? 'Уже' : 'Шире'}
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="h-7 px-2.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/60 text-[11px] font-bold text-amber-300 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedFlash ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>{copiedFlash ? 'Скопировано' : 'Копировать код'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadTs}
                      className="h-7 px-2 rounded bg-[#141b27] hover:bg-[#1c2636] border border-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      <span>.ts</span>
                    </button>
                  </div>
                </div>

                {/* Section Filter Chips */}
                <div className="flex flex-wrap gap-1.5">
                  {LAB_CODE_SECTIONS.map((sec) => {
                    const active = codeSections.has(sec.id);
                    return (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => toggleCodeSection(sec.id)}
                        className={`h-6 px-2.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                          active
                            ? 'bg-slate-800 border-amber-500/60 text-amber-300'
                            : 'bg-[#0d121c] border-slate-800 text-slate-500 hover:text-slate-300'
                        }`}
                      >
                        {sec.label}
                      </button>
                    );
                  })}
                </div>

                <div className="text-[11px] text-slate-400">
                  Показаны живые итоговые числа (с ползунков) и заводская база в комментариях.
                </div>

                <pre className="flex-1 min-h-[260px] p-3 rounded-lg bg-[#05070c] border border-slate-800 text-[11px] leading-relaxed font-mono text-slate-200 overflow-auto whitespace-pre select-text">
                  {generatedCode}
                </pre>
              </div>
            )}

            {/* ==================== TAB 4: EXPORT / APPLY ==================== */}
            {activeTab === 'export' && (
              <div className="space-y-3">
                <div className="p-3 rounded-lg border border-slate-800 bg-[#0d121c] space-y-2">
                  <div className="text-xs font-bold text-white">Статус черновика</div>
                  <div className="text-[11px] text-slate-300 leading-relaxed">
                    Правки применяются в игру <span className="text-amber-300 font-semibold">только</span> по нажатию кнопки «Применить в игру».
                  </div>
                  <div className="text-[11px] font-mono tabular-nums text-slate-400 space-y-0.5">
                    <div>
                      Текущий объект:{' '}
                      <span className={
                        (mode === 'hands' ? isCurrentVehicleModified : isCharModified)
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                      }>
                        {(mode === 'hands' ? isCurrentVehicleModified : isCharModified)
                          ? 'изменён от базы'
                          : 'заводская база'}
                      </span>
                    </div>
                    <div>
                      Неприменённые правки:{' '}
                      <span className={isDirty ? 'text-amber-300' : 'text-emerald-400'}>
                        {isDirty ? 'да' : 'нет'}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleApplyToGame}
                  className="w-full h-10 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs tracking-wide flex items-center justify-center gap-2 cursor-pointer"
                >
                  {appliedFlash ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
                  <span>{appliedFlash ? 'ПРИМЕНЕНО В ИГРУ' : 'ПРИМЕНИТЬ В ИГРУ'}</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleResetCurrent}
                    className="h-9 rounded-lg bg-[#141b27] hover:bg-[#1c2636] border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Сбросить текущий</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className="h-9 rounded-lg bg-[#141b27] hover:bg-rose-950/50 border border-slate-700 hover:border-rose-500/50 text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Сбросить всё</span>
                  </button>
                </div>

                <div className="p-3 rounded-lg border border-slate-800 bg-[#0d121c] space-y-2">
                  <div className="text-xs font-bold text-white">JSON пресеты</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="h-9 rounded-lg bg-[#141b27] hover:bg-[#1c2636] border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Скачать JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-9 rounded-lg bg-[#141b27] hover:bg-[#1c2636] border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Импорт JSON</span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/json,.json"
                      className="hidden"
                      onChange={(e) => {
                        handleImportFile(e.target.files?.[0]);
                        e.target.value = '';
                      }}
                    />
                  </div>
                  {importError && (
                    <div className="text-[11px] text-rose-400">{importError}</div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Sticky Footer Action Bar */}
          <div className="shrink-0 p-2.5 bg-[#0c111a] border-t border-slate-800 flex items-center justify-between gap-2">
            <div className="text-[11px] text-slate-400 truncate">
              {isDirty ? (
                <span className="text-amber-300 font-semibold">Есть правки</span>
              ) : (
                <span>Синхронизировано</span>
              )}
            </div>
            <button
              type="button"
              onClick={handleApplyToGame}
              className="shrink-0 h-8 px-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-[11px] tracking-wide flex items-center gap-1.5 cursor-pointer"
            >
              {appliedFlash ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
              <span>{appliedFlash ? 'Применено' : 'Применить в игру'}</span>
            </button>
          </div>
        </aside>
      </div>

      {/* ====================================================================
          BOTTOM COLLAPSIBLE ANIMATIONS BAR
          ==================================================================== */}
      <footer className="shrink-0 bg-[#0c111a] border-t border-slate-800 px-3 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setAnimBarOpen((o) => !o)}
              className="h-7 px-2 rounded text-[11px] font-bold text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              {animBarOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
              <span>Анимации</span>
            </button>

            {animBarOpen && mode === 'hands' && (
              <>
                {HAND_ANIMS.map((a) => {
                  const active = manualSteer === null && handAnim === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setManualSteer(null);
                        setHandAnim(a.id);
                      }}
                      className={`h-7 px-3 rounded-md text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-amber-500 border-amber-400 text-slate-950'
                          : 'bg-[#141b27] border-slate-700 text-slate-200 hover:bg-[#1c2636]'
                      }`}
                    >
                      {a.label}
                    </button>
                  );
                })}
              </>
            )}

            {animBarOpen && mode === 'character' && (
              <>
                {CHAR_ANIMS.map((a) => {
                  const active = charAnim === a.id;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => setCharAnim(a.id)}
                      className={`h-7 px-3 rounded-md text-[11px] font-bold border whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-amber-500 border-amber-400 text-slate-950'
                          : 'bg-[#141b27] border-slate-700 text-slate-200 hover:bg-[#1c2636]'
                      }`}
                    >
                      {a.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setCharPaused((p) => !p)}
                  className="h-7 px-2.5 rounded-md bg-[#141b27] hover:bg-[#1c2636] border border-slate-700 text-[11px] font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                >
                  {charPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                  <span>{charPaused ? 'Пуск' : 'Пауза'}</span>
                </button>
              </>
            )}
          </div>

          {animBarOpen && mode === 'hands' && (
            <div className="flex items-center gap-4 text-[11px]">
              <label className="flex items-center gap-2 text-slate-300">
                <span>Руль</span>
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.02}
                  value={manualSteer ?? 0}
                  onChange={(e) => setManualSteer(parseFloat(e.target.value))}
                  className="w-28 h-1.5 bg-slate-700 rounded appearance-none cursor-pointer accent-amber-500"
                />
                <span className="font-mono tabular-nums text-white w-10 text-right">
                  {manualSteer === null ? 'авто' : manualSteer.toFixed(2)}
                </span>
              </label>
              <label className="flex items-center gap-2 text-slate-300">
                <span>Скорость</span>
                <input
                  type="range"
                  min={0}
                  max={260}
                  step={5}
                  value={previewSpeedKmh}
                  onChange={(e) => setPreviewSpeedKmh(parseFloat(e.target.value))}
                  className="w-24 h-1.5 bg-slate-700 rounded appearance-none cursor-pointer accent-amber-500"
                />
                <span className="font-mono tabular-nums text-white w-14 text-right">
                  {previewSpeedKmh} км/ч
                </span>
              </label>
            </div>
          )}

          {animBarOpen && mode === 'character' && (
            <div className="flex items-center gap-3 text-[11px]">
              <label className="flex items-center gap-2 text-slate-300">
                <span>Темп</span>
                <input
                  type="range"
                  min={0.3}
                  max={1.8}
                  step={0.05}
                  value={charSpeedMul}
                  onChange={(e) => setCharSpeedMul(parseFloat(e.target.value))}
                  className="w-28 h-1.5 bg-slate-700 rounded appearance-none cursor-pointer accent-amber-500"
                />
                <span className="font-mono tabular-nums text-white w-10 text-right">
                  x{charSpeedMul.toFixed(2)}
                </span>
              </label>
            </div>
          )}
        </div>
      </footer>

      {/* ====================================================================
          UNSAVED EXIT CONFIRMATION MODAL
          ==================================================================== */}
      {confirmExitOpen && (
        <div className="fixed inset-0 z-[60] bg-black/75 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-xl bg-[#0c111a] border border-amber-500/50 p-5 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-sm font-bold text-white">Есть неприменённые правки</div>
                <p className="text-xs text-slate-400 mt-1">
                  Вы изменили настройки в черновике. Применить их в игру перед выходом?
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  handleApplyToGame();
                  setConfirmExitOpen(false);
                  onClose();
                }}
                className="w-full h-9 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Применить и выйти
              </button>
              <button
                type="button"
                onClick={() => {
                  setConfirmExitOpen(false);
                  onClose();
                }}
                className="w-full h-9 rounded-lg bg-[#141b27] hover:bg-[#1c2636] border border-slate-700 text-slate-200 font-semibold text-xs cursor-pointer"
              >
                Выйти без сохранения
              </button>
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="w-full h-8 rounded-lg text-slate-400 hover:text-white text-xs cursor-pointer"
              >
                Отмена
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
