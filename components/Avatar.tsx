const PALETTE = ['#B72435', '#1f6b4a', '#8a6d2f', '#7a1b27', '#2c7a5b', '#a8802f'];

function colorFor(name: string) {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/**
 * Circular profile picture. The original image is untouched: object-cover crops it to the circle
 * (centred, slightly towards the top where faces are) without stretching. Falls back to an initial placeholder.
 */
export default function Avatar({
  name,
  src,
  size = 48,
  ring = true,
  className = '',
}: {
  name: string;
  src?: string | null;
  size?: number;
  ring?: boolean;
  className?: string;
}) {
  const style = { width: size, height: size };
  const ringCls = ring ? 'border-2 border-xgold' : '';
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={name}
        style={{ ...style, objectPosition: '50% 25%' }}
        className={`rounded-full object-cover shrink-0 ${ringCls} ${className}`}
        draggable={false}
      />
    );
  }
  return (
    <div
      aria-label={name}
      style={{ ...style, background: colorFor(name), fontSize: size * 0.42 }}
      className={`rounded-full shrink-0 grid place-items-center font-display font-bold text-[#FAF9F6] ${ringCls} ${className}`}
    >
      {name.trim().charAt(0).toUpperCase() || '?'}
    </div>
  );
}
