# Contributing to Design Studio

You can [open an issue](https://github.com/ZenithResearch/design-studio/issues) to report a bug, propose an improvement or ask about the workspace format. For a bug, include the steps to reproduce it, your Node and browser versions, the expected result and what you saw. Use a small synthetic workspace if one helps reproduce the problem.

## Working on a change

Fork the repository, create a branch and run `npm start` to try the Fieldnotes example. The CLI and viewer use Node.js 20+ and browser APIs. Start with the part your change affects.

| Location | Responsibility |
| --- | --- |
| `studio.mjs`, `lib/workspace.mjs` | CLI, loopback server, workspace files and review persistence |
| `ui/` | Canvas, inspector and shared v1 format validation |
| `examples/fieldnotes/` | Fictional app, design proposals, captures and evidence |
| `.agents/skills/design-studio/` | Operator instructions shared with agent hosts |
| `tests/` | Node checks and the browser review flow |

Run `npm test` and `node studio.mjs check examples/fieldnotes`. For UI or persistence changes, follow the [browser setup](README.md#browser-check) and run `npm run test:browser`. Include a focused regression check when you fix a bug. When changing the format, explain how an existing workspace and its review load after the change.

The browser test makes a temporary copy of Fieldnotes. If you edit the fixture itself, regenerate its five visuals and the behavior record with `node examples/fieldnotes/capture.cjs` after setting up the browser. Inspect those files before including them in your change. Keep personal workspaces in `workspaces/` or outside the checkout.

## Sending a pull request

Open a pull request against `main`. Explain the user-visible change, link a related issue if there is one, and list the checks you ran. For a visual change, a screenshot from the synthetic example helps reviewers see the difference. Use examples and images you have the rights to contribute under the [project license](LICENSE).
