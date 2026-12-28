# ADR 006 — AI agent access over MCP

- Status: accepted
- Date: 2026-12-28

## Context

The host prepares meetups with an AI agent (OpenClaw): the event, its handout, a board post, and a chat reminder. Copying each piece into SpeakGround by hand is slow. The host also wants the option to write study packs and daily practice sets with that agent instead of SpeakGround's own model.

## Decision

SpeakGround serves one MCP endpoint at `/api/mcp` using stateless Streamable HTTP (`@modelcontextprotocol/server`).

- **Bearer tokens.** Only a host (`agent.manage`) can create a token, in Host tools under AI connections. The full token is shown once and only its SHA-256 hash is stored. Tokens expire and can be revoked; revoked tokens can then be deleted together with their action history. Every call checks that the token's owner is still an active host of that group. OAuth is left out because OpenClaw can send a fixed `Authorization` header.
- **Two scopes.** A `host` token covers events, handouts, board posts, group and event chat, and meetup study packs. A `practice` token covers daily practice sets only. The endpoint lists only the tools for the token's scope and checks the scope again on each call.
- **Immediate publishing.** Content sent over MCP is published right away under the host's name. There is no draft step.
- **Limits.** Each token has a per-minute and per-day call limit, and request bodies are capped. Every write is logged in `agent_actions`. An optional `requestId` makes a repeated write return the first result.
- **PDF files and photos.** Host tools upload and replace meetup PDFs and album photos. Because MCP clients differ in how they handle files, the tools return a signed, single-use upload link valid for 15 minutes. An agent can send the raw bytes to it, or the host can open a browser page for the same upload. The link stops working when its host token is revoked. Small files can be sent as base64. Photos are resized on the server with metadata removed.
- **Imported study content.** Study packs and daily practice sets must pass the same Zod schemas and eval checks as generated content. They are stored with `prompt_id` `mcp-import@1`. A study pack that members have already practiced cannot be replaced.
- **Daily practice.** An agent can save sets for today through seven days ahead in Korea time. Future sets can be replaced. Today's set can only be added when missing. `daily_sets` is shared by the whole site, so only the `main` group's host can use practice tools.
- **SpeakGround still generates.** The web app generates a missing daily set when a learner opens practice. The nightly worker, when `DRY_RUN=false`, fills only today's missing levels. Both use `generatePracticeSet` in `packages/evals`.
- **Left out.** Deleting or cancelling events, managing members or roles, private chats, and member names or personal details.

## Consequences

- A leaked token can publish as the host until it is revoked. Keep tokens in the agent's private environment and revoke unused ones.
- Migration `0026_agent_access` must be applied before this code is deployed.
- The worker stays a dry run until `DATABASE_URL`, `GROQ_API_KEY`, and `DRY_RUN=false` are set on it.
- Setup for OpenClaw is in `docs/openclaw-mcp.md`.
