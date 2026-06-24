# Learnings — hermes-akash-deployment

## Project Context
- Hermes Workspace is a Vite + React (TanStack Router/Start) app with a Node.js server entry.
- Docker Compose runs two services: hermes-agent (gateway :8642 + dashboard :9119) and hermes-workspace (UI :3000).
- Shared volume hermes-agent-data mounted at /opt/data (agent, RW) and /home/workspace/.hermes (workspace).
- Package manager: pnpm. Node 22+.
- Build: pnpm build (vite build). Test: pnpm test (vitest run). Lint: pnpm lint (eslint).

## Plan Decisions (from plan TL;DR)
- ONE persistent volume (agent-data 10Gi beta3) shared between agent (RW) and workspace (RO).
- NO backup sidecar. NO custom domain. NO Cloudflare Tunnel. NO AkashML/Nebius presets.
- NO build flags. NO direct API routing. NO container-safe API stubs.
- Cuts: Electron, macOS, 3D libs, HermesWorld, community screens, PTY, dev-only configs.
- Resource sizing: agent 1 vCPU / 2Gi RAM; workspace 1 vCPU / 2Gi RAM; 10Gi persistent.
- Docker Compose preserved as legacy with banner comment.

## Conventions
- Commit format: <type>(<scope>): <summary>
- Feature branch: feat/akash-deployment
- Evidence path: .omo/evidence/task-<N>-hermes-akash-deployment.<ext>
