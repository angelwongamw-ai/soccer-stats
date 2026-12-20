{
  const players = window.PLAYERS || [];
  // The data calls some attackers "Forward": use one name for both
  players.forEach(p => { if (p.position === 'Forward') p.position = 'Attacker'; });
  const $ = id => document.getElementById(id);
  const form = $('search'), input = $('q'), result = $('result'), matches = $('matches');
  const hint = $('hint'), home = $('home'), view = $('view');

  // Turn "Álex" into "alex" so searching works with or without accents
  const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  // "Real Madrid" -> "real-madrid", used in addresses like #team-real-madrid
  const slug = s => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  // First letters of the name, for players with no shirt number
  const initials = n => n.replace(/[^\p{L} ]/gu, '').split(' ').filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase();

  const facts = p => [
    ['Position', p.position], ['Age', p.age], ['Height', p.height ? p.height.toFixed(2) + ' m' : '—'],
    ['Country', p.country], ['Shirt number', p.number], ['Team', p.team]
  ];
  const stats = p => [
    ['Goals', p.goals, 'var(--green)'], ['Assists', p.assists, 'var(--amber)'],
    ['Games played', p.games, 'var(--blue)'], ['Minutes', p.minutes, 'var(--blue)'],
    ['Yellow cards', p.yellow, 'var(--yellow)'], ['Red cards', p.red, 'var(--red)']
  ];

  // ---------- Home: the player card ----------
  function show(p) {
    matches.innerHTML = '';
    result.innerHTML = `
      <article class="card">
        <div class="who">
          <div class="num">${p.number === '—' ? esc(initials(p.name)) : '#' + esc(p.number)}</div>
          <div><h2>${esc(p.name)}</h2><p>${p.fullName && p.fullName !== p.name ? esc(p.fullName) + ' · ' : ''}${esc(p.team)} · La Liga</p></div>
        </div>
        <div class="facts">${facts(p).map(([l, v]) => `<div class="fact"><small>${l}</small><b>${esc(v)}</b></div>`).join('')}</div>
        <div class="stats">${stats(p).map(([l, v, c]) => `<div class="stat"><b style="color:${c}">${esc(v)}</b><small>${l}</small></div>`).join('')}</div>
      </article>`;
  }

  // Go back to the home page and show one player
  function openPlayer(p) {
    if (location.hash) history.pushState(null, '', location.pathname);
    route();
    show(p);
    window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }

  // Buttons for when more than one player matches (at most 40)
  const chips = found => found.slice(0, 40).map(p => `<button type="button" data-i="${players.indexOf(p)}">${esc(p.name)}${p.team ? ' · ' + esc(p.team) : ''}</button>`).join('');

  function search(text) {
    const q = plain(text);
    if (!q) return;
    const found = players.filter(p => plain(p.name + ' ' + (p.fullName || '')).includes(q));
    if (location.hash) { history.pushState(null, '', location.pathname); route(); }
    matches.innerHTML = '';
    if (found.length === 0) result.innerHTML = `<div class="empty">No player called "${esc(text)}" yet. Try another name!</div>`;
    else if (found.length === 1) show(found[0]);
    else { result.innerHTML = ''; matches.innerHTML = chips(found); }
  }

  // ---------- Pages ----------
  // One clickable player line; "big" is the number shown on the right
  const row = (p, sub, big, rank) => `<button type="button" class="row" data-i="${players.indexOf(p)}">
      ${rank ? `<b class="rank">${rank}</b>` : ''}
      <span><b>${esc(p.name)}</b><small>${esc(sub)}</small></span>
      ${big !== undefined ? `<b class="big">${esc(big)}</b>` : ''}
    </button>`;

  const POSITIONS = ['All', 'Goalkeeper', 'Defender', 'Midfielder', 'Attacker'];
  let position = 'All';

  function playersPage() {
    const list = players.filter(p => position === 'All' || p.position === position);
    view.innerHTML = `<h2>All <span>players</span></h2>
      <div class="tabs" id="pos">${POSITIONS.map(x => `<button type="button" aria-pressed="${x === position}" data-pos="${x}">${x === 'All' ? 'All' : x + 's'}</button>`).join('')}</div>
      <p class="count">${list.length} players</p>
      <div class="rows">${list.map(p => row(p, `${p.team} · ${p.position}`)).join('')}</div>`;
  }

  const teams = [...new Set(players.map(p => p.team))].sort((a, b) => a.localeCompare(b));

  function teamsPage() {
    view.innerHTML = `<h2>La Liga <span>teams</span></h2>
      <div class="rows">${teams.map(t => {
        const n = players.filter(p => p.team === t).length;
        return `<a class="row" href="#team-${slug(t)}"><span><b>${esc(t)}</b><small>${n} players</small></span></a>`;
      }).join('')}</div>`;
  }

  function teamPage(s) {
    const team = teams.find(t => slug(t) === s);
    if (!team) { view.innerHTML = `<h2>Team not found</h2><a href="#teams">See all teams</a>`; return; }
    const list = players.filter(p => p.team === team).sort((a, b) => b.games - a.games);
    view.innerHTML = `<h2>${esc(team)} <span>players</span></h2>
      <p class="count"><a href="#teams">← All teams</a> · ${list.length} players, most games first</p>
      <div class="rows">${list.map(p => row(p, `${p.position} · ${p.games} games`, p.goals + ' G')).join('')}</div>`;
  }

  let ranking = 'goals';
  function topPage() {
    const label = ranking === 'goals' ? 'Goals' : 'Assists';
    const list = [...players].sort((a, b) => b[ranking] - a[ranking]).slice(0, 20);
    view.innerHTML = `<h2>Top <span>${ranking === 'goals' ? 'scorers' : 'assists'}</span></h2>
      <div class="tabs" id="rank">
        <button type="button" aria-pressed="${ranking === 'goals'}" data-rank="goals">Goals</button>
        <button type="button" aria-pressed="${ranking === 'assists'}" data-rank="assists">Assists</button>
      </div>
      <div class="ranked">${list.map((p, i) => row(p, `${p.team} · ${p.games} games`, p[ranking], i + 1)).join('')}</div>
      <p class="count">${label} in La Liga ${window.PLAYERS_INFO ? esc(window.PLAYERS_INFO.season) : ''}</p>`;
  }

  // Show the right page for the address (#players, #teams, #team-barcelona, #top-scorers)
  function route() {
    const h = location.hash.slice(1);
    const pages = { players: playersPage, teams: teamsPage, 'top-scorers': topPage };
    const onHome = !h || !(pages[h] || h.startsWith('team-'));
    home.hidden = !onHome;
    view.hidden = onHome;
    if (!onHome) (pages[h] || (() => teamPage(h.slice(5))))();
    document.querySelectorAll('nav a').forEach(a => {
      const on = a.getAttribute('href') === '#' + h || (a.getAttribute('href') === '#teams' && h.startsWith('team-') && h !== 'team-barcelona');
      a.classList.toggle('on', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  // ---------- Clicks ----------
  form.addEventListener('submit', e => { e.preventDefault(); search(input.value); });
  matches.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(players[b.dataset.i]); });
  view.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.pos) { position = b.dataset.pos; playersPage(); }
    else if (b.dataset.rank) { ranking = b.dataset.rank; topPage(); }
    else if (b.dataset.i) openPlayer(players[b.dataset.i]);
  });
  addEventListener('hashchange', () => { route(); window.scrollTo(0, 0); });
  addEventListener('popstate', route);

  // "Try:" shows the 3 top scorers
  const top = [...players].sort((a, b) => b.goals - a.goals).slice(0, 3);
  hint.innerHTML = 'Try: ' + top.map(p => `<button type="button" data-i="${players.indexOf(p)}">${esc(p.name)}</button>`).join('');
  hint.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) { input.value = players[b.dataset.i].name; openPlayer(players[b.dataset.i]); }
  });

  // Say where the numbers come from
  const info = window.PLAYERS_INFO;
  $('note').textContent = info
    ? `La Liga ${info.season} season stats from ${info.source}. Updated ${info.updated}.${info.complete === false ? ' More players are on the way.' : ''}`
    : 'Practice players for now. Real La Liga stats are on the way.';

  // The player shown when the page opens (falls back to the top scorer)
  const FIRST_PLAYER = 'Lamine Yamal';
  const first = players.find(p => p.name === FIRST_PLAYER) || top[0];
  if (first) show(first);
  route();
}
