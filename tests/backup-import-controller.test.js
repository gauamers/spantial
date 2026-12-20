import test from "node:test";
import assert from "node:assert/strict";
import { createBackupImportController } from "../src/app/backup/import-controller.js";

function makeController(overrides = {}) {
  const calls = [];
  const dependencies = {
    restoreBackup: payload => { calls.push(["restoreBackup", payload]); return { restored: true }; },
    previewLegacyImport: payload => { calls.push(["previewLegacyImport", payload]); return { preview: true }; },
    validateLegacyImport: preview => { calls.push(["validateLegacyImport", preview]); return { legacy: true }; },
    saveState: state => calls.push(["saveState", state]),
    setState: state => calls.push(["setState", state]),
    setRecoveryBlocked: value => calls.push(["setRecoveryBlocked", value]),
    setActive: value => calls.push(["setActive", value]),
    save: () => calls.push(["save"]),
    render: () => calls.push(["render"]),
    notify: message => calls.push(["notify", message]),
    storage: { setItem: (...args) => calls.push(["setItem", ...args]) },
    ...overrides
  };
  return { handler: createBackupImportController(dependencies), calls };
}

const eventFor = payload => ({
  target: { files: [{ text: async () => JSON.stringify(payload) }] }
});

test("backup import ignores empty file selection", async () => {
  const { handler, calls } = makeController();
  await handler({ target: { files: [] } });
  assert.deepEqual(calls, []);
});

test("versioned backup import restores, unlocks, persists and returns to administration", async () => {
  const { handler, calls } = makeController();
  await handler(eventFor({ schemaVersion: 4, records: [] }));
  assert.deepEqual(calls.map(call => call[0]), [
    "restoreBackup", "setState", "setRecoveryBlocked", "save", "setActive", "render"
  ]);
  assert.deepEqual(calls[1], ["setState", { restored: true }]);
  assert.deepEqual(calls[2], ["setRecoveryBlocked", false]);
  assert.deepEqual(calls[4], ["setActive", "administration"]);
});

test("legacy import preserves the source payload before saving the restored state", async () => {
  const { handler, calls } = makeController();
  const payload = { legacyTransactions: [] };
  await handler(eventFor(payload));
  assert.deepEqual(calls.map(call => call[0]), [
    "previewLegacyImport", "validateLegacyImport", "setItem", "saveState",
    "setState", "setRecoveryBlocked", "save", "setActive", "render"
  ]);
  assert.equal(calls[2][1], "financial-power.recovery-backup.v1");
  assert.equal(calls[2][2], JSON.stringify(payload));
});

test("invalid JSON reports an error without changing current state", async () => {
  const { handler, calls } = makeController();
  await handler({ target: { files: [{ text: async () => "{invalid" }] } });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "notify");
  assert.match(calls[0][1], /Importação recusada/);
});
