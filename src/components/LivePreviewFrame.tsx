import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';

const FRAME_DOCUMENT = '<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head><body style="margin:0"><div id="bio-preview-root"></div></body></html>';

const DEVICES = {
  mobile: { width: 390, height: 844 },
  desktop: { width: 1366, height: 900 },
} as const;

/** A real independent viewport uses the same responsive CSS as the published page. */
export function LivePreviewFrame({ device, children }: { device: keyof typeof DEVICES; children: ReactNode }) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [availableWidth, setAvailableWidth] = useState(0);
  const [portalTarget, setPortalTarget] = useState<HTMLElement | null>(null);
  const { width, height } = DEVICES[device];

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const measure = () => setAvailableWidth(wrapper.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  const handleFrameLoad = useCallback(() => {
    const frameDoc = iframeRef.current?.contentDocument;
    const target = frameDoc?.getElementById('bio-preview-root');
    if (!frameDoc || !target) return;

    // Load the exact same compiled stylesheet and font links as the public view.
    // The portal keeps React state and editor callbacks live; no second app or auth session.
    frameDoc.head.querySelectorAll('[data-preview-style]').forEach((node) => node.remove());
    document.head.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
      const clone = node.cloneNode(true) as HTMLElement;
      clone.setAttribute('data-preview-style', '');
      if (node instanceof HTMLLinkElement) clone.setAttribute('href', node.href);
      frameDoc.head.appendChild(clone);
    });
    setPortalTarget(target);
  }, []);

  const scale = availableWidth > 0 ? Math.min(1, availableWidth / width) : 0;

  return (
    <div ref={wrapperRef} className="w-full min-w-0">
      <div
        className="relative mx-auto bg-[#090D19] overflow-hidden shadow-2xl"
        style={{
          width: width * scale,
          height: height * scale,
          borderRadius: device === 'mobile' ? 24 : 12,
          outline: '1px solid rgba(255,255,255,0.12)',
        }}
      >
        <iframe
          ref={iframeRef}
          title={device === 'mobile' ? 'Prévia da página no celular' : 'Prévia da página no desktop'}
          srcDoc={FRAME_DOCUMENT}
          onLoad={handleFrameLoad}
          className="absolute top-0 left-0 block border-0"
          style={{ width, height, transform: `scale(${scale})`, transformOrigin: 'top left' }}
        />
      </div>
      {portalTarget && createPortal(children, portalTarget)}
    </div>
  );
}
