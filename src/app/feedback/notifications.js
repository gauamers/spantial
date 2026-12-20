export function createNotificationService(root = document, options = {}) {
  const duration = Number.isFinite(options.duration) ? Math.max(0, options.duration) : 4200;
  const exitDuration = Number.isFinite(options.exitDuration) ? Math.max(0, options.exitDuration) : 220;
  let noticeTimer = null;
  let exitTimer = null;

  return function notify(message, kind = "info") {
    let notice = root.querySelector("#app-notice");
    if (!notice) {
      notice = root.createElement("div");
      notice.id = "app-notice";
      notice.className = "app-toast";
      notice.setAttribute("role", "status");
      notice.setAttribute("aria-live", "polite");
      notice.setAttribute("aria-atomic", "true");
      root.body.append(notice);
    }
    notice.textContent = String(message ?? "");
    notice.dataset.kind = kind;
    notice.hidden = false;
    notice.classList.remove("is-leaving");
    root.defaultView?.clearTimeout(noticeTimer);
    root.defaultView?.clearTimeout(exitTimer);
    (root.defaultView?.requestAnimationFrame ?? requestAnimationFrame)(() => notice.classList.add("is-visible"));
    noticeTimer = root.defaultView?.setTimeout(() => {
      notice.classList.remove("is-visible");
      notice.classList.add("is-leaving");
      exitTimer = root.defaultView?.setTimeout(() => {
        notice.hidden = true;
        notice.classList.remove("is-leaving");
      }, exitDuration);
    }, duration);
  };
}
