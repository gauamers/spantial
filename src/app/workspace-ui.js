import { WORKSPACE_PANELS } from "./workspace-panels.js";

export { WORKSPACE_PANELS };

function collectionKey(collection) {
  return String(collection || "").startsWith("workspace.")
    ? String(collection).slice("workspace.".length)
    : String(collection || "");
}

export function getWorkspacePanel(collection) {
  const key = collectionKey(collection);
  for (const panels of Object.values(WORKSPACE_PANELS)) {
    const match = panels.find(panel => panel.collection === key);
    if (match) return match;
  }
  return null;
}

export function getWorkspaceItems(state, collection) {
  const key = collectionKey(collection);
  const value = state?.financialWorkspace?.[key] ?? state?.[key];
  return Array.isArray(value) ? value : [];
}
