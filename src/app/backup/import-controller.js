export function createBackupImportController(dependencies) {
  const {
    restoreBackup,
    previewLegacyImport,
    validateLegacyImport,
    saveState,
    setState,
    setRecoveryBlocked,
    setActive,
    save,
    render,
    notify,
    storage
  } = dependencies;

  return async function importFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      let restored;
      if ([1, 2, 3, 4].includes(parsed.schemaVersion)) {
        restored = restoreBackup(parsed);
      } else {
        const preview = previewLegacyImport(parsed);
        restored = validateLegacyImport(preview);
        storage.setItem("financial-power.recovery-backup.v1", raw);
        saveState(restored);
      }
      setState(restored);
      setRecoveryBlocked(false);
      save();
      setActive("administration");
      render();
    } catch (error) {
      notify("Importação recusada: " + error.message);
    }
  };
}
