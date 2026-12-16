// src/lib/prefs.js
// Settings for this device only. They live in localStorage, not in the account.

const TYPED_DELETE = "bd:typedDeleteConfirm";

/** On unless this device turned it off. */
export function typedDeleteOn() {
  try {
    return localStorage.getItem(TYPED_DELETE) !== "off";
  } catch {
    return true;
  }
}

export function setTypedDelete(on) {
  try {
    localStorage.setItem(TYPED_DELETE, on ? "on" : "off");
  } catch {
    /* storage blocked: the safe default (on) stays */
  }
}