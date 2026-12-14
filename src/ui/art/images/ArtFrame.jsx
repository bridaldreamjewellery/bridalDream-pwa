/* Shared frame for the page art (everything except FaqArt and CustomStudio).
   Props: label (screen reader text), css (the art's own CSS), className, decorative.
   Also exports <Backdrop />, the fine concentric-line pattern the drawings sit on.
   Colours come from your theme (text, bg, surface, accent, thread, silver). */
const BASE_CSS = `
.ar-box { transform-box: fill-box; transform-origin: 50% 50%; }
.ar-bob { animation: ar-bob 5s ease-in-out infinite; }
.ar-float { animation: ar-float 6s ease-in-out infinite; }
.ar-pulse { animation: ar-pulse 3.6s ease-in-out infinite; }
.ar-spin { animation: ar-spin 30s linear infinite; }
@keyframes ar-bob { 0%, 100% { transform: translateY(-2px); } 50% { transform: translateY(3px); } }
@keyframes ar-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
@keyframes ar-pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.06); } }
@keyframes ar-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .ar-bob, .ar-float, .ar-pulse, .ar-spin { animation: none; }
}
`;

export function Backdrop({ cx = 210, cy = 135 }) {
  return (
    <g className="stroke-silver" strokeWidth="1" fill="none" aria-hidden="true">
      <circle cx={cx} cy={cy} r="62" opacity="0.3" />
      <circle cx={cx} cy={cy} r="98" opacity="0.2" />
      <circle cx={cx} cy={cy} r="134" opacity="0.32" strokeDasharray="2 7" />
    </g>
  );
}

export default function ArtFrame({ label, css = "", className = "", decorative = false, children }) {
  const a11y = decorative ? { "aria-hidden": "true" } : { role: "img", "aria-label": label };
  return (
    <svg
      viewBox="0 0 420 270"
      className={className}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...a11y}
    >
      <style>{BASE_CSS + css}</style>
      {children}
    </svg>
  );
}