---
name: design-studio
description: Create, populate, open, and review project-owned screen workspaces in Design Studio. Use for arranging app screens, comparing proposals with implementation captures, and retaining review notes and evidence.
---

# Design Studio

Find the Studio checkout from this skill’s real path (`.agents/skills/design-studio` inside the repo). Run its `studio.mjs` using Node 20 or newer. Use an absolute project workspace path when the chat is working in another repository.

- To start a board, run `node studio.mjs new DIR "Project title"` from the Studio checkout. Choose a new directory in the consuming project. To update a board, open its existing `workspace.json` and keep its workspace and screen IDs stable. The shared UI lives in Studio.
- Populate named groups and screens in reading order. Use the [format and example](../../../README.md#workspace-format) for the exact fields. Put project-owned previews in `assets/` and written checks in `evidence/`. Record the intended interaction, the origin of each visual, and what was actually exercised. A proposal, a capture, and a behavior check can each exist independently.
- Run `node studio.mjs check DIR`, then `node studio.mjs serve DIR 0`. Give the reviewer the printed loopback URL. They can switch flows, compare the two visuals, drag screens and leave notes. Save review writes `review.json` to the mounted workspace. Export and import carry edits between copies of that same workspace.
- When reporting a review, name the screen and distinguish observed visual differences, tested behavior, and open questions. Preserve review entries for earlier screen IDs when updating the manifest.
