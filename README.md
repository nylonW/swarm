<div align="center">
  <img src="public/bee.svg" width="64" alt="">
  <h1>Swarm</h1>
  <p><strong>A pixel-art city for your coding agents.</strong></p>
  <p>
    <a href="#quick-start">Quick start</a> ·
    <a href="docs/guide.md">Field guide</a> ·
    <a href="INSTALL.md">Connect an assistant</a> ·
    <a href="CONTRIBUTING.md">Development</a> ·
    <a href="LICENSE">MIT license</a>
  </p>
</div>

![Swarm's demo city at dusk, with six project buildings and flags on the offices that need attention](docs/images/city.png)

Start a task in **T3 Code**, **Codex** or **Claude Code**. Open Swarm to see which projects are moving, who needs a decision, and what came back while you were away. Each building is a project. Each desk opens a real conversation.

Swarm was inspired by [xQc’s Codex workflow](https://www.twitch.tv/videos/2957890644?t=03h27m02s), especially the idea of seeing agents at their desks on a shared studio floor.

## Quick start

Use Node.js 22.14 or newer and npm. The launcher installs dependencies on first use, builds the app and opens [the local city](http://127.0.0.1:5173).

```sh
git clone https://github.com/nylonW/swarm.git
cd swarm
npm run launch
```

**Try it without a coding account.** Open **City settings → Demo city**, enter **Swarm HQ**, and click **Milo** to review a proposed rollout. Choose **More examples** to draft a follow-up, or open **Team** to see who reports to Milo. The screenshots here use this simulated city.

Prefer to launch from a chat? [Copy the setup prompt](INSTALL.md#launch-swarm-from-a-repository).

## Inside an office

![Six desks across the leadership, engineering and product design departments. Quinn has a question.](docs/images/office.png)

- **Click a desk** to read the current task, inspect history and review file changes. A raised hand means a worker needs an answer.
- **Ask the manager** with `@manager` in the Team panel, or address a worker by handle. Review the recipient before sending.
- **Change direction** with a correction, a request for alternatives or an approval. **Fire & redirect** changes the character and sends feedback to the same conversation. The original history stays intact.
- **Pin the brief** in the project handbook. Swarm includes pinned direction with instructions. Agents can propose edits for your review.

When a short assignment ends, the next worker in the same role under the same manager can inherit the desk. Swarm shows the handoff and keeps the conversations separate. Characters wear provider-specific outfits, and the office grows new floors as the team expands.

## From one checkpoint to the whole city

| Review a checkpoint | Run a meeting |
| :---: | :---: |
| <img src="docs/images/review.png" width="410" alt="Milo's checkpoint with actions for approval, revision and feedback"> | <img src="docs/images/headquarters.png" width="410" alt="Headquarters showing six projects, fourteen active workers and the meeting control"> |
| Read the evidence, ask for a different approach or accept the result. | Select managers, send an agenda and compare their replies in meeting notes. |

The **Inbox** gathers checkpoints, questions, blockers and handbook proposals. Press <kbd>⌘</kbd> / <kbd>Ctrl</kbd> + <kbd>K</kbd> to find a project or worker.

## Connect your tools

| Tool | How it works |
| --- | --- |
| T3 Code | Local projects and threads appear automatically. Keep T3 running to send feedback. Provider-managed children route through their manager. |
| Codex and Claude Code | Enable standalone imports in **City settings**. Swarm groups local logs by folder and can resume eligible idle sessions through the corresponding CLI. |
| Project MCP tools | Connected agents can read the brief, report progress, submit evidence and request decisions. [Agent instructions](skills/swarm/SKILL.md) |
| Claude Desktop and ChatGPT | A read-only office card shows one project's team, reports and handbook. Claude Desktop uses a local extension. ChatGPT requires a workspace connection. [Setup guide](INSTALL.md#connect-a-project-to-an-assistant) |

Swarm leaves task creation, staffing and permission approvals in the coding tools. Worker animations reflect the most recently recorded state. They can lag behind a running session.

### More parallel workers in standalone Codex

Enable **City settings → Standalone sessions → Codex** to see local Codex sessions in Swarm. To allow up to 10 concurrent subagents per Codex session, open `~/.codex/config.toml` and add this at the end of the file:

```toml
[agents]
max_concurrent_threads_per_session = 10
```

If `[agents]` already exists, set the value in that section instead of adding a second table. Replace the legacy `max_threads` setting if present. Start a new Codex session and explicitly ask it to delegate independent tasks in parallel. This is a ceiling, excluding the main agent. Codex decides how many workers to use. See [Codex subagent settings](https://developers.openai.com/codex/subagents/).

## Local data and privacy

Swarm is a single-user app. The local dashboard can read project information and send commands to your agents. **Keep the dashboard on loopback.** Other processes on your machine can access it. Use the separate read-only connector for a chat integration.

Handbooks, reports, decisions, meeting notes and preferences live in the ignored `.swarm/` directory by default. Keep secrets out of shared pages. Messages and pinned context sent to a provider follow that provider's data policies.

[Configuration and limits](docs/guide.md#local-integration) · [Tests and screenshots](CONTRIBUTING.md#check-a-change) · [Security notes](SECURITY.md)
