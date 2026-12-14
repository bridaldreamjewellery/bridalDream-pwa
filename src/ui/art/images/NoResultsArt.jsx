import ArtFrame, { Backdrop } from "./ArtFrame";

/* "Nothing found": three empty result rows drawn as dashed outlines and a fine magnifying glass sweeping across them. Minimal, themed. Its class names share one short prefix (nr-) so they cannot clash with yours. */
const CSS = `
.nr-scan { animation: nr-scan 6s ease-in-out infinite alternate; }
@keyframes nr-scan {
  0% { transform: translate(0, 0); }
  50% { transform: translate(-92px, 40px); }
  100% { transform: translate(-136px, -14px); }
}
@media (prefers-reduced-motion: reduce) {
  .nr-scan { animation: none; transform: translate(-70px, 20px); }
}
`;

const ROWS = [64, 120, 176];

export default function NoResultsArt({ className = "", decorative = false }) {
  return (
    <ArtFrame label="Three empty result rows with a magnifying glass searching and finding nothing" css={CSS} className={className} decorative={decorative}>
      <Backdrop />

      {/* empty result rows */}
      {ROWS.map((y) => (
        <g key={y}>
          <rect x="106" y={y} width="208" height="46" rx="8" className="fill-surface stroke-text" strokeWidth="1.5" strokeDasharray="4 5" opacity="0.8" />
          <rect x="120" y={y + 11} width="24" height="24" rx="5" className="stroke-silver" strokeWidth="1.25" opacity="0.6" />
          <path d={`M158 ${y + 18} H252`} className="stroke-text" strokeWidth="3" opacity="0.2" />
          <path d={`M158 ${y + 30} H214`} className="stroke-text" strokeWidth="2" opacity="0.14" />
        </g>
      ))}

      {/* magnifying glass */}
      <g transform="translate(300 128)">
        <g className="nr-scan">
          <circle r="34" className="fill-bg stroke-thread" strokeWidth="2.5" fillOpacity="0.7" />
          <circle r="28" className="stroke-silver" strokeWidth="1" opacity="0.5" />
          <path d="M-9 0 H9" className="stroke-text" strokeWidth="2" opacity="0.55" />
          <path d="M24 24 L52 52" className="stroke-thread" strokeWidth="5" />
        </g>
      </g>
    </ArtFrame>
  );
}