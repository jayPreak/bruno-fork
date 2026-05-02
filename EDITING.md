# How to edit content (no code reading required)

## Run it
```
npm run dev
```
Open http://localhost:5173 — keep this tab open. Anytime you save a JSON file, the page reloads automatically.

## Where to change words

All editable content lives in **`sources/data/content/`** as plain JSON files. Open any file, change a value, save. That's it.

| File | What's in it |
|---|---|
| `projects.json` | Project tiles: title, url, role, awards, image filenames |
| `achievements.json` | Achievement names, descriptions, thresholds |
| `consoleLog.json` | The big one — all the story text printed to the dev console (open browser DevTools to see it) |
| `social.json` | Social link labels and URLs |
| `lab.json` | "Lab" experiment entries |
| `countries.json` | Country names + flags (you probably won't touch this) |

### Rules
- Only change text inside `"quotes"`. Don't touch the keys (the part to the left of `:`).
- Keep commas where they are. If you delete a whole entry `{...}`, also delete its trailing comma.
- If the page goes blank, you broke the JSON — undo your last edit. VS Code highlights JSON errors in red.

## Page title and on-screen instructions
The big page title and the in-game HUD text (controls, credits, "Achievements" panel labels, etc.) live in `sources/index.html`. It's HTML, but you only need to find the words between `>like this<` and change them. Search for "Bruno" to see all the credit lines you'll want to swap.

## Things still hardcoded in JS (rarely worth changing)
A few small UI labels are still in code: "High/Low" graphics quality, "Online/Offline" toggles, achievement reset confirmation buttons. Find them in `sources/Game/Options.js` and `sources/Game/Achievements.js` if you really want to swap them.

## How it works (one paragraph)
The original repo had data in `.js` files. Those files now just re-export the matching `.json` from `sources/data/content/`. So nothing in the rest of the codebase changed — Vite picks up JSON edits and hot-reloads automatically.
