# Design Studio

Design Studio is a local canvas for reviewing application screens. Arrange a flow, compare a design proposal with a capture of the running app, and read the check that verified its behavior. Each project keeps its own workspace directory with its screens, assets, notes and layout. This repository maintains the viewer and the shared operator skill.

![Fieldnotes Library in Design Studio, with two screen proposals on the canvas and the Library shelf inspector open](docs/fieldnotes-studio.png)

## Run the demo

With Git, Node.js 20 or newer, and npm installed, clone the repository and start the example.

```sh
git clone https://github.com/ZenithResearch/design-studio.git
cd design-studio
npm start
```

Open the loopback URL printed in the terminal. Studio picks an available port. No install or build step is required. To choose a specific port, supply it as the last argument to `node studio.mjs serve examples/fieldnotes PORT`.

The synthetic **Fieldnotes Library** example has two flows and three screens. Select **Volume detail → Compare visuals** to see the proposed full-width save button alongside the fixture’s captured button. Follow the evidence link to see what happened when the button was pressed. The Reading list screen in the Personal library flow has only a proposal.

## Review a workspace

- Select a flow, click a screen, and use the inspector to see its intended function, visual sources and verification record. The inspector’s screen menu also centers a screen.
- Drag the background to pan and a screen to reposition it. Scroll to pan, pinch on a trackpad or use the +/− buttons to zoom. **Fit** frames the flow. Arrow keys pan a focused canvas or move a focused screen by eight canvas units.
- Edit a note and choose **Save review**. Notes and positions are written together to the mounted workspace’s `review.json`. Reloading or restarting the local server reads that file. Edits in the bundled demo save into the example folder.
- **••• → Export review JSON** downloads the current review, including unsaved edits. **Import review JSON** previews a replacement in memory. Choose **Save review** to apply it. Imports check the workspace ID and version. To move a whole board, copy its directory, including assets and evidence.
- A save checks the last-read disk revision. If another reviewer saved first, export your edits, reload the current review, and reconcile the entries you want to keep. After an interrupted save, a stale `.studio-review.lock` can be removed once all Studio servers using that workspace have stopped.

## Create or open a project board

Run the CLI from the Studio checkout. This example creates a board under the Git-ignored `workspaces/` directory. You can also pass a path in your own project.

```sh
mkdir -p workspaces
node studio.mjs new workspaces/my-project "My project"
node studio.mjs check workspaces/my-project
node studio.mjs serve workspaces/my-project 0
```

Add screens and assets to the new workspace, then reload the viewer. `check` validates the manifest, referenced files and any saved review. `new` refuses an existing directory. The server binds to IPv4 loopback and mounts one workspace at a time.

## Workspace format

[Complete example manifest](examples/fieldnotes/workspace.json) · [Shared validator](ui/format.mjs)

```json
{
  "version": 1,
  "id": "sample-project",
  "title": "Sample project",
  "groups": [{"id": "browse", "title": "Browse"}],
  "screens": [{
    "id": "library-shelf",
    "group": "browse",
    "title": "Library shelf",
    "intent": "Open a volume from the catalog.",
    "proposal": {"file": "assets/shelf.png", "source": "Catalog proposal, revision 2"},
    "evidence": []
  }]
}
```

Use stable lowercase IDs containing letters, digits and hyphens, starting with a letter or digit. Group and screen array order sets navigation order and initial layout. Keep the workspace ID across copies that exchange reviews. Use a fresh ID for an independent board.

| Field | Meaning |
| --- | --- |
| `intent` | Intended function of a screen. |
| `proposal` | Optional proposed design with a relative image path and source. |
| `capture` | Optional image of a running implementation. Record its build or fixture, state, and viewport in `source`. |
| `evidence` | Array of observed checks. Each has a `summary` and a relative `file` pointing to a written record. An empty array displays “No checks recorded.” |

Images live under `assets/` as PNG, JPEG or WebP. Evidence lives under `evidence/` as UTF-8 TXT or Markdown, presented as plain text. Use path segments made of letters, digits, dots, hyphens and underscores, starting with a letter, digit, hyphen or underscore. Both visual roles can be omitted while collecting evidence.

