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
        const bankingTabs = document.querySelectorAll("#moneta-finance-tabs [data-finance-tab]");
        const globalViews = document.querySelectorAll("#mobile-bottom-navigation [data-bottom-view]");
        if (bankingTabs.length !== 5 ||
            globalViews.length !== 4 ||
            !document.getElementById("moneta-finance-subnav") ||
            !document.querySelector("[data-bottom-home]")) {
          throw new Error("The Start banking navigation contract is incomplete.");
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
