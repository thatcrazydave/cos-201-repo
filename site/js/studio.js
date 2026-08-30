/* studio.js — everything the agent knows, editable. Each change writes straight
   to the tenant, so the front desk behaves differently on the very next turn. */
(function (root) {
  'use strict';
  var U = root.UI, S = root.Store, A = root.Agent, Seed = root.Seed;
  var section = 'agent';
  var host = null;

  var SECTIONS = [
    ['agent', 'Agent'],
    ['business', 'Business'],
    ['hours', 'Opening hours'],
    ['services', 'Services'],
    ['knowledge', 'Knowledge'],
    ['team', 'Your team'],
    ['rules', 'Policies & rules'],
    ['launch', 'Go live']
  ];

  function t() { return S.tenant(); }

  function render(el, jumpTo, prefill) {
    host = el || host;
    if (jumpTo) section = jumpTo;
    if (prefill) {
      var x = t();
      var already = x.faqs.filter(function (f) { return f.q.toLowerCase() === String(prefill).toLowerCase(); })[0];
      if (!already) {
        x.faqs.unshift({ q: String(prefill), a: '', tags: String(prefill).toLowerCase().split(/\s+/).filter(function (w) { return w.length > 3; }).slice(0, 4), fresh: true });
        S.touch('faqs');
        U.toast('Added the question — now write the answer', 'spark');
      }
    }
    host.innerHTML =
      '<div class="studio">' +
        '<nav class="studio-nav" aria-label="Studio sections">' +
          SECTIONS.map(function (s) {
            return '<button class="snav" data-sec="' + s[0] + '" aria-current="' + (section === s[0]) + '">' + s[1] + '</button>';
          }).join('') +
        '</nav>' +
        '<div class="studio-panes" id="panes"></div>' +
      '</div>';
    U.$$('.snav', host).forEach(function (b) {
      b.addEventListener('click', function () {
        section = b.getAttribute('data-sec');
        U.$$('.snav', host).forEach(function (x) { x.setAttribute('aria-current', String(x === b)); });
        paint();
      });
    });
    paint();
  }

  function paint() {
    var el = U.$('#panes');
    el.innerHTML = tryStrip() + ({
      agent: agentPane, business: businessPane, hours: hoursPane,
      services: servicesPane, knowledge: knowledgePane, team: teamPane,
      rules: rulesPane, launch: launchPane
    }[section] || agentPane)();
    bindTry();
    bind();
  }

  /* ---- ask it something, right here -------------------------------------- */
  function tryStrip() {
    return '<div class="card tryit"><div class="card-body">' +
      '<div class="eyebrow" style="margin-bottom:8px">Test against these settings</div>' +
      '<div class="row">' +
        '<input type="text" id="tryQ" placeholder="Ask ' + U.esc(t().agent.name) + ' anything a caller might ask…">' +
        '<button class="btn btn-primary" id="tryGo" type="button">Ask</button>' +
      '</div>' +
      '<div class="answer" id="tryA"></div>' +
    '</div></div>';
  }

  function bindTry() {
    var q = U.$('#tryQ'), go = U.$('#tryGo'), a = U.$('#tryA');
    if (!q) return;
    function run() {
      var v = q.value.trim();
      if (!v) return;
      var tn = t();
      var s = A.newSession(tn, 'chat', new Date());
      var res = A.respond(tn, s, v, { now: new Date(), bookings: S.bookings() });
      a.innerHTML = '<div>' + U.esc(res.text) + '</div><div class="src">' +
        U.esc((res.trace.intent || 'unknown') + ' · ' + Math.round(res.trace.confidence * 100) + '% · ' + (res.trace.source || 'no source')) + '</div>';
    }
    go.addEventListener('click', run);
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); run(); } });
  }

  /* ---- panes -------------------------------------------------------------- */
  function card(title, note, body) {
    return '<div class="card"><div class="card-head"><h3>' + U.esc(title) + '</h3>' +
      (note ? '<span class="muted" style="font-size:12.5px;margin-left:auto">' + U.esc(note) + '</span>' : '') +
      '</div><div class="card-body">' + body + '</div></div>';
  }
  function field(label, key, value, hint, type) {
    return '<div class="field"><label for="f_' + key + '">' + U.esc(label) + '</label>' +
      '<input type="' + (type || 'text') + '" id="f_' + key + '" data-bind="' + key + '" value="' + U.esc(value || '') + '">' +
      (hint ? '<span class="hint">' + U.esc(hint) + '</span>' : '') + '</div>';
  }
  function area(label, key, value, hint) {
    return '<div class="field"><label for="f_' + key + '">' + U.esc(label) + '</label>' +
      '<textarea id="f_' + key + '" data-bind="' + key + '">' + U.esc(value || '') + '</textarea>' +
      (hint ? '<span class="hint">' + U.esc(hint) + '</span>' : '') + '</div>';
  }

  function agentPane() {
    var x = t();
    return card('Who answers the phone', 'Heard on every call', 
      '<div class="grid2">' +
        field('Agent name', 'agent.name', x.agent.name, 'The name callers hear.') +
        '<div class="field"><label for="f_style">Manner</label><select class="ctl" id="f_style" data-bind="agent.style">' +
          ['warm', 'brisk', 'formal'].map(function (s) {
            return '<option value="' + s + '"' + (x.agent.style === s ? ' selected' : '') + '>' +
              (s === 'warm' ? 'Warm — unhurried, reassuring' : s === 'brisk' ? 'Brisk — straight to the point' : 'Formal — measured and precise') + '</option>';
          }).join('') + '</select><span class="hint">Sets the wording and the speaking voice.</span></div>' +
      '</div>' +
      '<div style="height:14px"></div>' +
      '<div class="field" style="max-width:340px"><label for="f_endp">Pause before it answers</label>' +
      '<select class="ctl" id="f_endp" data-bind="agent.endpointMs">' +
        [['800', 'Quick — 0.8s, for short calls'], ['1250', 'Natural — 1.25s (default)'], ['2000', 'Patient — 2s, for callers who think aloud']]
          .map(function (o) {
            return '<option value="' + o[0] + '"' + (String(x.agent.endpointMs || 1250) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
          }).join('') +
      '</select><span class="hint">How long a caller can go quiet mid-sentence before the agent takes its turn.</span></div>' +
      '<div style="height:14px"></div>' +
      area('Opening line', 'agent.greeting', x.agent.greeting, 'Leave empty and one is generated from the business name.') +
      '<div style="height:14px"></div>' +
      '<div class="grid2">' +
        field('Sign-off', 'agent.signoff', x.agent.signoff) +
        field('Notes on manner', 'agent.persona', x.agent.persona, 'For your own reference.') +
      '</div>');
  }

  function businessPane() {
    var x = t();
    return card('The business', 'Used in answers about who and where you are',
      '<div class="grid2">' +
        field('Name', 'name', x.name) +
        field('What you do', 'industry', x.industry) +
        field('Phone', 'contact.phone', x.contact.phone) +
        field('Email', 'contact.email', x.contact.email) +
      '</div>' +
      '<div style="height:14px"></div>' +
      field('Address', 'contact.address', x.contact.address) +
      '<div style="height:14px"></div>' +
      '<div class="grid2">' +
        field('Parking and directions', 'contact.parking', x.contact.parking, 'Answered when someone asks how to get to you.') +
        field('Who callers get put through to', 'contact.human', x.contact.human, 'Named on every hand-off.') +
      '</div>' +
      '<div style="height:14px"></div>' +
      '<div class="field" style="max-width:220px"><label for="f_cur">Currency</label>' +
      '<select class="ctl" id="f_cur" data-bind="currency">' +
        Object.keys(A.CURRENCY).map(function (c) {
          return '<option value="' + c + '"' + (x.currency === c ? ' selected' : '') + '>' + c + ' ' + A.CURRENCY[c] + '</option>';
        }).join('') + '</select></div>');
  }

  function hoursPane() {
    var x = t();
    var rows = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(function (d) {
      var h = x.hours[d];
      return '<div class="hours-row' + (h ? '' : ' shut') + '">' +
        '<span class="day">' + Seed.DAY_LABEL[d] + '</span>' +
        '<label class="switch"><input type="checkbox" data-day="' + d + '"' + (h ? ' checked' : '') + '><span class="track"></span>' +
        '<span class="sr">Open on ' + Seed.DAY_LABEL[d] + '</span></label>' +
        '<span class="times">' +
          (h ? '<input type="time" data-hour="' + d + '" data-idx="0" value="' + h[0] + '"> to ' +
               '<input type="time" data-hour="' + d + '" data-idx="1" value="' + h[1] + '">'
             : '<span>Closed</span>') +
        '</span></div>';
    }).join('');
    return card('When you are open', 'The agent answers around the clock either way',
      rows + '<p class="hint" style="margin-top:12px">Outside these hours the agent still picks up: it says you are closed, then books and takes messages as normal.</p>');
  }

  function servicesPane() {
    var x = t();
    var body = x.services.length ? '<div class="rowlist">' + x.services.map(function (s, i) {
      return '<div class="rowitem"><div class="top">' +
        '<input type="text" class="grow" data-svc="' + i + '" data-k="name" value="' + U.esc(s.name) + '" aria-label="Service name">' +
        '<input type="number" style="width:88px" data-svc="' + i + '" data-k="minutes" value="' + s.minutes + '" aria-label="Minutes"><span class="muted" style="font-size:12px">min</span>' +
        '<input type="number" style="width:104px" data-svc="' + i + '" data-k="price" value="' + s.price + '" aria-label="Price"><span class="muted" style="font-size:12px">' + U.esc(A.CURRENCY[x.currency] || '') + '</span>' +
        '<button class="btn btn-sm btn-danger" data-del-svc="' + i + '" type="button" aria-label="Remove ' + U.esc(s.name) + '">' + U.icon('trash') + '</button>' +
        '</div>' +
        '<input type="text" data-svc="' + i + '" data-k="note" value="' + U.esc(s.note || '') + '" placeholder="Anything the agent should add when quoting this" aria-label="Note">' +
      '</div>';
    }).join('') + '</div>' : '<p class="empty">No services yet. Add one and the agent can quote and book it.</p>';
    return card('What you sell', x.services.length + ' service' + (x.services.length === 1 ? '' : 's'),
      body + '<button class="btn btn-sm" id="addSvc" type="button" style="margin-top:12px">' + U.icon('plus') + 'Add a service</button>');
  }

  function knowledgePane() {
    var x = t();
    var body = x.faqs.length ? '<div class="rowlist">' + x.faqs.map(function (f, i) {
      return '<div class="rowitem">' +
        '<div class="top"><input type="text" class="grow" data-faq="' + i + '" data-k="q" value="' + U.esc(f.q) + '" aria-label="Question">' +
        '<button class="btn btn-sm btn-danger" data-del-faq="' + i + '" type="button" aria-label="Remove question">' + U.icon('trash') + '</button></div>' +
        '<textarea data-faq="' + i + '" data-k="a" aria-label="Answer">' + U.esc(f.a) + '</textarea>' +
        '<input type="text" data-faq="' + i + '" data-k="tags" value="' + U.esc((f.tags || []).join(', ')) + '" placeholder="Words a caller might use, comma separated" aria-label="Trigger words">' +
      '</div>';
    }).join('') + '</div>' : '<p class="empty">Nothing in the knowledge base yet. Anything you add here gets answered word for word.</p>';
    return card('Questions you get asked', x.faqs.length + ' answer' + (x.faqs.length === 1 ? '' : 's'),
      body + '<button class="btn btn-sm" id="addFaq" type="button" style="margin-top:12px">' + U.icon('plus') + 'Add an answer</button>');
  }

  function teamPane() {
    var x = t();
    var roster = x.staff || [];
    var body = roster.length ? '<div class="rowlist">' + roster.map(function (m, i) {
      return '<div class="rowitem">' +
        '<div class="top">' +
          '<input type="text" class="grow" data-staff="' + i + '" data-k="name" value="' + U.esc(m.name) + '" aria-label="Name">' +
          '<input type="text" style="width:150px" data-staff="' + i + '" data-k="role" value="' + U.esc(m.role || '') + '" placeholder="Role" aria-label="Role">' +
          '<input type="text" style="width:78px" data-staff="' + i + '" data-k="ext" value="' + U.esc(m.ext || '') + '" placeholder="Ext" aria-label="Extension">' +
          '<button class="btn btn-sm btn-danger" data-del-staff="' + i + '" type="button" aria-label="Remove ' + U.esc(m.name) + '">' + U.icon('trash') + '</button>' +
        '</div>' +
        '<input type="text" data-staff="' + i + '" data-k="skills" value="' + U.esc((m.skills || []).join(', ')) +
          '" placeholder="What they handle — booking, complaint, parts, technical, manager" aria-label="Handles">' +
        '<div class="daypick">' + ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].map(function (d) {
          var on = (m.onDuty || []).indexOf(d) !== -1;
          return '<button type="button" class="dchip' + (on ? ' on' : '') + '" data-duty="' + i + '" data-day="' + d + '" aria-pressed="' + on + '">' +
            Seed.DAY_LABEL[d].slice(0, 3) + '</button>';
        }).join('') + '</div>' +
      '</div>';
    }).join('') + '</div>' : '<p class="empty">Nobody listed yet. Add at least one person so the agent has somewhere to put callers through to.</p>';
    return card('Who callers get put through to', roster.length + ' on the roster',
      body + '<button class="btn btn-sm" id="addStaff" type="button" style="margin-top:12px">' + U.icon('plus') + 'Add someone</button>' +
      '<p class="hint" style="margin-top:10px">The agent picks whoever handles the topic and is on shift. If nobody is, it takes a number and books a callback instead of leaving the caller hanging.</p>');
  }

  function rulesPane() {
    var x = t();
    return card('Policies', null,
      '<div class="grid2">' +
        area('Payment', 'policies.payment', x.policies.payment) +
        area('Cancellations', 'policies.cancellation', x.policies.cancellation, 'Read back when a booking is confirmed.') +
      '</div>') +
      '<div style="height:18px"></div>' +
      card('When to stop and fetch a person', 'Checked before anything else',
        '<div class="grid2">' +
          field('Words that mean it is urgent', 'urgent.keywords', (x.urgent.keywords || []).join(', '), 'Comma separated. Matched before any other routing.') +
          field('Who gets pulled in', 'contact.human', x.contact.human) +
        '</div>' +
        '<div style="height:14px"></div>' +
        area('What the agent says when that happens', 'urgent.message', x.urgent.message,
          'Say what happens next, not just that it is urgent.') +
        '<div style="height:14px"></div>' +
        area('Note for your team', 'escalation.note', x.escalation.note));
  }

  function launchPane() {
    var x = t();
    var snippet = '<script src="https://switchboard.app/desk.js"\n        data-desk="' + x.id + '"\n        data-name="' + x.agent.name + '"><\/script>';
    return card('Put it on your site', 'Copy this into the page footer',
      '<pre style="background:var(--board);color:var(--board-ink);padding:14px;border-radius:10px;overflow-x:auto;font-family:var(--mono);font-size:12.5px;line-height:1.6;margin:0">' + U.esc(snippet) + '</pre>' +
      '<button class="btn btn-sm" id="copySnip" type="button" style="margin-top:10px">Copy</button>') +
    '<div style="height:18px"></div>' +
    card('Forward your phone', 'What callers reach when nobody picks up',
      '<div class="grid2">' +
        '<div><div class="eyebrow">Your number</div><div style="font-family:var(--mono);font-size:16px;margin-top:4px">' + U.esc(x.contact.phone || 'not set') + '</div></div>' +
        '<div><div class="eyebrow">Forward to</div><div style="font-family:var(--mono);font-size:16px;margin-top:4px">+1 415 555 0100</div></div>' +
      '</div>' +
      '<p class="hint" style="margin-top:12px">Set your carrier to divert on no-answer and after hours. Calls land here, and everything the agent does shows up under Activity.</p>') +
    '<div style="height:18px"></div>' +
    card('This business', null,
      '<p class="muted" style="font-size:13.5px">' + U.esc(x.blurb || '') + '</p>' +
      (x.custom || S.get().tenants.length > 1
        ? '<button class="btn btn-sm btn-danger" id="delTenant" type="button" style="margin-top:12px">' + U.icon('trash') + 'Remove ' + U.esc(x.name) + '</button>'
        : ''));
  }

  /* ---- binding ------------------------------------------------------------ */
  function setPath(obj, path, value) {
    var parts = path.split('.'), o = obj;
    for (var i = 0; i < parts.length - 1; i++) { if (!o[parts[i]]) o[parts[i]] = {}; o = o[parts[i]]; }
    o[parts[parts.length - 1]] = value;
  }

  function bind() {
    var x = t();

    U.$$('[data-bind]', host).forEach(function (input) {
      var path = input.getAttribute('data-bind');
      input.addEventListener(input.tagName === 'SELECT' ? 'change' : 'input', function () {
        var v = input.value;
        if (path === 'urgent.keywords') {
          v = v.split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
        }
        setPath(x, path, v);
        S.touch('studio');
      });
    });

    U.$$('[data-day]', host).forEach(function (cb) {
      cb.addEventListener('change', function () {
        var d = cb.getAttribute('data-day');
        x.hours[d] = cb.checked ? ['09:00', '17:00'] : null;
        S.touch('hours');
        paint();
      });
    });
    U.$$('[data-hour]', host).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var d = inp.getAttribute('data-hour'), i = +inp.getAttribute('data-idx');
        if (!x.hours[d]) return;
        x.hours[d][i] = inp.value || (i ? '17:00' : '09:00');
        S.touch('hours');
      });
    });

    U.$$('[data-svc]', host).forEach(function (inp) {
      inp.addEventListener('input', function () {
        var i = +inp.getAttribute('data-svc'), k = inp.getAttribute('data-k');
        x.services[i][k] = (k === 'minutes' || k === 'price') ? (parseInt(inp.value, 10) || 0) : inp.value;
        S.touch('services');
      });
    });
    U.$$('[data-del-svc]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        x.services.splice(+b.getAttribute('data-del-svc'), 1);
        S.touch('services'); paint();
      });
    });
    var addSvc = U.$('#addSvc');
    if (addSvc) addSvc.addEventListener('click', function () {
      x.services.push({ id: 's' + Date.now().toString(36), name: 'New service', minutes: 30, price: 0, note: '' });
      S.touch('services'); paint();
    });

    U.$$('[data-faq]', host).forEach(function (inp) {
      inp.addEventListener('input', function () {
        var i = +inp.getAttribute('data-faq'), k = inp.getAttribute('data-k');
        if (k === 'tags') x.faqs[i].tags = inp.value.split(',').map(function (s) { return s.trim().toLowerCase(); }).filter(Boolean);
        else x.faqs[i][k] = inp.value;
        S.touch('faqs');
      });
    });
    U.$$('[data-del-faq]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        x.faqs.splice(+b.getAttribute('data-del-faq'), 1);
        S.touch('faqs'); paint();
      });
    });
    U.$$('[data-staff]', host).forEach(function (inp) {
      inp.addEventListener('input', function () {
        var i = +inp.getAttribute('data-staff'), k = inp.getAttribute('data-k');
        if (k === 'skills') x.staff[i].skills = inp.value.split(',').map(function (v) { return v.trim().toLowerCase(); }).filter(Boolean);
        else x.staff[i][k] = inp.value;
        S.touch('staff');
      });
    });
    U.$$('[data-duty]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        var i = +b.getAttribute('data-duty'), d = b.getAttribute('data-day');
        var m = x.staff[i];
        m.onDuty = m.onDuty || [];
        var at = m.onDuty.indexOf(d);
        if (at === -1) m.onDuty.push(d); else m.onDuty.splice(at, 1);
        S.touch('staff');
        paint();
      });
    });
    U.$$('[data-del-staff]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        x.staff.splice(+b.getAttribute('data-del-staff'), 1);
        S.touch('staff'); paint();
      });
    });
    var addStaff = U.$('#addStaff');
    if (addStaff) addStaff.addEventListener('click', function () {
      x.staff = x.staff || [];
      x.staff.push({ id: 'p' + Date.now().toString(36), name: 'New colleague', role: 'Reception', ext: '', skills: ['general'], onDuty: ['mon', 'tue', 'wed', 'thu', 'fri'] });
      S.touch('staff'); paint();
    });

    var addFaq = U.$('#addFaq');
    if (addFaq) addFaq.addEventListener('click', function () {
      x.faqs.push({ q: 'A question callers ask', a: 'The answer you want given.', tags: [] });
      S.touch('faqs'); paint();
    });

    var copy = U.$('#copySnip');
    if (copy) copy.addEventListener('click', function () {
      var text = U.$('pre', host).textContent;
      if (root.navigator.clipboard) {
        root.navigator.clipboard.writeText(text).then(function () { U.toast('Snippet copied'); },
          function () { U.toast('Select the snippet to copy it', 'note'); });
      } else { U.toast('Select the snippet to copy it', 'note'); }
    });

    var del = U.$('#delTenant');
    if (del) del.addEventListener('click', function () {
      if (S.get().tenants.length < 2) { U.toast('Keep at least one business', 'alert'); return; }
      var name = x.name;
      S.removeTenant(x.id);
      U.toast(name + ' removed');
    });
  }

  root.Studio = { render: render };
})(typeof window !== 'undefined' ? window : globalThis);
