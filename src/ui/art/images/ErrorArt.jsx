import ArtFrame, { Backdrop } from "./ArtFrame";

/* "Something went wrong": a clean page frame with a single gold hairline fracture drawing itself across it, a warning mark and two fine shards falling away. Minimal, themed. Its class names share one short prefix (er-) so they cannot clash with yours. */
const CSS = `
.er-shake { animation: er-shake 6s ease-in-out infinite; }
.er-crack { animation: er-crack 6s ease-in-out infinite; }
.er-shard { animation: er-fall 6s ease-in infinite; opacity: 0; }
@keyframes er-shake {
  0%, 62%, 100% { transform: translate(0, 0); }
  65% { transform: translate(-1.5px, 0); }
  68% { transform: translate(1.5px, 0); }
  71% { transform: translate(-1px, 0); }
  74% { transform: translate(1px, 0); }
  77% { transform: translate(0, 0); }
}
@keyframes er-crack {
  0% { stroke-dashoffset: 1; opacity: 1; }
  30%, 86% { stroke-dashoffset: 0; opacity: 1; }
  100% { stroke-dashoffset: 0; opacity: 0; }
}
@keyframes er-fall {
  0%, 28% { transform: translate(0, 0) rotate(0deg); opacity: 0; }
  34% { opacity: 1; }
  88% { transform: translate(8px, 38px) rotate(40deg); opacity: 0; }
  100% { transform: translate(8px, 38px) rotate(40deg); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .er-shake, .er-crack, .er-shard { animation: none; }
  .er-crack { stroke-dashoffset: 0; }
}
`;

export default function ErrorArt({ className = "", decorative = false }) {
  return (
    <ArtFrame label="A page with a fine crack running through it and a warning mark" css={CSS} className={className} decorative={decorative}>
      <Backdrop />

      {/* floor */}
      <path d="M120 236 H300" className="stroke-silver" strokeWidth="1.25" opacity="0.5" />
      <path d="M160 244 H260" className="stroke-silver" strokeWidth="1.25" opacity="0.25" />

      <g className="er-shake">
        {/* the page */}
        <rect x="120" y="62" width="180" height="146" rx="10" className="fill-surface stroke-text" strokeWidth="1.75" />
        <path d="M120 88 H300" className="stroke-text" strokeWidth="1.25" opacity="0.35" />
        <circle cx="136" cy="75" r="2.5" className="stroke-silver" strokeWidth="1.25" />
        <circle cx="147" cy="75" r="2.5" className="stroke-silver" strokeWidth="1.25" />
        <circle cx="158" cy="75" r="2.5" className="stroke-silver" strokeWidth="1.25" />

        {/* warning mark */}
        <circle cx="168" cy="144" r="30" className="stroke-thread" strokeWidth="1.5" opacity="0.7" />
        <path d="M168 128 V146" className="stroke-thread" strokeWidth="3" />
        <circle cx="168" cy="158" r="2.2" className="fill-thread" />

        {/* quiet placeholder lines */}
        <path d="M250 126 H284 M250 144 H276 M250 162 H284" className="stroke-text" strokeWidth="2" opacity="0.2" />

        {/* the fracture */}
        <path
          d="M232 62 L222 92 L238 118 L210 148 L228 176 L202 208"
          pathLength="1"
          strokeDasharray="1"
          className="er-crack stroke-thread"
          strokeWidth="1.75"
        />
      </g>

      {/* fine shards falling away */}
      <g transform="translate(204 206)">
        <path className="er-shard ar-box stroke-thread" d="M0 0 L9 3 L2 11 Z" strokeWidth="1.25" />
      </g>
      <g transform="translate(224 202)">
        <path className="er-shard ar-box stroke-silver" d="M0 0 L7 4 L-1 9 Z" strokeWidth="1.25" style={{ animationDelay: "-1.1s" }} />
      </g>
    </ArtFrame>
  );
}