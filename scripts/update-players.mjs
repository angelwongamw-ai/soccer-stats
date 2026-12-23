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
const WAIT_MS = Number(process.env.WAIT_MS ?? 10000); // the free plan allows 10 requests a minute

if (!KEY) { console.error('Missing API_FOOTBALL_KEY'); process.exit(1); }

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(path, tries = 3) {
  const res = await fetch(`https://v3.football.api-sports.io/${path}`, { headers: { 'x-apisports-key': KEY } });
  if (res.status === 429 && tries > 1) { // too fast: wait a minute and try again
    console.log('Slowing down for a minute...');
    await sleep(65000);
    return get(path, tries - 1);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${path}: ${(await res.text()).slice(0, 300)}`);
  const body = await res.json();
  const errors = body.errors && Object.values(body.errors);
  if (errors && errors.length) throw new Error('API error: ' + errors.join('; '));
  await sleep(WAIT_MS);
  return body;
}

// Turn one API record into the shape the website uses
function toPlayer({ player, statistics }) {
  // The same La Liga line can come back more than once: keep one line per team (the one with most games)
  const perTeam = new Map();
  for (const s of statistics) {
    if (!s.league || s.league.id !== LA_LIGA) continue;
    const t = s.team.id ?? s.team.name;
    const had = perTeam.get(t);
    if (!had || (s.games.appearences || 0) > (had.games.appearences || 0)) perTeam.set(t, s);
  }
  let rows = [...perTeam.values()];
  if (!rows.length) return null;
  // The data sometimes adds a fake La Liga line under the team a player joined AFTER the season
  // (for example Álex Baena under Atlético). Together that is more than 38 games, which can't happen.
  // Then keep only the real line: fewest games, then one that has goals filled in, then the last one.
  const gamesOf = r => r.games.appearences || 0;
  if (rows.length > 1 && (rows.reduce((n, r) => n + gamesOf(r), 0) > 38 || new Set(rows.map(r => r.games.minutes)).size < rows.length)) {
    const pick = rows.map((r, i) => ({ r, i })).sort((x, y) =>
      gamesOf(x.r) - gamesOf(y.r) || (x.r.goals.total === null) - (y.r.goals.total === null) || y.i - x.i)[0].r;
    rows = [pick];
  }
  const sum = f => rows.reduce((n, s) => n + (f(s) || 0), 0);
  const games = sum(s => s.games.appearences);
  if (games === 0) return null; // skip players who never played
  const last = rows[rows.length - 1];
  const cm = parseInt(player.height, 10);
  return {
    name: player.name,
    fullName: [player.firstname, player.lastname].filter(Boolean).join(' '),
    position: last.games.position === 'Forward' ? 'Attacker' : (last.games.position || '—'),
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

// The free plan only allows 3 pages per search, so we ask team by team.
const teams = (await get(`teams?league=${LA_LIGA}&season=${SEASON}`)).response.map(t => t.team);
console.log(`${teams.length} teams`);

const byId = new Map();
function add(rec) {
  // A player can show up more than once (moved teams, or in a top list too): join their stats
  const had = byId.get(rec.player.id);
  if (!had) { byId.set(rec.player.id, rec); return; }
  const key = s => `${s.team.id}-${s.league.id}`;
  const seen = new Set(had.statistics.map(key));
  had.statistics.push(...rec.statistics.filter(s => !seen.has(key(s))));
}

// Top scorers, assists and cards first, so the famous players are always in
for (const list of ['topscorers', 'topassists', 'topyellowcards', 'topredcards']) {
  (await get(`players/${list}?league=${LA_LIGA}&season=${SEASON}`)).response.forEach(add);
}
console.log(`${byId.size} players from the top lists`);

let complete = true;
try {
for (const team of teams) {
  for (let page = 1; page <= 3; page++) {
    const body = await get(`players?team=${team.id}&season=${SEASON}&page=${page}`);
    body.response.forEach(add);
    if (page >= body.paging.total) break;
    if (page === 3) console.log(`Warning: ${team.name} has more than 3 pages, some players skipped`);
  }
  console.log(`${team.name}: ${byId.size} players so far`);
}
} catch (err) {
  // Out of requests for today, or another problem: keep what we have so far
  console.log('Stopped early: ' + err.message);
  complete = false;
}
const players = [...byId.values()].map(toPlayer).filter(Boolean);

if (players.length < 20) throw new Error(`Only ${players.length} players found, not saving`);

players.sort((a, b) => a.name.localeCompare(b.name));
const info = { season: `${SEASON}-${String(SEASON + 1).slice(2)}`, updated: new Date().toISOString().slice(0, 10), source: 'API-Football', complete };
const out = `// Made automatically by scripts/update-players.mjs. Don't edit by hand.
window.PLAYERS_INFO = ${JSON.stringify(info)};
window.PLAYERS = ${JSON.stringify(players, null, 1)};
`;
const file = new URL('../players.js', import.meta.url);
const list = JSON.stringify(players, null, 1);
const before = existsSync(file) ? readFileSync(file, 'utf8') : '';
if (!complete && before.includes('"complete":true')) {
  console.log('Download stopped early, keeping the complete list from last time');
  process.exit(0);
}
if (before.includes(list)) {
  console.log('No stats changed since last time');
  process.exit(0);
}
writeFileSync(file, out);
console.log(`Saved ${players.length} players for La Liga ${info.season}`);
