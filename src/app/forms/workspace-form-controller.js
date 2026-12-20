export function createWorkspaceFormController(dependencies) {
  const {
    root = document,
    view,
    getState,
    setState,
    getWorkspacePanel,
    getWorkspaceItems,
    escapeHTML,
    transactionCategories,
    normalizeFormData,
    validateFieldDefinitions,
    toCents,
    appendAudit,
    save,
    render
  } = dependencies;
  const $ = (selector, scope = root) => scope.querySelector(selector);

  function workspaceField(field, record = {}) {
    const value = record[field.key] ?? field.defaultValue ??
      (field.type === "checkbox" ? false : field.type === "multiselect" ? [] : "");
    const required = field.required ? " required" : "";
    const id = "workspace-field-" + field.key;
    let control = "";

    if (field.type === "category" ||
        (["category", "categoryId", "categoryName", "expenseCategory"].includes(field.key) &&
         !(field.type === "select" && field.options?.length))) {
      const known = transactionCategories.some(option => String(option[0]) === String(value));
      control = '<select id="' + id + '" name="' + field.key + '"' + required +
        '><option value="">Seleccionar categoria</option>' +
        (!known && value ? '<option value="' + escapeHTML(value) + '" selected>Valor anterior: ' + escapeHTML(value) + '</option>' : "") +
        transactionCategories.map(option => '<option value="' + escapeHTML(option[0]) + '"' +
          (String(value) === String(option[0]) ? " selected" : "") + " >" + escapeHTML(option[1]) + "</option>").join("") +
        "</select>";
    } else if (field.type === "select") {
      const options = field.options ?? [];
      const known = options.some(option => String(option[0]) === String(value));
      control = '<select id="' + id + '" name="' + field.key + '"' + required +
        '><option value="">Seleccionar</option>' +
        (!known && value ? '<option value="' + escapeHTML(value) + '" selected>Valor anterior: ' + escapeHTML(value) + "</option>" : "") +
        options.map(option => '<option value="' + escapeHTML(option[0]) + '"' +
          (String(value) === String(option[0]) ? " selected" : "") + ">" + escapeHTML(option[1]) + "</option>").join("") +
        "</select>";
    } else if (field.type === "multiselect") {
      const selected = new Set(Array.isArray(value) ? value : []);
      control = '<div class="workspace-choice-list workspace-option-grid" role="group" aria-label="' +
        escapeHTML(field.label) + '">' +
        (field.options ?? []).map((option, index) =>
          '<label class="workspace-choice workspace-option" for="' + id + "-" + index + '">' +
          '<input id="' + id + "-" + index + '" type="checkbox" name="' + field.key +
          '" value="' + escapeHTML(option[0]) + '"' + (selected.has(option[0]) ? " checked" : "") +
          "><span>" + escapeHTML(option[1]) + "</span></label>"
        ).join("") + "</div>";
    } else if (field.type === "checkbox") {
      return '<label class="workspace-field workspace-field-checkbox"><input id="' + id +
        '" name="' + field.key + '" type="checkbox" value="true"' + (value ? " checked" : "") +
        "><span>" + escapeHTML(field.label) + "</span></label>";
    } else if (field.type === "textarea") {
      control = '<textarea id="' + id + '" name="' + field.key + '" rows="3"' + required + ">" +
        escapeHTML(value) + "</textarea>";
    } else {
      const type = field.type === "money" ? "number" :
        (["date", "month", "number", "time"].includes(field.type) ? field.type : "text");
      const shown = field.type === "money" ? (value === "" ? "" : (Number(value) / 100).toFixed(2)) : value;
      control = '<input id="' + id + '" name="' + field.key + '" type="' + type +
        '" value="' + escapeHTML(shown) + '"' +
        (field.type === "money" ? ' min="0" step="0.01" inputmode="decimal"' : "") +
        (field.type === "number" ? ' step="any"' : "") + required + ">";
    }
    return field.type === "multiselect"
      ? '<fieldset class="workspace-field workspace-multiselect"><legend>' + escapeHTML(field.label) + "</legend>" + control + "</fieldset>"
      : '<div class="workspace-field"><label for="' + id + '">' + escapeHTML(field.label) + "</label>" + control + "</div>";
  }

  function openWorkspaceForm(collection, recordId = null) {
    const spec = getWorkspacePanel(collection);
    if (!spec) throw new Error("Formulário operacional não encontrado.");
    const currentState = getState();
    const record = recordId ? getWorkspaceItems(currentState, collection).find(item => item.id === recordId) : null;
    validateFieldDefinitions(spec.fields);
    if (recordId && !record) throw new Error("Registo não encontrado.");
    const returnFocus = root.activeElement;
    const heading = record ? "Editar registo" : "Novo registo";

    view.insertAdjacentHTML("afterbegin",
      '<div class="modal-backdrop" id="workspace-modal"><form class="dialog workspace-dialog" id="workspace-form" role="dialog" aria-modal="true" aria-labelledby="workspace-form-title" aria-describedby="workspace-form-description">' +
      '<div class="panel-head"><div><h2 id="workspace-form-title">' + heading +
      '</h2><p class="muted" id="workspace-form-description">' + escapeHTML(spec.title) +
      '</p></div><button type="button" class="icon-button" id="workspace-close" aria-label="Fechar formulário">×</button></div>' +
      '<div class="workspace-form-grid">' + spec.fields.map(field => workspaceField(field, record ?? {})).join("") +
      '</div><p class="form-error" id="workspace-error" role="alert" aria-live="polite"></p>' +
      '<div class="workspace-discard-confirm" id="workspace-discard-confirm" hidden><p>Existem alterações ainda não guardadas.</p>' +
      '<div class="action-row"><button type="button" class="secondary-button" id="workspace-keep-editing">Continuar a editar</button>' +
      '<button type="button" class="danger-button" id="workspace-discard-changes">Descartar alterações</button></div></div>' +
      '<button type="submit" class="primary-button block">Guardar registo</button></form></div>');

    const modal = $("#workspace-modal"), form = $("#workspace-form"), discard = $("#workspace-discard-confirm");
    const initialValues = () => spec.fields.map(field => {
      if (field.type === "multiselect") {
        return [...form.querySelectorAll('input[name="' + CSS.escape(field.key) + '"]:checked')]
          .map(input => input.value).sort();
      }
      const input = form.elements.namedItem(field.key);
      if (field.type === "checkbox") return Boolean(input?.checked);
      return String(input?.value ?? "");
    });
    const initialSnapshot = JSON.stringify(initialValues());
    const hasChanges = () => JSON.stringify(initialValues()) !== initialSnapshot;
    const cleanup = () => {
      root.removeEventListener("keydown", onModalKeydown);
      if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
      else $("#main-content")?.focus({ preventScroll: true });
    };
    const close = () => {
      if (hasChanges()) {
        discard.hidden = false;
        $("#workspace-keep-editing").focus({ preventScroll: true });
        return;
      }
      modal.remove();
      cleanup();
    };
    const onModalKeydown = event => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = [...form.querySelectorAll('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')]
        .filter(item => !item.hidden && item.getClientRects().length);
      if (!focusable.length) return;
      const first = focusable[0], last = focusable[focusable.length - 1];
      if (event.shiftKey && root.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && root.activeElement === last) { event.preventDefault(); first.focus(); }
    };

    $("#workspace-close").onclick = close;
    $("#workspace-keep-editing").onclick = () => {
      discard.hidden = true;
      $("#workspace-close").focus({ preventScroll: true });
    };
    $("#workspace-discard-changes").onclick = () => { modal.remove(); cleanup(); };
    root.addEventListener("keydown", onModalKeydown);
    (root.defaultView?.requestAnimationFrame ?? requestAnimationFrame)(() =>
      form.querySelector('input:not([type="hidden"]):not([disabled]),select:not([disabled]),textarea:not([disabled])')
        ?.focus({ preventScroll: true })
    );

    form.onsubmit = event => {
      event.preventDefault();
      try {
        const rawValues = {};
        for (const field of spec.fields) {
          const input = form.elements.namedItem(field.key);
          if (field.type === "multiselect") {
            rawValues[field.key] = [...form.querySelectorAll('input[name="' + CSS.escape(field.key) + '"]:checked')]
              .map(option => option.value);
          } else if (field.type === "checkbox") rawValues[field.key] = Boolean(input?.checked);
          else rawValues[field.key] = input?.value ?? "";
        }
        const data = normalizeFormData(spec.fields, rawValues, { toCents, existingRecord: record ?? {} });
        const id = record?.id ?? root.defaultView.crypto.randomUUID();
        const nextRecord = {
          ...(record ?? {}), ...data, id,
          createdAt: record?.createdAt ?? new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        const isWorkspace = collection.startsWith("workspace.");
        const key = isWorkspace ? collection.slice(10) : collection;
        const latestState = getState();
        const list = isWorkspace ? (latestState.financialWorkspace[key] ?? []) : (latestState[key] ?? []);
        const nextList = record ? list.map(item => item.id === recordId ? nextRecord : item) : [...list, nextRecord];
        const nextState = isWorkspace
          ? { ...latestState, financialWorkspace: { ...latestState.financialWorkspace, [key]: nextList } }
          : { ...latestState, [key]: nextList };
        setState(appendAudit(nextState, record ? "workspace-record-updated" : "workspace-record-created",
          collection, id, { fields: Object.keys(data) }));
        save();
        root.removeEventListener("keydown", onModalKeydown);
        render();
      } catch (error) {
        $("#workspace-error").textContent = error.message;
        $("#workspace-error").focus?.({ preventScroll: true });
      }
    };
  }

  function openWorkspaceDelete(collection, recordId) {
    const spec = getWorkspacePanel(collection);
    const currentState = getState();
    const item = getWorkspaceItems(currentState, collection).find(record => record.id === recordId);
    if (!item) return;
    const returnFocus = root.activeElement;
    view.insertAdjacentHTML("afterbegin",
      '<div class="modal-backdrop" id="workspace-delete-modal"><section class="dialog" role="dialog" aria-modal="true" aria-labelledby="workspace-delete-title" tabindex="-1">' +
      '<div class="panel-head"><h2 id="workspace-delete-title">Excluir registo?</h2>' +
      '<button type="button" class="icon-button" id="workspace-delete-close" aria-label="Fechar confirmação">×</button></div>' +
      '<p>O registo de <b>' + escapeHTML(spec.title) + '</b> será removido desta área. A acção ficará no histórico de auditoria.</p>' +
      '<div class="action-row"><button class="secondary-button" type="button" id="workspace-delete-cancel">Cancelar</button>' +
      '<button class="danger-button" type="button" id="workspace-delete-confirm">Excluir definitivamente</button></div></section></div>');

    const modal = $("#workspace-delete-modal");
    const close = () => { modal.remove(); returnFocus?.focus?.({ preventScroll: true }); };
    $("#workspace-delete-close").onclick = close;
    $("#workspace-delete-cancel").onclick = close;
    $("#workspace-delete-confirm").onclick = () => {
      const latestState = getState();
      const isWorkspace = collection.startsWith("workspace.");
      const key = isWorkspace ? collection.slice(10) : collection;
      const list = isWorkspace ? (latestState.financialWorkspace[key] ?? []) : (latestState[key] ?? []);
      const nextList = list.filter(record => record.id !== recordId);
      const nextState = isWorkspace
        ? { ...latestState, financialWorkspace: { ...latestState.financialWorkspace, [key]: nextList } }
        : { ...latestState, [key]: nextList };
      setState(appendAudit(nextState, "workspace-record-deleted", collection, recordId, {
        title: item.name ?? item.title ?? item.course ?? item.provider ?? ""
      }));
      save();
      render();
    };
    modal.querySelector("#workspace-delete-close").focus({ preventScroll: true });
    const onKeydown = event => {
      if (event.key === "Escape") { event.preventDefault(); close(); }
      if (event.key === "Tab" && !event.shiftKey && root.activeElement === $("#workspace-delete-confirm")) {
        event.preventDefault();
        $("#workspace-delete-close").focus();
      } else if (event.key === "Tab" && event.shiftKey && root.activeElement === $("#workspace-delete-close")) {
        event.preventDefault();
        $("#workspace-delete-confirm").focus();
      }
    };
    root.addEventListener("keydown", onKeydown, { once: false });
    const originalClose = close;
    const closeAndCleanup = () => { root.removeEventListener("keydown", onKeydown); originalClose(); };
    $("#workspace-delete-close").onclick = closeAndCleanup;
    $("#workspace-delete-cancel").onclick = closeAndCleanup;
  }

  return { openWorkspaceForm, openWorkspaceDelete };
}
