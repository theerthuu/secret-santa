'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

/**
 * Crop / zoom / rotate editor shown as a modal. No extra libraries.
 * - Drag to move, slider or pinch to zoom, buttons to rotate.
 * - "circle": square crop (shown through a round window, matching the wheel and profile pictures).
 * - "wide": 16:10 crop that matches the homepage group photo frame.
 * Everything happens in the browser; only the finished JPEG is uploaded.
 */
type Shape = 'circle' | 'wide';

const SPEC: Record<Shape, { vw: number; vh: number; outW: number; outH: number }> = {
  circle: { vw: 300, vh: 300, outW: 700, outH: 700 },
  wide: { vw: 320, vh: 200, outW: 1600, outH: 1000 },
};
const PREVIEW_SCALE = 2; // preview canvas is drawn at 2x for sharpness
const MAX_ZOOM = 4;

export default function PhotoEditor({
  src,
  shape,
  title,
  saving,
  error,
  onSave,
  onCancel,
}: {
  src: string;
  shape: Shape;
  title: string;
  saving: boolean;
  error: string;
  onSave: (file: File) => void;
  onCancel: () => void;
}) {
  const { vw, vh, outW, outH } = SPEC[shape];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = useState('');
  const [rot, setRot] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 }); // pan in view units, screen space
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; zoom: number } | null>(null);

  /* load (browsers apply the camera's EXIF rotation to <img>, so phone photos arrive upright) */
  useEffect(() => {
    let alive = true;
    const url = src.startsWith('blob:') || src.startsWith('data:') ? src : `${src}${src.includes('?') ? '&' : '?'}cb=${Date.now()}`;
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => alive && setImg(im);
    im.onerror = () => alive && setLoadError('Could not open that image.');
    im.src = url;
    return () => {
      alive = false;
    };
  }, [src]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !saving && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel, saving]);

  const geom = useCallback(
    (rotation: number, z: number) => {
      if (!img) return { s: 1, maxX: 0, maxY: 0 };
      const quarter = rotation % 180 !== 0;
      const rw = quarter ? img.naturalHeight : img.naturalWidth;
      const rh = quarter ? img.naturalWidth : img.naturalHeight;
      const s = Math.max(vw / rw, vh / rh) * z; // "cover" scale, then zoom
      return { s, maxX: Math.max(0, (rw * s - vw) / 2), maxY: Math.max(0, (rh * s - vh) / 2) };
    },
    [img, vw, vh]
  );
  const clamp = useCallback(
    (o: { x: number; y: number }, rotation: number, z: number) => {
      const g = geom(rotation, z);
      return { x: Math.min(g.maxX, Math.max(-g.maxX, o.x)), y: Math.min(g.maxY, Math.max(-g.maxY, o.y)) };
    },
    [geom]
  );

  const draw = useCallback(
    (ctx: CanvasRenderingContext2D, k: number) => {
      if (!img) return;
      const { s } = geom(rot, zoom);
      ctx.fillStyle = '#0B241A';
      ctx.fillRect(0, 0, vw * k, vh * k);
      ctx.save();
      ctx.translate((vw / 2 + off.x) * k, (vh / 2 + off.y) * k);
      ctx.rotate((rot * Math.PI) / 180);
      ctx.scale(s * k, s * k);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();
    },
    [img, rot, zoom, off, geom, vw, vh]
  );

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = vw * PREVIEW_SCALE;
    c.height = vh * PREVIEW_SCALE;
    const ctx = c.getContext('2d');
    if (ctx) draw(ctx, PREVIEW_SCALE);
  }, [draw, vw, vh]);

  const rotate = (delta: number) => {
    setRot((r) => (r + delta + 360) % 360);
    setOff({ x: 0, y: 0 });
  };
  const changeZoom = (z: number) => {
    const nz = Math.min(MAX_ZOOM, Math.max(1, z));
    setZoom(nz);
    setOff((o) => clamp(o, rot, nz));
  };
  const reset = () => {
    setRot(0);
    setZoom(1);
    setOff({ x: 0, y: 0 });
  };

  /* drag to move, two fingers to pinch-zoom */
  const unit = () => {
    const w = boxRef.current?.getBoundingClientRect().width || vw;
    return vw / w; // screen px -> view units
  };
  const dist = () => {
    const [a, b] = [...pointers.current.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const onDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) pinch.current = { dist: dist(), zoom };
  };
  const onMove = (e: React.PointerEvent) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2 && pinch.current) {
      changeZoom(pinch.current.zoom * (dist() / pinch.current.dist));
    } else {
      const u = unit();
      setOff((o) => clamp({ x: o.x + (e.clientX - prev.x) * u, y: o.y + (e.clientY - prev.y) * u }, rot, zoom));
    }
  };
  const onUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    pinch.current = null;
  };

  const save = () => {
    const c = document.createElement('canvas');
    c.width = outW;
    c.height = outH;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    draw(ctx, outW / vw);
    c.toBlob(
      (b) => b && onSave(new File([b], 'photo.jpg', { type: 'image/jpeg' })),
      'image/jpeg',
      0.88
    );
  };

  const circle = shape === 'circle';
  const status = useMemo(() => loadError || (!img ? 'Loading…' : ''), [loadError, img]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-3" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-[380px] max-h-[96vh] overflow-y-auto rounded-2xl border border-xgold/60 bg-forest p-4 shadow-2xl">
        <h3 className="font-display text-xl text-xgold mb-1">{title}</h3>
        <p className="text-xs text-snow/60 mb-3">
          Drag to position. Use the slider or pinch to zoom. {circle ? 'The round window is what shows on the wheel.' : 'The frame is what shows on the homepage.'}
        </p>

        <div
          ref={boxRef}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className="relative mx-auto overflow-hidden rounded-xl cursor-grab active:cursor-grabbing select-none"
          style={{ width: '100%', maxWidth: vw, aspectRatio: `${vw} / ${vh}`, touchAction: 'none', background: '#0B241A' }}
        >
          <canvas ref={canvasRef} className="w-full h-full block" />
          {circle ? (
            <div
              className="absolute inset-0 pointer-events-none rounded-full"
              style={{ boxShadow: '0 0 0 999px rgba(11,36,26,0.68)', border: '2px solid #D9AE55' }}
            />
          ) : (
            <div className="absolute inset-0 pointer-events-none" style={{ border: '2px solid #D9AE55' }} />
          )}
          {status && <div className="absolute inset-0 grid place-items-center text-sm text-snow/80">{status}</div>}
        </div>

        <label className="mt-4 block text-sm text-snow/80">
          Zoom
          <input
            type="range"
            min={1}
            max={MAX_ZOOM}
            step={0.01}
            value={zoom}
            onChange={(e) => changeZoom(parseFloat(e.target.value))}
            className="w-full accent-[#D9AE55]"
            disabled={!img}
          />
        </label>

        <div className="mt-2 flex flex-wrap gap-2">
          <button type="button" disabled={!img} onClick={() => rotate(-90)} className="rounded-full border border-xgold/60 px-4 py-2 text-sm hover:bg-xgold/15">⟲ Rotate left</button>
          <button type="button" disabled={!img} onClick={() => rotate(90)} className="rounded-full border border-xgold/60 px-4 py-2 text-sm hover:bg-xgold/15">⟳ Rotate right</button>
          <button type="button" disabled={!img} onClick={reset} className="rounded-full border border-snow/30 px-4 py-2 text-sm hover:bg-snow/10">Reset</button>
        </div>

        <p className="mt-3 text-xs text-snow/50">
          Saves as {outW} × {outH}px.
        </p>
        {error && <p className="mt-2 text-sm text-red-300">{error}</p>}

        <div className="mt-4 flex gap-2 justify-end">
          <button type="button" disabled={saving} onClick={onCancel} className="rounded-full border border-snow/30 px-5 py-2.5 text-sm hover:bg-snow/10">Cancel</button>
          <button type="button" disabled={!img || saving} onClick={save} className="btn-gold px-6 py-2.5 text-sm">
            {saving ? 'Saving…' : 'Save photo'}
          </button>
        </div>
      </div>
    </div>
  );
}
