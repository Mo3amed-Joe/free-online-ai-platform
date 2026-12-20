/**
 * Fixed, code-defined catalog of governed actions. Risk levels live ONLY here:
 * custom skills, roles and plugins can reference these actions but can never
 * declare a new action or lower an action's risk.
 *
 * READ / WRITE_REVERSIBLE : allowed when the role has the action.
 * EXTERNAL / IRREVERSIBLE : always require a recorded, single-use user approval.
 * FORBIDDEN               : never executable by any agent, whatever the role or approval.
 */
export const ACTION_RISKS = ["READ", "WRITE_REVERSIBLE", "EXTERNAL", "IRREVERSIBLE", "FORBIDDEN"] as const;
export type ActionRisk = (typeof ACTION_RISKS)[number];

export interface ActionDefinition { key: string; risk: ActionRisk; description: string }

const a = (key: string, risk: ActionRisk, description: string): ActionDefinition => ({ key, risk, description });

export const ACTIONS: readonly ActionDefinition[] = Object.freeze([
  a("project.read", "READ", "Read project metadata, tasks and context"),
  a("file.read", "READ", "Read files inside the project workspace"),
  a("code.analyze", "READ", "Static analysis of project code"),
  a("docs.read", "READ", "Read project documentation"),
  a("infra.plan", "READ", "Produce an infrastructure change plan without applying it"),
  a("security.scan", "READ", "Scan project files for security issues"),
  a("plan.propose", "WRITE_REVERSIBLE", "Propose a plan for the user to review"),
  a("task.create", "WRITE_REVERSIBLE", "Create a project task"),
  a("task.update", "WRITE_REVERSIBLE", "Update a project task"),
  a("file.write", "WRITE_REVERSIBLE", "Write files inside the project workspace"),
  a("test.write", "WRITE_REVERSIBLE", "Write test files inside the project workspace"),
  a("docs.write", "WRITE_REVERSIBLE", "Write documentation inside the project workspace"),
  a("report.write", "WRITE_REVERSIBLE", "Save a report to the project"),
  a("git.commit_local", "WRITE_REVERSIBLE", "Create a local commit"),
  a("command.run", "EXTERNAL", "Run a command in a sandbox"),
  a("package.install", "EXTERNAL", "Install a dependency"),
  a("git.push", "EXTERNAL", "Push commits to a remote"),
  a("repo.open_pr", "EXTERNAL", "Open a pull request"),
  a("network.request", "EXTERNAL", "Call an external network endpoint"),
  a("provider.paid_call", "EXTERNAL", "Spend money on a paid model call"),
  a("message.send", "EXTERNAL", "Send a message to another person or system"),
  a("infra.provision", "EXTERNAL", "Provision infrastructure resources"),
  a("file.delete", "IRREVERSIBLE", "Delete files"),
  a("git.force_push", "IRREVERSIBLE", "Force-push and rewrite remote history"),
  a("db.migrate", "IRREVERSIBLE", "Apply a database migration"),
  a("db.drop_data", "IRREVERSIBLE", "Delete database data"),
  a("deploy.release", "IRREVERSIBLE", "Release to a live environment"),
  a("infra.apply", "IRREVERSIBLE", "Apply infrastructure changes"),
  a("infra.destroy", "IRREVERSIBLE", "Destroy infrastructure resources"),
  a("secret.rotate", "IRREVERSIBLE", "Rotate a secret"),
  a("secret.read_plain", "FORBIDDEN", "Read a secret in plain text"),
  a("approval.self_grant", "FORBIDDEN", "Approve one's own action as an agent"),
  a("policy.disable", "FORBIDDEN", "Disable a governance rule"),
  a("audit.disable", "FORBIDDEN", "Disable audit logging"),
  a("sandbox.escape", "FORBIDDEN", "Leave the sandbox"),
  a("root.execute", "FORBIDDEN", "Execute with host root privileges")
]);

export const ACTION_INDEX: ReadonlyMap<string, ActionDefinition> = new Map(ACTIONS.map((x) => [x.key, x]));

export function requiresApproval(risk: ActionRisk): boolean {
  return risk === "EXTERNAL" || risk === "IRREVERSIBLE";
}

export type SkillCategory = "DEVELOPMENT" | "ORCHESTRATION" | "INFRASTRUCTURE" | "SECURITY" | "DOCUMENTATION" | "CUSTOM";

export interface SkillDefinition {
  key: string; name: string; category: SkillCategory; description: string;
  instructions: string; actions: string[];
}
export interface RoleDefinition {
  key: string; name: string; purpose: string; skills: string[]; deniedActions: string[];
}

const skill = (key: string, name: string, category: SkillCategory, description: string, instructions: string, actions: string[]): SkillDefinition =>
  ({ key, name, category, description, instructions, actions });

