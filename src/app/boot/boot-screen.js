const PHASE_MESSAGES = Object.freeze({
  access: "Verifying your SOUTHSTAR HUB membership…",
  application: "Preparing the financial engine…",
  workspace: "Connecting your work areas…",
  ready: "Your workspace is ready."
});

export class BootScreen {
  constructor(root) {
    if (!root) throw new Error("The MONETA startup layer is missing.");
    this.root = root;
    this.startedAt = Date.now();
  }

  start() {
    this.root.hidden = false;
    this.root.classList.add("is-visible");
    this.root.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("is-booting");
    document.body.classList.add("is-booting");
    this.setPhase("access");
  }

  setPhase(phase) {
    const current = PHASE_MESSAGES[phase] ? phase : "workspace";
    const message = this.root.querySelector("[data-boot-message]");
    if (message) message.textContent = PHASE_MESSAGES[current];
    this.root.dataset.phase = current;
  }

  markCheck(id, status, error) {
    const item = this.root.querySelector('[data-boot-check="' + id + '"]');
    if (!item) return;
    item.dataset.status = status;
    const indicator = item.querySelector("[data-boot-indicator]");
    if (indicator) indicator.textContent = status === "passed" ? "✓" : status === "failed" ? "!" : "·";
    if (status === "failed") item.setAttribute("aria-label", (item.dataset.label || id) + ": failed. " + (error || ""));
    if (status === "passed") item.setAttribute("aria-label", (item.dataset.label || id) + ": verified");
    this.updateProgress();
  }

  updateProgress() {
    const checks = [...this.root.querySelectorAll("[data-boot-check]")];
    const passed = checks.filter(item => item.dataset.status === "passed").length;
    const fill = this.root.querySelector("[data-boot-progress]");
    if (fill) fill.style.width = (checks.length ? (passed / checks.length) * 100 : 0) + "%";
  }

  async complete() {
    const minimumVisibleMs = 650;
    const elapsed = Date.now() - this.startedAt;
    if (elapsed < minimumVisibleMs) {
      await new Promise(resolve => window.setTimeout(resolve, minimumVisibleMs - elapsed));
    }
    this.setPhase("ready");
    this.root.classList.add("boot-is-exiting");
    const reducedMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    await new Promise(resolve => window.setTimeout(resolve, reducedMotion ? 180 : 720));
    this.root.classList.remove("is-visible", "boot-is-exiting");
    this.root.setAttribute("aria-hidden", "true");
    this.root.hidden = true;
    document.documentElement.classList.remove("is-booting");
    document.body.classList.remove("is-booting");
  }

  fail(error) {
    document.documentElement.classList.remove("is-booting");
    document.body.classList.remove("is-booting");
    this.root.classList.remove("boot-is-exiting");
    this.root.classList.add("is-visible");
    this.root.hidden = false;
    this.root.setAttribute("aria-hidden", "false");

    const panel = document.createElement("section");
    panel.className = "boot-failure";
    panel.setAttribute("role", "alert");

    const eyebrow = document.createElement("p");
    eyebrow.className = "boot-failure-eyebrow";
    eyebrow.textContent = "STARTUP INTERRUPTED";

    const title = document.createElement("h1");
    title.textContent = "MONETA could not open.";

    const description = document.createElement("p");
    description.textContent = "The workspace stopped during a startup check. Your locally saved financial records have not been intentionally changed.";

    const detail = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "View technical details";
    const diagnostic = document.createElement("code");
    diagnostic.textContent = error instanceof Error ? error.message : String(error ?? "Unknown startup error");
    detail.append(summary, diagnostic);

    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "boot-retry";
    retry.textContent = "Try again";
    retry.addEventListener("click", () => window.location.reload());

    panel.append(eyebrow, title, description, detail, retry);
    this.root.replaceChildren(panel);
  }
}