`review.json` is optional. An entry records one screen’s integer canvas coordinates and free-text note. Missing entries use the group’s initial layout and an empty note. Entries for retired screens survive a save and export.

```json
{
  "version": 1,
  "workspaceId": "sample-project",
  "entries": [{"screenId": "library-shelf", "x": 24, "y": -16, "note": "Compare the catalog heading."}]
}
```

## Use the skill

[Shared operator instructions](.agents/skills/design-studio/SKILL.md). For a chat in another checkout, give it the path to this file and the target project workspace. It can run the Studio CLI against that directory. A prompt such as “Open this workspace, compare the catalog screen with its capture, and report the evidence for opening a volume” uses the same workflow across hosts.

| Host | Discovery and explicit invocation | Local verification |
| --- | --- | --- |
| Codex CLI | Start in this checkout. Mention `$design-studio` or select it from `/skills`. | Installed CLI 0.171.0-alpha.13.2 returned the canonical file as enabled with repository scope via app-server `skills/list`. |
| Claude Code | Start in this checkout and use `/design-studio`. The relative link under `.claude/skills/` points to the canonical directory. Preserve directory symlinks when copying the repo. | Installed 2.1.217 returned `design-studio` with its project description in the local SDK initialization command inventory. |
| Hermes Agent | In a version supporting project skills, trust this checkout with `hermes skills trust` if you choose to enable discovery. Use `/design-studio`. On older installations, point `skills.external_dirs` in the selected profile at the absolute path to this checkout’s `.agents/skills` directory. | Installed source 7e8f50a14 discovered the external directory using a disposable profile. `skill_view` loaded the body and `build_skill_invocation_message` expanded the slash command. This version emitted an external-directory warning and completed the load. Project-trust discovery was checked against the current documentation only. |

The checks above stopped at discovery or command expansion. Model-driven task execution and automatic selection remain untested on all three hosts. Setup is repo-local by default. The optional Hermes trust command affects the chosen user profile.

See the official discovery guides from [OpenAI skills](https://learn.chatgpt.com/docs/build-skills), [Claude Code skills](https://code.claude.com/docs/en/skills), [Hermes skills](https://hermes-agent.nousresearch.com/docs/user-guide/features/skills).

## Development

Run these checks from the repository root.

```sh
npm test
node studio.mjs check examples/fieldnotes
```

The Node suite covers workspace creation, format validation, file containment, saved notes and positions, stale writes and loopback requests.

### Browser check

Install the locked development dependencies and Playwright’s Chromium headless shell, then run the end-to-end test.

```sh
npm ci
npx playwright install --only-shell chromium
npm run test:browser
```

On Linux systems missing browser libraries, use `npx playwright install --with-deps --only-shell chromium` for the browser setup step. To use an existing compatible Chrome or Chromium, set `CHROMIUM_PATH` to its executable in your environment. The test works on a temporary copy of the example and exercises inspection, comparison, pan, zoom, dragging, disk persistence, portable import/export and the missing-capture state. [Playwright browser setup](https://playwright.dev/docs/browsers)

## Current limits

Studio serves one workspace per loopback server. Reviewers working from different copies exchange review files and reconcile concurrent changes manually. The canvas displays supplied images. Capture your own app using its existing tools and record the source and state in the manifest. The included [capture script](examples/fieldnotes/capture.cjs) exercises only the [Fieldnotes fixture](examples/fieldnotes/fixture.html).

## Contribute

Bug reports, improvements to the review UI, and examples that clarify the workspace format are welcome. The [contributor guide](CONTRIBUTING.md) maps the code, explains the checks, and describes what to include in an issue or pull request.

## License and provenance

Design Studio’s source, documentation, skill and repository-owned example assets are licensed under the GNU Affero General Public License, version 3 or any later version (`AGPL-3.0-or-later`). The complete terms are in [LICENSE](LICENSE). Your own workspace content retains its existing licensing.

The canvas interactions were informed by an earlier Gallery screen board. The Studio implementation and synthetic Fieldnotes fixture were written for this repository. The fixture draws its own screens and book covers. Its behavior record identifies the fixture revision, browser and observed actions. Playwright is an Apache-2.0 development dependency distributed separately through npm.
