// Token Launch Radar — dashboard. Reads window.RADAR (written beside dashboard/ by main.ts) and
// renders the ranked board, filters, a per-protocol detail view with the model's arithmetic and the
// protocol's farm plan, and the live-token set kept apart from the ranking. No network, no fetch:
// every byte it shows arrived in data.js.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', tier: 'all', watchOnly: false, tab: 'pre', sort: 'implied', selected: null };

  var usdFull = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usdFull.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + ' yrs';
    return Math.round(days) + ' days';
  }
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  // The model, recomputed in the page from the row's own figures: the number the board carries and
  // the number this function returns are the same arithmetic, so a reader can check any row.
  function recompute(r) {
    var m = DATA.model;
    var growth = Math.max(m.growth_min_multiplier, 1 + (Math.min(m.growth_cap, Math.max(m.growth_floor, r.change_7d || 0)) / 100) * m.growth_weight);
    var age = r.age_days === null ? m.unknown_age_days : r.age_days;
    var maturity = m.maturity_floor + (Math.min(Math.max(age, 0), m.maturity_days) / m.maturity_days) * m.maturity_range;
    var reach = Math.min(m.reach_cap, 1 + Math.max(0, r.chains.length - 1) * m.reach_per_chain);
    return Math.max(1, Math.round(r.tvl_usd * r.category_multiple * growth * maturity * reach));
  }

  var categories = [];
  var chains = [];
  DATA.rows.forEach(function (r) {
    if (r.category && categories.indexOf(r.category) < 0) categories.push(r.category);
    r.chains.forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
  });
  categories.sort();
  chains.sort();

  function filtered() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.watchOnly && !r.watchlist) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && r.chains.indexOf(state.chain) < 0) return false;
      if (state.tier !== 'all' && r.tier !== state.tier) return false;
      if (q && (r.name + ' ' + r.slug + ' ' + (r.category || '')).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) {
      if (state.sort === 'tvl') return b.tvl_usd - a.tvl_usd;
      if (state.sort === 'growth') return (b.change_7d || -999) - (a.change_7d || -999);
      if (state.sort === 'age') return (b.age_days || -1) - (a.age_days || -1);
      return b.implied_value_usd - a.implied_value_usd;
    });
  }

  function headerHtml() {
    return '<header class="mast">' +
      '<div class="mast-top"><span class="logo">◉</span><h1>Token Launch Radar</h1><span class="ver">model ' + esc(DATA.model_version) + '</span></div>' +
      '<p class="lede">Protocols that record no token yet, ranked by what a token would be worth if the record stayed as it is — and how to farm each one before it launches. Snapshot ' + esc(DATA.as_of) + ', DefiLlama via make.fun. A protocol here <em>records</em> no token; that is the snapshot talking, not a promise.</p>' +
      '<div class="stats">' +
      '<div class="stat"><b>' + DATA.board_size + '</b><span>protocols ranked</span></div>' +
      '<div class="stat"><b>' + DATA.watchlist_size + '</b><span>on the $' + (DATA.floor_usd / 1e6) + 'M watchlist</span></div>' +
      '<div class="stat"><b>' + DATA.early_size + '</b><span>early finds below it</span></div>' +
      '<div class="stat"><b>' + DATA.live_size + '</b><span>already trading, kept apart</span></div>' +
      '</div>' +
      '<div class="model-strip"><span class="ms-title">How a value is made</span>' +
      '<span class="ms-formula">implied = TVL × category × growth × maturity × reach</span>' +
      '<span class="ms-note">Category: what tokenised peers in the same class capitalise TVL at (lending 0.45×, DEXes 0.50×, services 0.20×). Growth: the 7-day TVL change, clamped so one week can neither double nor halve a value. Maturity: up to four years of tokenless history. Reach: +5% per extra chain served, capped at 1.30×. No name is special-cased; open any row and check its arithmetic.</span></div>' +
      '</header>';
  }

  function controlsHtml() {
    var catOpts = '<option value="all">All categories</option>' + categories.map(function (c) {
      return '<option value="' + esc(c) + '"' + (state.category === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    var chainOpts = '<option value="all">All chains</option>' + chains.map(function (c) {
      return '<option value="' + esc(c) + '"' + (state.chain === c ? ' selected' : '') + '>' + esc(c) + '</option>';
    }).join('');
    return '<div class="controls">' +
      '<input id="q" type="search" placeholder="Search protocols…" value="' + esc(state.q) + '">' +
      '<select id="f-category">' + catOpts + '</select>' +
      '<select id="f-chain">' + chainOpts + '</select>' +
      '<select id="f-tier"><option value="all">All tiers</option>' +
      ['Established', 'Emerging', 'Early'].map(function (t) { return '<option value="' + t + '"' + (state.tier === t ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' +
      '<label class="check"><input id="f-watch" type="checkbox"' + (state.watchOnly ? ' checked' : '') + '> Watchlist only</label>' +
      '<select id="f-sort"><option value="implied"' + (state.sort === 'implied' ? ' selected' : '') + '>Sort: implied value</option>' +
      '<option value="tvl"' + (state.sort === 'tvl' ? ' selected' : '') + '>Sort: TVL</option>' +
      '<option value="growth"' + (state.sort === 'growth' ? ' selected' : '') + '>Sort: 7d growth</option>' +
      '<option value="age"' + (state.sort === 'age' ? ' selected' : '') + '>Sort: age</option></select>' +
      '<span class="tabs"><button id="tab-pre" class="' + (state.tab === 'pre' ? 'on' : '') + '">Pre-token board</button>' +
      '<button id="tab-live" class="' + (state.tab === 'live' ? 'on' : '') + '">Already trading</button></span>' +
      '</div>';
  }

  function boardHtml(rows) {
    if (rows.length === 0) {
      return '<p class="count">No protocols match this filter combination.</p>' +
        '<div class="empty"><p class="empty-title">The radar sees nothing here</p>' +
        '<p>Loosen one filter — clear the search, widen the tier, or untick Watchlist only — and the board fills again. Every one of the ' + DATA.board_size + ' ranked protocols is still on the board; the filters only hide rows, they never remove them.</p></div>';
    }
    var body = rows.map(function (r) {
      var pctCls = r.change_7d === null ? '' : (r.change_7d >= 0 ? 'pos' : 'neg');
      return '<tr data-slug="' + esc(r.slug) + '" class="' + (state.selected === r.slug ? 'sel' : '') + '">' +
        '<td class="num">' + r.rank + '</td>' +
        '<td class="name">' + esc(r.name) + (r.watchlist ? ' <span class="watch" title="On the watchlist">◆</span>' : '') + '</td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td class="chains">' + esc(r.chains.slice(0, 3).join(', ')) + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') + '</td>' +
        '<td class="num">' + fmtUsd(r.tvl_usd) + '</td>' +
        '<td class="num ' + pctCls + '">' + fmtPct(r.change_7d) + '</td>' +
        '<td class="num">' + fmtAge(r.age_days) + '</td>' +
        '<td><span class="tier t-' + r.tier.toLowerCase() + '">' + r.tier + '</span></td>' +
        '<td class="num implied">' + fmtUsd(r.implied_value_usd) + '</td></tr>';
    }).join('');
    return '<p class="count">' + rows.length + ' of ' + DATA.board_size + ' protocols shown. ◆ marks the watchlist: TVL at or above the floor, no token recorded, not a wrapped or staked product of one that trades. Click a row for its value breakdown and farm plan.</p>' +
      '<table class="board"><thead><tr><th>#</th><th>Protocol</th><th>Category</th><th>Chains</th><th>TVL</th><th>7d</th><th>Age</th><th>Tier</th><th>Implied value</th></tr></thead><tbody>' + body + '</tbody></table>';
  }

  function liveHtml() {
    var body = DATA.live.map(function (r) {
      var pctCls = r.change_7d === null ? '' : (r.change_7d >= 0 ? 'pos' : 'neg');
      return '<tr><td class="name">' + esc(r.name) + '</td><td>' + esc(r.category || '—') + '</td>' +
        '<td class="chains">' + esc(r.chains.slice(0, 3).join(', ')) + '</td>' +
        '<td class="num">' + fmtUsd(r.tvl_usd) + '</td>' +
        '<td class="num ' + pctCls + '">' + fmtPct(r.change_7d) + '</td>' +
        '<td class="num implied">' + fmtUsd(r.mcap_usd) + '</td></tr>';
    }).join('');
    return '<p class="count">These protocols already have a token trading, so the radar does not rank them: the figure shown is the market\'s own market cap, not a model output. They are the comparison set the category multiples are read from.</p>' +
      '<table class="board"><thead><tr><th>Protocol</th><th>Category</th><th>Chains</th><th>TVL</th><th>7d</th><th>Market cap</th></tr></thead><tbody>' + body + '</tbody></table>';
  }

  function detailHtml(r) {
    var check = recompute(r);
    var steps = r.farm_steps.map(function (s, i) { return '<li><span class="step-n">' + (i + 1) + '</span><p>' + esc(s) + '</p></li>'; }).join('');
    return '<aside class="detail">' +
      '<button class="close" id="d-close">×</button>' +
      '<h2>' + esc(r.name) + '</h2>' +
      '<p class="d-sub">' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.join(', ') || 'chain not recorded') + ' · rank #' + r.rank + ' · <span class="tier t-' + r.tier.toLowerCase() + '">' + r.tier + '</span>' + (r.watchlist ? ' · ◆ watchlist' : '') + '</p>' +
      '<div class="d-stats"><div><b>' + fmtUsd(r.tvl_usd) + '</b><span>TVL</span></div>' +
      '<div><b>' + fmtPct(r.change_7d) + '</b><span>TVL, 7 days</span></div>' +
      '<div><b>' + fmtAge(r.age_days) + '</b><span>listed, no token</span></div>' +
      '<div><b class="big">' + fmtUsd(r.implied_value_usd) + '</b><span>implied value</span></div></div>' +
      '<h3>How this value is made</h3>' +
      '<table class="breakdown">' +
      '<tr><td>TVL</td><td class="num">' + usdFull.format(r.tvl_usd) + '</td></tr>' +
      '<tr><td>× category multiple (' + esc(r.category || 'default') + ')</td><td class="num">' + r.category_multiple.toFixed(2) + '×</td></tr>' +
      '<tr><td>× growth (7d ' + fmtPct(r.change_7d) + ')</td><td class="num">' + r.growth_multiplier.toFixed(3) + '×</td></tr>' +
      '<tr><td>× maturity (' + fmtAge(r.age_days) + ' tokenless)</td><td class="num">' + r.maturity_multiplier.toFixed(3) + '×</td></tr>' +
      '<tr><td>× reach (' + r.chains.length + ' chain' + (r.chains.length === 1 ? '' : 's') + ')</td><td class="num">' + r.reach_multiplier.toFixed(3) + '×</td></tr>' +
      '<tr class="total"><td>= implied value</td><td class="num">' + usdFull.format(r.implied_value_usd) + '</td></tr></table>' +
      '<p class="check-note">Recomputed in this page from the same figures: ' + usdFull.format(check) + (check === r.implied_value_usd ? ' — matches the board.' : ' — differs; trust the recompute.') + '</p>' +
      '<h3>Farm plan</h3><ol class="steps">' + steps + '</ol>' +
      '<p class="fine">An implied value is this model\'s claim about what a token would be worth if the record stayed as it is. It is not a prediction that a token will be issued, or when.</p>' +
      '</aside>';
  }

  function render() {
    var rows = state.tab === 'pre' ? filtered() : [];
    var sel = null;
    if (state.selected) {
      for (var i = 0; i < DATA.rows.length; i++) if (DATA.rows[i].slug === state.selected) sel = DATA.rows[i];
    }
    app.innerHTML = headerHtml() + controlsHtml() +
      '<div class="layout"><div class="main-col">' + (state.tab === 'pre' ? boardHtml(rows) : liveHtml()) + '</div>' +
      (sel && state.tab === 'pre' ? detailHtml(sel) : '') + '</div>' +
      '<footer>Built from the sealed DefiLlama snapshot of ' + esc(DATA.as_of) + ' (' + esc(DATA.source) + '). The radar separates protocols that record no token from those already trading, ranks only the first kind, and derives every figure from the snapshot itself.</footer>';
    app.setAttribute('aria-busy', 'false');
    bind();
  }

  function bind() {
    var q = document.getElementById('q');
    q.addEventListener('input', function () { state.q = q.value; render(); var nq = document.getElementById('q'); nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); });
    document.getElementById('f-category').addEventListener('change', function (e) { state.category = e.target.value; render(); });
    document.getElementById('f-chain').addEventListener('change', function (e) { state.chain = e.target.value; render(); });
    document.getElementById('f-tier').addEventListener('change', function (e) { state.tier = e.target.value; render(); });
    document.getElementById('f-watch').addEventListener('change', function (e) { state.watchOnly = e.target.checked; render(); });
    document.getElementById('f-sort').addEventListener('change', function (e) { state.sort = e.target.value; render(); });
    document.getElementById('tab-pre').addEventListener('click', function () { state.tab = 'pre'; render(); });
    document.getElementById('tab-live').addEventListener('click', function () { state.tab = 'live'; render(); });
    var trs = app.querySelectorAll('tr[data-slug]');
    for (var i = 0; i < trs.length; i++) {
      trs[i].addEventListener('click', function () { state.selected = this.getAttribute('data-slug'); render(); });
    }
    var close = document.getElementById('d-close');
    if (close) close.addEventListener('click', function () { state.selected = null; render(); });
  }

  render();
})();
