# Preview cards and READMEs

The previews and READMEs of this repository are generated, so they stay consistent.

| Script | What it does |
| --- | --- |
| `cards.js` | Renders one 1672 × 941 card per mod (name and features on the left, the screenshot on the right) and writes it to its folder as `preview.png`. Needs Microsoft Edge or Chrome. |
| `folder-readmes.js` | Writes `README.md` and `RECIPE.md` of every folder. The text of each mod is in this file. |
| `root-readme.js` | Writes the main `README.md`: the header, the contents table and one section per mod. |

```sh
node scripts/cards/cards.js            # all previews, in place
node scripts/cards/folder-readmes.js
node scripts/cards/root-readme.js
```

To change a card's text, edit its entry in `cards.js`. To change a mod's page, edit its entry in `folder-readmes.js` (and its blurb in `root-readme.js`), then run the three scripts.

## The screenshots

`raw/` holds the screenshots the cards are made from. Most were taken from a separate Herdr window (`HERDR_APP_HOME` pointing at an empty folder) with made-up data: a demo project called `northwind-shop`, made-up notes and sessions, and demo agents. The Ports, System monitor, Claude Manager, Spotify and status bar ones come from a real machine and show only generic information (running processes, installed skills, a track, model and context numbers). Nothing in them is an account name, a note or a session of a real project.

To take new ones, use `herdr-app shot <file.png>` (it saves the window) and crop to the panel you want. Panels are at `x 1626, y 62, 290 × 928` in a 1920 × 1032 window.
