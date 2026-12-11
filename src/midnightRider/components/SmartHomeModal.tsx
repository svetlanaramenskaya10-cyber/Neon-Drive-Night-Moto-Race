import React, { useEffect } from 'react';
import { Lightbulb, Moon, PanelTopClose, Sparkles, Tv, Wind, X } from 'lucide-react';
import { SmartHomeState, SmartHomeToggleKey } from '../game/playerApartment3d';

interface SmartHomeModalProps {
  state: SmartHomeState;
  interiorKind?: 'apartment' | 'dacha';
  onToggle: (key: SmartHomeToggleKey) => void;
  onClose: () => void;
}

const TV_CHANNEL_LABELS = [
  'Выключен',
  'Miami Sunset Drive',
  'Прогноз погоды',
  'Ночное кино 4K',
  'Luxury Synthwave FM',
  'CyberCore 5 Ultra',
];

const DACHA_TV_CHANNEL_LABELS = [
  'Выключен',
  'Камин и джаз 4K',
  'Сосновый бор и дождь',
  'Ночной дозор кино',
  'АвтоНочь.com LIVE',
  'Северное сияние 4K',
];

export const SmartHomeModal: React.FC<SmartHomeModalProps> = ({
  state,
  interiorKind = 'apartment',
  onToggle,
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

  const isDacha = interiorKind === 'dacha';
  const tvList = isDacha ? DACHA_TV_CHANNEL_LABELS : TV_CHANNEL_LABELS;
  const tvLabel = tvList[state.tvChannel] ?? 'Выключен';
  const isNightMode = !state.daylightOn;

  const controls: Array<{
    key: SmartHomeToggleKey;
    title: string;
    statusText: string;
    active: boolean;
    accent: string;
    icon: React.ReactNode;
  }> = [
    {
      key: 'allLightsOff',
      title: 'Ночной режим · Выкл. весь свет',
      statusText: isNightMode
        ? 'Свет выключен · Горят только гирлянды и лампы'
        : 'Выключить все лампы, ТВ и ПК на ночь',
      active: isNightMode,
      accent: 'border-indigo-400 bg-indigo-500/20 text-indigo-100',
      icon: <Moon className="h-4 w-4 text-indigo-300" />,
    },
    {
      key: 'daylightOn',
      title: isDacha ? 'Деревянные светильники и люстра' : 'Лампы дневного света',
      statusText: state.daylightOn ? 'Включены · Тёплый общий свет' : 'Выключены · Уют ночи',
      active: state.daylightOn,
      accent: 'border-cyan-400 bg-cyan-500/15 text-cyan-200',
      icon: <Lightbulb className="h-4 w-4 text-cyan-300" />,
    },
    {
      key: 'neonGarlandOn',
      title: isDacha ? 'Тёплые гирлянды шале' : 'Сине-розовая гирлянда',
      statusText: state.neonGarlandOn ? 'Переливается · Балки и конёк' : 'Подсветка выключена',
      active: state.neonGarlandOn,
      accent: 'border-pink-400 bg-pink-500/15 text-pink-200',
      icon: <Sparkles className="h-4 w-4 text-pink-300" />,
    },
    {
      key: 'curtainsOpen',
      title: 'Моторизованные шторы',
      statusText: state.curtainsOpen
        ? isDacha
          ? 'Открыты · Сосновый лес за окном'
          : 'Открыты · Панорамный вид'
        : 'Закрыты · Приватный блэкаут',
      active: state.curtainsOpen,
      accent: 'border-sky-400 bg-sky-500/15 text-sky-200',
      icon: <PanelTopClose className="h-4 w-4 text-sky-300" />,
    },
    {
      key: 'acOn',
      title: isDacha ? 'Климат и вентиляция шале 21°C' : 'Климат-контроль 21°C',
      statusText: state.acOn ? 'Работает · Комфортные 21°C' : 'Климат-контроль выключен',
      active: state.acOn,
      accent: 'border-emerald-400 bg-emerald-500/15 text-emerald-200',
      icon: <Wind className="h-4 w-4 text-emerald-300" />,
    },
    {
      key: 'tvToggle',
      title: isDacha ? '65" Smart TV у камина' : '70" OLED Smart TV',
      statusText: state.tvChannel > 0 ? `Канал: ${tvLabel}` : 'Режим ожидания',
      active: state.tvChannel > 0,
      accent: 'border-violet-400 bg-violet-500/15 text-violet-200',
      icon: <Tv className="h-4 w-4 text-violet-300" />,
    },
  ];

  return (
    <div
      onPointerDown={(e) => e.stopPropagation()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-white/15 bg-[#090d1a]/95 p-5 text-slate-100 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <div className="text-[11px] font-bold tracking-[0.18em] text-cyan-300 uppercase">
              {isDacha ? 'SMART HOME · ЗАГОРОДНАЯ ДАЧА' : 'SMART HOME · ПЕНТХАУС №42'}
            </div>
            <h2 className="font-display text-lg font-black text-white mt-0.5">
              {isDacha ? 'Панель управления дачей' : 'Умный дом у входа'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-slate-900 text-slate-300 transition hover:bg-slate-800 hover:text-white cursor-pointer"
            aria-label="Закрыть панель умного дома"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {controls.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => onToggle(item.key)}
              className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left transition cursor-pointer ${
                item.active
                  ? item.accent
                  : 'border-white/10 bg-[#0e1426] text-slate-300 hover:border-white/25 hover:bg-[#141c34]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-slate-950/75">
                  {item.icon}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">{item.title}</div>
                  <div className="text-[11px] text-slate-300 truncate">{item.statusText}</div>
                </div>
              </div>
              <span
                className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-extrabold uppercase ${
                  item.active
                    ? 'bg-white text-slate-950'
                    : 'border border-white/15 bg-slate-900 text-slate-400'
                }`}
              >
                {item.key === 'tvToggle'
                  ? state.tvChannel > 0
                    ? 'Канал'
                    : 'Выкл'
                  : item.active
                    ? 'Вкл'
                    : 'Выкл'}
              </span>
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-3">
          <span className="text-[11px] text-slate-400">
            Каждый прибор также включается по [E] рядом с ним
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-cyan-400 px-3.5 py-1.5 font-display text-xs font-black text-slate-950 transition hover:bg-cyan-300 cursor-pointer"
          >
            Закрыть [Esc]
          </button>
        </div>
      </div>
    </div>
  );
};
