# Project Guidelines (Forest Tycoon: 99 Nights)

## Tech & Asset Rules (STRICT)
- Stack: TypeScript + Vite + Phaser 3 (pixelArt: true, oundPixels: true).
- Asset packs in public/assets/ (Pixel Crawler, Sunnyside, Pixel Art Top Down, PostApocalypse) are cleaned and ready.
- **TOKEN-SAVING RULE:** NEVER run recursive directory listings (ind / ls -R) across all files in public/assets/. Inspect ONLY specific sprite sheets (*-Sheet.png, Tileset*.png, Floors_Tiles.png, Trees/) needed for your manifest, and NEVER re-scan or rebuild full atlases unless explicitly asked.

## Communication & Output Rules
- Keep code modular; read only specific files relevant to the task.
- Do NOT paste code blocks or write long explanations in chat.
- Always reply in Russian with a concise bulleted list (max 7 short lines).

## Delivery
- After verifying each requested game update, commit the relevant files and push to origin/main. Preserve remote changes and never force-push. Verify the remote commit before reporting delivery.
