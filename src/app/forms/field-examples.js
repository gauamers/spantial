const WRITABLE_FIELD_SELECTOR = [
  'input:not([type="hidden"])',
  ':not([type="checkbox"])',
  ':not([type="radio"])',
  ':not([type="button"])',
  ':not([type="submit"])',
  ':not([type="reset"])',
  ':not([type="file"])',
  ':not([type="date"])',
  ':not([type="month"])',
  ':not([type="time"])',
  ':not([type="color"])',
  ':not([type="range"])',
  ':not([type="image"])',
  ':not([type="week"])',
  ':not([type="datetime-local"])',
  ', textarea'
].join("");

export function exampleForField(fieldLabel, input) {
  const label = [fieldLabel, input?.name, input?.id]
    .filter(Boolean)
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const type = (input?.type || "text").toLowerCase();

  if (type === "email" || /e mail|email/.test(label)) return "e.g. alex.morgan@example.ca";
  if (type === "tel" || /phone|telephone|mobile|whatsapp|contact/.test(label)) return "e.g. (416) 555-0134";
  if (type === "url" || /website|site|link|url/.test(label)) return "e.g. https://example.ca";
  if (type === "search") return "Search...";

  if (type === "number") {
    if (/percent|rate|interest|penalty|discount|margin|share/.test(label)) return "e.g. 5";
    if (/quantity|qty|units|instalments|installments|months|days|hours|people|count|observations/.test(label)) return "e.g. 2";
    if (/year/.test(label)) return "e.g. 2026";
    if (/limit|amount|total|balance|price|cost|income|pay|salary|budget|value|target|payment|contribution|rent|expense|spent|credit|saving|reserve/.test(label)) return "e.g. 150.00";
    return "e.g. 12";
  }

  if (/limit name|limitname|spending cap|personal limit/.test(label)) return "e.g. Coffee and takeout cap";
  if (/plan|profile|budget plan/.test(label)) return "e.g. Monthly essentials plan";
  if (/account name|account/.test(label)) return "e.g. Everyday chequing account";
  if (/company|employer|organization|institution/.test(label)) return "e.g. North Shore Market";
  if (/role|job title|position|occupation|profession/.test(label)) return "e.g. Retail sales associate";
  if (/description|details|history|note|observation|comment|explanation/.test(label) || type === "textarea") return "e.g. Set this amount aside for next month's bills.";
  if (/category/.test(label)) return "e.g. Groceries";
  if (/product|item|asset|service|purchase/.test(label)) return "e.g. Office chair";
  if (/supplier|store|vendor|business/.test(label)) return "e.g. Maple Stationery";
  if (/brand/.test(label)) return "e.g. Samsung";
  if (/model/.test(label)) return "e.g. Galaxy A55";
  if (/address|street/.test(label)) return "e.g. 120 King Street West";
  if (/city|town/.test(label)) return "e.g. Toronto";
  if (/postal code|postcode|zip/.test(label)) return "e.g. K1A 0B1";
  if (/code|identifier|reference id/.test(label)) return "e.g. REF-001";
  if (/title/.test(label)) return "e.g. Emergency fund";
  if (/nickname/.test(label)) return "e.g. Rainy-day fund";
  if (/bank|financial institution/.test(label)) return "e.g. Royal Bank of Canada";
  if (/key/.test(label)) return "e.g. alex.morgan@example.ca";
  if (/person responsible|responsible|person|contact name/.test(label)) return "e.g. Alex Morgan";
  if (/reason|purpose|goal|objective/.test(label)) return "e.g. Build a three-month emergency fund";
  if (/reference|reference month|reporting period/.test(label)) return "e.g. December 2026";
  if (/source|income/.test(label)) return "e.g. Full-time job";
  if (/frequency/.test(label)) return "e.g. Every two weeks";
  if (/provider|insurer/.test(label)) return "e.g. Maple Insurance";
  if (/shift|schedule/.test(label)) return "e.g. Evening shift";
  if (/course|qualification|training/.test(label)) return "e.g. Excel fundamentals";
  if (/project/.test(label)) return "e.g. Laptop savings plan";
  if (/scenario/.test(label)) return "e.g. Reduced monthly income";

  return "";
}

