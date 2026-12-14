import ArtFrame, { Backdrop } from "./ArtFrame";

/* A collection page: filter chips with a highlight that glides across them, above three product cards with arched image windows, the middle one raised. Minimal, themed. Its class names share one short prefix (pr-) so they cannot clash with yours. */
const CSS = `
.pr-chip { animation: pr-chip 9s ease-in-out infinite; }
.pr-card { animation: pr-card 6s ease-in-out infinite; }
@keyframes pr-chip {
  0%, 26% { transform: translateX(0); }
  34%, 60% { transform: translateX(56px); }
  68%, 94% { transform: translateX(112px); }
  100% { transform: translateX(0); }
}
@keyframes pr-card { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
@media (prefers-reduced-motion: reduce) {
  .pr-chip, .pr-card { animation: none; }
}
`;

function Card({ x, y, featured = false, delay = "0s" }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="pr-card" style={{ animationDelay: delay }}>
        <rect width="80" height="126" rx="8" className="fill-surface" />
        <rect width="80" height="126" rx="8" className={featured ? "stroke-thread" : "stroke-text"} strokeWidth="1.5" opacity={featured ? 1 : 0.55} />
        {/* arched image window */}
        <path d="M10 82 V40 A30 30 0 0 1 70 40 V82 Z" className="fill-accent-soft stroke-thread" strokeWidth="1.25" />
        <path d="M18 82 V42 A22 22 0 0 1 62 42 V82" className="stroke-silver" strokeWidth="1" opacity="0.55" />
        {/* name and price */}
        <path d="M14 98 H64" className="stroke-text" strokeWidth="2.5" opacity="0.8" />
        <path d="M14 110 H42" className="stroke-silver" strokeWidth="2" opacity="0.7" />
      </g>
    </g>
  );
}

export default function ProductsArt({ className = "", decorative = false }) {
  return (
    <ArtFrame label="A collection page with filter chips above three product cards" css={CSS} className={className} decorative={decorative}>
      <Backdrop />

      {/* filter chips */}
      <g>
        <rect x="130" y="24" width="48" height="16" rx="8" className="fill-thread pr-chip" opacity="0.28" />
        {[130, 186, 242].map((x) => (
          <rect key={x} x={x} y="24" width="48" height="16" rx="8" className="stroke-silver" strokeWidth="1.25" />
        ))}
      </g>

      {/* product cards */}
      <Card x={60} y={72} delay="0s" />
      <Card x={170} y={56} featured delay="-2s" />
      <Card x={280} y={72} delay="-4s" />

      {/* floor */}
      <path d="M50 232 H370" className="stroke-silver" strokeWidth="1.25" opacity="0.45" />
    </ArtFrame>
  );
}