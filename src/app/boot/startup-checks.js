export async function runStartupChecks(boot) {
  const checks = [
    {
      id: "workspace",
      verify() {
        const view = document.getElementById("view");
        const title = document.getElementById("page-title");
        if (!view || !title || !view.children.length) {
          throw new Error("The financial workspace did not render its initial view.");
        }
      }
    },
    {
      id: "navigation",
      verify() {
        if (!document.getElementById("command-center") ||
            !document.getElementById("menu-toggle") ||
            !document.getElementById("command-content")) {
          throw new Error("The primary navigation contract is incomplete.");
        }
      }
    },
    {
      id: "design",
      verify() {
        const canvas = getComputedStyle(document.body).getPropertyValue("--bg").trim();
        const surface = getComputedStyle(document.body).getPropertyValue("--surface").trim();
        if (!canvas || !surface) {
          throw new Error("The shared interface design tokens were not loaded.");
        }
      }
    }
  ];

  for (const check of checks) {
    boot.markCheck(check.id, "checking");
    try {
      await check.verify();
      boot.markCheck(check.id, "passed");
    } catch (error) {
      boot.markCheck(check.id, "failed", error instanceof Error ? error.message : String(error));
      throw new Error(check.id + ": " + (error instanceof Error ? error.message : String(error)));
    }
  }
}
