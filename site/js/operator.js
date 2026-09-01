/* operator.js — the console for whoever runs the platform, not the shop.
   Every business on one screen: how well its agent is holding calls, what it is
   costing, and which accounts need work before the customer notices. */
(function (root) {
  'use strict';
  var U = root.UI, S = root.Store, A = root.Agent;
  var host = null;
  var TARGET = 85;

  function render(el) {
    host = el || host;
    var f = S.fleet(new Date());
    var gaps = allGaps();

    host.innerHTML =
      '<div class="page-head">' +
        '<div><h1>Operations</h1>' +
        '<p class="muted">Every business running on Switchboard, last 14 days</p></div>' +
        '<span class="pill ' + (f.containment >= TARGET ? 'pill-live' : 'pill-alert') + '"><i class="dot"></i>' +
          'Fleet containment ' + f.containment + '%</span>' +
      '</div>' +

      '<div class="kpis">' +
        kpi(f.rows.length, 'Businesses live', f.rows.filter(function (r) { return r.custom; }).length + ' added by you') +
        kpi(f.calls.toLocaleString('en-US'), 'Calls answered', Math.round(f.calls / 14) + ' a day') +
        kpi(f.containment + '%', 'Fleet containment', (f.containment - TARGET >= 0 ? '+' : '') + (f.containment - TARGET) + ' vs target') +
        kpi(f.minutes.toLocaleString('en-US'), 'Minutes used', 'billable voice time') +
        kpi('$' + f.revenue.toLocaleString('en-US'), 'Fortnightly run rate', 'across all plans') +
        kpi(f.bookings, 'Bookings driven', 'for your customers') +
      '</div>' +

      '<div style="height:16px"></div>' +
      '<div class="charts">' +
        '<div class="card"><div class="card-head"><h3>Containment by business</h3>' +
          '<span class="muted" style="font-size:12.5px;margin-left:auto">dashed line is the ' + TARGET + '% target</span></div>' +
          '<div class="card-body">' + containmentChart(f) + '</div></div>' +
        '<div class="card"><div class="card-head">' + U.icon('alert') + '<h3>Needs attention</h3></div>' +
          '<div class="card-body">' + attention(f) + '</div></div>' +
      '</div>' +

      '<div style="height:16px"></div>' +
      '<div class="card"><div class="card-head">' + U.icon('board') + '<h3>Accounts</h3>' +
        '<span class="muted" style="font-size:12.5px;margin-left:auto">click a row to open that business</span></div>' +
        '<div class="card-body" style="padding:14px 6px">' + accountTable(f) + '</div></div>' +

      '<div style="height:16px"></div>' +
      '<div class="card"><div class="card-head">' + U.icon('spark') + '<h3>What the fleet cannot answer</h3>' +
        '<span class="muted" style="font-size:12.5px;margin-left:auto">the shortest path to a higher containment rate</span></div>' +
        '<div class="card-body" style="padding:14px 6px">' + gapTable(gaps) + '</div></div>';

    wire();
  }

  function kpi(n, l, sub) {
    return '<div class="kpi"><div class="n">' + U.esc(String(n)) + '</div><div class="l">' + U.esc(l) + '</div>' +
      (sub ? '<div class="sub">' + U.esc(sub) + '</div>' : '') + '</div>';
  }

  function allGaps() {
    var out = [];
    S.get().tenants.forEach(function (t) {
      S.gaps(t.id).forEach(function (g) { out.push({ tenant: t.name, tenantId: t.id, q: g.q, n: g.n }); });
    });
    return out.sort(function (a, b) { return b.n - a.n; });
  }

  /* ---- chart -------------------------------------------------------------- */
  function containmentChart(f) {
    var rows = f.rows.slice(0, 8);
    if (!rows.length) return '<p class="empty">No businesses yet.</p>';
    var rowH = 34, W = 860, barX = 300, right = 74, H = rows.length * rowH + 16;
    var span = W - barX - right;
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Containment rate for each business against the target">';
    svg += '<line x1="' + (barX + span * TARGET / 100) + '" x2="' + (barX + span * TARGET / 100) + '" y1="2" y2="' + (H - 12) +
      '" stroke="var(--axis)" stroke-width="1" stroke-dasharray="3 3"/>';
    rows.forEach(function (r, i) {
      var yy = i * rowH + 8;
      var w = Math.max(3, span * (r.containment / 100));
      svg += '<text x="0" y="' + (yy + 13) + '" style="font-family:var(--body);font-size:12.5px;fill:var(--ink-2)">' +
        U.esc(r.name.length > 34 ? r.name.slice(0, 33) + '…' : r.name) + '</text>' +
        '<rect x="' + barX + '" y="' + yy + '" width="' + w + '" height="17" rx="4" style="fill:var(--c1)"/>' +
        '<text class="axis-t" x="' + (barX + w + 7) + '" y="' + (yy + 13) + '" style="fill:var(--ink-2)">' + r.containment + '%</text>';
    });
    svg += '<text class="axis-t" x="' + (barX + span * TARGET / 100) + '" y="' + (H - 2) + '" text-anchor="middle">target</text>';
    return '<div class="chart">' + svg + '</svg></div>';
  }

  function attention(f) {
    if (!f.atRisk.length) {
      return '<div class="allgood">' + U.icon('check') + '<div><b>Every account is on target.</b>' +
        '<span>Nothing below ' + TARGET + '% containment this fortnight.</span></div></div>';
    }
    return '<div class="reasons">' + f.atRisk.map(function (r) {
      var short = TARGET - r.containment;
      return '<div class="reason"><div class="reason-top">' +
        '<span><b>' + U.esc(r.name) + '</b> <span class="pill ' + (r.health === 'poor' ? 'pill-alert' : 'pill-signal') + '">' +
        (r.health === 'poor' ? 'below target' : 'watch') + '</span></span><b>' + r.containment + '%</b></div>' +
        '<div class="meter"><i style="width:' + r.containment + '%;background:var(--c2)"></i></div>' +
        '<p class="hint" style="margin-top:6px">' + short + ' point' + (short === 1 ? '' : 's') + ' short. ' +
        r.escalated + ' call' + (r.escalated === 1 ? '' : 's') + ' went to a person, and ' +
        r.gaps + ' question' + (r.gaps === 1 ? '' : 's') + ' had no answer in the knowledge base.</p></div>';
    }).join('') + '</div>';
  }

  function accountTable(f) {
    return '<div class="scroll-x"><table class="data"><thead><tr>' +
      '<th>Business</th><th>Agent</th><th>Calls</th><th>Containment</th><th>Plan use</th><th>Spend</th><th>Gaps</th></tr></thead><tbody>' +
      f.rows.map(function (r) {
        var chip = r.health === 'good' ? '<span class="pill pill-live">' + r.containment + '%</span>'
          : r.health === 'watch' ? '<span class="pill pill-signal">' + r.containment + '%</span>'
            : '<span class="pill pill-alert">' + r.containment + '%</span>';
        return '<tr class="acct-row" data-open="' + U.esc(r.id) + '">' +
          '<td><b>' + U.esc(r.name) + '</b><br><span class="muted">' + U.esc(r.industry) + '</span></td>' +
          '<td>' + U.esc(r.agent) + '<br><span class="muted">' + U.esc(r.plan.tier) + '</span></td>' +
          '<td class="num">' + r.calls + '</td>' +
          '<td>' + chip + '</td>' +
          '<td style="min-width:120px"><div class="usebar"><i style="width:' + Math.min(100, r.usage) + '%"></i></div>' +
            '<span class="muted num">' + r.minutes + ' / ' + r.plan.minutes + ' min</span></td>' +
          '<td class="num">$' + r.spend.toLocaleString('en-US') + '</td>' +
          '<td class="num">' + r.gaps + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function gapTable(gaps) {
    if (!gaps.length) return '<p class="empty">Nothing outstanding across the fleet.</p>';
    return '<div class="scroll-x"><table class="data"><thead><tr><th>Question</th><th>Business</th><th>Times asked</th><th></th></tr></thead><tbody>' +
      gaps.slice(0, 10).map(function (g) {
        return '<tr><td>' + U.esc(g.q) + '</td><td class="muted">' + U.esc(g.tenant) + '</td>' +
          '<td class="num">' + g.n + '</td>' +
          '<td style="text-align:right"><button class="btn btn-sm" data-fix="' + U.esc(g.tenantId) + '" data-q="' + U.esc(g.q) + '">Answer it</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function wire() {
    U.$$('.acct-row', host).forEach(function (r) {
      r.addEventListener('click', function () {
        S.setActive(r.getAttribute('data-open'));
        root.App.go('activity');
      });
    });
    U.$$('[data-fix]', host).forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        S.setActive(b.getAttribute('data-fix'));
        root.App.go('studio', 'knowledge', b.getAttribute('data-q'));
      });
    });
  }

  root.Operator = { render: render };
})(typeof window !== 'undefined' ? window : globalThis);
