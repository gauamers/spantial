import { renderModalShell } from "./modal-shell.js";
import { nameOptionsFrom, resolveFieldControl } from "./field-catalogs.js";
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

  function workspaceField(originalField, record = {}, allFields = []) {
    const currentState = getState();
    const parentOptions = nameOptionsFrom(
      (currentState.financialWorkspace?.categories ?? []).filter(item => item.id !== record.id)
    );
    const productOptions = nameOptionsFrom(currentState.financialWorkspace?.marketProducts ?? []);
    const incomeSourceOptions = nameOptionsFrom(currentState.incomeSources ?? []);
    const field = resolveFieldControl(originalField, {
      hasUnit: allFields.some(item => item?.key === "unit"),
      unitValue: record.unit,
      parentOptions,
      productOptions,
      incomeSourceOptions
    });
    const value = record[field.key] ?? field.defaultValue ??
      (field.type === "checkbox" ? false : "");
    const legacyMultiSelection = field.type === "select" && Array.isArray(value) && value.length > 1;
    const required = field.required || legacyMultiSelection ? " required" : "";
    const id = "workspace-field-" + field.key;
    let control = "";

    if (field.type === "category") {
      const options = field.options ?? transactionCategories;
      const known = options.some(option => String(option[0]) === String(value));
      control = '<select id="' + id + '" name="' + field.key + '"' + required +
        '><option value="">Seleccionar categoria</option>' +
        (!known && value ? '<option value="' + escapeHTML(value) + '" selected>Valor anterior: ' + escapeHTML(value) + '</option>' : "") +
        options.map(option => '<option value="' + escapeHTML(option[0]) + '"' +
          (String(value) === String(option[0]) ? " selected" : "") + " >" + escapeHTML(option[1]) + "</option>").join("") +
        "</select>";
    } else if (field.type === "select" || field.type === "quantity") {
      const options = field.options ?? [];
      const selectedValue = Array.isArray(value) ? (value.length === 1 ? value[0] : "") : value;
      const known = options.some(option => String(option[0]) === String(selectedValue));
      control = '<select id="' + id + '" name="' + field.key + '"' + required +
        '><option value="">Seleccionar uma opção</option>' +
        (!known && selectedValue !== "" && selectedValue != null ? '<option value="' + escapeHTML(selectedValue) + '" selected>Valor anterior: ' + escapeHTML(selectedValue) + "</option>" : "") +
        options.map(option => '<option value="' + escapeHTML(option[0]) + '"' +
          (String(selectedValue) === String(option[0]) ? " selected" : "") + ">" + escapeHTML(option[1]) + "</option>").join("") +
        "</select>";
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
        (field.type === "number" ? ' step="' + (field.step ?? "any") + '"' : "") +
      (Number.isFinite(field.min) ? ' min="' + field.min + '"' : "") +
      (Number.isFinite(field.max) ? ' max="' + field.max + '"' : "") + required + ">";
    }
    return '<div class="workspace-field"><label for="' + id + '">' + escapeHTML(field.label) + "</label>" + control + "</div>";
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

    const density = spec.fields.length <= 4 ? "compact" :
      spec.fields.length <= 8 ? "standard" : "wide";
    const modalMarkup = renderModalShell({
      backdropId: "workspace-modal",
      dialogId: "workspace-form",
      closeId: "workspace-close",
      title: heading,
      titleId: "workspace-form-title",
      description: spec.title,
      descriptionId: "workspace-form-description",
      dialogTag: "form",
      dialogClass: "workspace-dialog",
      density,
      body: '<div class="workspace-form-grid">' +
        spec.fields.map(field => workspaceField(field, record ?? {}, spec.fields)).join("") +
      "</div>",
      footer:
        '<p class="form-error" id="workspace-error" role="alert" aria-live="polite"></p>' +
        '<div class="workspace-discard-confirm" id="workspace-discard-confirm" hidden>' +
          '<p>Existem alterações ainda não guardadas.</p>' +
          '<div class="action-row">' +
            '<button type="button" class="secondary-button" id="workspace-keep-editing">Continuar a editar</button>' +
            '<button type="button" class="danger-button" id="workspace-discard-changes">Descartar alterações</button>' +
          "</div>" +
        "</div>" +
        '<button type="submit" class="primary-button block">Guardar registo</button>'
    });
    view.insertAdjacentHTML("afterbegin", modalMarkup);

    const modal = $("#workspace-modal"), form = $("#workspace-form"), discard = $("#workspace-discard-confirm");
    const unitInput = form.elements.namedItem("unit");
    if (unitInput) {
      unitInput.addEventListener("change", () => {
        for (const field of spec.fields) {
          if (!["quantity", "minimumQuantity"].includes(field.key)) continue;
          const input = form.elements.namedItem(field.key);
          if (!input) continue;
          const currentValue = input.value;
          const wrapper = input.closest(".workspace-field");
          if (!wrapper) continue;
          wrapper.insertAdjacentHTML("beforebegin", workspaceField(field, {
            ...(record ?? {}), [field.key]: currentValue, unit: unitInput.value
          }, spec.fields));
          wrapper.remove();
        }
      });
    }
    const initialValues = () => spec.fields.map(field => {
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
    $("#workspace-close").focus({ preventScroll: true });

    form.onsubmit = event => {
      event.preventDefault();
      try {
        const rawValues = {};
        for (const field of spec.fields) {
          const input = form.elements.namedItem(field.key);
          if (field.type === "checkbox") rawValues[field.key] = Boolean(input?.checked);
          else rawValues[field.key] = input?.value ?? "";
        }
        const currentState = getState();
        const parentOptions = nameOptionsFrom(
          (currentState.financialWorkspace?.categories ?? []).filter(item => item.id !== record?.id)
        );
        const productOptions = nameOptionsFrom(currentState.financialWorkspace?.marketProducts ?? []);
        const incomeSourceOptions = nameOptionsFrom(currentState.incomeSources ?? []);
        const data = normalizeFormData(spec.fields, rawValues, {
          toCents, transactionCategories, parentOptions, productOptions, incomeSourceOptions,
          existingRecord: record ?? {}
        });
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
    const deleteMarkup = renderModalShell({
      backdropId: "workspace-delete-modal",
      dialogId: "workspace-delete-dialog",
      closeId: "workspace-delete-close",
      title: "Excluir registo?",
      titleId: "workspace-delete-title",
      dialogTag: "section",
      dialogClass: "workspace-delete-dialog",
      density: "compact",
      body: '<p>O registo de <b>' + escapeHTML(spec.title) +
        '</b> será removido desta área. A acção ficará no histórico de auditoria.</p>',
      footer:
        '<div class="action-row">' +
          '<button class="secondary-button" type="button" id="workspace-delete-cancel">Cancelar</button>' +
          '<button class="danger-button" type="button" id="workspace-delete-confirm">Excluir definitivamente</button>' +
        "</div>"
    });
    view.insertAdjacentHTML("afterbegin", deleteMarkup);

    const modal = $("#workspace-delete-modal");
    let onKeydown = null;
    const close = () => {
      if (onKeydown) root.removeEventListener("keydown", onKeydown);
      modal.remove();
      returnFocus?.focus?.({ preventScroll: true });
    };
    $("[data-modal-close]", modal).onclick = close;
    $("#workspace-delete-cancel").onclick = close;
    $("#workspace-delete-confirm").onclick = () => {
      if (onKeydown) root.removeEventListener("keydown", onKeydown);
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
    onKeydown = event => {
      if (event.key === "Escape") { event.preventDefault(); close(); }
      if (event.key === "Tab" && !event.shiftKey && root.activeElement === $("#workspace-delete-confirm")) {
        event.preventDefault();
        $("#workspace-delete-close").focus();
      } else if (event.key === "Tab" && event.shiftKey && root.activeElement === $("#workspace-delete-close")) {
        event.preventDefault();
        $("#workspace-delete-confirm").focus();
      }
    };
    root.addEventListener("keydown", onKeydown);
    modal.querySelector("[data-modal-close]").focus({ preventScroll: true });
  }

  return { openWorkspaceForm, openWorkspaceDelete };
}
