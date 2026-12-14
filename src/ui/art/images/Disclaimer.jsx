import ArtFrame, { Backdrop } from "./ArtFrame";

/* Disclaimer: a brilliant-cut gem gently floating beside a pulsing info badge ("good to know"). Minimal, themed. Its class names share one short prefix (dc-) so they cannot clash with yours. */
const CSS = `
.dc-gleam { animation: dc-gleam 4.5s ease-in-out infinite; }
@keyframes dc-gleam { 0%, 100% { opacity: 0.25; } 50% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .dc-gleam { animation: none; opacity: 0.7; }
}
`;

export default function DisclaimerArt({ className = "", decorative = false }) {
  return (
    <ArtFrame label="A cut gem with an information badge" css={CSS} className={className} decorative={decorative}>
      <Backdrop />

      <g className="ar-float ar-box">
        <path d="M170 92 H250 L282 130 L210 208 L138 130 Z" className="fill-surface stroke-thread" strokeWidth="2" />
        <path d="M138 130 H282" className="stroke-thread" strokeWidth="1.5" />
        <path d="M170 92 L186 130 L210 92 L234 130 L250 92" className="stroke-silver" strokeWidth="1.5" />
        <path d="M186 130 L210 208 L234 130" className="stroke-silver" strokeWidth="1.5" />
        {/* glints */}
        <path d="M296 80 V94 M289 87 H303" className="dc-gleam stroke-thread" strokeWidth="1.5" />
        <path d="M128 100 V108 M124 104 H132" className="dc-gleam stroke-silver" strokeWidth="1.5" style={{ animationDelay: "-2s" }} />
      </g>

      {/* info badge */}
      <g transform="translate(94 190)">
        <g className="ar-pulse ar-box">
          <circle r="18" className="fill-surface stroke-thread" strokeWidth="1.75" />
          <path d="M0 -2 V8 M0 -9 h0.01" className="stroke-thread" strokeWidth="2.5" />
        </g>
      </g>

      <path d="M70 246 H350" className="stroke-silver" strokeWidth="1.25" opacity="0.35" />
    </ArtFrame>
  );
}