export function toneColor(tone = 1) {
  return `var(--accent-tone-${tone}, var(--accent))`;
}

export function categoryColorStep(name = "") {
  let hash = 0;
  for (const character of String(name)) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return (hash % 8) + 1;
}
