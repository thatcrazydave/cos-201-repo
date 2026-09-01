/* desk.js — the call. Voice first: the agent speaks, the caller speaks back,
   and when it should stop trying it puts them through to a named person with a
   summary of everything said so far. Typing is the fallback, never the point. */
(function (root) {
  'use strict';
  var U = root.UI, S = root.Store, A = root.Agent, V = root.Voice, Seed = root.Seed;

  var session = null, call = null, channel = 'voice';
  var live = false, busy = false, state = 'idle', missedAudio = 0;
  var outcomes = [], simQueue = [], simName = null;
  var t0 = 0, ticker = null, host = null;

  function tenant() { return S.tenant(); }
  var cap = V.probe();

  /* ---- sample callers, for when there is no microphone ------------------- */
  var SAMPLES = {
    meridian: [
      { id: 'book', label: 'Booking a service', sub: 'Slots, name, number, confirmed',
        lines: ['Hi, I need to book my car in for a full service', 'Thursday morning if you have it', 'The first one is fine', 'My name is Ruth Mbeki', '916 555 0143', 'Yes please, book it'] },
      { id: 'status', label: 'Chasing a job', sub: 'Looked up, then authorised',
        lines: ['Hi, I am chasing my van, the plate is 6TRB819', 'Yes, go ahead with it', 'No that is everything, thanks'] },
      { id: 'angry', label: 'Angry caller, handed over', sub: 'No deflection, straight to Dana',
        lines: ['I want to make a complaint about the work you did', '916 555 0155'] },
      { id: 'human', label: 'Asks for a person', sub: 'One offer to help, then transferred',
        lines: ['Can I speak to a human please', 'No, I want an actual person'] }
    ],
    brightleaf: [
      { id: 'book', label: 'Booking a cleaning', sub: 'Slots, name, number, confirmed',
        lines: ['Hi, can I book a cleaning', 'Thursday afternoon', 'The first one', 'It is Amara Obi', '415 555 0164', 'Yes please'] },
      { id: 'faq', label: 'Nervous caller', sub: 'Answered from the practice’s own words',
        lines: ['I am really scared, does a filling hurt', 'Do you take Delta Dental', 'No that is all, thank you'] }
    ],
    marrow: [
      { id: 'faq', label: 'Cost of a divorce', sub: 'Quoted, then booked in',
        lines: ['How much does a divorce cost', 'Is the first meeting free', 'Yes, book me in'] }
    ],
    fadelab: [
      { id: 'book', label: 'Quick booking', sub: 'Two turns, done',
        lines: ['Book me a skin fade Friday at 5pm, name is Dave, 08031234567', 'Yes'] }
    ]
  };
  function samples() {
    return SAMPLES[tenant().id] || [{
      id: 'generic', label: 'A typical call', sub: 'Hours, then a booking',
      lines: ['What are your opening hours', tenant().services.length ? 'Can I book a ' + tenant().services[0].name.toLowerCase() : 'Can I book in', 'Tomorrow morning']
    }];
  }

  /* ---- shell ------------------------------------------------------------ */
  function render(el) {
    host = el || host;
    var t = tenant();
    var open = A.isOpenNow(t, new Date());
    host.innerHTML =
      '<div class="desk">' +
        '<div class="side">' + sideCol(t, open) + '</div>' +
        '<div class="call" id="callPanel">' + callPanel(t) + '</div>' +
        '<div class="trace-col">' + traceCol() + '</div>' +
      '</div>';
    wire();
    paintStage();
  }

  function sideCol(t, open) {
    return '<div class="card biz-card"><div class="card-body">' +
        '<div class="biz-name">' + U.esc(t.name) + '</div>' +
        '<div class="biz-industry">' + U.esc(t.industry) + '</div>' +
        '<div style="margin-top:11px">' + (open
          ? '<span class="pill pill-live"><i class="dot"></i>Open now</span>'
          : '<span class="pill pill-shut"><i class="dot"></i>Closed &middot; the desk still answers</span>') + '</div>' +
        '<div class="biz-meta">' +
          (t.contact.phone ? '<div>' + U.icon('phone') + '<span>' + U.esc(t.contact.phone) + '</span></div>' : '') +
          (t.contact.address ? '<div>' + U.icon('pin') + '<span>' + U.esc(t.contact.address) + '</span></div>' : '') +
          '<div>' + U.icon('clock') + '<span>' + U.esc(A.hoursSentence(t)) + '</span></div>' +
        '</div>' +
      '</div></div>' +

      '<div class="card"><div class="card-head">' + U.icon('user') + '<h3>Who it can put you through to</h3></div>' +
        '<div class="card-body" style="padding:12px 14px">' + roster(t) + '</div></div>' +

      '<div class="card"><div class="card-head">' + U.icon('play') + '<h3>Play a sample call</h3></div>' +
        '<div class="card-body" style="padding:12px 14px">' +
          '<div class="starters">' + samples().map(function (s) {
            return '<button class="starter" type="button" data-sample="' + U.esc(s.id) + '"><b>' + U.esc(s.label) + '</b>' + U.esc(s.sub) + '</button>';
          }).join('') + '</div>' +
          '<p class="hint" style="margin-top:9px">The agent speaks these out loud. Use them if the microphone is blocked here.</p>' +
        '</div></div>' +

      '<div class="card"><div class="card-head"><h3>Channel</h3></div><div class="card-body" style="padding:12px 14px">' +
        '<div class="channels" role="group" aria-label="Channel">' +
          chanBtn('voice', 'Voice', 'phone') + chanBtn('chat', 'Web chat', 'chat') + chanBtn('sms', 'SMS', 'sms') +
        '</div></div></div>';
  }

  function roster(t) {
    var now = new Date();
    var list = t.staff && t.staff.length ? t.staff : [{ name: t.contact.human || 'the team', role: 'Reception', ext: '', skills: ['general'], onDuty: Seed.DAYS }];
    return '<div class="roster">' + list.map(function (m) {
      var onDuty = !m.onDuty || m.onDuty.indexOf(Seed.DAYS[now.getDay()]) !== -1;
      var free = onDuty && A.isOpenNow(t, now) && !m.inBay;
      return '<div class="rmember">' +
        '<span class="ravatar">' + U.esc(U.initials(m.name)) + '</span>' +
        '<span class="rwho"><b>' + U.esc(m.name) + '</b><span>' + U.esc(m.role || '') + (m.ext ? ' &middot; ext ' + U.esc(m.ext) : '') + '</span></span>' +
        '<span class="pill ' + (free ? 'pill-live' : 'pill-shut') + '"><i class="dot"></i>' +
        (free ? 'free' : (m.inBay ? 'in a bay' : (onDuty ? 'off desk' : 'not in'))) + '</span></div>';
    }).join('') + '</div>';
  }

  function chanBtn(id, label, ic) {
    return '<button class="chan" type="button" data-chan="' + id + '" aria-pressed="' + (channel === id) + '">' + U.icon(ic) + '<span>' + label + '</span></button>';
  }

  function callPanel(t) {
    return '<div class="call-head">' +
        '<div class="avatar">' + U.esc(U.initials(t.agent.name)) + '</div>' +
        '<div class="call-who"><span class="n">' + U.esc(t.agent.name) + '</span><span class="s" id="callSub">not connected</span></div>' +
        '<span class="call-timer" id="callTimer">0:00</span>' +
        '<button class="btn btn-sm btn-ghost" id="endCall" type="button" style="color:var(--board-ink-2)" hidden>End call</button>' +
      '</div>' +
      '<div class="stage" id="stage">' +
        '<button class="orb" id="orb" type="button" aria-label="Start the call">' +
          '<span class="orb-ring"></span><span class="orb-close"></span>' +
          '<span class="orb-core">' + U.icon('phone') + '</span>' +
        '</button>' +
        '<div class="stage-state" id="stageState">Ready to take a call</div>' +
        '<div class="caption" id="caption">Tap to call ' + U.esc(t.agent.name) + '. It answers out loud, you answer back.</div>' +
        '<div class="stage-hint" id="stageHint"></div>' +
      '</div>' +
      '<div class="tape" id="tape" role="log" aria-live="polite" aria-label="Call transcript"></div>' +
      '<div class="chips" id="chips"></div>' +
      '<div class="composer">' +
        '<label class="sr" for="say">Type instead</label>' +
        '<textarea id="say" rows="1" placeholder="or type instead&hellip;"></textarea>' +
        '<button class="icon-btn send" id="send" type="button" title="Send" aria-label="Send">' + U.icon('send') + '</button>' +
      '</div>';
  }

  function traceCol() {
    return '<div class="card"><div class="card-head">' + U.icon('spark') + '<h3>How it decided</h3></div>' +
        '<div class="card-body" style="padding:14px"><div class="trace-list" id="traceList">' +
          '<p class="muted" style="font-size:13px">Each turn is scored against this business’s own services, hours, staff and knowledge. The working shows up here.</p>' +
        '</div></div></div>' +
      '<div class="card"><div class="card-head">' + U.icon('check') + '<h3>Collecting</h3></div>' +
        '<div class="card-body" style="padding:14px"><div class="slotlist" id="slotList"></div></div></div>' +
      '<div class="card"><div class="card-head">' + U.icon('calendar') + '<h3>What came out of it</h3></div>' +
        '<div class="card-body" style="padding:14px;gap:8px;display:flex;flex-direction:column" id="outcomeList">' +
        '<p class="muted" style="font-size:13px">Bookings, messages and hand-offs land here as they happen.</p></div></div>';
  }

  /* ---- wiring ----------------------------------------------------------- */
  function wire() {
    U.$('#orb').addEventListener('click', orbTap);
    U.$('#endCall').addEventListener('click', function () { hangUp('You ended the call'); });
    U.$('#send').addEventListener('click', submit);
    var box = U.$('#say');
    box.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
    });
    box.addEventListener('input', function () {
      box.style.height = 'auto';
      box.style.height = Math.min(110, box.scrollHeight) + 'px';
    });
    U.$$('.chan').forEach(function (b) {
      b.addEventListener('click', function () {
        channel = b.getAttribute('data-chan');
        U.$$('.chan').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        hangUp(null, true);
      });
    });
    U.$$('[data-sample]').forEach(function (b) {
      b.addEventListener('click', function () { playSample(b.getAttribute('data-sample')); });
    });
  }

  function orbTap() {
    if (!live) { startCall(); return; }
    if (call.isListening()) { call.finishTurn(); return; }   // "I'm done — your turn"
    call.interrupt();                                        // cut in, or take the floor back
  }

  /* ---- the call --------------------------------------------------------- */
  function startCall(sampleLines, sampleLabel) {
    if (live) hangUp(null, true);
    var t = tenant();
    session = A.newSession(t, channel, new Date());
    outcomes = [];
    simQueue = sampleLines ? sampleLines.slice() : [];
    simName = sampleLabel || null;
    live = true;
    busy = false;
    U.$('#tape').innerHTML = '';
    U.$('#traceList').innerHTML = '<p class="muted" style="font-size:13px">Each turn is scored against this business’s own services, hours, staff and knowledge. The working shows up here.</p>';
    U.$('#outcomeList').innerHTML = '<p class="muted" style="font-size:13px">Bookings, messages and hand-offs land here as they happen.</p>';
    U.$('#endCall').hidden = false;
    paintSlots();

    sys((channel === 'voice' ? 'Call connected' : channel === 'sms' ? 'SMS thread opened' : 'Web chat opened') +
      ' · ' + U.dayStamp(Date.now()) + ' ' + U.clock(Date.now()) + (simName ? ' · sample: ' + simName : ''));
    U.$('#callSub').textContent = channel === 'voice' ? 'on the line' : channel === 'sms' ? 'over SMS' : 'in the widget';

    missedAudio = 0;
    call = V.call({
      style: t.agent.style,
      endpointMs: parseInt(t.agent.endpointMs, 10) || 1250,
      onState: setState,
      onPartial: function (txt) { setCaption(txt, 'caller'); },
      onHeard: function (txt) { missedAudio = 0; hear(txt); },
      onLevel: function (l) {
        var orb = U.$('#orb');
        if (orb) orb.style.setProperty('--lvl', String(0.9 + l * 0.55));
      },
      /* the ring closes in over the last beat of silence, so the caller can
         see the turn is about to pass back */
      onClosing: function (f) {
        var orb = U.$('#orb');
        if (!orb) return;
        orb.style.setProperty('--close', String(f));
        if (f > 0.02) orb.classList.add('closing'); else orb.classList.remove('closing');
      },
      onBargeIn: function () { sys('You cut in'); },
      onError: function (e) {
        var blocked = e === 'not-allowed' || e === 'service-not-allowed' || e === 'blocked';
        var msg = blocked
          ? 'The microphone is blocked here — type below, or play a sample call.'
          : 'Speech input stopped. Type below, or play a sample call.';
        sys(msg);
        U.toast(msg, 'alert');
        setState('waiting');
      },
      onNothingHeard: function () {
        missedAudio++;
        var line = missedAudio > 1
          ? 'I am still not catching that. Type it below and I will pick it up from there.'
          : 'Sorry, I did not catch that. Say it again for me?';
        bubble('agent', line);
        sayOut(line, missedAudio <= 1);
      },
      onSilence: function () {
        var line = 'Are you still there?';
        bubble('agent', line);
        sayOut(line, true);
      },
      onTimeout: function () { hangUp('No answer — call ended'); }
    });
    call.open();

    t0 = Date.now();
    clearInterval(ticker);
    ticker = setInterval(function () {
      var el = U.$('#callTimer');
      if (!el) { clearInterval(ticker); return; }
      el.textContent = U.mmss(Math.floor((Date.now() - t0) / 1000));
    }, 1000);

    var greeting = session.turns[0].text;
    bubble('agent', greeting);
    sayOut(A.speakable(greeting, t.currency), true, greeting);
  }

  /* speak, then either listen, or feed the next scripted line */
  function sayOut(spoken, expectReply, shown) {
    setCaption(shown || spoken, 'agent');
    if (simQueue.length) {
      call.say(spoken, false, function () { setTimeout(nextSim, 850); });
    } else {
      call.say(spoken, expectReply !== false);
    }
  }

  function nextSim() {
    if (!live || !simQueue.length) return;
    var line = simQueue.shift();
    hear(line);
  }

  function hear(text) {
    if (!live || busy || !text) return;
    busy = true;
    setState('thinking');
    bubble('caller', text);
    setChips([]);
    var t = tenant();
    var res;
    try {
      res = A.respond(t, session, text, { now: new Date(), bookings: S.bookings() });
    } catch (err) {
      busy = false;
      var oops = 'Sorry, something went wrong at my end. Say that again?';
      bubble('agent', oops);
      sayOut(oops, true);
      return;
    }
    var handover = null;
    (res.actions || []).forEach(function (a) { if (a.type === 'transfer') handover = a; });

    setTimeout(function () {
      if (!live) return;
      bubble('agent', res.text);
      pushTrace(res.trace);
      applyActions(res.actions);
      paintSlots();
      busy = false;
      if (handover) {
        simQueue = [];                     // the agent is out of the call now
        sayOut(res.speech, false, res.text);
        setTimeout(function () { runTransfer(handover); }, 900);
        return;
      }
      setChips(res.chips);
      if (res.ended) {
        sayOut(res.speech, false, res.text);
        setTimeout(function () { hangUp('Call ended'); }, 1200);
      } else {
        sayOut(res.speech, true, res.text);
      }
    }, 320);
  }

  function submit() {
    var box = U.$('#say');
    var v = box.value.trim();
    if (!v) return;
    box.value = '';
    box.style.height = 'auto';
    if (!live) { startCall(); setTimeout(function () { hear(v); }, 700); return; }
    if (call) call.hush();
    missedAudio = 0;
    hear(v);
  }

  function hangUp(note, quiet) {
    if (!live) return;
    live = false;
    simQueue = [];
    clearInterval(ticker);
    if (call) call.close();
    if (note) sys(note);
    var el = U.$('#endCall'); if (el) el.hidden = true;
    var sub = U.$('#callSub'); if (sub) sub.textContent = 'not connected';
    if (!quiet) S.archive(session, {
      booked: outcomes.some(function (o) { return o.type === 'booking'; }),
      escalationReason: (outcomes.filter(function (o) { return o.type === 'transfer' || o.type === 'escalation'; })[0] || {}).reason
    });
    setState('idle');
  }

  /* ---- the hand-off ------------------------------------------------------ */
  function runTransfer(action) {
    setState('transferring');
    var who = action.to || {};
    var t = tenant();
    var panel = U.$('#callPanel');
    var veil = U.frag(
      '<div class="handover" id="handover">' +
        '<div class="ho-inner">' +
          '<div class="ho-ring"><span></span><span></span><span></span></div>' +
          '<div class="ho-avatar">' + U.esc(U.initials(who.name || 'Team')) + '</div>' +
          '<div class="ho-name">' + U.esc(who.name || 'the team') + '</div>' +
          '<div class="ho-role">' + U.esc((who.role || '') + (who.ext ? ' · ext ' + who.ext : '')) + '</div>' +
          '<div class="ho-state" id="hoState">Ringing&hellip;</div>' +
          '<div class="ho-card" id="hoCard" hidden></div>' +
          '<button class="btn btn-sm" id="hoDone" type="button" hidden>Back to the desk</button>' +
        '</div>' +
      '</div>');
    panel.appendChild(veil);
    U.$('#hoState').textContent = 'Ringing ext ' + (who.ext || '—') + '…';
    setTimeout(function () {
      var st = U.$('#hoState');
      if (!st) return;
      st.textContent = 'Connected — ' + (who.name || 'the team') + ' has the call';
      st.classList.add('on');
      var sum = action.summary || {};
      var card = U.$('#hoCard');
      card.hidden = false;
      card.innerHTML =
        '<div class="eyebrow" style="margin-bottom:8px">What ' + U.esc((who.name || 'they').split(' ')[0]) + ' sees before speaking</div>' +
        row('Caller', sum.caller) + row('Number', sum.phone) + row('About', (sum.about || '').replace(/_/g, ' ')) +
        (sum.job ? row('Job', sum.job) : '') +
        (sum.collected && sum.collected.length ? row('So far', sum.collected.join(', ')) : '') +
        row('Mood', sum.mood) +
        (sum.said && sum.said.length ? row('Last said', '“' + sum.said[sum.said.length - 1] + '”') : '') +
        row('Reason', sum.reason);
      U.$('#hoDone').hidden = false;
      U.$('#hoDone').addEventListener('click', function () {
        var h = U.$('#handover');
        if (h) h.remove();
        hangUp('Handed to ' + (who.name || 'the team'));
      });
      S.addTransfer({ to: who.name, role: who.role, ext: who.ext, summary: sum, reason: sum.reason });
    }, 2400);
    function row(k, v) {
      return '<div class="ho-row"><span>' + U.esc(k) + '</span><b>' + U.esc(v || '—') + '</b></div>';
    }
  }

  /* ---- stage ------------------------------------------------------------- */
  function setState(s) {
    state = s;
    paintStage();
  }

  function paintStage() {
    var orb = U.$('#orb'), lab = U.$('#stageState'), hint = U.$('#stageHint');
    if (!orb) return;
    var t = tenant();
    orb.className = 'orb ' + state;
    var text = {
      idle: 'Ready to take a call',
      listening: 'Your turn — go ahead',
      thinking: 'Thinking…',
      speaking: t.agent.name + ' is speaking',
      waiting: cap.listen ? 'Your turn — tap to talk' : 'Your turn — type below',
      transferring: 'Putting you through…',
      ended: 'Call ended'
    }[state] || '';
    lab.textContent = text;
    orb.setAttribute('aria-label', live ? (state === 'speaking' ? 'Interrupt' : 'Talk') : 'Start the call');
    var msg = '';
    if (!live) msg = cap.listen ? 'It answers out loud and listens back. The microphone is asked for once.' : (cap.why || '') + ' Play a sample call, or type.';
    else if (state === 'listening') msg = 'Stop talking and it answers. Or tap to send now.';
    else if (state === 'speaking') msg = 'Talk over it, or tap, to cut in.';
    else if (state === 'thinking') msg = '';
    else if (state === 'waiting') msg = cap.listen ? 'Tap the circle when you are ready to speak.' : 'Type your reply below.';
    hint.textContent = msg;
    if (state === 'idle' || state === 'ended') setCaption('Tap to call ' + t.agent.name + '. It answers out loud, you answer back.', null);
    if (state === 'listening') {
      var c = U.$('#caption');
      if (c && (!c.textContent || !c.classList.contains('from-caller'))) setCaption('Go ahead…', 'caller');
    }
  }

  function setCaption(text, who) {
    var c = U.$('#caption');
    if (!c) return;
    c.textContent = text || '';
    c.className = 'caption' + (who ? ' from-' + who : '');
  }

  /* ---- transcript, trace, outcomes --------------------------------------- */
  function bubble(who, text) {
    var tape = U.$('#tape');
    var label = who === 'agent' ? tenant().agent.name : 'Caller';
    tape.appendChild(U.frag('<div class="bubble ' + who + ' enter"><span class="who">' + U.esc(label) +
      '</span><div class="txt">' + U.esc(text) + '</div></div>'));
    tape.scrollTop = tape.scrollHeight;
  }
  function sys(text) {
    var tape = U.$('#tape');
    tape.appendChild(U.frag('<div class="bubble sys"><div class="txt">' + U.esc(text) + '</div></div>'));
    tape.scrollTop = tape.scrollHeight;
  }
  function setChips(list) {
    var h = U.$('#chips');
    if (!h) return;
    h.innerHTML = (list || []).slice(0, 3).map(function (c) {
      return '<button class="chip" type="button">' + U.esc(c) + '</button>';
    }).join('');
    U.$$('.chip', h).forEach(function (b) {
      b.addEventListener('click', function () {
        if (call) call.hush();
        missedAudio = 0;
        hear(b.textContent);
      });
    });
  }

  function playSample(id) {
    var s = samples().filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    startCall(s.lines, s.label);
  }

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
      } else if (a.type === 'callback') {
        S.addCallback({ to: a.to.name, ext: a.to.ext, name: a.name, phone: a.phone, summary: a.summary });
        outcomes.push({ type: 'callback', data: a });
        U.toast('Callback booked for ' + a.to.name, 'phone');
      } else if (a.type === 'transfer') {
        outcomes.push({ type: 'transfer', data: a, reason: (a.summary || {}).reason });
      } else if (a.type === 'authorise') {
        outcomes.push({ type: 'authorise', data: a });
        U.toast('Work authorised on ' + a.job.ref, 'check');
      } else if (a.type === 'escalation') {
        S.addEscalation({ reason: a.reason, to: tenant().contact.human, priority: a.priority });
        outcomes.push({ type: 'escalation', data: a, reason: a.reason });
        U.toast('Flagged to the team', 'alert');
      } else if (a.type === 'gap') {
        S.addGap(a.question);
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
      var d = o.data;
      if (o.type === 'booking') {
        var when = new Date(d.at);
        return card('out-book', 'calendar', 'Booked · ' + d.serviceName,
          U.dayStamp(d.at) + ' at ' + A.fmtTime(when.getHours() * 60 + when.getMinutes()) + ' · ' + d.name + ' · ' + A.money(d.price, t.currency));
      }
      if (o.type === 'message') return card('out-msg', 'note', 'Message taken', d.from + ' · ' + d.phone);
      if (o.type === 'callback') return card('out-msg', 'phone', 'Callback booked', d.to.name + ' will ring ' + d.phone);
      if (o.type === 'transfer') return card('out-esc', 'transfer', 'Handed to ' + (d.to.name || 'the team'), (d.summary || {}).reason || '');
      if (o.type === 'authorise') return card('out-book', 'check', 'Work authorised', d.job.ref + ' · ' + d.job.work);
      if (o.type === 'cancel') return card('out-msg', 'close', 'Booking cancelled', 'removed from the diary');
      return card('out-esc', 'alert', 'Escalated', d.reason || '');
    }).join('');
    function card(cls, ic, title, sub) {
      return '<div class="outcome ' + cls + '">' + U.icon(ic) + '<div><b>' + U.esc(title) + '</b><span>' + U.esc(sub) + '</span></div></div>';
    }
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
    el.insertBefore(U.frag(
      '<div class="trace-item">' +
        '<div class="trace-top"><span class="trace-intent">' + U.esc(tr.intent || 'unknown') + '</span>' +
        '<span class="trace-conf">' + pct + '%</span></div>' +
        '<div class="meter"><i style="width:' + pct + '%"></i></div>' +
        '<div class="trace-rows">' + rows + '</div></div>'), el.firstChild);
    while (el.children.length > 8) el.removeChild(el.lastChild);
  }

  function paintSlots() {
    var el = U.$('#slotList');
    if (!el) return;
    var s = session ? session.slots : {};
    var rows = [
      ['Service', s.service ? s.service.name : null],
      ['Day', s.date ? A.fmtDate(s.date, new Date()) : null],
      ['Time', s.time && !s.time.vague ? A.fmtTime(s.time.mins) : null],
      ['Name', s.name || null],
      ['Number', s.phone || null]
    ];
    if (session && session.job) rows.unshift(['Job', session.job.ref]);
    var any = rows.some(function (r) { return r[1]; });
    el.innerHTML = rows.map(function (r) {
      var done = !!r[1];
      return '<div class="slot' + (done ? ' done' : '') + '"><span class="box">' + (done ? U.icon('check') : '') +
        '</span><span>' + r[0] + '</span><span class="val">' + U.esc(r[1] || '—') + '</span></div>';
    }).join('') + (any ? '' : '<p class="muted" style="font-size:12.5px;margin-top:4px">Nothing needed yet. Ask for a booking and watch these fill in.</p>');
  }

  root.Desk = {
    render: render,
    leave: function () { hangUp(null, false); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
