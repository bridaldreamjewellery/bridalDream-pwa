import ArtFrame, { Backdrop } from "./ArtFrame";

/* An account page: a profile card with an avatar inside a slowly turning gold ring, name lines, a verified badge and two settings switches, one sliding. Minimal, themed. Its class names share one short prefix (pf-) so they cannot clash with yours. */
const CSS = `
.pf-knob { animation: pf-knob 4s ease-in-out infinite alternate; }
@keyframes pf-knob { 0%, 25% { transform: translateX(0); } 75%, 100% { transform: translateX(22px); } }
@media (prefers-reduced-motion: reduce) {
  .pf-knob { animation: none; transform: translateX(22px); }
}
`;

export default function ProfileArt({ className = "", decorative = false }) {
  return (
    <ArtFrame label="A profile card with an avatar, a verified badge and two settings switches" css={CSS} className={className} decorative={decorative}>
      <defs>
        <clipPath id="pf-clip">
          <circle cx="140" cy="110" r="29" />
        </clipPath>
      </defs>
      <Backdrop />

      {/* card */}
      <rect x="70" y="46" width="280" height="178" rx="14" className="fill-surface stroke-text" strokeWidth="1.5" />

      {/* avatar with a turning dashed ring */}
      <g transform="translate(140 110)">
        <circle r="40" className="ar-spin ar-box stroke-thread" strokeWidth="1.25" strokeDasharray="2 6" />
      </g>
      <circle cx="140" cy="110" r="30" className="fill-accent-soft stroke-text" strokeWidth="1.5" />
      <g clipPath="url(#pf-clip)">
        <path d="M104 146 C108 122 172 122 176 146 Z" className="fill-surface-alt stroke-text" strokeWidth="1.5" />
      </g>
      <g className="ar-bob">
        <circle cx="140" cy="102" r="10" className="fill-bg stroke-text" strokeWidth="1.5" />
      </g>

      {/* verified badge */}
      <g transform="translate(166 134)">
        <g className="ar-pulse ar-box">
          <circle r="9" className="fill-accent" />
          <path d="M-4 0.5 l3 3 l5.5 -6.5" className="stroke-on-accent" strokeWidth="1.75" />
        </g>
      </g>

      {/* name lines */}
      <path d="M198 96 H300" className="stroke-text" strokeWidth="6" opacity="0.85" />
      <path d="M198 114 H266" className="stroke-text" strokeWidth="4" opacity="0.28" />
      <path d="M198 128 H284" className="stroke-text" strokeWidth="4" opacity="0.18" />

      {/* divider */}
      <path d="M92 160 H328" className="stroke-silver" strokeWidth="1" opacity="0.45" />

      {/* switch, on (slides) */}
      <path d="M92 178 H152" className="stroke-text" strokeWidth="3.5" opacity="0.4" />
      <rect x="290" y="170" width="38" height="16" rx="8" className="stroke-thread" strokeWidth="1.5" />
      <circle cx="298" cy="178" r="5" className="pf-knob fill-thread" />

      {/* switch, off */}
      <path d="M92 204 H138" className="stroke-text" strokeWidth="3.5" opacity="0.3" />
      <rect x="290" y="196" width="38" height="16" rx="8" className="stroke-silver" strokeWidth="1.5" />
      <circle cx="298" cy="204" r="5" className="fill-silver" />
    </ArtFrame>
  );
}