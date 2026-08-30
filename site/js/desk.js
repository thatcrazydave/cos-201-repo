/* desk.js — the front desk: a live call, and a running account of how the
   agent reached every answer. */
(function (root) {
  'use strict';
  var U = root.UI, S = root.Store, A = root.Agent, V = root.Voice;
  var session = null, channel = 'phone', ticking = null, busy = false, listening = false;
  var outcomes = [];
  var host = null;

  function tenant() { return S.tenant(); }

  function statusPill() {
    var t = tenant();
    var open = A.isOpenNow(t, new Date());
    return open
      ? '<span class="pill pill-live"><i class="dot"></i>Open now</span>'
      : '<span class="pill pill-shut"><i class="dot"></i>Closed &middot; Switchboard still answering</span>';
  }

  function starters() {
    var t = tenant();
    var list = [];
    if (t.services.length) list.push({ label: 'Make a booking', say: 'Hi, can I book a ' + t.services[0].name.toLowerCase() + ' for tomorrow afternoon?' });
    if (t.services.length > 1) list.push({ label: 'Ask a price', say: 'How much is a ' + t.services[1].name.toLowerCase() + '?' });
    list.push({ label: 'Check the hours', say: 'Are you open right now?' });
    if (t.faqs.length) list.push({ label: 'Ask a real question', say: t.faqs[0].q });
    if (t.urgent && t.urgent.keywords.length) list.push({ label: 'Something urgent', say: 'I think it is ' + t.urgent.keywords[0] + ', can someone see me today?' });
    list.push({ label: 'Ask for a human', say: 'Can I speak to a real person please?' });
    return list;
  }

  function render(el) {
    host = el || host;
    var t = tenant();
    host.innerHTML =
      '<div class="desk">' +
        '<div class="side">' +
          '<div class="card biz-card"><div class="card-body">' +
            '<div class="biz-name">' + U.esc(t.name) + '</div>' +
            '<div class="biz-industry">' + U.esc(t.industry) + '</div>' +
            '<div style="margin-top:11px">' + statusPill() + '</div>' +
            '<div class="biz-meta">' +
              (t.contact.phone ? '<div>' + U.icon('phone') + '<span>' + U.esc(t.contact.phone) + '</span></div>' : '') +
              (t.contact.address ? '<div>' + U.icon('pin') + '<span>' + U.esc(t.contact.address) + '</span></div>' : '') +
              '<div>' + U.icon('clock') + '<span>' + U.esc(A.hoursSentence(t)) + '</span></div>' +
            '</div>' +
          '</div></div>' +

          '<div class="card"><div class="card-head"><h3>Reach the desk on</h3></div><div class="card-body" style="padding-top:14px">' +
            '<div class="channels" role="group" aria-label="Channel">' +
              chanBtn('phone', 'Phone', 'phone') + chanBtn('chat', 'Web chat', 'chat') + chanBtn('sms', 'SMS', 'sms') +
            '</div>' +
            '<label class="switch" style="margin-top:13px">' +
              '<input type="checkbox" id="voiceToggle"' + (S.get().settings.voice ? ' checked' : '') + (V.canSpeak() ? '' : ' disabled') + '>' +
              '<span class="track"></span><span>' + (V.canSpeak() ? 'Agent speaks out loud' : 'Speech not available here') + '</span>' +
            '</label>' +
          '</div></div>' +

          '<div class="card"><div class="card-head"><h3>Try saying</h3></div><div class="card-body" style="padding-top:14px">' +
            '<div class="starters">' +
              starters().map(function (s) {
                return '<button class="starter" type="button" data-say="' + U.esc(s.say) + '"><b>' + U.esc(s.label) + '</b>' + U.esc(s.say) + '</button>';
              }).join('') +
            '</div>' +
          '</div></div>' +
        '</div>' +

        '<div class="call">' +
          '<div class="call-head">' +
            '<div class="avatar">' + U.esc(U.initials(t.agent.name)) + '</div>' +
            '<div class="call-who"><span class="n">' + U.esc(t.agent.name) + '</span><span class="s" id="callSub">connecting&hellip;</span></div>' +
            '<span class="lamp" id="lamp"></span>' +
            '<span class="call-timer" id="callTimer">0:00</span>' +
            '<button class="btn btn-sm btn-ghost" id="newCall" type="button" style="color:var(--board-ink-2)">End &amp; start over</button>' +
          '</div>' +
          '<div class="tape" id="tape" role="log" aria-live="polite" aria-label="Call transcript"></div>' +
          '<div class="chips" id="chips"></div>' +
          '<div class="composer">' +
            '<label class="sr" for="say">Your message</label>' +
            '<textarea id="say" rows="1" placeholder="Say something to ' + U.esc(t.agent.name) + '&hellip;"></textarea>' +
            (V.canListen() ? '<button class="icon-btn" id="mic" type="button" title="Speak" aria-label="Speak">' + U.icon('mic') + '</button>' : '') +
            '<button class="icon-btn send" id="send" type="button" title="Send" aria-label="Send">' + U.icon('send') + '</button>' +
          '</div>' +
        '</div>' +

        '<div class="trace-col">' +
          '<div class="card"><div class="card-head">' + U.icon('spark') + '<h3>How it decided</h3></div>' +
            '<div class="card-body" style="padding:14px"><div class="trace-list" id="traceList">' +
              '<p class="muted" style="font-size:13px">Every turn is scored against this business’s own services, hours and knowledge. The working shows up here.</p>' +
            '</div></div></div>' +
          '<div class="card"><div class="card-head">' + U.icon('check') + '<h3>Collecting</h3></div>' +
            '<div class="card-body" style="padding:14px"><div class="slotlist" id="slotList"></div></div></div>' +
          '<div class="card"><div class="card-head">' + U.icon('calendar') + '<h3>What came out of it</h3></div>' +
            '<div class="card-body" style="padding:14px;gap:8px;display:flex;flex-direction:column" id="outcomeList"></div></div>' +
        '</div>' +
      '</div>';

    wire();
    start(true);
  }

  function chanBtn(id, label, ic) {
    return '<button class="chan" type="button" data-chan="' + id + '" aria-pressed="' + (channel === id) + '">' + U.icon(ic) + '<span>' + label + '</span></button>';
  }

  function wire() {
    U.$('#send').addEventListener('click', submit);
    var box = U.$('#say');
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
    });
    box.addEventListener('input', function () {
      box.style.height = 'auto';
      box.style.height = Math.min(120, box.scrollHeight) + 'px';
    });
    U.$('#newCall').addEventListener('click', function () { start(false); });
    U.$$('.chan').forEach(function (b) {
      b.addEventListener('click', function () {
        channel = b.getAttribute('data-chan');
        U.$$('.chan').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        start(false);
      });
    });
    U.$$('.starter').forEach(function (b) {
      b.addEventListener('click', function () { send(b.getAttribute('data-say')); });
    });
    var vt = U.$('#voiceToggle');
    if (vt) vt.addEventListener('change', function () {
      S.setSetting('voice', vt.checked);
      if (!vt.checked) V.stop();
    });
    var mic = U.$('#mic');
    if (mic) mic.addEventListener('click', toggleMic);
  }

  /* ---- session ---------------------------------------------------------- */
  function start(first) {
    if (session && !first) archive();
    V.stop();
    session = A.newSession(tenant(), channel, new Date());
    outcomes = [];
    U.$('#tape').innerHTML = '';
    U.$('#outcomeList').innerHTML = '<p class="muted" style="font-size:13px">Bookings, messages and hand-offs land here as they happen.</p>';
    U.$('#traceList').innerHTML = '<p class="muted" style="font-size:13px">Every turn is scored against this business’s own services, hours and knowledge. The working shows up here.</p>';
    paintSlots();
    var label = channel === 'phone' ? 'Call connected' : channel === 'sms' ? 'New SMS thread' : 'Web chat opened';
    sys(label + ' · ' + U.dayStamp(Date.now()) + ' ' + U.clock(Date.now()));
    U.$('#callSub').textContent = channel === 'phone' ? 'on the line' : channel === 'sms' ? 'over SMS' : 'in the web widget';
    bubble('agent', session.turns[0].text);
    speak(session.turns[0].text);
    setChips(defaultChips());
    clearInterval(ticking);
    var t0 = Date.now();
    ticking = setInterval(function () {
      var el = U.$('#callTimer');
      if (!el) { clearInterval(ticking); return; }
      el.textContent = U.mmss(Math.floor((Date.now() - t0) / 1000));
    }, 1000);
  }

  function archive() {
    if (!session) return;
    S.archive(session, { booked: outcomes.some(function (o) { return o.type === 'booking'; }) });
  }

  function defaultChips() {
    var t = tenant();
    var out = [];
    if (t.services.length) out.push('Can I book a ' + t.services[0].name.toLowerCase() + '?');
    out.push('What time do you close?');
    if (t.faqs.length > 1) out.push(t.faqs[1].q);
    return out;
  }

  /* ---- rendering the tape ------------------------------------------------ */
  function bubble(who, text) {
    var tape = U.$('#tape');
    var label = who === 'agent' ? tenant().agent.name : 'You';
    var b = U.frag('<div class="bubble ' + who + ' enter"><span class="who">' + U.esc(label) + '</span><div class="txt">' + U.esc(text) + '</div></div>');
    tape.appendChild(b);
    tape.scrollTop = tape.scrollHeight;
    return b;
  }
  function sys(text) {
    var tape = U.$('#tape');
    tape.appendChild(U.frag('<div class="bubble sys"><div class="txt">' + U.esc(text) + '</div></div>'));
    tape.scrollTop = tape.scrollHeight;
  }
  function typing(on) {
    var tape = U.$('#tape');
    var e = U.$('#typing');
    if (on) {
      if (e) return;
      tape.appendChild(U.frag('<div class="bubble agent" id="typing"><div class="txt typing" style="padding:0"><i></i><i></i><i></i></div></div>'));
      tape.scrollTop = tape.scrollHeight;
    } else if (e) { e.remove(); }
  }
  function setChips(list) {
    var host2 = U.$('#chips');
    host2.innerHTML = (list || []).slice(0, 3).map(function (c) {
      return '<button class="chip" type="button">' + U.esc(c) + '</button>';
    }).join('');
    U.$$('.chip', host2).forEach(function (b) {
      b.addEventListener('click', function () { send(b.textContent); });
    });
  }

  function submit() {
    var box = U.$('#say');
    var v = box.value.trim();
    if (!v) return;
    box.value = '';
    box.style.height = 'auto';
    send(v);
  }

  function send(text) {
    if (busy || !text) return;
    busy = true;
    setChips([]);
    bubble('caller', text);
    typing(true);
    var t = tenant();
    var res;
    try {
      res = A.respond(t, session, text, { now: new Date(), bookings: S.bookings() });
    } catch (err) {
      typing(false);
      busy = false;
      bubble('agent', 'Sorry, something went wrong at my end. Say that again?');
      return;
    }
    var wait = Math.min(1500, 420 + res.text.length * 7);
    setTimeout(function () {
      typing(false);
      bubble('agent', res.text);
      speak(res.text);
      applyActions(res.actions);
      pushTrace(res.trace);
      paintSlots();
      setChips(res.chips && res.chips.length ? res.chips : (session.ended ? [] : null));
      if (session.ended) {
        sys('Call ended · ' + session.turns.length + ' turns');
        U.$('#callSub').textContent = 'call ended';
        var lamp = U.$('#lamp'); if (lamp) lamp.style.animation = 'none', lamp.style.opacity = '.3';
        clearInterval(ticking);
        archive();
      }
      busy = false;
    }, wait);
  }

  function speak(text) {
    if (!S.get().settings.voice) return;
    V.speak(text, tenant().agent.style);
  }

  /* ---- side effects ------------------------------------------------------ */
  function applyActions(actions) {
    (actions || []).forEach(function (a) {
      if (a.type === 'booking') {
        S.addBooking(a.booking);
        outcomes.push({ type: 'booking', data: a.booking });
        U.toast('Booking saved to the diary', 'calendar');
      } else if (a.type === 'cancel') {
        S.cancelBooking(a.bookingId);
        outcomes.push({ type: 'cancel', data: a });
      } else if (a.type === 'message') {
        S.addMessage({ from: a.from, phone: a.phone, body: a.body, channel: channel });
        outcomes.push({ type: 'message', data: a });
        U.toast('Message logged for the team', 'note');
      } else if (a.type === 'transfer') {
        S.addEscalation({ reason: 'Caller asked for a person', to: a.to, priority: 'normal' });
        outcomes.push({ type: 'transfer', data: a });
        sys('Transferring to ' + a.to);
      } else if (a.type === 'escalation') {
        S.addEscalation({ reason: a.reason, to: tenant().contact.human, priority: a.priority });
        outcomes.push({ type: 'escalation', data: a });
        U.toast('Flagged to ' + (tenant().contact.human || 'the team'), 'alert');
      }
    });
    paintOutcomes();
  }

  function paintOutcomes() {
    var el = U.$('#outcomeList');
    if (!el) return;
    if (!outcomes.length) {
      el.innerHTML = '<p class="muted" style="font-size:13px">Bookings, messages and hand-offs land here as they happen.</p>';
      return;
    }
    var t = tenant();
    el.innerHTML = outcomes.map(function (o) {
      if (o.type === 'booking') {
        var b = o.data, d = new Date(b.at);
        return '<div class="outcome out-book">' + U.icon('calendar') +
          '<div><b>Booked &middot; ' + U.esc(b.serviceName) + '</b>' +
          '<span>' + U.esc(U.dayStamp(b.at) + ' at ' + A.fmtTime(d.getHours() * 60 + d.getMinutes()) + ' &middot; ' + b.name + ' &middot; ' + A.money(b.price, t.currency)) + '</span></div></div>';
      }
      if (o.type === 'message') {
        return '<div class="outcome out-msg">' + U.icon('note') +
          '<div><b>Message taken</b><span>' + U.esc(o.data.from + ' &middot; ' + o.data.phone) + '</span></div></div>';
      }
      if (o.type === 'transfer') {
        return '<div class="outcome out-esc">' + U.icon('transfer') +
          '<div><b>Transferred</b><span>' + U.esc('to ' + o.data.to) + '</span></div></div>';
      }
      if (o.type === 'cancel') {
        return '<div class="outcome out-msg">' + U.icon('close') + '<div><b>Booking cancelled</b><span>removed from the diary</span></div></div>';
      }
      return '<div class="outcome out-esc">' + U.icon('alert') +
        '<div><b>Escalated</b><span>' + U.esc(o.data.reason || '') + '</span></div></div>';
    }).join('');
  }

  function pushTrace(tr) {
    var el = U.$('#traceList');
    if (!el || !tr) return;
    if (el.querySelector('p')) el.innerHTML = '';
    var pct = Math.round((tr.confidence || 0) * 100);
    var rows = '';
    var ents = Object.keys(tr.entities || {});
    if (ents.length) {
      rows += '<div><span class="k">Heard</span><span class="v">' + ents.map(function (k) {
        return '<span class="tag">' + U.esc(k + ': ' + tr.entities[k]) + '</span>';
      }).join('') + '</span></div>';
    }
    if (tr.matched && tr.matched.length) {
      rows += '<div><span class="k">Matched</span><span class="v">' + tr.matched.slice(0, 5).map(function (m) {
        return '<span class="tag">' + U.esc(m) + '</span>';
      }).join('') + '</span></div>';
    }
    if (tr.source) rows += '<div><span class="k">Source</span><span class="v">' + U.esc(tr.source) + '</span></div>';
    if (tr.action) rows += '<div><span class="k">Did</span><span class="v">' + U.esc(tr.action.replace(/_/g, ' ')) + '</span></div>';
    var item = U.frag(
      '<div class="trace-item">' +
        '<div class="trace-top"><span class="trace-intent">' + U.esc(tr.intent || 'unknown') + '</span>' +
        '<span class="trace-conf">' + pct + '%</span></div>' +
        '<div class="meter"><i style="width:' + pct + '%"></i></div>' +
        '<div class="trace-rows">' + rows + '</div>' +
      '</div>');
    el.insertBefore(item, el.firstChild);
    while (el.children.length > 8) el.removeChild(el.lastChild);
  }

  function paintSlots() {
    var el = U.$('#slotList');
    if (!el) return;
    var s = session ? session.slots : {};
    var t = tenant();
    var rows = [
      ['Service', s.service ? s.service.name : null],
      ['Day', s.date ? A.fmtDate(s.date, new Date()) : null],
      ['Time', s.time && !s.time.vague ? A.fmtTime(s.time.mins) : null],
      ['Name', s.name || null],
      ['Number', s.phone || null]
    ];
    var any = rows.some(function (r) { return r[1]; });
    el.innerHTML = rows.map(function (r) {
      var done = !!r[1];
      return '<div class="slot' + (done ? ' done' : '') + '">' +
        '<span class="box">' + (done ? U.icon('check') : '') + '</span>' +
        '<span>' + r[0] + '</span>' +
        '<span class="val">' + U.esc(r[1] || '—') + '</span></div>';
    }).join('') + (any ? '' : '<p class="muted" style="font-size:12.5px;margin-top:4px">Nothing needed yet. Ask for a booking and watch these fill in.</p>');
  }

  /* ---- microphone -------------------------------------------------------- */
  function toggleMic() {
    var btn = U.$('#mic');
    if (listening) { V.hush(); return; }
    listening = true;
    btn.classList.add('rec');
    var box = U.$('#say');
    V.listen({
      interim: function (t) { box.value = t; },
      final: function (t) { box.value = t; listening = false; btn.classList.remove('rec'); submit(); },
      end: function () { listening = false; btn.classList.remove('rec'); },
      error: function (e) {
        listening = false;
        btn.classList.remove('rec');
        U.toast(e === 'not-allowed' || e === 'blocked'
          ? 'The microphone is blocked here — type instead'
          : 'Speech input is not available in this browser', 'alert');
      }
    });
  }

  root.Desk = {
    render: render,
    leave: function () { archive(); clearInterval(ticking); V.stop(); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
