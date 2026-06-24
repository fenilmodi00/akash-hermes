# Decisions — hermes-akash-deployment

## Architecture
- SDL v2.0 format for Akash deployment.
- Two services in SDL: agent and workspace (mirroring docker-compose service names).
- Agent image: nousresearch/hermes-agent:v0.4 (pinned version for MVP).
- Workspace image: ghcr.io/outsourc-e/hermes-workspace:${WORKSPACE_SHA}.
- Persistent storage: ONE volume agent-data (10Gi, class: beta3, persistent: true).
  - Mounted at /opt/data in agent (RW).
  - Mounted at /home/workspace/.hermes in workspace (RO).
- Placement requirement: feat-persistent-storage: true.
- Pricing: agent 250 uact/block, workspace 200 uact/block.
- Ingress: global: true on workspace :3000 ONLY (Akash default ingress).

## Scope Boundaries
- Do NOT touch: Conductor, dev swarm, workspace-daemon, OAuth, MCP, plugins-browser, profiles-browser, sessions, memory, skills, jobs, dashboard code under src/server/.
- Do NOT touch: screens under src/screens/ except playground, agora, vt-capital (which are deleted).
- Do NOT touch: routes except playground, world, hermes-world, agora, vt-capital, echo-studio (which are deleted).

## Todo 2 — SDL + README + Banner + CHANGELOG + Migration

### Implementation
- `deploy/akash/SDL.yaml`: SDL v2.0 with 2 services (agent, workspace) + 1 named persistent volume (agent-data, 10Gi, class beta3). agent mounts `/opt/data` RW, workspace mounts `/home/workspace/.hermes` RO. global:true appears exactly once on workspace :3000 (as: 80). agent :8642 and :9119 exposed to `service: workspace` only. placement: feat-persistent-storage=true + signedBy.anyOf + agent 250 uakt / workspace 200 uakt. Header comment documents cost estimate, required env vars, and MVP limitations.
- `deploy/akash/README.md`: 7 sections (Prereqs, One-time setup, Deploy, Access, Limitations, Cost estimate, Next steps). Notes the $10-15/mo target is a planning lower bound, not a guarantee (current sizing @ typical AKT prices is closer to $60-150/mo). Realistic pricing breakdown in the doc.
- `docker-compose.yml` line 1: legacy banner comment added before the existing header.
- `CHANGELOG.md`: v3.0.0 (MVP) section prepended above [Unreleased]. Sections: Removed (Electron, macOS, HermesWorld, 3D libs, PTY, joyride, dev configs, stealth), Added (SDL, README, banner, Migration section), Notes (no backups, no custom domain, no uploads volume).
- Root `README.md`: `## Migration to v3 (Akash MVP)` section inserted between the Docker Quickstart (ending with the Pre-Built Image PaaS subsection) and the PWA install section. Lists migration steps, what changed, what is deferred to v2.

### Validation
- `python -c "import yaml; yaml.safe_load(open('deploy/akash/SDL.yaml'))"` — exits 0.
- Custom 61-check structural validator — all PASS (covers version, services, env vars, expose routing, storage mount paths, persistent attributes, placement, pricing, deployment, single global:true).
- `global:true` literal count via regex: exactly 1.
- docker-compose line 1 contains both "Legacy" and "Akash" — PASS.
- CHANGELOG.md contains `## v3.0.0 (MVP)` heading — PASS.
- README.md contains `## Migration to v3 (Akash MVP)` heading — PASS.

### Decisions taken during Todo 2
- CHANGELOG entry uses `## v3.0.0 (MVP)` (no link-style `[3.0.0]`) because there is no prior v3 release to compare against — keeps the entry readable as a standalone section.
- README Migration section placed AFTER the Docker Quickstart/PaaS subsection (before PWA install) — operators reading about Docker still see the Akash migration pointer before they bounce to install-as-app content.
- Cost-estimate language in deploy/akash/README.md is explicit that $10-15/mo is a planning floor, not a guarantee — the SDL's MVP sizing at typical AKT prices is materially higher. Avoids the trap of repeating an under-engineered number without caveats.
- agent and workspace both declare `agent-data` in `profiles.compute.<svc>.resources.storage` with identical size + class + persistent attrs. Akash shares the underlying volume by name; the per-service mount in `params.storage` only differs by path + readOnly flag.
- Workspace image uses `${WORKSPACE_SHA}` placeholder instead of a literal tag — matches the docker-compose pattern where the operator chooses the tag, and lets deploy scripts `envsubst` or pass `--from-file`.
