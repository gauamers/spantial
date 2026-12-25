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

test("display preferences use a calm standard-size dark baseline", () => {
  const storage = new MemoryStorage();
  assert.deepEqual(readDisplayPreferences(storage), {
    theme: "dark", textSize: "normal", density: "comfortable", motion: "system"
  });
});

test("existing saved text-size preference is retained and applied", () => {
  const storage = new MemoryStorage();
  storage.setItem("spantial.readability-size.v1", "xlarge");
  const root = createRoot();
  const preferences = readDisplayPreferences(storage);
  applyDisplayPreferences(root, preferences);
  assert.equal(root.documentElement.dataset.textSize, "xlarge");
});

test("theme, text size, density and motion settings persist independently", () => {
  const storage = new MemoryStorage();
  const root = createRoot();
  setDisplayPreference("theme", "light", { storage, root });
  setDisplayPreference("textSize", "large", { storage, root });
  setDisplayPreference("density", "compact", { storage, root });
  setDisplayPreference("motion", "reduced", { storage, root });
  assert.deepEqual(readDisplayPreferences(storage), {
    theme: "light", textSize: "large", density: "compact", motion: "reduced"
  });
  assert.deepEqual(root.documentElement.dataset, {
    theme: "light", textSize: "large", density: "compact", motion: "reduced"
  });
});

test("unsupported display values cannot be persisted", () => {
  const storage = new MemoryStorage();
  const root = createRoot();
  assert.throws(() => setDisplayPreference("theme", "ultraviolet", { storage, root }), TypeError);
  assert.deepEqual(readDisplayPreferences(storage), {
    theme: "dark", textSize: "normal", density: "comfortable", motion: "system"
  });
});