export function applyWritingExamples(root = document) {
  const fields = root.matches?.(WRITABLE_FIELD_SELECTOR) ? [root] : [];
  fields.push(...(root.querySelectorAll?.(WRITABLE_FIELD_SELECTOR) || []));

  for (const input of fields) {
    if (!input.hasAttribute("placeholder")) {
      const labelElement = input.closest("label")
        || input.closest(".workspace-field")?.querySelector(":scope > label");
      const label = labelElement?.textContent?.trim()
        || input.getAttribute("aria-label")
        || input.name
        || input.id
        || "";
      const example = exampleForField(label, input);
      if (example) input.placeholder = example;
    }

    // Keep the real input in place and at its final dimensions. It behaves as
    // a non-editable control until the second deliberate activation.
    if (input.dataset.writingLocked === "true" || input.disabled || input.readOnly ||
        input.dataset.calendarReady === "true" || input.classList.contains("custom-date-display") ||
        input.closest(".custom-date-field")) continue;

    input.dataset.writingLocked = "true";
    input.dataset.writingOriginalPlaceholder = input.placeholder;
    input.dataset.writingHadAriaDescription = String(input.hasAttribute("aria-description"));
    input.dataset.writingOriginalAriaDescription = input.getAttribute("aria-description") ?? "";
    input.readOnly = true;
    input.setAttribute("aria-description", "Toque duas vezes para escrever.");
  }
}

export const WRITING_ARM_TIMEOUT_MS = 3000;
export const WRITING_IDLE_TIMEOUT_MS = 20000;

const LOCKED_HINT = "Double-tap to edit.";
const ARMED_HINT = "Tap again within 3 seconds to start typing.";

