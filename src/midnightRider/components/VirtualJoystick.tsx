import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface JoystickState {
  /** Горизонталь от -1 (влево) до 1 (вправо) */
  x: number;
  /** Вертикаль от -1 (назад/вниз) до 1 (вперёд/вверх) */
  y: number;
  /** true, если стик отклонён сильнее порога ускорения/бега (> sprintThreshold) */
  sprint: boolean;
}

interface VirtualJoystickProps {
  /** Вызывается при каждом движении и сбросе стика */
  onChange: (state: JoystickState) => void;
  /** Масштаб джойстика (по умолчанию 1.0) */
  scale?: number;
  /** Прозрачность от 0.35 до 1.0 (по умолчанию 0.88) */
  opacity?: number;
  /** Мёртвая зона в центре (по умолчанию 0.14) */
  deadzone?: number;
  /** Порог включения бега/ускорения (по умолчанию 0.82) */
  sprintThreshold?: number;
}

export const VirtualJoystick: React.FC<VirtualJoystickProps> = ({
  onChange,
  scale = 1.0,
  opacity = 0.88,
  deadzone = 0.14,
  sprintThreshold = 0.82,
}) => {
  const joyRef = useRef<HTMLDivElement | null>(null);
  const joyPointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isSprinting, setIsSprinting] = useState(false);

  // Адаптация под узкий горизонтальный экран телефона (iPhone / Xiaomi / Android 20:9 landscape)
  const [isCompactLandscape, setIsCompactLandscape] = useState<boolean>(
    () =>
      typeof window !== 'undefined' &&
      window.innerHeight <= 480 &&
      window.innerWidth > window.innerHeight
  );

  useEffect(() => {
    const onResize = () => {
      setIsCompactLandscape(
        window.innerHeight <= 480 && window.innerWidth > window.innerHeight
      );
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  const resetStick = useCallback(() => {
    joyPointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    setIsSprinting(false);
    onChange({ x: 0, y: 0, sprint: false });
  }, [onChange]);

  useEffect(() => {
    const onWindowBlur = () => resetStick();
    window.addEventListener('blur', onWindowBlur);
    return () => {
      window.removeEventListener('blur', onWindowBlur);
      resetStick();
    };
  }, [resetStick]);

  const updateStickFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = joyRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      const maxR = Math.max(24, rect.width * 0.4);

      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      const clampedDist = Math.min(maxR, dist);
      const nx = dist > 0.001 ? (dx / dist) * (clampedDist / maxR) : 0;
      const ny = dist > 0.001 ? (dy / dist) * (clampedDist / maxR) : 0;

      const mag = Math.hypot(nx, ny);
      const outX = mag < deadzone ? 0 : nx;
      const outY = mag < deadzone ? 0 : -ny; // вверх = положительный Y
      const sprint = mag > sprintThreshold;

      onChange({
        x: Math.max(-1, Math.min(1, outX)),
        y: Math.max(-1, Math.min(1, outY)),
        sprint,
      });

      const visualMaxR = Math.max(20, (el.offsetWidth || rect.width) * 0.36);
      setKnobOffset({ x: nx * visualMaxR, y: ny * visualMaxR });
      setIsSprinting(sprint);
    },
    [onChange, deadzone, sprintThreshold]
  );

  const effectiveScale = isCompactLandscape
    ? Math.max(0.72, Math.min(1.0, scale * 0.86))
    : Math.max(0.75, Math.min(1.35, scale));
  const clampedOpacity = Math.max(0.35, Math.min(1.0, opacity));

  return (
    <div
      style={{ opacity: clampedOpacity }}
      className="fixed inset-0 z-[25] pointer-events-none select-none overflow-hidden"
    >
      <div
        style={{
          transform: `scale(${effectiveScale})`,
          transformOrigin: 'bottom left',
        }}
        className="absolute safe-inset-bl mobile-landscape-compact-bl flex items-end"
      >
        <div
          ref={joyRef}
          aria-label="Виртуальный джойстик движения"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (joyPointerIdRef.current !== null) return;
            joyPointerIdRef.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore
            }
            updateStickFromClient(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (joyPointerIdRef.current !== e.pointerId) return;
            e.stopPropagation();
            updateStickFromClient(e.clientX, e.clientY);
          }}
          onPointerUp={(e) => {
            if (joyPointerIdRef.current !== e.pointerId) return;
            e.stopPropagation();
            resetStick();
          }}
          onPointerCancel={(e) => {
            if (joyPointerIdRef.current !== e.pointerId) return;
            e.stopPropagation();
            resetStick();
          }}
          className={`relative w-28 h-28 sm:w-32 sm:h-32 md:w-36 md:h-36 rounded-full pointer-events-auto touch-none cursor-grab active:cursor-grabbing flex items-center justify-center border-2 backdrop-blur-sm transition-colors ${
            isSprinting
              ? 'bg-[#07203a]/82 border-sky-300 shadow-[0_0_24px_rgba(56,189,248,0.62)]'
              : 'bg-[#050d1e]/72 border-sky-400/60 shadow-[0_6px_26px_rgba(2,132,199,0.34)]'
          }`}
        >
          {/* Пунктирное внутреннее кольцо и стрелки направлений */}
          <div
            className={`absolute inset-2 rounded-full border border-dashed pointer-events-none transition-colors ${
              isSprinting ? 'border-sky-200/65' : 'border-cyan-300/40'
            }`}
          />
          <span className="absolute top-1.5 text-[10px] text-sky-200/80 font-bold pointer-events-none">
            ▲
          </span>
          <span className="absolute bottom-1.5 text-[10px] text-sky-200/80 font-bold pointer-events-none">
            ▼
          </span>
          <span className="absolute left-2 text-[10px] text-sky-200/80 font-bold pointer-events-none">
            ◀
          </span>
          <span className="absolute right-2 text-[10px] text-sky-200/80 font-bold pointer-events-none">
            ▶
          </span>

          {/* Подвижный внутренний стик (ручка) */}
          <div
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
            className={`w-11 h-11 sm:w-12 sm:h-12 md:w-13 md:h-13 rounded-full border-2 flex items-center justify-center shadow-xl pointer-events-none transition-shadow ${
              isSprinting
                ? 'bg-gradient-to-b from-sky-200 via-cyan-400 to-sky-600 border-white text-slate-950 shadow-[0_0_18px_rgba(125,211,252,0.92)]'
                : 'bg-gradient-to-b from-[#174673] via-[#0d2847] to-[#061326] border-sky-300 text-sky-100 shadow-[0_0_12px_rgba(56,189,248,0.42)]'
            }`}
          >
            <div
              className={`w-3.5 h-3.5 rounded-full transition-colors ${
                isSprinting
                  ? 'bg-white shadow-[0_0_8px_rgba(255,255,255,0.95)]'
                  : 'bg-cyan-300/90 shadow-[0_0_8px_rgba(34,211,238,0.75)]'
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
