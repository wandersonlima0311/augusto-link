import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { Image as ImageIcon, Move } from 'lucide-react';
import { hexWithAlpha } from '../lib/validation';
import type { BioPageConfig } from '../types';

interface EditorialHeroProps {
  config: BioPageConfig;
  isCompact?: boolean;
  isPreview?: boolean;
  onAdjustPosition?: (patch: { heroPosX?: number; heroPosY?: number; heroZoom?: number }) => void;
}

function clamp(val: number, min: number, max: number) {
  return Math.min(max, Math.max(min, val));
}

export function EditorialHero({
  config,
  isCompact = false,
  isPreview = false,
  onAdjustPosition,
}: EditorialHeroProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startPosX: number;
    startPosY: number;
    startZoom: number;
  } | null>(null);

  const heroSrc = config.heroImageUrl || '';
  const hasPhoto = Boolean(heroSrc) && !imgFailed;
  const isBlend = config.heroPhotoMode !== 'cutout';
  const pageBg = config.bgColor;

  const posX = typeof config.heroPosX === 'number' ? config.heroPosX : 50;
  const posY =
    typeof config.heroPosY === 'number'
      ? config.heroPosY
      : config.heroPosition === 'bottom'
      ? 100
      : config.heroPosition === 'center'
      ? 50
      : 0;
  const zoom =
    typeof config.heroZoom === 'number'
      ? Math.min(2.5, Math.max(1, config.heroZoom))
      : 1;

  const interactive = Boolean(onAdjustPosition && hasPhoto);

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startPosX: posX,
      startPosY: posY,
      startZoom: zoom,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const frame = frameRef.current;
    if (!drag || drag.pointerId !== e.pointerId || !frame || !onAdjustPosition) return;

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

    let zoomChanged = false;
    if (
      Math.hypot(dx, dy) > 5 &&
      activeZoom <= 1.01 &&
      ((Math.abs(dx) > 4 && baseSlackX < 4) || (Math.abs(dy) > 4 && baseSlackY < 4))
    ) {
      activeZoom = 1.15;
      drag.startZoom = activeZoom;
      zoomChanged = true;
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

    onAdjustPosition({
      heroPosX: nextX,
      heroPosY: nextY,
      ...(zoomChanged ? { heroZoom: activeZoom } : {}),
    });
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }
  };

  if (!hasPhoto) {
    if (!isPreview) return null;
    return (
      <div
        className={`w-full aspect-[4/5] border-b sm:border border-dashed flex flex-col items-center justify-center p-8 text-center ${
          isCompact ? 'max-h-[340px]' : 'max-h-[500px]'
        }`}
        style={{
          borderColor: 'rgba(148, 163, 184, 0.3)',
          backgroundColor: 'rgba(255, 255, 255, 0.02)',
        }}
      >
        <ImageIcon className="w-8 h-8 mb-3 opacity-50" style={{ color: config.mutedColor }} />
        <p className="text-sm font-medium mb-1" style={{ color: config.textColor }}>
          Espaço da capa (4:5)
        </p>
        <p className="text-xs leading-relaxed max-w-[26ch]" style={{ color: config.mutedColor }}>
          Envie sua arte já pronta no painel ao lado. Tamanho ideal: 1080 × 1350 px.
        </p>
      </div>
    );
  }

  // Smooth bottom-to-top dissolve mask so the image base melts into the page background
  const imageMask = isBlend
    ? 'linear-gradient(180deg, #000 0%, #000 58%, rgba(0,0,0,0.68) 76%, rgba(0,0,0,0.2) 91%, transparent 100%)'
    : 'linear-gradient(180deg, #000 0%, #000 62%, rgba(0,0,0,0.65) 80%, rgba(0,0,0,0.16) 93%, transparent 100%)';

  return (
    <div
      ref={frameRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className={`group relative w-full aspect-[4/5] ${
        isCompact ? 'max-h-[520px]' : 'max-h-[82vh] lg:max-h-[760px]'
      } overflow-hidden select-none ${
        interactive ? (dragging ? 'cursor-grabbing touch-none' : 'cursor-grab touch-none') : ''
      }`}
      style={{ backgroundColor: pageBg }}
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
          src={heroSrc}
          alt={config.displayName}
          referrerPolicy="no-referrer"
          draggable={false}
          onLoad={(e) => {
            const img = e.currentTarget;
            if (img.naturalWidth && img.naturalHeight) {
              setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
            }
          }}
          onError={() => setImgFailed(true)}
          className="w-full h-full block object-cover pointer-events-none"
          style={{
            objectPosition: `${posX}% ${posY}%`,
            transform: zoom > 1 ? `scale(${zoom})` : undefined,
            transformOrigin: `${posX}% ${posY}%`,
          }}
        />
      </div>

      {/* Silky multi-stop gradient swallowing the lower edge into the exact page bgColor */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%]"
        style={{
          background: `linear-gradient(180deg, ${hexWithAlpha(pageBg, 0)} 0%, ${hexWithAlpha(
            pageBg,
            0.24
          )} 30%, ${hexWithAlpha(pageBg, 0.72)} 62%, ${hexWithAlpha(pageBg, 0.95)} 84%, ${pageBg} 100%)`,
        }}
      />

      {/* Soft right-edge blend on desktop split view only, so full-width screens keep zero side margin */}
      {isBlend && !isCompact && (
        <div
          aria-hidden="true"
          className="hidden lg:block pointer-events-none absolute inset-y-0 right-0 w-16"
          style={{
            background: `linear-gradient(270deg, ${pageBg} 0%, ${hexWithAlpha(pageBg, 0)} 100%)`,
          }}
        />
      )}

      {/* Interactive preview drag guides & hint */}
      {interactive && dragging && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
          <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
          <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
          <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
        </div>
      )}

      {interactive && !dragging && (
        <div className="pointer-events-none absolute top-3 left-3 px-2.5 py-1 rounded-md bg-black/65 backdrop-blur-sm border border-white/15 flex items-center gap-1.5 text-[11px] font-medium text-slate-100 opacity-85 group-hover:opacity-100 transition-opacity">
          <Move className="w-3 h-3 text-[#FF9C62] shrink-0" />
          <span>Arraste para posicionar</span>
        </div>
      )}
    </div>
  );
}
