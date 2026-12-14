# Security and privacy

Swarm assumes a trusted user and trusted local processes. The dashboard has no separate login. Keep it on loopback. Do not expose the dashboard, development server or command API through a public proxy or tunnel.

- The T3 adapter reads local SQLite projections. A message sent from the dashboard can start work in a provider conversation.
- Standalone imports read session files from the enabled provider directories. Keep imports off on a shared account.
- Only register the worker MCP tools with assistants you trust. Project scope and agent IDs help route reports. They do not authenticate the caller.
- The separate read-only connector can share the configured project's roster, approved pages, evidence text and decisions with a host. Limit host access accordingly.
- The local data directory can contain sensitive material. Keep it outside shared or synced folders when possible. Use `SWARM_DATA` to choose another location.

## Report a problem

Contact the repository owner privately. Include the affected version, platform, impact and steps to reproduce using demo data. Remove credentials, private paths, real task content and attachments before sharing a report. Avoid posting sensitive details in issues or pull requests.
