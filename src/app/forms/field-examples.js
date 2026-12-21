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
  if (/observacao|observacoes|anotacao|anotacoes|nota|comentario|comentarios/.test(label)) return "Ex.: Pagamento previsto para dia 10";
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
    if (input.hasAttribute("placeholder") || input.dataset.examplePlaceholder === "done") continue;

    const labelElement = input.closest("label")
      || input.closest(".workspace-field")?.querySelector(":scope > label");
    const label = labelElement?.textContent?.trim()
      || input.getAttribute("aria-label")
      || input.name
      || input.id
      || "";

    input.placeholder = exampleForField(label, input);
    input.dataset.examplePlaceholder = "done";
  }
}

export function observeWritingFields(root = document) {
  applyWritingExamples(root);

  // First pointer tap arms the field without focusing it. The next tap may
  // focus it and summon the mobile keyboard. Keyboard users retain Tab access.
  let armedField = null;
  const clearArmedField = field => {
    if (!field) return;
    delete field.dataset.writingArmed;
    if (armedField === field) armedField = null;
  };
  const onPointerDown = event => {
    const label = event.target.closest?.("label");
    const labelledField = label?.htmlFor
      ? label.ownerDocument?.getElementById(label.htmlFor)
      : label?.querySelector?.(WRITABLE_FIELD_SELECTOR);
    const field = event.target.closest?.(WRITABLE_FIELD_SELECTOR)
      || (labelledField?.matches?.(WRITABLE_FIELD_SELECTOR) ? labelledField : null);
    if (armedField && armedField !== field) clearArmedField(armedField);
    if (!field || field.readOnly || field.disabled || field.dataset.calendarReady === "true" ||
        field.classList.contains("custom-date-display") || field.closest(".custom-date-field")) return;
    if (document.activeElement === field) {
      clearArmedField(field);
      return;
    }
    if (field.dataset.writingArmed === "true") {
      if (armedField === field) armedField = null;
      return;
    }
    const previouslyActive = document.activeElement;
    if (previouslyActive?.matches?.(WRITABLE_FIELD_SELECTOR)) previouslyActive.blur();
    event.preventDefault();
    field.dataset.writingArmed = "true";
    armedField = field;
  };
  const onFocusOut = event => {
    const field = event.target;
    if (field?.matches?.(WRITABLE_FIELD_SELECTOR)) clearArmedField(field);
  };
  root.addEventListener("pointerdown", onPointerDown, true);
  root.addEventListener("focusout", onFocusOut, true);

  const observer = new MutationObserver(records => {
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (node.nodeType === Node.ELEMENT_NODE) applyWritingExamples(node);
      }
    }
  });
  observer.observe(root.body || root, { childList: true, subtree: true });
  return () => {
    observer.disconnect();
    root.removeEventListener("pointerdown", onPointerDown, true);
    root.removeEventListener("focusout", onFocusOut, true);
  };
}
