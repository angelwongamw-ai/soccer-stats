{
  const players = window.PLAYERS || [];
  const form = document.getElementById('search');
  const input = document.getElementById('q');
  const result = document.getElementById('result');
  const matches = document.getElementById('matches');
  const hint = document.getElementById('hint');

  // Turn "Álex" into "alex" so searching works with or without accents
  const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const facts = p => [
    ['Position', p.position], ['Age', p.age], ['Height', p.height.toFixed(2) + ' m'],
    ['Country', p.country], ['Shirt number', p.number], ['Team', p.team]
  ];
  const stats = p => [
    ['Goals', p.goals, 'var(--green)'], ['Assists', p.assists, 'var(--amber)'],
    ['Games played', p.games, 'var(--blue)'], ['Minutes', p.minutes, 'var(--blue)'],
    ['Yellow cards', p.yellow, 'var(--yellow)'], ['Red cards', p.red, 'var(--red)']
  ];

  function show(p) {
    matches.innerHTML = '';
    result.innerHTML = `
      <article class="card">
        <div class="who">
          <div class="num">#${esc(p.number)}</div>
          <div><h2>${esc(p.name)}</h2><p>${esc(p.team)} · La Liga</p></div>
        </div>
        <div class="facts">${facts(p).map(([l, v]) => `<div class="fact"><small>${l}</small><b>${esc(v)}</b></div>`).join('')}</div>
        <div class="stats">${stats(p).map(([l, v, c]) => `<div class="stat"><b style="color:${c}">${esc(v)}</b><small>${l}</small></div>`).join('')}</div>
      </article>`;
  }

  function search(text) {
    const q = plain(text);
    if (!q) return;
    const found = players.filter(p => plain(p.name).includes(q));
    matches.innerHTML = '';
    if (found.length === 0) {
      result.innerHTML = `<div class="empty">No player called "${esc(text)}" yet. Try another name!</div>`;
    } else if (found.length === 1) {
      show(found[0]);
    } else {
      result.innerHTML = '';
      matches.innerHTML = found.map((p, i) => `<button type="button" data-i="${players.indexOf(p)}">${esc(p.name)}</button>`).join('');
    }
  }

  form.addEventListener('submit', e => { e.preventDefault(); search(input.value); });
  matches.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) show(players[b.dataset.i]);
  });

  // "Try:" buttons under the search box
  hint.innerHTML = 'Try: ' + players.map((p, i) => `<button type="button" data-i="${i}">${esc(p.name)}</button>`).join('');
  hint.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) { input.value = players[b.dataset.i].name; show(players[b.dataset.i]); }
  });

  // "My team" button shows the Barcelona players
  document.getElementById('myteam').addEventListener('click', e => {
    e.preventDefault();
    const mine = players.filter(p => p.team === 'Barcelona');
    if (mine.length === 1) show(mine[0]);
    else { result.innerHTML = ''; matches.innerHTML = mine.map(p => `<button type="button" data-i="${players.indexOf(p)}">${esc(p.name)}</button>`).join(''); }
  });

  if (players[0]) show(players[0]);
}
