import React, { useEffect, useState, useRef } from 'react';
import { Save, Check } from 'lucide-react';
import { saveManager } from '../save/saveManager';

export const REASON_LABELS: Record<string, string> = {
  initial_creation: 'Создание профиля',
  initial_profile: 'Инициализация',
  continue_game: 'Продолжение игры',
  new_game_reset: 'Новая игра (сброс)',
  bike_selected: 'Смена мотоцикла',
  bike_unlocked: 'Открыт новый мотоцикл',
  paint_updated: 'Покраска и неон',
  tire_equipped: 'Установка шин',
  tire_purchased: 'Покупка шин',
  tuning_upgraded: 'Тюнинг узлов',
  showroom_car_purchased: 'Покупка авто в коллекцию',
  vip_bonus_claimed: 'VIP-бонус автосалона',
  venue_bonus_completed: 'Завершение задания в городе',
  mission_accepted: 'Принят контракт миссии',
  mission_step_completed: 'Этап миссии выполнен',
  mission_completed: 'Миссия выполнена · автослот обновлён',
  mission_abandoned: 'Контракт отменён',
  pizza_order_accepted: 'Принят заказ на доставку пиццы',
  pizza_order_picked_up: 'Пицца загружена в термобокс',
  pizza_order_delivered: 'Заказ пиццы доставлен · автослот обновлён',
  pizza_order_failed: 'Доставка пиццы сорвалась',
  pizza_order_abandoned: 'Заказ пиццы отменён',
  pizza_agency_founded: 'Открыта своя служба доставки · автослот обновлён',
  pizza_agency_payout: 'Выплата дивидендов службы доставки',
  profession_selected: 'Выбрана профессия в карьере',
  career_skill_upgraded: 'Повышен навык профессии',
  marshrutka_shift_started: 'Начат рейс маршрутного такси',
  marshrutka_shift_cancelled: 'Рейс маршрутки отменён',
  career_shift_completed: 'Рейс профессии завершён · автослот обновлён',
  career_mission_started: 'Начато задание профессии',
  career_mission_completed: 'Задание выполнено · автослот обновлён',
  career_mission_failed: 'Задание провалено',
  career_mission_cancelled: 'Отказ от задания',
  taxi_order_accepted: 'Принят заказ такси · подача к клиенту',
  taxi_order_picked_up: 'Пассажир в такси · таксометр запущен',
  taxi_order_completed: 'Заказ такси выполнен · автослот обновлён',
  taxi_order_failed: 'Заказ такси не выполнен',
  taxi_order_abandoned: 'Заказ такси отменён',
  credits_banked: 'Начисление USD ($)',
  fuel_refilled: 'Заправка на АЗС (чек)',
  roadside_assistance: 'Техпомощь на дороге',
  mode_switch: 'Смена режима',
  mode_switch_highway: 'Выезд в открытый город',
  mode_switch_garage: 'Возврат в 3D гараж',
  weather_changed: 'Смена погоды',
  transmission_toggled: 'Переключение КПП',
  camera_changed: 'Смена камеры',
  dashboard_changed: 'Стиль приборной панели',
  sound_toggled: 'Настройка звука',
  music_toggled: 'Настройка музыки',
  settings_updated: 'Обновление настроек',
  run_completed: 'Завершение заезда',
  periodic_autosave: 'Автосохранение',
  visibility_hidden: 'Сворачивание вкладки',
  page_hide: 'Перед выходом со страницы',
  flush: 'Фиксация состояния',
  slot_renamed: 'Переименование слота',
  slot_deleted: 'Удаление слота',
  json_imported: 'Импорт сохранения JSON',
  cloud_save_loaded: 'Загружено из облака',
};

export function formatSaveReasonLabel(reason: string): string {
  if (!reason) return 'Обновление состояния';
  if (REASON_LABELS[reason]) return REASON_LABELS[reason];
  if (reason.startsWith('slot_created')) {
    return `Создан слот (${reason.replace('slot_created:', '').trim()})`;
  }
  if (reason.startsWith('slot_loaded')) {
    return `Загружен слот (${reason.replace('slot_loaded:', '').trim()})`;
  }
  return reason.replace(/_/g, ' ');
}

interface ToastState {
  id: number;
  timeStr: string;
  reasonText: string;
}

export const SaveToastNotification: React.FC = () => {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const unsubscribe = saveManager.onSaveNotify(({ updatedAt, reason }) => {
      // Avoid spamming toast on initial bootstrap load
      if (reason === 'initial_profile' || reason === 'initial_creation') return;

      const timeStr = new Date(updatedAt).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });

      setToast({
        id: Date.now(),
        timeStr,
        reasonText: formatSaveReasonLabel(reason),
      });

      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        setToast(null);
      }, 2600);
    });

    return () => {
      unsubscribe();
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  if (!toast) return null;

  return (
    <div
      className="pointer-events-none fixed bottom-14 sm:bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2.5 px-3.5 py-2 bg-[#050811]/95 border border-cyan-400/40 text-slate-200 shadow-2xl transition-all duration-200 font-mono whitespace-nowrap"
      style={{
        boxShadow: '0 4px 20px rgba(0, 0, 0, 0.75), 0 0 12px rgba(6, 182, 212, 0.22)',
      }}
    >
      <div className="text-cyan-400 shrink-0">
        <Save className="w-3.5 h-3.5" />
      </div>
      <div className="flex items-center gap-2 text-[11px]">
        <span className="inline-flex items-center gap-1 font-bold uppercase tracking-wider text-cyan-300">
          <Check className="w-3 h-3 text-emerald-400" />
          СОХРАНЕНО: {toast.timeStr}
        </span>
        <span aria-hidden="true" className="text-slate-600">·</span>
        <span className="text-slate-300">{toast.reasonText}</span>
      </div>
    </div>
  );
};
