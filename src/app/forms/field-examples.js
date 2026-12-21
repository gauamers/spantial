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
  const label = String(fieldLabel || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
  const type = (input?.type || "text").toLowerCase();

  if (type === "email" || /e-mail|email/.test(label)) return "Ex.: nome@exemplo.com";
  if (type === "tel" || /telefone|celular|whatsapp|contato/.test(label)) return "Ex.: (84) 99999-9999";
  if (type === "url" || /site|website|link|url/.test(label)) return "Ex.: https://exemplo.com";

  if (type === "number") {
    if (/percent|taxa|juros|multa|desconto/.test(label)) return "Ex.: 5";
    if (/quantidade|qtd|unidades|parcelas|meses|dias/.test(label)) return "Ex.: 2";
    if (/ano/.test(label)) return "Ex.: 2026";
    return "Ex.: 150";
  }

  if (/nome da conta|conta/.test(label)) return "Ex.: Conta principal";
  if (/empresa|empregador|organizacao|instituicao/.test(label)) return "Ex.: Mercado Central";
  if (/cargo|funcao|profissao|ocupacao/.test(label)) return "Ex.: Operador de caixa";
  if (/nome/.test(label)) return "Ex.: Maria Silva";
  if (/descricao|detalhes|historico/.test(label)) return "Ex.: Compra de supermercado";
  if (/categoria/.test(label)) return "Ex.: Alimentação";
  if (/produto|item|bem|servico/.test(label)) return "Ex.: Cadeira de escritório";
  if (/fornecedor|loja|estabelecimento/.test(label)) return "Ex.: Papelaria Central";
  if (/marca/.test(label)) return "Ex.: Samsung";
  if (/modelo/.test(label)) return "Ex.: Galaxy A55";
  if (/endereco|logradouro/.test(label)) return "Ex.: Rua das Flores, 120";
  if (/cidade/.test(label)) return "Ex.: Mossoró";
  if (/cep/.test(label)) return "Ex.: 59600-000";
  if (/codigo|identificador/.test(label)) return "Ex.: REF-001";
  if (/valor|preco|custo|salario|renda|receita|despesa|limite|saldo|montante|orcamento/.test(label)) return "Ex.: 150,00";
  if (/titulo/.test(label)) return "Ex.: Reserva de emergência";
  if (/apelido/.test(label)) return "Ex.: Minha reserva";
  if (/banco|instituicao financeira/.test(label)) return "Ex.: Banco do Brasil";
  if (/chave/.test(label)) return "Ex.: email@exemplo.com";
  if (/responsavel/.test(label)) return "Ex.: Maria Silva";
  if (/motivo|finalidade|objetivo/.test(label)) return "Ex.: Organizar despesas mensais";
  if (/referencia|mes de referencia|competencia/.test(label)) return "Ex.: Dezembro de 2026";
  if (type === "search") return "Pesquisar...";
  return "Ex.: informe um exemplo";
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
      input.placeholder = exampleForField(label, input);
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

const LOCKED_HINT = "Toque duas vezes para escrever.";
const ARMED_HINT = "Toque novamente em até 3 segundos para escrever.";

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
    field.placeholder = "Toque novamente para escrever";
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
