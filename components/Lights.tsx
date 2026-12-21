const COLORS = ['#B72435', '#D9AE55', '#3FA66B', '#FAF9F6'];

/** A subtle string of glowing Christmas lights. */
export default function Lights({ count = 14, className = '' }: { count?: number; className?: string }) {
  return (
    <div className={`lights ${className}`} aria-hidden>
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="bulb"
          style={{
            background: COLORS[i % COLORS.length],
            color: COLORS[i % COLORS.length],
            animationDelay: `${(i % 5) * 0.45}s`,
            marginTop: i % 2 ? 4 : 0,
          }}
        />
      ))}
    </div>
  );
}
