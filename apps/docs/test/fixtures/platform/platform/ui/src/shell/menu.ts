// fixture: menu labels, read by scripts/lib/helpkeys.mjs
export const KERNEL_SECTIONS = [
  { id: "run", label: "Run", color: "#0f766e", icon: "play", pages: [
    { id: "activity", label: "Agent Activity" }, { id: "schedules", label: "Schedules" }, { id: "triggers", label: "Triggers" },
    { id: "queues", label: "Work queues" }, { id: "inbox", label: "Task inbox" }, { id: "devices", label: "Runner Machines" },
    { id: "locks", label: "Environment locks" }] },
  { id: "manage", label: "Manage", color: "#475569", icon: "gear", pages: [
    { id: "users", label: "Users" }, { id: "roles", label: "Roles" }, { id: "teams", label: "Teams" },
    { id: "credentials", label: "Credential vault" }, { id: "audit", label: "Audit Trail" },
    { id: "savedconn", label: "App connections" }, { id: "connections", label: "Model Connections" },
    { id: "aliases", label: "Model names" }, { id: "globals", label: "Shared Global values" },
    { id: "toolkits", label: "Agent ToolKits" }, { id: "settings", label: "Settings" }, { id: "licenses", label: "Licenses" },
    { id: "templates", label: "Templates" }, { id: "events", label: "Event subscriptions" }] },
];
export const MENU_GROUPS = [
  { id: "g-run", label: "Run agents", icon: "play", section: "run", pages: ["activity", "schedules", "triggers", "queues", "inbox", "devices", "locks"] },
  { id: "g-people", label: "People", icon: "users", section: "manage", pages: ["users", "roles", "teams"] },
];
