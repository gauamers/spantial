import test from "node:test";
import assert from "node:assert/strict";
import { renderModalShell } from "../src/app/forms/modal-shell.js";

test("renders a semantic, content-sized dialog shell", () => {
  const markup = renderModalShell({
    backdropId: "workspace-modal",
    dialogId: "workspace-form",
    title: "Novo registo",
    titleId: "workspace-title",
    description: "Descrição da janela",
    descriptionId: "workspace-description",
    dialogTag: "form",
    dialogClass: "workspace-dialog",
    density: "wide",
    body: '<div class="workspace-form-grid"><input name="title"></div>',
    footer: '<button type="submit">Guardar</button>'
  });

  assert.match(markup, /class="sp-modal-backdrop"/);
  assert.match(markup, /class="sp-modal-dialog dialog workspace-dialog"/);
  assert.match(markup, /role="dialog"/);
  assert.match(markup, /aria-modal="true"/);
  assert.match(markup, /aria-labelledby="workspace-title"/);
  assert.match(markup, /aria-describedby="workspace-description"/);
  assert.match(markup, /data-density="wide"/);
  assert.match(markup, /class="sp-modal-body"/);
  assert.match(markup, /class="sp-modal-footer"/);
  assert.match(markup, /id="workspace-form-close"/);
  assert.match(markup, /<form/);
});

test("escapes text exposed in modal headings", () => {
  const markup = renderModalShell({
    backdropId: "safe-backdrop",
    dialogId: "safe-dialog",
    title: '<script>alert("x")</script>',
    titleId: "safe-title"
  });
  assert.doesNotMatch(markup, /<script>/);
  assert.match(markup, /&lt;script&gt;/);
});

test("rejects invalid element types, ids, classes and density tokens", () => {
  const base = { backdropId: "safe-backdrop", dialogId: "safe-dialog", title: "Título", titleId: "safe-title" };
  assert.throws(() => renderModalShell({ ...base, dialogTag: "div" }), /form ou section/);
  assert.throws(() => renderModalShell({ ...base, backdropId: 'x" onload="x' }), /Identificador inválido/);
  assert.throws(() => renderModalShell({ ...base, dialogClass: "safe onclick=x" }), /Classe adicional inválida/);
  assert.throws(() => renderModalShell({ ...base, density: "giant" }), /Densidade de diálogo desconhecida/);
  assert.throws(() => renderModalShell({ ...base, description: "Texto sem ID" }), /descriptionId válido/);
});
