import ArtFrame, { Backdrop } from "./ArtFrame";

/* Contact: two chat bubbles and a typing bubble whose dots pulse in turn. Minimal, themed. Its class names share one short prefix (ct-) so they cannot clash with yours. */
const CSS = `
.ct-dot { animation: ct-dot 1.6s ease-in-out infinite; }
.ct-dot2 { animation-delay: 0.2s; }
.ct-dot3 { animation-delay: 0.4s; }
@keyframes ct-dot { 0%, 60%, 100% { opacity: 0.25; transform: translateY(0); } 30% { opacity: 1; transform: translateY(-3px); } }
@media (prefers-reduced-motion: reduce) {
  .ct-dot { animation: none; opacity: 0.7; }
}
`;

export default function ContactArt({ className = "", decorative = false }) {
  return (
    <ArtFrame label="Two chat bubbles and a typing indicator" css={CSS} className={className} decorative={decorative}>
      <Backdrop />

      {/* incoming message */}
      <path d="M96 62 H234 a14 14 0 0 1 14 14 v32 a14 14 0 0 1 -14 14 H118 l-16 14 v-14 h-6 a14 14 0 0 1 -14 -14 V76 a14 14 0 0 1 14 -14 Z" className="fill-surface stroke-text" strokeWidth="1.5" />
      <path d="M104 82 H220" className="stroke-text" strokeWidth="3" opacity="0.5" />
      <path d="M104 98 H184" className="stroke-text" strokeWidth="3" opacity="0.28" />

      {/* reply */}
      <path d="M186 132 H324 a14 14 0 0 1 14 14 v32 a14 14 0 0 1 -14 14 h-6 v14 l-16 -14 H186 a14 14 0 0 1 -14 -14 V146 a14 14 0 0 1 14 -14 Z" className="fill-surface stroke-thread" strokeWidth="1.75" />
      <path d="M194 152 H310" className="stroke-text" strokeWidth="3" opacity="0.5" />
      <path d="M194 168 H270" className="stroke-text" strokeWidth="3" opacity="0.28" />

      {/* typing */}
      <rect x="96" y="204" width="62" height="28" rx="14" className="fill-surface stroke-silver" strokeWidth="1.25" />
      <g className="fill-thread">
        <circle cx="114" cy="218" r="3" className="ct-dot ar-box" />
        <circle cx="127" cy="218" r="3" className="ct-dot ct-dot2 ar-box" />
        <circle cx="140" cy="218" r="3" className="ct-dot ct-dot3 ar-box" />
      </g>

      <path d="M70 244 H350" className="stroke-silver" strokeWidth="1.25" opacity="0.35" />
    </ArtFrame>
  );
}