# Launch Swarm from a repository

Use this prompt with a coding assistant that already has access to the repository.

> Clone https://github.com/nylonW/swarm.git into a new local folder and inspect INSTALL.md. Use Node 22.14 or later and npm. Run npm run launch -- --no-open as a persistent local process. Return the loopback link it prints, verify the city can list projects, and tell me where to open Team and Handbook. Keep T3 as the source of the roster. Leave standalone imports off and preserve my agent settings. Don't send any messages to my agents.

A fresh checkout uses the lockfile to install dependencies. `npm run launch` also opens the browser. Choose a free port with `PORT=5180 npm run launch` on macOS or Linux. Run only one server per data directory. One launch serves every local project.

## Use it

Open a building and choose **Handbook** to pin a short project direction. Select **Team**, type `@manager` or the displayed handle, write a message, review the target and press **Steer**. **HQ** lists each project, review requests and meetings. **City settings** offers an isolated demo and optional standalone Codex and Claude Code discovery.

T3 projects appear automatically from the local database. Use the same computer and operating system account as T3. Standalone sessions appear after you opt in and the provider writes a local transcript. Keep T3 running for feedback. The app binds to loopback. Keep the dashboard and its command API private.

## Connect a project to an assistant

**Team → Connect an assistant** shows the exact project ID, local port and configuration. Swarm runs one local service with separate project scopes. Use a distinct connection for each project you want a host to access.

### T3 Code, Codex and Claude Code

In T3, use **Copy T3 setup prompt** in a live building and paste it into a full-access or default thread allowed to configure that project. The prompt uses T3's project MCP settings tool and preserves unrelated connections. For other local MCP hosts, register the displayed command, arguments and environment as a stdio server. Use the included [Swarm instructions](skills/swarm/SKILL.md) with the agent. For Codex, this skill folder can be copied into the project's `.agents/skills/swarm` when you want it available in that workspace.

With the city running, try asking the assistant to show the office using `swarm_office`. A host with embedded MCP Apps support can display the compact card. Text-only hosts get structured results. Start work with `swarm_get_context`. The bridge recognizes an exact `SWARM_AGENT`, `CODEX_THREAD_ID` or `CLAUDE_CODE_SESSION_ID`. If none is provided, supply your own exact Swarm agent ID for reports. A role, title or handle cannot authorize a different worker. This is a trusted local integration, without cryptographic identity verification.

The following commands work from a source installation even without host registration.

```sh
npm run swarm -- list
npm run swarm -- config PROJECT_ID
npm run swarm -- tool PROJECT_ID swarm_get_context
npm run swarm -- tool PROJECT_ID swarm_office
```

The agent tools can submit progress, checkpoints, manager updates, questions, blockers, deliverables and handbook proposals. Include project-relative PNG, JPEG, WebP, diff or patch paths for previews. Links must use HTTP or HTTPS. Final acceptance and local decisions are visible through `swarm_read_report`. Reports go to the project's local board. They do not automatically start new provider turns.

### Claude Desktop

Run `npm run extension` to build `release/Swarm.mcpb`, or use the copy in the Mac package. In [Claude Desktop extension settings](https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop) choose **Advanced settings → Install Extension**, select the file and enter the Swarm project ID and port. The package includes its own JavaScript dependencies. Keep Swarm running. This custom extension exposes five read tools. It has not been published in an extension directory.

### ChatGPT

From a source installation start the separate read-only connector for one project.

```sh
SWARM_PROJECT=PROJECT_ID npm run connector
```

The default local target is `http://127.0.0.1:5174/mcp`. Use a workspace-authorized [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) with this target, then select that tunnel in [ChatGPT custom MCP setup](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt). Availability depends on plan, workspace policy and permissions. ChatGPT cannot connect directly to your local port. Only use the separate read-only connector. Never expose port 5173 or the command API. No tunnel is created by the launcher. Each connected host can read the selected project roster, handbook and reports, including evidence text and decisions. Review the content and sharing scope first.

## Mac archive

Unzip the Mac archive and open `Swarm.command`. Its packaged runtime supports Apple silicon and Intel. The local port defaults to 5173 and data lives under `~/Library/Application Support/Swarm`. The archive contains the office, agent bridge and Claude extension. The separate ChatGPT HTTP connector and development CLI require the source installation.

To rebuild the archive run the production build and extension packaging commands, then `python3 scripts/package-mac.py RUNTIME_FOLDER`. Supply extracted official Node 24.24.0 Darwin distributions in that folder, named `node-v24.24.0-darwin-arm64` and `node-v24.24.0-darwin-x64`.
