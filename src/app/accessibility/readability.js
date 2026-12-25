import {
  applyDisplayPreferences,
  readDisplayPreferences,
  setDisplayPreference
} from "../settings/display-preferences.js";

export { applyDisplayPreferences, readDisplayPreferences, setDisplayPreference };

export function initialiseReadabilityControls(root = document) {
  const preferences = readDisplayPreferences(root.defaultView?.localStorage);
  applyDisplayPreferences(root, preferences);

  const down = root.querySelector("#text-size-down");
  const up = root.querySelector("#text-size-up");
  const levels = ["normal", "large", "xlarge"];
  const current = () => readDisplayPreferences(root.defaultView?.localStorage).textSize;

  const onDown = () => {
    const index = levels.indexOf(current());
    setDisplayPreference("textSize", levels[Math.max(0, index - 1)], { root, storage: root.defaultView?.localStorage });
  };
  const onUp = () => {
    const index = levels.indexOf(current());
    setDisplayPreference("textSize", levels[Math.min(levels.length - 1, index + 1)], { root, storage: root.defaultView?.localStorage });
  };

  down?.addEventListener("click", onDown);
  up?.addEventListener("click", onUp);
  return () => {
    down?.removeEventListener("click", onDown);
    up?.removeEventListener("click", onUp);
  };
}
