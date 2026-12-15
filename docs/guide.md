# Working in Swarm

[Overview](../README.md) · [Installation](../INSTALL.md)

## Navigate

- Scroll through the city or use **Projects** to find any local T3 project by name or disk path. Each current entry has a building, including the T3 scratch workspace and projects with no open threads. Archived and deleted entries stay out of the city.
- Click a building to enter. The office fits two or four desks per room. Stairs appear only when several floors are needed. Click a stair arrow to move between adjacent floors.
- **Settled** shows past threads as read-only desks. Offices with only past work open in this view. **Past work** in the top bar searches settled threads across the city.
- **Agents**, **Checkpoints**, **Questions** and **Inbox** bring together work across projects. Ctrl/Cmd K searches the current city. Settings includes the outfit key and a demo city with simulated responses. Reloading returns to your live projects.

## Lead the team

- **HQ** shows working agents, open questions, blockers, reports, threads quiet for more than an hour, recent results and context token counts where available. Use **Call HQ meeting** for project managers or **Team → Call meeting** for a department. Each selected conversation gets your agenda and its own project brief. Compare replies in meeting notes. A follow-up draft can include those replies for you to edit before choosing recipients.
- **Team** resolves `@manager` to a recorded active lead. You can also use a unique name or a displayed handle. Review the actual conversation before sending. Swarm picks the active root manager with the most recent activity when several qualify. It does not create a manager when no delegation exists. Department and job labels are inferred from task and title.
- **Handbook** stores nested Markdown pages, revisions, reusable templates, search and approved agent contributions. Pin direction to attach up to 4,000 characters to Swarm instructions. Answers to pending questions go through unchanged. Agents starting directly in another app need the reporting instructions or a request to read the brief. Pages move between projects only through explicit copies.
- An open session retains its own identity. When a delegate finishes, the next matching role under the same manager can reuse its character and desk identity. Concurrent assignments stay separate. The new session sees a short prior task, result and decision in Swarm's briefing. It never inherits the old conversation automatically. Archived workers and provider-managed children remain read-only.
- **City settings** can import local Codex and Claude Code session logs by folder. Active standalone sessions are read-only. Eligible idle sessions resume via their local CLI. Sessions owned by T3 are excluded where identifiable. Logs cannot guarantee live status or expose remote-only work.
- Codex imports include plain `.jsonl` sessions and compressed `.jsonl.zst` history. Compressed files are indexed in the background. Reopen a compressed session in Codex to resume work. If both files exist, Swarm uses the live log.

## Direct work

- Select a worker to read current updates, plans when available, history and file checkpoints. Each thread gets a stable character with provider-specific colors.
- **Steer** sends your instructions. **Yell** sends an urgent correction and asks for evidence at the next checkpoint. **Fire & redirect** changes the worker's appearance and sends a new direction to the same T3 thread, preserving its history. A busy agent receives feedback on its next turn.
- **Answer** responds to a pending question. Handle permission approvals in T3 Code. A completed agent turn can also flag a question or review by starting a line with `[QUESTION]` or `[CHECKPOINT]`. These are conventions the agent must follow. **Approve & continue** sends the next turn. **Accept as final** clears the local review.
- Marketing threads are grouped by their T3 title, including Marketing, TikTok, Instagram, Reels, Slideshow and Social Media. Open **Marketing** inside the project to find them. A marketing agent can return a fenced JSON array containing three posts with five short strings in `slides` and a `caption` each. The profile previews the latest complete set and exports a ZIP of vertical PNGs and a caption with an optional silent H.264 MP4. Video uses Canvas, WebCodecs and Mediabunny and needs a browser with H.264 encoding support. Uploads are manual.

## Local integration

The agent panel uses Vercel AI SDK UI with a custom local transport. A send receipt means T3 accepted the message. The reply appears when T3 updates the conversation. The interface uses a Radix dialog for focus and keyboard navigation. The game icons and frames are drawn in SVG and CSS.

Swarm reads the local T3 v2 SQLite projections read-only every 4.5 seconds. The adapter targets the schema observed in T3 0.1.16. Schema changes can break discovery. Swarm sends feedback using the T3 CLI over stdin. The running T3 server is needed for live commands. A profile loads up to 80 messages and 30 file snapshots and links to the full conversation.

| Setting | Purpose |
| --- | --- |
| `PORT` | Loopback port, default 5173 |
| `T3CODE_HOME` | T3 base directory, default `~/.t3` |
| `T3_BIN` | Override the discovered T3 executable |
| `SWARM_DATA` | Local metadata, default `.swarm` in the project root |
| `CODEX_HOME`, `CLAUDE_CONFIG_DIR` | Optional standalone session directories |
| `SWARM_CODEX_BIN`, `SWARM_CLAUDE_BIN` | Override the local CLI executables |
| `SWARM_PROJECT`, `SWARM_AGENT` | Project and optional worker identity for MCP |
| `SWARM_PORT`, `SWARM_CONNECTOR_PORT` | City target for the bridge and separate read-only HTTP port |
| `CHROMIUM` | Test browser executable, default `/usr/bin/chromium` |

The ignored data directory stores project order, connection preferences, avatar changes, local meeting notes, feedback, demo state and a SQLite handbook with reports and decisions. The dashboard trusts processes running on your machine. Use one server per data directory and avoid storing secrets. Treat it as private. With the server running, `npm run swarm -- list` shows local project paths and open desk counts.
