import { useEffect, useRef } from "react";
import "@fontsource/great-vibes";
import { SHOP_NAME as BRAND } from "../lib/orderMessages";

/* The shop name is drawn as an outline, then filled in. */
const WRITE_MS = 2600;
const REPLAY_MS = 5000;

const CSS = `
.hw-text {
  stroke-dasharray: 700;
  stroke-dashoffset: 700;
  fill-opacity: 0;
  animation:
    hw-write ${REPLAY_MS}ms cubic-bezier(0.45, 0, 0.25, 1) infinite,
    hw-fill ${REPLAY_MS}ms ease infinite;
}
@keyframes hw-write {
  0% { stroke-dashoffset: 700; }
  48%, 100% { stroke-dashoffset: 0; }
}
@keyframes hw-fill {
  0%, 44% { fill-opacity: 0; }
  52%, 98% { fill-opacity: 1; }
  100% { fill-opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .hw-text { animation: none; stroke-dashoffset: 0; fill-opacity: 1; }
}
`;

export default function HandwrittenLogo({ onDone, className = "" }) {
  const doneRef = useRef(onDone);

  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);

  useEffect(() => {
    const calm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const id = setTimeout(() => doneRef.current?.(), calm ? 400 : WRITE_MS + 300);
    return () => clearTimeout(id);
  }, []);

  const fontSize = Math.min(120, 1700 / Math.max(1, BRAND.length));

  return (
    <svg viewBox="0 0 700 200" role="img" aria-label={BRAND} className={className} overflow="visible">
      <style>{CSS}</style>
      <text
        className="hw-text"
        x="350"
        y="130"
        textAnchor="middle"
        fontSize={fontSize}
        fontFamily="'Great Vibes', cursive"
        stroke="var(--accent)"
        strokeWidth="1.6"
        strokeLinejoin="round"
        fill="var(--accent)"
      >
        {BRAND}
      </text>
    </svg>
  );
}
