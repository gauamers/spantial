import { requireHubMembership } from "./hub-access.js";

// Do not import the financial workspace until the HUB explicitly authorises MONETA.
await requireHubMembership();
await import("./app.js");
