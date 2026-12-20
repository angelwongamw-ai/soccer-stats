// Downloads La Liga player stats from API-Football and saves them in players.js.
// It runs on GitHub by itself every night (see .github/workflows/update-players.yml).
//
// Needs:
//   API_FOOTBALL_KEY  your key from https://dashboard.api-football.com (a GitHub secret)
//   SEASON            the year the season starts, e.g. 2024 for 2024-25 (a GitHub variable)

import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const KEY = process.env.API_FOOTBALL_KEY;
const SEASON = Number(process.env.SEASON || 2024);
const LA_LIGA = 140; // API-Football's id for La Liga
const WAIT_MS = 7000; // the free plan allows 10 requests a minute

if (!KEY) { console.error('Missing API_FOOTBALL_KEY'); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function getPage(page) {
  const url = `https://v3.football.api-sports.io/players?league=${LA_LIGA}&season=${SEASON}&page=${page}`;
  const res = await fetch(url, { headers: { 'x-apisports-key': KEY } });
  if (!res.ok) throw new Error(`HTTP ${res.status} on page ${page}: ${(await res.text()).slice(0, 300)}`);
  const body = await res.json();
  const errors = body.errors && Object.values(body.errors);
  if (errors && errors.length) throw new Error('API error: ' + errors.join('; '));
  return body;
}

// Turn one API record into the shape the website uses
function toPlayer({ player, statistics }) {
  const rows = statistics.filter(s => s.league && s.league.id === LA_LIGA);
  if (!rows.length) return null;
  const sum = f => rows.reduce((n, s) => n + (f(s) || 0), 0);
  const games = sum(s => s.games.appearences);
  if (games === 0) return null; // skip players who never played
  const last = rows[rows.length - 1];
  const cm = parseInt(player.height, 10);
  return {
    name: player.name,
    fullName: [player.firstname, player.lastname].filter(Boolean).join(' '),
    position: last.games.position || '—',
    age: player.age ?? '—',
    height: Number.isFinite(cm) ? Number((cm / 100).toFixed(2)) : null,
    country: player.nationality || '—',
    number: last.games.number ?? rows.find(s => s.games.number)?.games.number ?? '—',
    team: last.team.name,
    goals: sum(s => s.goals.total),
    assists: sum(s => s.goals.assists),
    games,
    minutes: sum(s => s.games.minutes),
    yellow: sum(s => s.cards.yellow),
    red: sum(s => s.cards.red),
  };
}

const players = [];
let page = 1, total = 1;
do {
  const body = await getPage(page);
  total = body.paging.total;
  for (const rec of body.response) {
    const p = toPlayer(rec);
    if (p) players.push(p);
  }
  console.log(`Page ${page}/${total}: ${players.length} players so far`);
  page++;
  if (page <= total) await sleep(WAIT_MS);
} while (page <= total);

if (players.length < 100) throw new Error(`Only ${players.length} players found, not saving`);

players.sort((a, b) => a.name.localeCompare(b.name));
const info = { season: `${SEASON}-${String(SEASON + 1).slice(2)}`, updated: new Date().toISOString().slice(0, 10), source: 'API-Football' };
const out = `// Made automatically by scripts/update-players.mjs. Don't edit by hand.
window.PLAYERS_INFO = ${JSON.stringify(info)};
window.PLAYERS = ${JSON.stringify(players, null, 1)};
`;
const file = new URL('../players.js', import.meta.url);
const list = JSON.stringify(players, null, 1);
if (existsSync(file) && readFileSync(file, 'utf8').includes(list)) {
  console.log('No stats changed since last time');
  process.exit(0);
}
writeFileSync(file, out);
console.log(`Saved ${players.length} players for La Liga ${info.season}`);
