const VALID_ID = /^[A-Za-z][A-Za-z0-9_:.-]*$/;
const VALID_CLASS = /^[A-Za-z0-9_-]+(?:\s+[A-Za-z0-9_-]+)*$/;
const DENSITIES = new Set(["compact", "standard", "wide"]);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

/** Renders a semantic, content-sized dialog. Body and footer are trusted app markup. */
export function renderModalShell({
  backdropId,
  dialogId,
  closeId = dialogId + "-close",
  title,
  titleId,
  description = "",
  descriptionId = "",
  dialogTag = "section",
  dialogClass = "",
  density = "standard",
  body = "",
  footer = ""
} = {}) {
  for (const [name, value] of Object.entries({ backdropId, dialogId, closeId, titleId })) {
    if (typeof value !== "string" || !VALID_ID.test(value)) {
      throw new TypeError("Identificador inválido para a estrutura do diálogo: " + name);
    }
  }
  if (description && (!descriptionId || !VALID_ID.test(descriptionId))) {
    throw new TypeError("Uma descrição do diálogo exige um descriptionId válido.");
  }
  if (!["form", "section"].includes(dialogTag)) {
    throw new TypeError("O elemento do diálogo deve ser form ou section.");
  }
  if (!DENSITIES.has(density)) {
    throw new TypeError("Densidade de diálogo desconhecida.");
  }
  if (dialogClass && !VALID_CLASS.test(dialogClass)) {
    throw new TypeError("Classe adicional inválida para o diálogo.");
  }

  const classes = ["sp-modal-dialog", "dialog", dialogClass].filter(Boolean).join(" ");
  const descriptionMarkup = description
    ? '<p class="sp-modal-description" id="' + descriptionId + '">' + escapeHTML(description) + "</p>"
    : "";
  const describedBy = description ? ' aria-describedby="' + descriptionId + '"' : "";

  return '<div class="sp-modal-backdrop" id="' + backdropId + '">' +
    '<' + dialogTag + ' class="' + classes + '" id="' + dialogId + '" role="dialog"' +
    ' aria-modal="true" aria-labelledby="' + titleId + '"' + describedBy +
    ' data-density="' + density + '" tabindex="-1">' +
      '<header class="sp-modal-header">' +
        '<div class="sp-modal-heading">' +
          '<h2 class="sp-modal-title" id="' + titleId + '">' + escapeHTML(title) + "</h2>" +
          descriptionMarkup +
        "</div>" +
        '<button type="button" class="icon-button sp-modal-close" id="' + closeId + '" data-modal-close aria-label="Fechar janela">×</button>' +
      "</header>" +
      '<div class="sp-modal-body">' + body + "</div>" +
      (footer ? '<footer class="sp-modal-footer">' + footer + "</footer>" : "") +
    "</" + dialogTag + "></div>";
}
