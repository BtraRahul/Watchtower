# Watchtower — Agent instructions

Read README.md and PROJECT_PROGRESS.md before making changes. Inspect the actual local repository and dataset; do not assume earlier ChatGPT-generated files exist locally.

- When the user gives a step-by-step prompt, treat its numbered rules and acceptance criteria as the checklist. Complete every authorized item without stopping for routine approval. In the final response, mark each rule and acceptance item done, pending, or blocked; explain any incomplete item. Do not substitute broad project milestones for the user's checklist.
- Maintain PROJECT_PROGRESS.md as a chronological record of the exact prompt checklist, completed steps, changed files, verification actually run and its result, and remaining work. Update it after every step-by-step prompt. Keep the final checklist consistent with that file.
- Implement only the requested stage. Explain the plan and acceptance criteria before changes. Pause only when required information or authorization is missing.
- Use one root package.json, npm, strict TypeScript, React/Vite/Tailwind, Express/tsx, Zod, Recharts and Vitest. ShadCN is approved for the UI. No database, Docker or workspaces.
- Keep code simple, readable and testable. Separate data processing and analytics from HTTP handlers and UI.
- Never modify data/service-usage.json. Preserve raw values; document exclusions, duplicates and ambiguous records. Never invent missing data.
- Validate API inputs. Use correct metric definitions and explicit loading, empty and error states.
- Never commit secrets or employer code. Keep package-lock.json tracked. Do not push or create a remote without approval.
- Run relevant tests, type checks and startup verification. Report actual command output, failures, assumptions and remaining work. Never claim unrun checks passed.
- Keep README accurate. The reviewer must be able to run npm install && npm start from a fresh clone.
- The candidate must understand and be able to explain all submitted code. Prefer small incremental changes over a large opaque implementation.
