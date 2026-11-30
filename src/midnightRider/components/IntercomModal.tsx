import React, { useCallback, useEffect, useState } from 'react';
import { KeyRound, PhoneCall, ShieldCheck, X } from 'lucide-react';

interface IntercomModalProps {
  addressLabel: string;
  targetApartment: number;
  onPlayKeyTone: (digitIdx: number) => void;
  onPlayRfidTone: (success: boolean) => void;
  onUnlocked: () => void;
  onClose: () => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'] as const;

export const IntercomModal: React.FC<IntercomModalProps> = ({
  addressLabel,
  targetApartment,
  onPlayKeyTone,
  onPlayRfidTone,
  onUnlocked,
  onClose,
}) => {
  const [digits, setDigits] = useState('');
  const [status, setStatus] = useState<'idle' | 'error' | 'unlocked'>('idle');
  const [statusText, setStatusText] = useState(`Наберите Кв. ${targetApartment} + Вызов (#) или приложите ключ`);
  const [rfidHovering, setRfidHovering] = useState(false);

  const triggerUnlock = useCallback(() => {
    if (status === 'unlocked') return;
    setStatus('unlocked');
    setStatusText('ДОСТУП РАЗРЕШЁН · ЗАМОК ОТКРЫТ');
    onPlayRfidTone(true);
    window.setTimeout(() => {
      onUnlocked();
    }, 650);
  }, [onPlayRfidTone, onUnlocked, status]);

  const handleKeyPress = useCallback(
    (key: string) => {
      if (status === 'unlocked') return;
      const idx = KEYPAD_KEYS.indexOf(key as (typeof KEYPAD_KEYS)[number]);
      onPlayKeyTone(idx >= 0 ? idx : 0);

      if (key === '*') {
        setDigits('');
        setStatus('idle');
        setStatusText(`Наберите Кв. ${targetApartment} + Вызов (#) или приложите ключ`);
        return;
      }

      if (key === '#') {
        if (Number(digits) === targetApartment) {
          triggerUnlock();
        } else {
          setStatus('error');
          setStatusText(`Кв. ${digits || '—'} не отвечает (ваша Кв. ${targetApartment})`);
          onPlayRfidTone(false);
          window.setTimeout(() => {
            setDigits('');
            setStatus('idle');
            setStatusText(`Наберите Кв. ${targetApartment} + Вызов (#) или приложите ключ`);
          }, 1100);
        }
        return;
      }

      setDigits((prev) => {
        if (prev.length >= 3) return prev;
        const next = prev + key;
        if (Number(next) === targetApartment && next.length === String(targetApartment).length) {
          setStatus('idle');
          setStatusText(`Нажмите Вызов (#) для входа в Кв. ${targetApartment}`);
        } else {
          setStatus('idle');
          setStatusText(`Набор квартиры: ${next}`);
        }
        return next;
      });
    },
    [digits, onPlayKeyTone, onPlayRfidTone, status, targetApartment, triggerUnlock]
  );

  const handleRfidTap = useCallback(() => {
    if (status === 'unlocked') return;
    setRfidHovering(true);
    window.setTimeout(() => setRfidHovering(false), 380);
    triggerUnlock();
  }, [status, triggerUnlock]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (/^Digit[0-9]$/.test(e.code) || /^Numpad[0-9]$/.test(e.code)) {
        e.preventDefault();
        handleKeyPress(e.key);
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        handleKeyPress('#');
      } else if (e.code === 'Backspace') {
        e.preventDefault();
        handleKeyPress('*');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleKeyPress, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="relative w-full max-w-sm rounded-xl border-2 border-slate-600 bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 p-5 text-slate-100 shadow-2xl">
        {/* Top Plate Header */}
        <div className="mb-3 flex items-center justify-between border-b border-slate-700 pb-2.5">
          <div>
            <div className="text-[10px] font-bold tracking-[0.18em] text-cyan-400 uppercase">
              ДОМОФОН «ЦИФРАЛ-209»
            </div>
            <div className="mt-0.5 text-xs font-semibold text-slate-300">{addressLabel}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300 transition hover:bg-slate-700 hover:text-white"
            aria-label="Закрыть домофон"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Digital OLED Display */}
        <div
          className={`mb-4 rounded-lg border-2 px-3.5 py-2.5 font-mono transition ${
            status === 'unlocked'
              ? 'border-emerald-400 bg-emerald-950/90 text-emerald-300'
              : status === 'error'
                ? 'border-rose-500 bg-rose-950/90 text-rose-300'
                : 'border-cyan-500/70 bg-slate-950 text-cyan-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase opacity-75">КВАРТИРА</span>
            <span className="text-2xl font-black tracking-widest">
              {status === 'unlocked' ? 'OPEN' : digits || '__'}
            </span>
          </div>
          <div className="mt-1 truncate text-[11px] font-semibold">{statusText}</div>
        </div>

        {/* Metallic Speaker Grille */}
        <div className="mb-4 grid grid-cols-10 gap-1.5 rounded-md border border-slate-700/80 bg-slate-950/80 px-3 py-2">
          {Array.from({ length: 20 }).map((_, idx) => (
            <div key={idx} className="h-1.5 w-1.5 rounded-full bg-slate-700" />
          ))}
        </div>

        {/* Numeric Tactile Keypad */}
        <div className="mb-4 grid grid-cols-3 gap-2.5">
          {KEYPAD_KEYS.map((key) => {
            const isConfirm = key === '#';
            const isClear = key === '*';
            return (
              <button
                key={key}
                type="button"
                onClick={() => handleKeyPress(key)}
                className={`flex h-12 items-center justify-center rounded-lg border text-lg font-extrabold shadow-inner transition active:scale-95 ${
                  isConfirm
                    ? 'border-emerald-500/60 bg-emerald-800/80 text-emerald-100 hover:bg-emerald-700'
                    : isClear
                      ? 'border-amber-500/50 bg-slate-800 text-amber-300 hover:bg-slate-700'
                      : 'border-slate-600 bg-slate-800 text-white hover:bg-slate-700'
                }`}
              >
                {isConfirm ? (
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase">
                    <PhoneCall className="h-4 w-4" />
                    Вызов
                  </span>
                ) : isClear ? (
                  <span className="text-xs font-bold uppercase">Сброс *</span>
                ) : (
                  key
                )}
              </button>
            );
          })}
        </div>

        {/* RFID Key Fob Reader */}
        <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-700 bg-slate-900/90 p-3">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-11 w-11 items-center justify-center rounded-full border-2 transition ${
                status === 'unlocked' || rfidHovering
                  ? 'border-emerald-400 bg-emerald-500/25 text-emerald-300 shadow-[0_0_16px_rgba(16,185,129,0.6)]'
                  : 'border-cyan-500/60 bg-slate-950 text-cyan-400'
              }`}
            >
              {status === 'unlocked' ? (
                <ShieldCheck className="h-5 w-5" />
              ) : (
                <KeyRound className="h-5 w-5" />
              )}
            </div>
            <div>
              <div className="text-xs font-bold text-slate-200">Ключ от домофона (RFID)</div>
              <div className="text-[11px] text-slate-400">Приложите магнитный брелок</div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleRfidTap}
            className="rounded-lg border border-emerald-400/70 bg-emerald-600 px-3 py-2 text-xs font-extrabold tracking-wide text-white shadow transition hover:bg-emerald-500 active:scale-95"
          >
            Приложить ключ
          </button>
        </div>
      </div>
    </div>
  );
};
