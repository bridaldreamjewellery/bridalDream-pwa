import ArtFrame, { Backdrop } from "./ArtFrame";

/* Terms: a document whose clauses write themselves in, with a gold seal that pulses at the foot. Minimal, themed. Its class names share one short prefix (tm-) so they cannot clash with yours. */
const CSS = `
.tm-line { animation: tm-line 6s ease-in-out infinite; }
.tm-l2 { animation-delay: 0.4s; }
.tm-l3 { animation-delay: 0.8s; }
.tm-l4 { animation-delay: 1.2s; }
@keyframes tm-line { 0% { stroke-dashoffset: 1; } 30%, 88% { stroke-dashoffset: 0; } 100% { stroke-dashoffset: 1; } }
@media (prefers-reduced-motion: reduce) {
  .tm-line { animation: none; stroke-dashoffset: 0; }
}
`;

export default function TermsArt({ className = "", decorative = false }) {
  return (
    <ArtFrame label="A document of written clauses with a gold seal" css={CSS} className={className} decorative={decorative}>
      <Backdrop />

      {/* document */}
      <rect x="130" y="36" width="160" height="196" rx="10" className="fill-surface stroke-text" strokeWidth="1.5" />
      <path d="M150 62 H220" className="stroke-text" strokeWidth="5" opacity="0.8" />
      <path d="M150 76 H190" className="stroke-silver" strokeWidth="2" opacity="0.7" />

      {/* clauses */}
      {[
        ["M150 104 H270", "tm-line"],
        ["M150 124 H258", "tm-line tm-l2"],
        ["M150 144 H270", "tm-line tm-l3"],
        ["M150 164 H236", "tm-line tm-l4"],
      ].map(([d, c]) => (
        <path key={d} d={d} pathLength="1" strokeDasharray="1" className={`${c} stroke-text`} strokeWidth="3" opacity="0.35" />
      ))}

      {/* seal */}
      <g transform="translate(262 200)">
        <g className="ar-pulse ar-box">
          <circle r="20" className="fill-surface stroke-thread" strokeWidth="1.75" />
          <circle r="14" className="stroke-thread" strokeWidth="1" opacity="0.6" />
          <path d="M-6 0.5 l4.5 4.5 l8 -9" className="stroke-thread" strokeWidth="2.25" />
        </g>
      </g>
      <path d="M150 204 H220" className="stroke-silver" strokeWidth="1.25" opacity="0.6" />

      <path d="M90 246 H330" className="stroke-silver" strokeWidth="1.25" opacity="0.35" />
    </ArtFrame>
  );
}