export function observeWritingFields(root = document) {
  applyWritingExamples(root);

  const view = root.defaultView || globalThis;
  const schedule = (callback, delay) => view.setTimeout(callback, delay);
  const cancel = timer => {
    if (timer !== null) view.clearTimeout(timer);
  };

  let armedField = null;
  let armedTimer = null;
  let activeField = null;
  let idleTimer = null;
  let disposed = false;

  const restorePlaceholder = field => {
    if (field.dataset.writingOriginalPlaceholder !== undefined) {
      field.placeholder = field.dataset.writingOriginalPlaceholder;
    }
  };

  const setLockedHint = field => {
    field.setAttribute("aria-description", LOCKED_HINT);
  };

  const restoreOriginalDescription = field => {
    if (field.dataset.writingHadAriaDescription === "true") {
      field.setAttribute("aria-description", field.dataset.writingOriginalAriaDescription ?? "");
    } else {
      field.removeAttribute("aria-description");
    }
  };

  const clearArmedTimer = () => {
    cancel(armedTimer);
    armedTimer = null;
  };

  const clearIdleTimer = () => {
    cancel(idleTimer);
    idleTimer = null;
  };

  const clearArmedField = (field = armedField) => {
    if (!field) return;
    if (armedField === field) {
      clearArmedTimer();
      armedField = null;
    }
    delete field.dataset.writingArmed;
    restorePlaceholder(field);
    setLockedHint(field);
  };

  const lockActiveField = (field = activeField, options = {}) => {
    if (!field) return;
    const { blur = true } = options;
    if (activeField === field) {
      clearIdleTimer();
      activeField = null;
    }
    delete field.dataset.writingActive;
    field.readOnly = true;
    field.dataset.writingLocked = "true";
    restorePlaceholder(field);
    setLockedHint(field);
    if (blur && field.isConnected && field.ownerDocument?.activeElement === field) {
      field.blur();
    }
  };

  const scheduleIdleLock = field => {
    clearIdleTimer();
    idleTimer = schedule(() => {
      if (disposed || activeField !== field || !field.isConnected ||
          field.dataset.writingActive !== "true" || field.readOnly) return;
      lockActiveField(field);
    }, WRITING_IDLE_TIMEOUT_MS);
  };

  const armField = field => {
    if (armedField && armedField !== field) clearArmedField(armedField);
    field.dataset.writingArmed = "true";
    field.placeholder = "Tap again to start typing";
    field.setAttribute("aria-description", ARMED_HINT);
    armedField = field;
    clearArmedTimer();
    armedTimer = schedule(() => {
      if (disposed || armedField !== field || field.dataset.writingArmed !== "true") return;
      clearArmedField(field);
    }, WRITING_ARM_TIMEOUT_MS);
  };

  const unlockField = field => {
    if (!field || field.disabled || !field.isConnected) return;
    if (activeField && activeField !== field) lockActiveField(activeField);
    if (armedField === field) clearArmedField(field);
    else {
      clearArmedField();
      restorePlaceholder(field);
    }
    field.readOnly = false;
    delete field.dataset.writingLocked;
    field.dataset.writingActive = "true";
    field.removeAttribute("aria-description");
    activeField = field;
    field.focus({ preventScroll: true });
    scheduleIdleLock(field);
  };

  const resolveField = target => {
    if (target.closest?.('[data-writing-exempt="true"]')) return null;
    const label = target.closest?.("label");
    const labelledField = label?.htmlFor
      ? label.ownerDocument?.getElementById(label.htmlFor)
      : label?.querySelector?.(WRITABLE_FIELD_SELECTOR);
    return target.closest?.(WRITABLE_FIELD_SELECTOR)
      || (labelledField?.matches?.(WRITABLE_FIELD_SELECTOR) ? labelledField : null);
  };

  const onPointerDown = event => {
    if (disposed) return;
    const field = resolveField(event.target);

    // A different field or any other control ends the previous editing session.
    if (activeField && activeField !== field) lockActiveField(activeField);
    if (armedField && armedField !== field) clearArmedField(armedField);

    if (!field || field.disabled || field.dataset.writingLocked !== "true") return;

    event.preventDefault();
    if (armedField === field || field.dataset.writingArmed === "true") {
      unlockField(field);
      return;
    }
    armField(field);
  };

  const onKeyDown = event => {
    const field = event.target;
    if (!field?.matches?.(WRITABLE_FIELD_SELECTOR) || field.dataset.writingLocked !== "true") return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      unlockField(field);
    }
  };

  const onFocusOut = event => {
    const field = event.target;
    if (field === activeField) {
      lockActiveField(field, { blur: false });
      return;
    }
    if (field === armedField) clearArmedField(field);
  };

  const onInput = event => {
    const field = event.target;
    if (field === activeField && field.dataset.writingActive === "true" && !field.readOnly) {
      scheduleIdleLock(field);
    }
  };

  const onCompositionStart = event => {
    const field = event.target;
    if (field === activeField && field.dataset.writingActive === "true" && !field.readOnly) {
      scheduleIdleLock(field);
    }
  };

  root.addEventListener("pointerdown", onPointerDown, true);
  root.addEventListener("keydown", onKeyDown, true);
  root.addEventListener("focusout", onFocusOut, true);
  root.addEventListener("input", onInput, true);
  root.addEventListener("compositionstart", onCompositionStart, true);

  const observerRoot = root.body || root;
  const observer = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.removedNodes) {
        if (node.nodeType !== Node.ELEMENT_NODE) continue;
        if (armedField && (node === armedField || node.contains?.(armedField))) {
          clearArmedField(armedField);
        }
        if (activeField && (node === activeField || node.contains?.(activeField))) {
          // A detached field must not survive as an unlocked orphan if it is later reinserted.
          lockActiveField(activeField, { blur: false });
        }
      }
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) applyWritingExamples(node);
      }
    }
  });
  observer.observe(observerRoot, { childList: true, subtree: true });

  return () => {
    disposed = true;
    observer.disconnect();
    clearArmedTimer();
    clearIdleTimer();
    root.removeEventListener("pointerdown", onPointerDown, true);
    root.removeEventListener("keydown", onKeyDown, true);
    root.removeEventListener("focusout", onFocusOut, true);
    root.removeEventListener("input", onInput, true);
    root.removeEventListener("compositionstart", onCompositionStart, true);

    if (armedField) clearArmedField(armedField);
    if (activeField) lockActiveField(activeField);
    activeField = null;

    const managed = [
      ...(root.querySelectorAll?.('[data-writing-locked="true"], [data-writing-active="true"], [data-writing-armed="true"]') || [])
    ];
    for (const field of managed) {
      field.readOnly = false;
      delete field.dataset.writingLocked;
      delete field.dataset.writingActive;
      delete field.dataset.writingArmed;
      restorePlaceholder(field);
      restoreOriginalDescription(field);
      delete field.dataset.writingOriginalPlaceholder;
      delete field.dataset.writingHadAriaDescription;
      delete field.dataset.writingOriginalAriaDescription;
    }
  };
}
