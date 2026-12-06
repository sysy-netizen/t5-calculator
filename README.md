# T5 Installation Calculator (draft)

Helps customers buying recessed T5 lighting pick the tubes and connectors for their installation length.
Static web page (HTML/CSS/JS, no build step, no dependencies). The UI is in Korean.

## Run

Open `index.html` in a browser. To deploy, upload the folder as a static site (e.g. Vercel, no build command).

## Files

- `index.html` – page
- `style.css` – styles
- `calc.js` – calculation logic (no DOM; also loadable from Node: `require("./calc.js")`)
- `app.js` – form handling and SVG layout preview

## Calculation rules (draft assumptions)

- Tubes: 300 / 600 / 900 / 1200 mm. Connectors: 30 / 60 / 90 / 120 mm. Connector length counts toward the installation length.
- The user clicks the sides of a rectangle to install (top / right / bottom / left). Only connected sides can be
  selected (one power entry). 1 side = straight, 2 = L (ㄱ), 3 = U (ㄷ), 4 = square (ㅁ).
  Width is asked for top/bottom, height for left/right.
- The power entry is placed automatically at the start of the chain (clockwise), with a 20 mm power cord allowance.
- Tubes are joined in a single chain: one connector between neighbouring tubes, and one connector at each corner
  (L 1, U 2, square 3; the 4th corner of the square is the power entry and is not joined).
- Per side, the combination with the longest total tube length is chosen, then the fewest tubes; connectors fill the remaining gap.
- A side that turns a corner must be filled to within 30 mm, so the corner connector can reach the next side.
  Only the end of the chain may be left empty. If no combination fits, the page asks for a slightly different length.
