# Soccer Stats

A website to look up La Liga soccer players. Designed by Angelito.

## Files
- `index.html`: the page (header, search box, result area)
- `style.css`: colors, fonts and layout (try changing `--green` or `--blue` at the top!)
- `players.js`: the list of players the search looks through
- `app.js`: makes the search box work

## Try it on your computer
Double-click `index.html`. It opens in your web browser.

## Where the stats come from
Real La Liga stats come from [API-Football](https://www.api-football.com).
Every night, GitHub runs `scripts/update-players.mjs` (see `.github/workflows/update-players.yml`),
which downloads the stats and saves them in `players.js`.

- The API key is stored as a GitHub secret named `API_FOOTBALL_KEY`.
- The season is a GitHub variable named `SEASON` (2024 means the 2024-25 season). If it's not set, 2024 is used.
- To update right away: GitHub, Actions tab, "Update player stats", Run workflow.
