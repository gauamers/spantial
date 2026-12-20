const STORAGE_KEY = "spantial.readability-size.v1";
const LEVELS = ["normal", "large", "xlarge"];
const LABELS = {
  normal: "Texto padrão",
  large: "Texto grande",
  xlarge: "Texto muito grande"
};

export function initialiseReadabilityControls(root = document) {
  let currentLevel = "large";
  try {
    const saved = root.defaultView?.localStorage?.getItem(STORAGE_KEY);
    if (LEVELS.includes(saved)) currentLevel = saved;
  } catch {
    // A preferência continua funcional durante a sessão quando o armazenamento é bloqueado.
  }

  const down = root.querySelector("#text-size-down");
  const up = root.querySelector("#text-size-up");
  const announcement = root.querySelector("#text-size-current");

  function apply(level, persist = true) {
    if (!LEVELS.includes(level)) return;
    currentLevel = level;
    root.documentElement.dataset.textSize = level;
    if (announcement) announcement.textContent = LABELS[level];

    const index = LEVELS.indexOf(level);
    if (down) {
      down.disabled = index === 0;
      down.setAttribute("aria-label", "Diminuir tamanho do texto. Actual: " + LABELS[level]);
    }
    if (up) {
      up.disabled = index === LEVELS.length - 1;
      up.setAttribute("aria-label", "Aumentar tamanho do texto. Actual: " + LABELS[level]);
    }

    if (persist) {
      try {
        root.defaultView?.localStorage?.setItem(STORAGE_KEY, level);
      } catch {
        // A escala permanece aplicada até a página ser fechada.
      }
    }
  }

  const onDown = () => apply(LEVELS[Math.max(0, LEVELS.indexOf(currentLevel) - 1)]);
  const onUp = () => apply(LEVELS[Math.min(LEVELS.length - 1, LEVELS.indexOf(currentLevel) + 1)]);

  apply(currentLevel, false);
  down?.addEventListener("click", onDown);
  up?.addEventListener("click", onUp);

  return () => {
    down?.removeEventListener("click", onDown);
    up?.removeEventListener("click", onUp);
  };
}
