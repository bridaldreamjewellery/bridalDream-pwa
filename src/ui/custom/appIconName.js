export function resolveAppIconName(icon) {
  return icon?.displayName ?? icon?.name ?? "default";
}
