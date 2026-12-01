# Readable gameplay and expanded map

## Intent

The user approved larger primary text at 16–18 px, secondary details at 14–16 px, concise destination summaries and less map-label clutter. They also authorized a larger map. Implement within the existing Three.js and DOM client in Dokkapon.

## Chosen approach

Combine a readable action dock with a map expansion toggle and on-demand information. A global font increase alone consumes the board area. A permanently full-screen board hides turn decisions. The combined approach keeps actions accessible and provides explicit space for map inspection.

## User-visible behavior

- Primary gameplay text is at least 16 px and secondary gameplay details at least 14 px. Money, HP, timers and prices have stronger contrast and larger numbers. Long player names wrap in full details.
- Desktop uses a right-side action dock and a larger unobstructed board area. Mobile has a compact own-player summary plus a button opening all contestants. The bag opens in a readable dialog, including item descriptions and existing valid actions.
- A map expansion button exposes a larger board with compact town labels. Player identity and ownership remain legible. A persistent return control and turn timer remain available. Turning the map expansion off restores actions. Entering an actionable combat, finishing the match or leaving closes expansion. A newly starting own turn also restores the action view.
- Compact town labels show name and a short owner/level line. Service details open by tapping the tile/model or an accessible button in the map guide. Labels avoid overlapping foreground HUD rectangles. Full tile inspection shows owner, level, enemy HP, reward, toll and town services without issuing an action. During the viewer's move, inspection can select a legal destination and return to its confirmation screen.
- Before moving, show three readable groups for the encounter, reward and risk. Selected route warnings and route choice retain their authoritative paths. Expanded details contain region and service descriptions. Repeated clicking and confirm buttons preserve the same selected path.
- All dialogs refresh from authoritative snapshots, preserve valid selection where practical and close on leave/finish. Combat participants see controls promptly even when inspecting a map or dialog. Opening the bag consumes no item. Existing item buttons still consume only through server actions.

## Technical boundaries

Client-only presentation changes. Preserve turn timing, RNG, economic prices, multiplayer choices, result API and backend state. Do not change the home screen design. Reuse current catalogs and quotes. Viewport fitting must account for the actual world element position, avoid horizontal clipping and allow a larger map when panels are collapsed. Desktop, mobile, landscape and reduced-motion paths stay usable.

## Verification

Add focused tests for summary accuracy, HTML escaping, safe inspection, inventory availability and camera fitting in normal/expanded viewports. Run real Chrome checks for readable computed font sizes, focus, tap targets, overflowing text, map expansion/return, tile inspection and legal move confirmation. Cover 1440×900, 390×844, 390×667 and 844×390 with two and six players. Exercise combat entry while expanded and incoming snapshots while dialogs are open. Run the full test suite and production build.