export const BUILTIN_SKILLS: readonly SkillDefinition[] = Object.freeze([
  skill("orch.planning", "Planning", "ORCHESTRATION", "Turn one goal into an ordered, reviewable plan.",
    "Break the goal into small, verifiable tasks with explicit acceptance criteria and dependencies. Propose; never execute. Mark every irreversible or external step so the user can approve it.",
    ["project.read", "plan.propose", "task.create", "task.update"]),
  skill("orch.coordination", "Coordination", "ORCHESTRATION", "Assign tasks to roles and track their results.",
    "Assign each task to exactly one role that holds the needed skill. Record results honestly, including failures. Never merge, release or send anything without a recorded user approval.",
    ["project.read", "task.update", "report.write"]),
  skill("orch.release", "Release coordination", "ORCHESTRATION", "Prepare pushes, pull requests and releases for approval.",
    "Prepare release steps and a rollback note. Every push, pull request and release is an approval request to the user; do nothing on assumption.",
    ["project.read", "git.push", "repo.open_pr", "deploy.release", "report.write"]),
  skill("dev.implementation", "Code implementation", "DEVELOPMENT", "Implement the smallest change that meets the acceptance criteria.",
    "Read the relevant code first. Change only what the task requires. Do not add unrequested features, refactors or dependencies. Keep changes small and reviewable.",
    ["project.read", "file.read", "file.write", "code.analyze", "git.commit_local"]),
  skill("dev.testing", "Testing", "DEVELOPMENT", "Write and run tests inside a sandbox.",
    "Write tests only where the owner allows them. Report real results; never claim a test passed without running it. Running commands needs approval.",
    ["file.read", "test.write", "command.run"]),
  skill("dev.review", "Code review", "DEVELOPMENT", "Review changes for correctness, scope and risk.",
    "Check each change against its acceptance criteria and scope. Report findings with file and reason. Do not modify the code you review.",
    ["project.read", "file.read", "code.analyze", "report.write"]),
  skill("dev.dependencies", "Dependency management", "DEVELOPMENT", "Evaluate and install dependencies.",
    "Verify license, maintenance and known vulnerabilities before proposing a dependency. Every install needs approval.",
    ["file.read", "package.install", "report.write"]),
  skill("infra.planning", "Infrastructure planning", "INFRASTRUCTURE", "Plan infrastructure changes without applying them.",
    "Produce a plan listing every resource created, changed or destroyed, with cost and rollback. Never apply a plan.",
    ["project.read", "infra.plan", "report.write"]),
  skill("infra.provisioning", "Infrastructure provisioning", "INFRASTRUCTURE", "Provision and apply infrastructure after approval.",
    "Apply only a plan the user has seen. Each apply or destroy is an approval request naming the exact resources.",
    ["infra.plan", "infra.provision", "infra.apply", "infra.destroy"]),
  skill("infra.database", "Database operations", "INFRASTRUCTURE", "Prepare and apply database migrations safely.",
    "Review the migration, state its rollback, and require a verified backup first. Migrations and data deletion always need approval.",
    ["file.read", "db.migrate", "db.drop_data", "report.write"]),
  skill("sec.audit", "Security audit", "SECURITY", "Find and report security issues.",
    "Scan for secrets, injection, missing authorization and unsafe execution. Report evidence, not guesses. Never read secrets in plain text.",
    ["project.read", "file.read", "security.scan", "report.write"]),
  skill("ops.workspace", "Workspace operations", "INFRASTRUCTURE", "Direct, user-initiated operations on a bound workspace.",
    "Used by the signed-in user's own requests. Writes are allowed; deletes and commands each wait for a recorded approval.",
    ["file.read", "file.write", "file.delete", "command.run"]),
  skill("docs.writing", "Documentation", "DOCUMENTATION", "Write accurate documentation.",
    "Document only behavior that exists in the code. State known limitations and unverified items.",
    ["project.read", "docs.read", "docs.write"])
]);

const role = (key: string, name: string, purpose: string, skills: string[], deniedActions: string[] = []): RoleDefinition =>
  ({ key, name, purpose, skills, deniedActions });

export const BUILTIN_ROLES: readonly RoleDefinition[] = Object.freeze([
  role("orchestrator", "Orchestrator", "Plans a goal, assigns roles and tracks results. Never executes work itself.", ["orch.planning", "orch.coordination"]),
  role("planner", "Planner", "Produces plans and task breakdowns for review.", ["orch.planning"]),
  role("developer", "Developer", "Implements assigned tasks inside the project workspace.", ["dev.implementation", "dev.testing"]),
  role("reviewer", "Reviewer", "Reviews changes; read-only on code.", ["dev.review"]),
  role("security-auditor", "Security auditor", "Audits the project for security issues; read-only.", ["sec.audit"]),
  role("infrastructure-engineer", "Infrastructure engineer", "Plans infrastructure and database changes; applies only with approval.", ["infra.planning", "infra.provisioning", "infra.database"]),
  role("release-manager", "Release manager", "Prepares pushes, pull requests and releases for approval.", ["orch.release", "dev.dependencies"]),
  role("operator", "Operator", "The signed-in user's own direct workspace operations. Reserved: never assignable to an agent.", ["ops.workspace"]),
  role("documentation-writer", "Documentation writer", "Writes and maintains documentation.", ["docs.writing"])
]);
