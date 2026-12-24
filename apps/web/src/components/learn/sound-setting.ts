const KEY = "lab_sound";

/** On until it's turned off: nothing sounds before the learner does something. */
export function readSound() {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}
export function writeSound(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Storage is blocked: the choice lasts until the page closes.
  }
}
