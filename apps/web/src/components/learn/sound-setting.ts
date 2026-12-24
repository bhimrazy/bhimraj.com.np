const KEY = "lab_sound";

/** Off until it's turned on: no lesson needs it, and sound can annoy. */
export function readSound() {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}

export function writeSound(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
}
