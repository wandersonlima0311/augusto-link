import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { Move, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { hexWithAlpha } from '../lib/validation';
import type { HeroPhotoMode } from '../types';

interface HeroPositionEditorProps {
  imageUrl: string;
  bgColor: string;
  posX: number;
  posY: number;
  zoom: number;
  photoMode: HeroPhotoMode;
  onChange: (patch: { heroPosX?: number; heroPosY?: number; heroZoom?: number }) => void;
}

function clamp(val: number, min: number, max: number) {
  return Math.min(max, Math.max(min, val));
}

export function HeroPositionEditor({
  imageUrl,
  bgColor,
  posX,
  posY,
  zoom,
  photoMode,
  onChange,
}: HeroPositionEditorProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  const [dragging, setDragging] = useState(false);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);

  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
    startZoom: number;
    autoZoomed: boolean;
  } | null>(null);

  const isBlend = photoMode !== 'cutout';

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: posX,
      startPosY: posY,
      startZoom: zoom,
      autoZoomed: false,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const frame = frameRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !frame) return;

    const rect = frame.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;

    const natW = naturalSize?.w || imgRef.current?.naturalWidth || rect.width;
    const natH = naturalSize?.h || imgRef.current?.naturalHeight || rect.height;

    const coverScale = Math.max(rect.width / natW, rect.height / natH);
    let activeZoom = drag.startZoom;

    const baseSlackX = Math.max(0, natW * coverScale * activeZoom - rect.width);
    const baseSlackY = Math.max(0, natH * coverScale * activeZoom - rect.height);

    // If the image already matches 4:5 closely at 100% zoom and the user starts dragging
    // along a constrained axis, bump zoom slightly so horizontal & vertical pan works immediately.
    const movedEnough = Math.hypot(dx, dy) > 5;
    if (
      movedEnough &&
      activeZoom <= 1.01 &&
      ((Math.abs(dx) > 4 && baseSlackX < 4) || (Math.abs(dy) > 4 && baseSlackY < 4))
    ) {
      activeZoom = 1.15;
      drag.startZoom = activeZoom;
      drag.autoZoomed = true;
    }

    const effW = natW * coverScale * activeZoom;
    const effH = natH * coverScale * activeZoom;
    const slackX = Math.max(0, effW - rect.width);
    const slackY = Math.max(0, effH - rect.height);

    const nextX =
      slackX > 1
        ? clamp(Math.round((drag.startPosX - (dx / slackX) * 100) * 10) / 10, 0, 100)
        : drag.startPosX;
    const nextY =
      slackY > 1
        ? clamp(Math.round((drag.startPosY - (dy / slackY) * 100) * 10) / 10, 0, 100)
        : drag.startPosY;

    onChange({
      heroPosX: nextX,
      heroPosY: nextY,
      ...(drag.autoZoomed ? { heroZoom: activeZoom } : {}),
    });
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (dragStateRef.current?.pointerId === e.pointerId) {
      dragStateRef.current = null;
      setDragging(false);
    }
  };

  const imageMask = isBlend
    ? 'linear-gradient(180deg, #000 0%, #000 58%, rgba(0,0,0,0.68) 76%, rgba(0,0,0,0.2) 91%, transparent 100%)'
    : 'linear-gradient(180deg, #000 0%, #000 62%, rgba(0,0,0,0.65) 80%, rgba(0,0,0,0.16) 93%, transparent 100%)';

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-300">
          Enquadramento (arraste na foto)
        </span>
        <span className="text-[11px] font-mono text-slate-400 tabular-nums">
          X {Math.round(posX)}% · Y {Math.round(posY)}% · {Math.round(zoom * 100)}%
        </span>
      </div>

      {/* Interactive 4:5 Drag Frame */}
      <div
        ref={frameRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        role="application"
        aria-label="Área interativa para arrastar a imagem horizontalmente e verticalmente"
        className={`relative w-full aspect-[4/5] max-w-[300px] mx-auto overflow-hidden rounded-xl border touch-none select-none transition-colors ${
          dragging
            ? 'border-[#FF772E] cursor-grabbing'
            : 'border-white/15 hover:border-white/30 cursor-grab'
        }`}
        style={{ backgroundColor: bgColor }}
      >
        <div
          className="w-full h-full overflow-hidden"
          style={{
            WebkitMaskImage: imageMask,
            maskImage: imageMask,
          }}
        >
          <img
            ref={imgRef}
            src={imageUrl}
            alt="Prévia de enquadramento"
            referrerPolicy="no-referrer"
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth && img.naturalHeight) {
                setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
              }
            }}
            className="w-full h-full block object-cover pointer-events-none"
            style={{
              objectPosition: `${posX}% ${posY}%`,
              transform: zoom > 1 ? `scale(${zoom})` : undefined,
              transformOrigin: `${posX}% ${posY}%`,
            }}
          />
        </div>

        {/* Bottom fade matching public hero */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%]"
          style={{
            background: `linear-gradient(180deg, ${hexWithAlpha(bgColor, 0)} 0%, ${hexWithAlpha(
              bgColor,
              0.24
            )} 30%, ${hexWithAlpha(bgColor, 0.72)} 62%, ${hexWithAlpha(
              bgColor,
              0.95
            )} 84%, ${bgColor} 100%)`,
          }}
        />

        {/* Subtle rule-of-thirds grid visible while dragging */}
        {dragging && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0">
            <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
            <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
            <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
            <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
          </div>
        )}

        {/* Quiet drag hint */}
        {!dragging && (
          <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-sm border border-white/15 flex items-center gap-1.5 text-[11px] font-medium text-slate-100 whitespace-nowrap">
            <Move className="w-3 h-3 text-[#FF9C62] shrink-0" />
            <span>Arraste para ajustar</span>
          </div>
        )}
      </div>

      {/* Zoom Slider + Quick Reset */}
      <div className="space-y-2.5 pt-1">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onChange({ heroZoom: clamp(Math.round((zoom - 0.1) * 100) / 100, 1, 2.5) })}
            aria-label="Diminuir zoom"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-white/12 bg-[#090D19] text-slate-300 hover:text-white cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>

          <input
            type="range"
            min={1}
            max={2.5}
            step={0.05}
            value={zoom}
            aria-label="Zoom da foto"
            onChange={(e) => onChange({ heroZoom: Number(e.target.value) })}
            className="flex-1 accent-[#FF772E] cursor-pointer"
          />

          <button
            type="button"
            onClick={() => onChange({ heroZoom: clamp(Math.round((zoom + 0.1) * 100) / 100, 1, 2.5) })}
            aria-label="Aumentar zoom"
            className="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg border border-white/12 bg-[#090D19] text-slate-300 hover:text-white cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => onChange({ heroPosY: 0 })}
            className={`min-h-[32px] text-[11px] font-medium rounded-lg border cursor-pointer transition-colors ${
              posY <= 15
                ? 'border-[#FF772E] bg-[#FF772E]/15 text-white'
                : 'border-white/10 text-slate-400 hover:text-slate-200'
            }`}
          >
            Topo
          </button>
          <button
            type="button"
            onClick={() => onChange({ heroPosX: 50, heroPosY: 50 })}
            className={`min-h-[32px] text-[11px] font-medium rounded-lg border cursor-pointer transition-colors ${
              posY > 15 && posY < 85 && Math.abs(posX - 50) <= 10
                ? 'border-[#FF772E] bg-[#FF772E]/15 text-white'
                : 'border-white/10 text-slate-400 hover:text-slate-200'
            }`}
          >
            Centro
          </button>
          <button
            type="button"
            onClick={() => onChange({ heroPosY: 100 })}
            className={`min-h-[32px] text-[11px] font-medium rounded-lg border cursor-pointer transition-colors ${
              posY >= 85
                ? 'border-[#FF772E] bg-[#FF772E]/15 text-white'
                : 'border-white/10 text-slate-400 hover:text-slate-200'
            }`}
          >
            Base
          </button>
          <button
            type="button"
            onClick={() => onChange({ heroPosX: 50, heroPosY: 0, heroZoom: 1 })}
            title="Voltar ao enquadramento original"
            className="min-h-[32px] inline-flex items-center justify-center gap-1 text-[11px] font-medium rounded-lg border border-white/10 text-slate-300 hover:text-white hover:bg-white/5 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Resetar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
