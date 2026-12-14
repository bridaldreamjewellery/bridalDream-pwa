/* ==========================================================================
   FAQ ART: a question mark in a softly pulsing ring above three accordion rows.
   The middle row is open and its answer lines write themselves in.
   - Colours come from your theme (text, thread, silver), so light and dark both work.
   - Reduced motion: your global rule in index.css already stops the animations.
   Class names start with "fq-" so they cannot clash with anything else.
   ========================================================================== */

const CSS = `
.fq-ping { transform-box: fill-box; transform-origin: 50% 50%; animation: fq-ping 3.6s ease-out infinite; }
.fq-ping2 { animation-delay: 1.8s; }
.fq-line { animation: fq-line 5s ease-in-out infinite; }
.fq-line2 { animation-delay: 0.5s; }
@keyframes fq-ping { 0% { transform: scale(1); opacity: 0.55; } 100% { transform: scale(1.9); opacity: 0; } }
@keyframes fq-line { 0% { stroke-dashoffset: 1; } 30%, 88% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: 1; } }
@media (prefers-reduced-motion: reduce) {
  .fq-ping { animation: none; opacity: 0; }
  .fq-line { animation: none; stroke-dashoffset: 0; }
}
`;

export default function FaqArt({ className = "" }) {
  return (
    <svg
      viewBox="0 0 420 270"
      role="img"
      aria-label="A question mark above three expandable answer rows, the middle one open"
      className={className}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <style>{CSS}</style>

      {/* fine background rings */}
      <g className="stroke-silver" strokeWidth="1" aria-hidden="true">
        <circle cx="210" cy="44" r="40" opacity="0.3" />
        <circle cx="210" cy="44" r="64" opacity="0.18" strokeDasharray="2 7" />
      </g>

      {/* question mark */}
      <circle cx="210" cy="44" r="20" className="fq-ping stroke-thread" strokeWidth="1.25" />
      <circle cx="210" cy="44" r="20" className="fq-ping fq-ping2 stroke-thread" strokeWidth="1.25" />
      <circle cx="210" cy="44" r="20" className="fill-surface stroke-thread" strokeWidth="1.75" />
      <path d="M203 38 q0 -9 7.5 -9 q7.5 0 7.5 7 q0 5 -7.5 8 v3 M210.5 55 h0.01" className="stroke-thread" strokeWidth="2.25" />

      {/* row 1, closed */}
      <rect x="70" y="86" width="280" height="32" rx="8" className="fill-surface stroke-text" strokeWidth="1.5" opacity="0.7" />
      <path d="M88 102 H190" className="stroke-text" strokeWidth="3" opacity="0.5" />
      <path d="M326 102 H338 M332 96 V108" className="stroke-silver" strokeWidth="1.75" />

      {/* row 2, open */}
      <rect x="70" y="126" width="280" height="74" rx="8" className="fill-surface stroke-thread" strokeWidth="1.75" />
      <path d="M88 142 H214" className="stroke-text" strokeWidth="3.5" opacity="0.9" />
      <path d="M326 142 H338" className="stroke-thread" strokeWidth="1.75" />
      <path d="M88 156 H332" className="stroke-silver" strokeWidth="1" opacity="0.4" />
      <path d="M88 170 H318" pathLength="1" strokeDasharray="1" className="fq-line stroke-text" strokeWidth="3" opacity="0.4" />
      <path d="M88 184 H270" pathLength="1" strokeDasharray="1" className="fq-line fq-line2 stroke-text" strokeWidth="3" opacity="0.28" />

      {/* row 3, closed */}
      <rect x="70" y="208" width="280" height="32" rx="8" className="fill-surface stroke-text" strokeWidth="1.5" opacity="0.7" />
      <path d="M88 224 H172" className="stroke-text" strokeWidth="3" opacity="0.5" />
      <path d="M326 224 H338 M332 218 V230" className="stroke-silver" strokeWidth="1.75" />
    </svg>
  );
}