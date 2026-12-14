import { shop } from "../../../data/shop";

/* Bridal Dream logo: the shop name in the script font (Great Vibes, loaded in
   Header.jsx). The name is written out letter by letter with a pen-like wipe
   (no fading, no moving), then three tiny rubies pop in around it and float.
   The whole thing starts again every 9 seconds. Size follows the text size:
   pass a text-* class in className. Motion is off for reduced-motion users. */

const CYCLE = "9s";
const STEP_MS = 170; // delay between one letter and the next

const css = `
.bd-letter{display:inline-block;white-space:pre;
  animation:bd-write ${CYCLE} linear infinite both;
  animation-delay:calc(var(--i)*${STEP_MS}ms)}
@keyframes bd-write{
  0%{clip-path:inset(-40% 100% -40% -40%)}
  6%,100%{clip-path:inset(-40% -40% -40% -40%)}
}
.bd-ruby{position:absolute;scale:0;
  animation:var(--pop) ${CYCLE} ease-out infinite,bd-float var(--d) ease-in-out infinite}
@keyframes bd-pop1{0%,38%{scale:0}42%{scale:1.25}45%,94%{scale:1}98%,100%{scale:0}}
@keyframes bd-pop2{0%,44%{scale:0}48%{scale:1.25}51%,94%{scale:1}98%,100%{scale:0}}
@keyframes bd-pop3{0%,50%{scale:0}54%{scale:1.25}57%,94%{scale:1}98%,100%{scale:0}}
@keyframes bd-float{
  0%,100%{translate:0 0;rotate:-6deg}
  50%{translate:var(--fx) -0.2em;rotate:8deg}
}
@media (prefers-reduced-motion:reduce){
  .bd-letter{animation:none}
  .bd-ruby{animation:none;scale:1}
}
`;

function Ruby({ className = "", style }) {
  return (
    <svg viewBox="0 0 10 12" className={`bd-ruby text-accent ${className}`} style={style} aria-hidden="true">
      <path d="M5 .5 9 3.4V8.2L5 11.5 1 8.2V3.4Z" fill="currentColor" />
      <path d="M1 3.4H9M5 .5V3.4M3.2 3.4 5 11.5 6.8 3.4" stroke="white" strokeOpacity=".35" strokeWidth=".6" fill="none" />
    </svg>
  );
}

export default function Logo({ className = "" }) {
  const letters = [...shop.name];
  return (
    <span
      role="img"
      aria-label={shop.name}
      className={`font-script relative inline-block max-w-full px-[0.6em] py-[0.2em] leading-none whitespace-nowrap ${className}`}
    >
      <style>{css}</style>
      <span aria-hidden="true">
        {letters.map((ch, i) => (
          <span key={i} className="bd-letter" style={{ "--i": i }}>
            {ch}
          </span>
        ))}
      </span>

      {/* tiny floating rubies, outside the letters */}
      <Ruby className="top-[0.05em] left-[0.08em] w-[max(0.18em,7px)]" style={{ "--pop": "bd-pop1", "--d": "4.2s", "--fx": "0.08em" }} />
      <Ruby className="top-[0em] right-[0.14em] w-[max(0.13em,6px)]" style={{ "--pop": "bd-pop2", "--d": "5s", "--fx": "-0.07em" }} />
      <Ruby className="right-[0.04em] bottom-[0.05em] w-[max(0.15em,6px)]" style={{ "--pop": "bd-pop3", "--d": "3.8s", "--fx": "0.06em" }} />
    </span>
  );
}
