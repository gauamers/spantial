import test from "node:test";
import assert from "node:assert/strict";
import {
  applyDisplayPreferences,
  readDisplayPreferences,
  setDisplayPreference
} from "../src/app/settings/display-preferences.js";

class MemoryStorage {
  values = new Map();
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
}

function createRoot() {
  return { documentElement: { dataset: {} } };
}

test("MONETA opens with a light banking theme and standard typography", () => {
  const storage = new MemoryStorage();
  assert.deepEqual(readDisplayPreferences(storage), {
    theme: "light", textSize: "normal", density: "comfortable", motion: "system"
  });
});

test("the new banking default is not overridden by a saved dark Atlas preference", () => {
  const storage = new MemoryStorage();
  storage.setItem("southstar.moneta.display.theme.v1", "dark");
  assert.equal(readDisplayPreferences(storage).theme, "light");
});

test("an existing saved text-size preference is retained and applied", () => {
  const storage = new MemoryStorage();
  storage.setItem("spantial.readability-size.v1", "xlarge");
  const root = createRoot();
  const preferences = readDisplayPreferences(storage);
  applyDisplayPreferences(root, preferences);
  assert.equal(root.documentElement.dataset.textSize, "xlarge");
  assert.equal(root.documentElement.dataset.theme, "light");
});

test("theme, text size, density and motion settings persist independently", () => {
  const storage = new MemoryStorage();
  const root = createRoot();
  setDisplayPreference("theme", "dark", { storage, root });
  setDisplayPreference("textSize", "large", { storage, root });
  setDisplayPreference("density", "compact", { storage, root });
  setDisplayPreference("motion", "reduced", { storage, root });
  assert.deepEqual(readDisplayPreferences(storage), {
    theme: "dark", textSize: "large", density: "compact", motion: "reduced"
  });
  assert.deepEqual(root.documentElement.dataset, {
    theme: "dark", textSize: "large", density: "compact", motion: "reduced"
  });
});

test("unsupported display values cannot be persisted", () => {
  const storage = new MemoryStorage();
  const root = createRoot();
  assert.throws(() => setDisplayPreference("theme", "ultraviolet", { storage, root }), TypeError);
  assert.deepEqual(readDisplayPreferences(storage), {
    theme: "light", textSize: "normal", density: "comfortable", motion: "system"
  });
});
