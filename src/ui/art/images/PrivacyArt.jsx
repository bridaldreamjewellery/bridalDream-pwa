import ArtFrame, { Backdrop } from "./ArtFrame";

/* Privacy: a shield with a check drawing itself. On the left a password field is struck out; on the right only the details an order needs are ticked. Minimal, themed. Its class names share one short prefix (pv-) so they cannot clash with yours. */
const CSS = `
.pv-check { animation: pv-check 5s ease-in-out infinite; }
@keyframes pv-check { 0% { stroke-dashoffset: 1; } 35%, 88% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: 1; } }
@media (prefers-reduced-motion: reduce) {
  .pv-check { animation: none; stroke-dashoffset: 0; }
}
`;

const FIELDS = [92, 124, 156];

export default function PrivacyArt({ className = "", decorative = false }) {
  return (
    <ArtFrame label="A shield with a check, a struck-out password field and three ticked order details" css={CSS} className={className} decorative={decorative}>
      <Backdrop />

      {/* shield */}
      <path d="M210 50 L276 74 V134 C276 176 246 204 210 218 C174 204 144 176 144 134 V74 Z" className="fill-surface stroke-thread" strokeWidth="2" />
      <path d="M210 64 L264 83 V134 C264 168 240 192 210 205 C180 192 156 168 156 134 V83 Z" className="stroke-silver" strokeWidth="1" opacity="0.5" />
      <path d="M184 134 L203 154 L238 112" pathLength="1" strokeDasharray="1" className="pv-check stroke-thread" strokeWidth="3.5" />

      {/* password field, not collected */}
      <rect x="34" y="124" width="86" height="26" rx="6" className="fill-surface stroke-silver" strokeWidth="1.25" strokeDasharray="3 4" opacity="0.8" />
      <g className="fill-text" opacity="0.3">
        <circle cx="50" cy="137" r="2.5" /><circle cx="62" cy="137" r="2.5" /><circle cx="74" cy="137" r="2.5" /><circle cx="86" cy="137" r="2.5" />
      </g>
      <path d="M30 156 L124 118" className="stroke-text" strokeWidth="2" opacity="0.6" />

      {/* order details, collected */}
      {FIELDS.map((y) => (
        <g key={y}>
          <rect x="300" y={y} width="88" height="24" rx="6" className="fill-surface stroke-text" strokeWidth="1.5" opacity="0.7" />
          <path d={`M310 ${y + 12} H350`} className="stroke-text" strokeWidth="3" opacity="0.3" />
          <path d={`M368 ${y + 12} l4 4 l7 -8`} className="stroke-thread" strokeWidth="2" />
        </g>
      ))}

      <path d="M70 244 H350" className="stroke-silver" strokeWidth="1.25" opacity="0.35" />
    </ArtFrame>
  );
}