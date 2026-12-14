import { useEffect, useState } from "react";

/* Green circle with a tick. size "lg" draws the tick in when it appears
   (no animation with prefers-reduced-motion); size "sm" is a small static icon. */
const prefersReduced = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export default function SuccessTick({ size = "lg" }) {
  const big = size === "lg";
  const [drawn, setDrawn] = useState(() => !big || prefersReduced());

  useEffect(() => {
    if (drawn) return undefined;
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setDrawn(true)));
    return () => cancelAnimationFrame(id);
  }, [drawn]);

  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full bg-green-500/15 text-green-600 dark:text-green-400 ${
        big ? "mx-auto size-20" : "size-6"
      }`}
    >
      <svg viewBox="0 0 24 24" className={big ? "size-11" : "size-4"} fill="none" stroke="currentColor" strokeWidth={big ? 2.5 : 3} strokeLinecap="round" strokeLinejoin="round">
        <path
          d="M5 12.5l4.5 4.5L19 7.5"
          style={{
            strokeDasharray: 24,
            strokeDashoffset: drawn ? 0 : 24,
            transition: big ? "stroke-dashoffset 450ms ease-out 150ms" : "none",
          }}
        />
      </svg>
    </span>
  );
}