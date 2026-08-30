/* activity.js — the business owner's dashboard. The number that matters is
   containment: how many callers got what they needed without a person. Every
   other panel here exists to explain or improve that number. */
(function (root) {
  'use strict';
  var U = root.UI, S = root.Store, A = root.Agent;
  var host = null, openConvo = null;
  var TARGET = 85;

  var INTENT_LABEL = {
    book: 'Booking', status: 'Chasing a job', hours: 'Opening hours', pricing: 'Prices',
    faq: 'A question they had', message: 'Left a message', human: 'Wanted a person',
    services: 'What you offer', location: 'Where you are', urgent: 'Something urgent',
    reschedule: 'Moving a booking', cancel: 'Cancelling', complaint: 'A complaint',
    greeting: 'Just saying hello', unknown: 'Not understood', thanks: 'Thanks', bye: 'Goodbye'
  };
  function label(i) { return INTENT_LABEL[i] || i; }

  function render(el) {
    host = el || host;
    var t = S.tenant();
    var now = new Date();
    var st = S.stats(now);
    var diary = S.bookings().filter(function (b) { return b.at >= now.getTime(); }).sort(function (a, b) { return a.at - b.at; });
    var gaps = S.gaps();
    var delta = st.containment - TARGET;

    host.innerHTML =
      '<div class="page-head">' +
        '<div><h1>' + U.esc(t.name) + '</h1>' +
        '<p class="muted">How the front desk performed over the last fortnight</p></div>' +
      '</div>' +

      /* the headline number, and what it would take to move it */
      '<div class="hero-grid">' +
        '<div class="card hero-card"><div class="card-body">' +
          '<div class="eyebrow">Containment rate</div>' +
          '<div class="hero-n">' + st.containment + '<span>%</span></div>' +
          '<p class="hero-sub">' + st.handled + ' calls answered, ' + (st.handled - st.escalated) +
            ' finished without anyone from your team picking up.</p>' +
          '<div class="target">' +
            '<div class="target-bar"><i style="width:' + Math.min(100, st.containment) + '%"></i>' +
              '<span class="target-mark" style="left:' + TARGET + '%" title="Target"></span></div>' +
            '<div class="target-legend"><span>' + (delta === 0
              ? '<b class="up">exactly on</b> the ' + TARGET + '% target'
              : (delta > 0
                ? '<b class="up">' + delta + ' point' + (delta === 1 ? '' : 's') + ' above</b> the ' + TARGET + '% target'
                : '<b class="down">' + Math.abs(delta) + ' point' + (Math.abs(delta) === 1 ? '' : 's') + ' below</b> the ' + TARGET + '% target')) + '</span></div>' +
          '</div>' +
        '</div></div>' +
        '<div class="kpis kpis-tight">' +
          kpi(st.escalated, 'Passed to a person', st.handled ? Math.round((st.escalated / st.handled) * 100) + '% of calls' : '—') +
          kpi(st.afterHours, 'Answered out of hours', st.handled ? Math.round((st.afterHours / st.handled) * 100) + '% of calls' : '—') +
          kpi(st.booked, 'Bookings taken', diary.length + ' on the books') +
          kpi(U.mmss(st.avgSeconds), 'Average call', 'hello to goodbye') +
          kpi(A.money(st.revenue, t.currency), 'Booked in', 'diary ahead') +
          kpi(gaps.length, 'Unanswered questions', 'fixable in Studio') +
        '</div>' +
      '</div>' +

      '<div style="height:16px"></div>' +
      '<div class="charts">' +
        '<div class="card"><div class="card-head"><h3>Calls a day</h3></div><div class="card-body">' +
          '<div class="legend"><span><i style="background:var(--c1)"></i>Handled by ' + U.esc(t.agent.name) + '</span>' +
          '<span><i style="background:var(--c2)"></i>Passed to a person</span></div>' +
          '<div class="chart" id="chDays">' + dayChart(st) + '<div class="tip" id="tipDays"></div></div>' +
          tableView('Calls a day, as a table', ['Day', 'Handled', 'Passed on'],
            st.days.map(function (d) { return [U.dayStamp(d.date.getTime()), String(d.total - d.escalated), String(d.escalated)]; })) +
        '</div></div>' +
        '<div class="card"><div class="card-head"><h3>What people call about</h3></div><div class="card-body">' +
          (st.intents.length ? '<div class="chart">' + intentChart(st) + '</div>'
            : '<p class="empty">No calls yet.</p>') +
        '</div></div>' +
      '</div>' +

      '<div style="height:16px"></div>' +
      '<div class="charts">' +
        '<div class="card"><div class="card-head"><h3>When calls come in</h3>' +
          '<span class="muted" style="font-size:12.5px;margin-left:auto">shaded band is when you are open</span></div>' +
          '<div class="card-body"><div class="chart" id="chHours">' + hourChart(st, t) + '<div class="tip" id="tipHours"></div></div>' +
          '<p class="hint" style="margin-top:10px">' + outOfHoursNote(st) + '</p></div></div>' +
        '<div class="card"><div class="card-head">' + U.icon('transfer') + '<h3>Why calls needed a person</h3></div>' +
          '<div class="card-body">' + reasonList(st) + '</div></div>' +
      '</div>' +

      '<div style="height:16px"></div>' +
      '<div class="card"><div class="card-head">' + U.icon('spark') + '<h3>Questions it could not answer</h3>' +
        '<span class="muted" style="font-size:12.5px;margin-left:auto">answer these and containment goes up</span></div>' +
        '<div class="card-body" style="padding:14px 6px">' + gapTable(gaps) + '</div></div>' +

      '<div style="height:16px"></div>' +
      '<div class="charts">' +
        '<div class="card"><div class="card-head">' + U.icon('calendar') + '<h3>The diary</h3>' +
          '<span class="muted" style="font-size:12.5px;margin-left:auto">' + diary.length + ' upcoming</span></div>' +
          '<div class="card-body" style="padding:14px 6px">' + diaryTable(diary, t) + '</div></div>' +
        '<div class="card"><div class="card-head">' + U.icon('alert') + '<h3>Waiting on your team</h3></div>' +
          '<div class="card-body" style="padding:14px 6px">' + waitingList() + '</div></div>' +
      '</div>' +

      '<div style="height:16px"></div>' +
      '<div class="card"><div class="card-head">' + U.icon('note') + '<h3>Every call</h3>' +
        '<span class="muted" style="font-size:12.5px;margin-left:auto">newest first &middot; click a row for the transcript</span></div>' +
        '<div class="card-body" style="padding:14px 6px">' + convoTable() + '</div></div>';

    wire();
  }

  function kpi(n, l, sub) {
    return '<div class="kpi"><div class="n">' + U.esc(String(n)) + '</div><div class="l">' + U.esc(l) + '</div>' +
      (sub ? '<div class="sub">' + U.esc(sub) + '</div>' : '') + '</div>';
  }

  function tableView(summary, heads, rows) {
    return '<details class="tableview"><summary>' + U.esc(summary) + '</summary><div class="scroll-x"><table class="data"><thead><tr>' +
      heads.map(function (h) { return '<th>' + U.esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + r.map(function (c, i) { return '<td' + (i ? ' class="num"' : '') + '>' + U.esc(c) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div></details>';
  }

  /* ---- charts ------------------------------------------------------------ */
  function dayChart(st) {
    var W = 660, H = 190, L = 30, R = 8, T = 10, B = 26;
    var days = st.days;
    var max = Math.max(4, days.reduce(function (m, d) { return Math.max(m, d.total); }, 0));
    var step = Math.ceil(max / 4); max = step * 4;
    var bw = (W - L - R) / days.length;
    var barW = Math.min(24, bw - 7);
    var y = function (v) { return T + (H - T - B) * (1 - v / max); };
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Calls a day, split by whether a person was needed">';
    for (var g = 0; g <= 4; g++) {
      var gv = step * g;
      svg += '<line class="gridline" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(gv) + '" y2="' + y(gv) + '"/>' +
        '<text class="axis-t" x="' + (L - 7) + '" y="' + (y(gv) + 3.5) + '" text-anchor="end">' + gv + '</text>';
    }
    days.forEach(function (d, i) {
      var cx = L + bw * i + bw / 2, x = cx - barW / 2;
      var handled = d.total - d.escalated;
      if (d.total > 0) {
        if (d.escalated > 0) {
          svg += '<rect x="' + x + '" y="' + y(d.total) + '" width="' + barW + '" height="' +
            Math.max(2, y(handled) - y(d.total) - 2) + '" rx="4" style="fill:var(--c2)"/>';
        }
        if (handled > 0) {
          svg += '<rect x="' + x + '" y="' + y(handled) + '" width="' + barW + '" height="' + (y(0) - y(handled)) +
            '" rx="' + (d.escalated > 0 ? 0 : 4) + '" style="fill:var(--c1)"/>';
          if (d.escalated > 0) svg += '<rect x="' + x + '" y="' + (y(0) - 4) + '" width="' + barW + '" height="4" style="fill:var(--c1)"/>';
        }
      }
      if (i % 2 === 0) {
        svg += '<text class="axis-t" x="' + cx + '" y="' + (H - 8) + '" text-anchor="middle">' +
          A.DAY_FULL[d.date.getDay()].slice(0, 2) + ' ' + d.date.getDate() + '</text>';
      }
      svg += '<rect class="hit" x="' + (L + bw * i) + '" y="' + T + '" width="' + bw + '" height="' + (H - T - B) +
        '" data-label="' + U.esc(U.dayStamp(d.date.getTime())) + '" data-a="' + handled + '" data-b="' + d.escalated + '"/>';
    });
    return svg + '</svg>';
  }

  function intentChart(st) {
    var rows = st.intents.slice(0, 8);
    var max = rows.reduce(function (m, r) { return Math.max(m, r.n); }, 1);
    var rowH = 29, W = 400, barX = 152, H = rows.length * rowH + 6;
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="What callers ask about, most common first">';
    rows.forEach(function (r, i) {
      var yy = i * rowH + 6;
      var w = Math.max(3, (W - barX - 34) * (r.n / max));
      svg += '<text x="0" y="' + (yy + 13) + '" style="font-family:var(--body);font-size:12.5px;fill:var(--ink-2)">' + U.esc(label(r.intent)) + '</text>' +
        '<rect x="' + barX + '" y="' + yy + '" width="' + w + '" height="17" rx="4" style="fill:var(--c1)"/>' +
        '<text class="axis-t" x="' + (barX + w + 7) + '" y="' + (yy + 13) + '" style="fill:var(--ink-2)">' + r.n + '</text>';
    });
    return svg + '</svg>';
  }

  function openWindow(t) {
    var from = 24, to = 0, any = false;
    ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].forEach(function (d) {
      var h = t.hours[d];
      if (!h) return;
      any = true;
      from = Math.min(from, A.toMins(h[0]) / 60);
      to = Math.max(to, A.toMins(h[1]) / 60);
    });
    return any ? [from, to] : null;
  }

  function hourChart(st, t) {
    var W = 660, H = 180, L = 28, R = 8, T = 12, B = 26;
    var max = Math.max(2, st.byHour.reduce(function (m, v) { return Math.max(m, v); }, 0));
    var bw = (W - L - R) / 24;
    var y = function (v) { return T + (H - T - B) * (1 - v / max); };
    var svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Calls by hour of day against opening hours">';
    var win = openWindow(t);
    if (win) svg += '<rect class="band" x="' + (L + bw * win[0]) + '" y="' + T + '" width="' + (bw * (win[1] - win[0])) + '" height="' + (H - T - B) + '" rx="6"/>';
    var tick = Math.max(1, Math.ceil(max / 2));
    for (var g = 0; g <= 2; g++) {
      var gv = Math.min(max, tick * g);
      svg += '<line class="gridline" x1="' + L + '" x2="' + (W - R) + '" y1="' + y(gv) + '" y2="' + y(gv) + '"/>' +
        '<text class="axis-t" x="' + (L - 6) + '" y="' + (y(gv) + 3.5) + '" text-anchor="end">' + gv + '</text>';
    }
    st.byHour.forEach(function (v, h) {
      var x = L + bw * h + 2.5, w = bw - 5;
      if (v > 0) svg += '<rect x="' + x + '" y="' + y(v) + '" width="' + w + '" height="' + (y(0) - y(v)) + '" rx="3" style="fill:var(--c1)"/>';
      if (h % 4 === 0) svg += '<text class="axis-t" x="' + (x + w / 2) + '" y="' + (H - 8) + '" text-anchor="middle">' + A.fmtTime(h * 60) + '</text>';
      svg += '<rect class="hit" x="' + (L + bw * h) + '" y="' + T + '" width="' + bw + '" height="' + (H - T - B) + '" data-h="' + h + '" data-v="' + v + '"/>';
    });
    return svg + '</svg>';
  }

  function outOfHoursNote(st) {
    if (!st.handled) return 'Once calls come in, this shows how many arrive while your door is shut.';
    if (!st.afterHours) return 'Every call so far arrived while you were open.';
    return st.afterHours + ' calls arrived outside your opening hours — ' +
      Math.round((st.afterHours / st.handled) * 100) + '% of everything, and all of it would otherwise have gone to voicemail.';
  }

  /* ---- lists -------------------------------------------------------------- */
  function reasonList(st) {
    if (!st.reasons.length) return '<p class="empty">Nothing has needed a person yet.</p>';
    var top = st.reasons[0].n;
    return '<div class="reasons">' + st.reasons.map(function (r) {
      return '<div class="reason"><div class="reason-top"><span>' + U.esc(r.reason) + '</span><b>' + r.n + '</b></div>' +
        '<div class="meter"><i style="width:' + Math.round((r.n / top) * 100) + '%;background:var(--c2)"></i></div></div>';
    }).join('') + '</div>';
  }

  function gapTable(gaps) {
    if (!gaps.length) return '<p class="empty">Nothing has stumped it yet.</p>';
    return '<div class="scroll-x"><table class="data"><thead><tr><th>What was asked</th><th>Times</th><th></th></tr></thead><tbody>' +
      gaps.slice(0, 8).map(function (g) {
        return '<tr><td>' + U.esc(g.q) + (g.seeded ? '' : ' <span class="pill pill-signal" style="font-size:10.5px">new</span>') + '</td>' +
          '<td class="num">' + g.n + '</td>' +
          '<td style="text-align:right"><button class="btn btn-sm" data-answer="' + U.esc(g.q) + '">Write an answer</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function diaryTable(diary, t) {
    if (!diary.length) return '<p class="empty">Nothing booked yet.</p>';
    return '<div class="scroll-x"><table class="data"><thead><tr><th>When</th><th>Who</th><th>What</th><th></th></tr></thead><tbody>' +
      diary.slice(0, 8).map(function (b) {
        var d = new Date(b.at);
        return '<tr><td class="num">' + U.esc(U.dayStamp(b.at)) + '<br><span class="muted">' +
          U.esc(A.fmtTime(d.getHours() * 60 + d.getMinutes())) + '</span></td>' +
          '<td>' + U.esc(b.name) + (b.phone ? '<br><span class="muted num">' + U.esc(b.phone) + '</span>' : '') + '</td>' +
          '<td>' + U.esc(b.serviceName) + '<br><span class="muted">' + U.esc(A.money(b.price, t.currency)) + '</span></td>' +
          '<td style="text-align:right"><button class="btn btn-sm btn-ghost" data-cancel="' + U.esc(b.id) + '">Cancel</button></td></tr>';
      }).join('') + '</tbody></table></div>';
  }

  function waitingList() {
    var cbs = S.callbacks(), msgs = S.messages(), esc = S.escalations(), tr = S.transfers();
    if (!cbs.length && !msgs.length && !esc.length && !tr.length) {
      return '<p class="empty">Nothing waiting. Callbacks, messages and hand-offs land here.</p>';
    }
    var rows = cbs.map(function (c) {
      return row('pill-signal', 'Callback', U.esc(c.name + ' · ' + c.phone), 'for ' + U.esc(c.to), c.at);
    }).concat(tr.map(function (x) {
      return row('pill-alert', 'Handed over', U.esc(x.reason || 'Transferred'), 'to ' + U.esc(x.to), x.at);
    })).concat(esc.map(function (e) {
      return row(e.priority === 'high' ? 'pill-alert' : 'pill', e.priority === 'high' ? 'Urgent' : 'Flagged', U.esc(e.reason), 'to ' + U.esc(e.to || 'the team'), e.at);
    })).concat(msgs.map(function (m) {
      return row('pill', 'Message', U.esc(m.body), U.esc(m.from + ' · ' + m.phone), m.at);
    }));
    return '<div class="scroll-x"><table class="data"><tbody>' + rows.join('') + '</tbody></table></div>';
    function row(cls, tag, main, sub, at) {
      return '<tr><td style="width:104px"><span class="pill ' + cls + '"><i class="dot"></i>' + tag + '</span></td>' +
        '<td>' + main + '<br><span class="muted">' + sub + '</span></td>' +
        '<td class="num muted" style="width:76px;text-align:right">' + U.esc(U.relative(at)) + '</td></tr>';
    }
  }

  function convoTable() {
    var list = S.conversations().slice().sort(function (a, b) { return b.startedAt - a.startedAt; }).slice(0, 14);
    if (!list.length) return '<p class="empty">No calls recorded yet.</p>';
    return '<div class="scroll-x"><table class="data"><thead><tr><th>When</th><th>Channel</th><th>About</th><th>Turns</th><th>Length</th><th>Outcome</th></tr></thead><tbody>' +
      list.map(function (c) {
        var out = c.escalated ? '<span class="pill pill-alert">Passed on</span>'
          : c.booked ? '<span class="pill pill-live">Booked</span>' : '<span class="pill">Contained</span>';
        return '<tr class="convo-row" data-convo="' + U.esc(c.id) + '">' +
          '<td class="num">' + U.esc(U.relative(c.startedAt)) + '</td>' +
          '<td>' + U.esc(c.channel) + (c.transcript ? ' <span class="muted">· live</span>' : '') + '</td>' +
          '<td>' + U.esc(label(c.intent)) + '</td>' +
          '<td class="num">' + c.turns + '</td>' +
          '<td class="num">' + U.mmss(c.seconds) + '</td>' +
          '<td>' + out + '</td></tr>' +
          (openConvo === c.id
            ? '<tr><td colspan="6">' + (c.transcript
              ? '<div class="transcript">' + c.transcript.map(function (l) {
                  return '<div class="tline ' + l.who + '"><span class="w">' + (l.who === 'agent' ? 'Desk' : 'Caller') +
                    '</span><span class="t">' + U.esc(l.text) + '</span></div>';
                }).join('') + '</div>'
              : '<p class="muted" style="font-size:13px;padding:6px 12px">This one predates the live desk, so no transcript was kept.</p>') + '</td></tr>'
            : '');
      }).join('') + '</tbody></table></div>';
  }

  /* ---- interaction --------------------------------------------------------- */
  function wire() {
    hoverChart('#chDays', '#tipDays', function (el) {
      return '<b>' + el.getAttribute('data-label') + '</b>' +
        '<span class="r"><i style="background:var(--c1)"></i>' + el.getAttribute('data-a') + ' handled</span>' +
        '<span class="r"><i style="background:var(--c2)"></i>' + el.getAttribute('data-b') + ' passed on</span>';
    });
    hoverChart('#chHours', '#tipHours', function (el) {
      var h = +el.getAttribute('data-h');
      return '<b>' + A.fmtTime(h * 60) + '–' + A.fmtTime(((h + 1) % 24) * 60) + '</b>' +
        '<span class="r">' + el.getAttribute('data-v') + ' call' + (el.getAttribute('data-v') === '1' ? '' : 's') + '</span>';
    });
    U.$$('[data-cancel]', host).forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        S.cancelBooking(b.getAttribute('data-cancel'));
        U.toast('Booking cancelled');
      });
    });
    U.$$('[data-answer]', host).forEach(function (b) {
      b.addEventListener('click', function () { root.App.go('studio', 'knowledge', b.getAttribute('data-answer')); });
    });
    U.$$('.convo-row', host).forEach(function (r) {
      r.addEventListener('click', function () {
        var id = r.getAttribute('data-convo');
        openConvo = openConvo === id ? null : id;
        render();
      });
    });
  }

  function hoverChart(sel, tipSel, build) {
    var box = U.$(sel, host);
    if (!box) return;
    var tip = U.$(tipSel, host);
    U.$$('.hit', box).forEach(function (h) {
      h.addEventListener('mouseenter', function () {
        tip.innerHTML = build(h);
        tip.classList.add('on');
        var r = h.getBoundingClientRect(), br = box.getBoundingClientRect();
        tip.style.left = (r.left - br.left + r.width / 2) + 'px';
        tip.style.top = (r.top - br.top - 6) + 'px';
      });
      h.addEventListener('mouseleave', function () { tip.classList.remove('on'); });
    });
    box.addEventListener('mouseleave', function () { tip.classList.remove('on'); });
  }

  root.Activity = { render: render };
})(typeof window !== 'undefined' ? window : globalThis);
