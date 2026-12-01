# Readable Gameplay UI Plan

> Execute inline using TDD and executing-plans, with one fresh-context review. Source Dokkapon has no Git metadata. User approved the UI direction and authorized implementation.

**Goal** Make gameplay readable and give the board more usable space.

**Architecture** Browser-safe markup helpers reuse shared quotes and encounter data. Main owns expansion/inspection/dialog state. BoardScene owns hit testing and viewport fitting. CSS is scoped to gameplay and its dialogs.

**Spec** docs/superpowers/specs/2026-12-01-readable-game-ui-design.md

## Review focus

- Inspecting a tile never moves or spends resources.
- Selecting from inspection always stops at confirmation, even when previously selected.
- PvP participants can act after expansion or inspection.
- Item and player dialogs refresh from authoritative own-player state.
- Resizing and full-map mode fit the actual local world viewport and keep return/timer controls available.

## Tasks

- [x] Add failing summary, inspection, bag and viewport tests. Implement reusable client readability helpers.
- [x] Integrate map expansion, player/bag/tile dialogs, concise move summaries and snapshot refresh/close behavior.
- [x] Enable tile inspection, compact labels and HUD-aware label placement. Fit the board to normal and expanded viewports.
- [x] Apply larger typography, action/roster layouts and readable dialog styles. Verify desktop/mobile/landscape interactions through Chrome, correcting observed regressions.
- [x] Run final independent review, full tests and build. Restart the preview and record decisions/results here.

## Results

- Added grouped encounter/reward/risk facts and informational tile inspection using shared encounter and service quotes.
- Selected a dedicated expanded-map mode with a persistent turn timer and return control. Opening inspection preserves an existing route. Choosing a different destination resets its route and stops at confirmation.
- Enlarged gameplay typography and action targets. Mobile exposes the own-player summary and opens full player details through a roster dialog. Items have a readable bag dialog.
- Added model/tile inspection and a keyboard-accessible index of every tile in the map guide. Labels reserve visible controls and summarize owner/level.
- Corrected camera framing to local coordinates and dedicated desktop/landscape board viewports. Expanded fitting can enlarge the board while respecting horizontal and vertical bounds.
- Independent review identified landscape framing and an untracked help modal during incoming combat. Both were corrected and verified through browser interaction.
- Final automated suite passed 144/144. TypeScript and production build passed. Vite retains its large-bundle advisory.
- Chrome passed 1440×900, 390×844, 390×667 and 844×390. Verified expansion/return, inspection, bag use, stale item availability, player lists up to six players, selected alternate route confirmation, and incoming PvP while help and expanded mode were open.
- Existing nine regional map flows passed. Real two-player create/join/start, private quest projection, two-minute timer and roll/move passed. Homepage start-button fit passed all four viewports.
- Preview restarted at http://127.0.0.1:2594/ with the current client build.

## Follow-up UI overflow repair

- Reproduced shop clipping in Chrome. The catalog's fixed 240px flex container shrank multi-line purchase buttons, and nested scroll containers compounded the clipping.
- Consolidated gameplay layouts into a dock with one scrollable content area and an anchored command footer. Product cards now size to their descriptions and keep prices separate. The shop exit action is always available in the footer.
- Added a compact secondary-control menu with stable snapshot focus, modal content scrolling with a fixed close footer, result-panel viewport containment and dedicated short-portrait layouts.
- Verified 290 screen/state combinations across ten viewports from 320×568 to 1920×1080. No overflow, clipped control text, unreachable buttons or nested scroll containers remained in the audit.
- Real purchase/exit interactions passed six viewport sizes, including shop scroll retention, live money updates, menu focus retention, modal close visibility and wheel footer placement. Long-name and high-balance six-player dialogs passed four viewports.
- Final tests passed 155/155. TypeScript and production build passed. Homepage fit and real two-player entry/roll/move passed.
