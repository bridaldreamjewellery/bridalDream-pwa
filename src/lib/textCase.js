export function toTitleCase(value = "") {
  return String(value)
    .trim()
    .replace(/\s+/g, " ")
    .replace(/(^|[\s-])([a-z])/g, (_, separator, letter) => separator + letter.toUpperCase());
}
