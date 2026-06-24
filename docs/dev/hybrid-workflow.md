# Hybrid Development Workflow: Docker Agent + Local Frontend

> Status: Recommended for day-to-day frontend iteration on Windows.
> Last verified: 2026-06-24 (commit f6255a6f on feat/akash-deployment).

## Why this works

Docker Desktop on Windows uses a WSL2 backend that maps published container
ports to the host's loopback interface. So when `docker-compose.yml` publishes
`127.0.0.1:8642:8642` for the hermes-agent service, your local `pnpm dev`
process on Windows can reach the agent exactly as if it were running natively.
The WSL2 NAT layer forwards `127.0.0.1:8642` on the Windows host to the
container's gateway. Same for `:9119` (dashboard).

This is the same path the README's "Already running `hermes-agent`?" section
documents; the only difference is *where* the agent process runs.

## Quick start (3 steps)

### Step 1. Start the agent in Docker

    docker compose up -d hermes-agent
    # Verify the gateway is healthy:
    curl -fsS http://127.0.0.1:8642/health
    # Expected: {"status":"ok","platform":"hermes-agent",...} (HTTP 200)

### Step 2. Configure the workspace `.env`

Add these to your local `.env` (do **not** commit; `.env` is gitignored).
Set **both** naming variants. Vite reads `CLAUDE_*`, docker-compose uses `HERMES_*`:

    HERMES_API_URL=http://127.0.0.1:8642
    CLAUDE_API_URL=http://127.0.0.1:8642
    HERMES_DASHBOARD_URL=http://127.0.0.1:9119
    CLAUDE_DASHBOARD_URL=http://127.0.0.1:9119

    # Only if your gateway was started with API_SERVER_KEY set:
    # HERMES_API_TOKEN=<same-secret>
    # CLAUDE_API_TOKEN=<same-secret>

### Step 3. Start the frontend

    pnpm dev    # http://localhost:3000

Open http://localhost:3000. The connection probe should report the agent is
reachable and you're in enhanced mode (if dashboard is also up).

## Why this order matters (Docker first, then `pnpm dev`)

`vite.config.ts:78-130` includes an auto-start path that spawns
`hermes gateway run` if it can't reach a gateway on `127.0.0.1:8642`. If the
Docker agent is already up when `pnpm dev` starts, Vite detects the running
gateway via `isClaudeAgentHealthy()` (line 125) and **skips the auto-spawn**.
If Vite starts first (no Docker agent yet), it spawns its own gateway on
:8642, and a subsequent `docker compose up` will then fail to bind the
host port because it's already in use.

**Rule of thumb:** always start Docker before `pnpm dev`.

## Troubleshooting matrix

| Symptom | Likely cause | Fix |
|---|---|---|
| Port 8642 already in use when `docker compose up` runs | Vite's auto-spawn fired and started its own gateway | Stop `pnpm dev`, then `docker compose up -d hermes-agent`. Or set `HERMES_WORKSPACE_AUTO_START_AGENT=false` in `.env` to disable Vite's auto-spawn entirely. |
| Workspace shows "portable mode" / dashboard APIs missing | Dashboard on :9119 not reachable | Verify with `curl -fsS http://127.0.0.1:9119/api/status` returns JSON. If not, restart the agent: `docker compose restart hermes-agent`. |
| `Unauthorized` / 401 on every chat/API call | `API_SERVER_KEY` mismatch | The agent and workspace must use the same value. Add `HERMES_API_TOKEN=<same>` to `.env`. |
| CORS errors in browser DevTools on direct API calls | Agent's CORS middleware doesn't allow the dev origin | Prefer Vite proxy paths (`/api/claude-proxy`, `/ws-claude`, `/claude-ui`) over direct `fetch("http://127.0.0.1:8642/...")`. For new direct-call code paths, request `allow_origins` to include `http://localhost:3000`. |
| Vite log says "Starting gateway run" on startup | Auto-spawn fired (Docker not up first) | Restart: stop Vite, start Docker (`docker compose up -d hermes-agent`), wait for `curl http://127.0.0.1:8642/health` to return 200, then `pnpm dev`. The log should say "Already running, reusing existing process" instead. |
| Provider key changes don't take effect | `pnpm dev` doesn't reload `.env`; agent container needs restart | Edit `.env`, then `docker compose restart hermes-agent`, then restart `pnpm dev`. |

## Escape hatch: disable Vite's auto-spawn

If you want to guarantee Vite never spawns its own gateway (e.g., your
docker-compose is the single source of truth):

    HERMES_WORKSPACE_AUTO_START_AGENT=false

Add to `.env`. Vite will only connect to an already-running gateway and will
fail loudly if none is reachable. Use this when port collisions are recurring.

## WSL2-native alternative (for agent code iteration)

If you also need to iterate on the **agent's Python code** (not just the
frontend), running `hermes gateway run` natively inside WSL2 is faster than
Docker: no container rebuild when a Python dependency changes. WSL2 *is*
Linux, so the agent runs natively, and its localhost is auto-forwarded to
the Windows host loopback. Replace Step 1 above with:

    wsl -- bash -c "hermes gateway run"

Then keep Steps 2-3 unchanged. The downside: no isolation, no `docker compose
down -v` reset, and you lose the persistent volume guarantee.

## Verifying the full setup

    curl -fsS http://127.0.0.1:8642/health                 # agent gateway OK
    curl -fsS http://127.0.0.1:9119/api/status             # dashboard OK
    curl -fsS http://127.0.0.1:3000/api/sessions           # workspace serving
    docker compose ps hermes-agent                        # state = running/healthy

All four must return success (HTTP 200 / exit 0) before opening the browser.

## Related

- `docker-compose.yml`: agent service definition (port 8642 published to host loopback)
- `vite.config.ts` lines 78-130: auto-spawn logic
- `AGENTS.md`: Windows-specific networking notes
- README section "Already running hermes-agent?": the original upstream recipe this is based on
