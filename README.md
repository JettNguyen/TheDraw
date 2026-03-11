# The Draw*

The Draw* is a fully static web app that lets users pick lottery numbers like a real ticket and compare them against historical drawing data for **Powerball** or **Mega Millions**.

It runs with only:

- HTML
- CSS
- Vanilla JavaScript

No backend server is required, so it can be hosted directly on **GitHub Pages**.

## Features

- Lottery-style number picker interface
- Game toggle between Powerball and Mega Millions
- Rule-aware selection limits:
  - Powerball: 5 numbers (1-69) + 1 Powerball (1-26)
  - Mega Millions: 5 numbers (1-70) + 1 Mega Ball (1-25)
- Fetches historical draw data using `fetch()` from public datasets
- Compares your ticket against all loaded draws
- Shows:
  - your selected numbers
  - closest historical match
  - draw date
  - jackpot amount
  - total matches and match breakdown
- Bonus analytics:
  - count of times 3 main numbers matched
  - count of times 4 main numbers matched
  - closest match summary
- Error handling for incomplete ticket selection, API failures, and invalid data

## How It Works

1. You choose a game mode (Powerball or Mega Millions).
2. You select your numbers in a ticket-like UI.
3. Clicking **Check Results** fetches live draw history from the selected game's `data.ny.gov` API.
4. The app compares your ticket to each historical draw and computes main matches, special-ball match, and total score.
5. The best match and analytics are displayed in the results panel.

## Project Structure

```text
/TheDraw
  index.html
  styles.css
  script.js
  README.md
```

## Run Locally

### Option 1: Open directly

Double-click `index.html` and use the app in your browser.

### Option 2: Serve from a local static server (recommended)

Using VS Code Live Server, `npx serve`, or Python `http.server` is recommended for normal development and debugging.

## Deploy to GitHub Pages

1. Create a GitHub repository named `TheDraw` (or any name).
2. Push this project folder to the repository.
3. In GitHub, open `Settings` -> `Pages`.
4. Under **Build and deployment**, choose:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main` (or your default branch)
   - **Folder**: `/ (root)`
5. Save, then wait for the Pages URL to appear.

Your app will be deployed as a static site.

## Data Source Notes

- Powerball API endpoint:
  - `https://data.ny.gov/resource/d6yy-54nr.json?$limit=5000`
- Mega Millions API endpoint:
  - `https://data.ny.gov/resource/5xaw-6ayf.json?$limit=5000`

These are live API calls only. No local fallback or embedded sample data is used.

## Screenshots

Add screenshots here after running the app:

- `docs/screenshot-desktop.png`
- `docs/screenshot-mobile.png`

Example section:

```md
![Desktop view](docs/screenshot-desktop.png)
![Mobile view](docs/screenshot-mobile.png)
```

## Future Improvements

- Add filters by draw year range
- Add match probability estimates
- Add frequency charts for commonly drawn numbers
- Cache fetched datasets in `localStorage` for faster repeat checks
- Add export/share for selected ticket combinations
