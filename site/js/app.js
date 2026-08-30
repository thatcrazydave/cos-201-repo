/* app.js — the shell: which view is showing, which business is loaded, and the
   wizard that stands up a new front desk from scratch. */
(function (root) {
  'use strict';
  var U = root.UI, S = root.Store, Seed = root.Seed;
  var current = 'desk';

  var PRESETS = {
    clinic: {
      label: 'Clinic or practice',
      industry: 'Clinic',
      services: [
        { id: 'consult', name: 'First consultation', minutes: 30, price: 0, note: 'Free, no obligation.' },
        { id: 'clean', name: 'Routine appointment', minutes: 45, price: 90, note: '' },
        { id: 'emergency', name: 'Emergency visit', minutes: 30, price: 120, note: 'Same-day slots held until 10am.' }
      ],
      faqs: [
        { q: 'Do you take insurance?', a: 'Tell callers which insurers you bill directly.', tags: ['insurance', 'cover', 'covered', 'claim'] },
        { q: 'Are you taking new patients?', a: 'Yes, and the first appointment is a short consultation.', tags: ['new patient', 'accepting', 'taking', 'register'] },
        { q: 'Where do I park?', a: 'Describe the parking here.', tags: ['park', 'parking', 'car'] }
      ],
      urgent: ['bleeding', 'severe', 'swelling', 'chest pain', 'collapsed']
    },
    salon: {
      label: 'Salon, barber or spa',
      industry: 'Salon',
      services: [
        { id: 'cut', name: 'Cut', minutes: 45, price: 40, note: '' },
        { id: 'trim', name: 'Quick trim', minutes: 25, price: 22, note: 'In and out.' },
        { id: 'combo', name: 'The full works', minutes: 75, price: 70, note: '' }
      ],
      faqs: [
        { q: 'Do you take walk-ins?', a: 'We do, but weekends get busy — booking saves the wait.', tags: ['walk in', 'walk-in', 'queue', 'wait'] },
        { q: 'Do you take card?', a: 'Card, cash or transfer.', tags: ['card', 'pay', 'payment', 'cash'] }
      ],
      urgent: []
    },
    trades: {
      label: 'Trades and callouts',
      industry: 'Trade services',
      services: [
        { id: 'callout', name: 'Callout and quote', minutes: 60, price: 0, note: 'Free within ten miles.' },
        { id: 'repair', name: 'Standard repair', minutes: 120, price: 180, note: 'First two hours.' },
        { id: 'emergency', name: 'Emergency callout', minutes: 90, price: 300, note: 'Out of hours.' }
      ],
      faqs: [
        { q: 'How soon can you come out?', a: 'Usually within two working days, sooner for emergencies.', tags: ['how soon', 'when', 'quick', 'today', 'urgent'] },
        { q: 'Do you charge for a quote?', a: 'No, quotes are free within ten miles.', tags: ['quote', 'free', 'estimate', 'charge'] }
      ],
      urgent: ['leak', 'flood', 'gas', 'no heating', 'no power', 'burst']
    },
    pro: {
      label: 'Professional services',
      industry: 'Professional services',
      services: [
        { id: 'consult', name: 'Initial consultation', minutes: 45, price: 0, note: 'Free, no obligation.' },
        { id: 'standard', name: 'Standard engagement', minutes: 60, price: 250, note: 'Charged hourly.' }
      ],
      faqs: [
        { q: 'Is the first meeting free?', a: 'Yes, the first consultation is free and there is no obligation.', tags: ['free', 'first', 'initial', 'consultation'] },
        { q: 'Can you advise me now?', a: 'I am the front desk, so I cannot advise — but I can book you in with someone who can.', tags: ['advice', 'advise', 'should i', 'my case'] }
      ],
      urgent: ['deadline tomorrow', 'court tomorrow', 'served']
    }
  };

  function boot() {
    S.init();
    paintTenants();
    U.$$('.tab').forEach(function (b) {
      b.addEventListener('click', function () { go(b.getAttribute('data-view')); });
    });
    U.$('#tenantSelect').addEventListener('change', function (e) {
      root.Desk.leave();
      S.setActive(e.target.value);
    });
    U.$('#addBusiness').addEventListener('click', wizard);

    S.on(function (state, reason) {
      if (reason === 'tenant' || reason === 'reset') {
        paintTenants();
        renderCurrent();
      } else if (current === 'activity') {
        root.Activity.render(U.$('#view-activity'));
      } else if (current === 'operator') {
        root.Operator.render(U.$('#view-operator'));
      }
    });

    root.document.addEventListener('keydown', function (e) {
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '1') go('desk');
      if (e.key === '2') go('studio');
      if (e.key === '3') go('activity');
      if (e.key === '4') go('operator');
    });

    renderCurrent();
  }

  function paintTenants() {
    var sel = U.$('#tenantSelect');
    var st = S.get();
    sel.innerHTML = st.tenants.map(function (t) {
      return '<option value="' + U.esc(t.id) + '"' + (t.id === st.activeId ? ' selected' : '') + '>' + U.esc(t.name) + '</option>';
    }).join('');
  }

  var pendingSection = null, pendingPrefill = null;

  function go(view, section, prefill) {
    if (section) pendingSection = section;
    if (prefill) pendingPrefill = prefill;
    if (view === current) { renderCurrent(); return; }
    if (current === 'desk') root.Desk.leave();
    current = view;
    U.$$('.tab').forEach(function (b) {
      var on = b.getAttribute('data-view') === view;
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    ['desk', 'studio', 'activity', 'operator'].forEach(function (v) { U.$('#view-' + v).hidden = v !== view; });
    root.scrollTo({ top: 0, behavior: 'auto' });
    renderCurrent();
  }

  function renderCurrent() {
    if (current === 'desk') root.Desk.render(U.$('#view-desk'));
    else if (current === 'studio') {
      var sec = pendingSection, pre = pendingPrefill;
      pendingSection = null; pendingPrefill = null;
      root.Studio.render(U.$('#view-studio'), sec, pre);
    } else if (current === 'operator') root.Operator.render(U.$('#view-operator'));
    else root.Activity.render(U.$('#view-activity'));
  }

  /* ---- new business wizard ------------------------------------------------ */
  function wizard() {
    var step = 0;
    var draft = { name: '', preset: 'clinic', currency: 'USD', agentName: 'Alex', style: 'warm', pattern: 'weekdays' };
    var close = U.modal(shell(), mount);

    function shell() {
      return '<div class="modal-head"><h2 style="font-size:19px">Stand up a front desk</h2>' +
        '<p class="muted" style="font-size:13.5px;margin-top:4px">Four questions. You can change all of it afterwards.</p>' +
        '<div class="steps">' + [0, 1, 2, 3].map(function (i) { return '<i class="' + (i <= step ? 'on' : '') + '"></i>'; }).join('') + '</div></div>' +
        '<div class="modal-body" id="wizBody">' + body() + '</div>' +
        '<div class="modal-foot">' +
          (step > 0 ? '<button class="btn" id="wizBack" type="button">Back</button>' : '') +
          '<button class="btn btn-primary" id="wizNext" type="button">' + (step === 3 ? 'Open the desk' : 'Continue') + '</button>' +
        '</div>';
    }

    function body() {
      if (step === 0) {
        return '<div class="field"><label for="wName">What is the business called?</label>' +
          '<input type="text" id="wName" value="' + U.esc(draft.name) + '" placeholder="Ardent Physio"></div>' +
          '<div class="field"><label for="wCur">Currency</label><select class="ctl" id="wCur">' +
            Object.keys(root.Agent.CURRENCY).map(function (c) {
              return '<option value="' + c + '"' + (draft.currency === c ? ' selected' : '') + '>' + c + ' ' + root.Agent.CURRENCY[c] + '</option>';
            }).join('') + '</select></div>';
      }
      if (step === 1) {
        return '<div class="field"><label>What kind of business is it?</label>' +
          '<p class="hint">This loads a starting set of services and answers. Edit them in Studio.</p></div>' +
          '<div class="rowlist">' + Object.keys(PRESETS).map(function (k) {
            return '<button class="starter" type="button" data-preset="' + k + '" style="' +
              (draft.preset === k ? 'background:var(--brand-wash);border-color:var(--brand)' : '') + '">' +
              '<b>' + U.esc(PRESETS[k].label) + '</b>' +
              U.esc(PRESETS[k].services.map(function (s) { return s.name; }).join(' · ')) + '</button>';
          }).join('') + '</div>';
      }
      if (step === 2) {
        return '<div class="field"><label>When are you open?</label></div>' +
          '<div class="rowlist">' + [
            ['weekdays', 'Monday to Friday', '9am to 5pm'],
            ['six', 'Monday to Saturday', '9am to 6pm'],
            ['seven', 'Every day', '9am to 8pm']
          ].map(function (o) {
            return '<button class="starter" type="button" data-pattern="' + o[0] + '" style="' +
              (draft.pattern === o[0] ? 'background:var(--brand-wash);border-color:var(--brand)' : '') + '">' +
              '<b>' + o[1] + '</b>' + o[2] + '</button>';
          }).join('') + '</div>' +
          '<p class="hint">The agent answers around the clock either way — outside these hours it says you are closed, then books and takes messages as normal.</p>';
      }
      return '<div class="grid2">' +
        '<div class="field"><label for="wAgent">What should the agent be called?</label>' +
        '<input type="text" id="wAgent" value="' + U.esc(draft.agentName) + '"></div>' +
        '<div class="field"><label for="wStyle">Manner</label><select class="ctl" id="wStyle">' +
          ['warm', 'brisk', 'formal'].map(function (s) {
            return '<option value="' + s + '"' + (draft.style === s ? ' selected' : '') + '>' +
              s.charAt(0).toUpperCase() + s.slice(1) + '</option>';
          }).join('') + '</select></div></div>' +
        '<div class="card" style="background:var(--surface-2);box-shadow:none"><div class="card-body" style="padding:14px">' +
          '<div class="eyebrow">They will hear</div>' +
          '<p style="margin-top:6px;font-size:14.5px">' + U.esc(greetingFor(draft)) + '</p>' +
        '</div></div>';
    }

    function greetingFor(d) {
      var name = d.name || 'the business';
      return d.style === 'formal'
        ? 'Good day, ' + name + ', ' + d.agentName + ' speaking. How may I direct your enquiry?'
        : d.style === 'brisk'
          ? name + ', ' + d.agentName + ' here. What can I do for you?'
          : 'Thanks for calling ' + name + ', this is ' + d.agentName + '. How can I help you today?';
    }

    function mount(box) {
      function repaint() {
        box.innerHTML = shell();
        mount(box);
        var first = box.querySelector('input, button[data-preset], button[data-pattern]');
        if (first) first.focus();
      }
      var n = U.$('#wName', box);
      if (n) n.addEventListener('input', function () { draft.name = n.value; });
      var c = U.$('#wCur', box);
      if (c) c.addEventListener('change', function () { draft.currency = c.value; });
      U.$$('[data-preset]', box).forEach(function (b) {
        b.addEventListener('click', function () { draft.preset = b.getAttribute('data-preset'); repaint(); });
      });
      U.$$('[data-pattern]', box).forEach(function (b) {
        b.addEventListener('click', function () { draft.pattern = b.getAttribute('data-pattern'); repaint(); });
      });
      var a = U.$('#wAgent', box);
      if (a) a.addEventListener('input', function () { draft.agentName = a.value; repaintPreview(); });
      var s = U.$('#wStyle', box);
      if (s) s.addEventListener('change', function () { draft.style = s.value; repaintPreview(); });
      function repaintPreview() {
        var p = box.querySelector('.card-body p');
        if (p) p.textContent = greetingFor(draft);
      }
      var back = U.$('#wizBack', box);
      if (back) back.addEventListener('click', function () { step--; repaint(); });
      U.$('#wizNext', box).addEventListener('click', function () {
        if (step === 0 && !draft.name.trim()) { U.toast('Give the business a name first', 'alert'); return; }
        if (step < 3) { step++; repaint(); return; }
        create();
        close();
      });
    }

    function create() {
      var p = PRESETS[draft.preset];
      var t = Seed.blank(draft.name.trim(), p.industry);
      t.currency = draft.currency;
      t.blurb = 'Set up here in the wizard.';
      t.agent.name = draft.agentName.trim() || 'Alex';
      t.agent.style = draft.style;
      t.agent.greeting = greetingFor(draft);
      t.services = JSON.parse(JSON.stringify(p.services));
      t.faqs = JSON.parse(JSON.stringify(p.faqs));
      t.urgent = {
        keywords: p.urgent.slice(),
        message: p.urgent.length ? 'That sounds like it cannot wait. I am flagging this now so someone comes back to you straight away.' : ''
      };
      t.contact.human = 'the team';
      t.staff = [{ id: 'owner', name: 'the team', role: 'Reception', ext: '1', skills: ['general', 'manager', 'complaint', 'booking'], onDuty: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] }];
      t.policies = { payment: 'Card or cash.', cancellation: '24 hours notice, please.' };
      var h = draft.pattern === 'weekdays' ? Seed.weekdays('09:00', '17:00')
        : draft.pattern === 'six'
          ? { mon: ['09:00', '18:00'], tue: ['09:00', '18:00'], wed: ['09:00', '18:00'], thu: ['09:00', '18:00'], fri: ['09:00', '18:00'], sat: ['09:00', '18:00'], sun: null }
          : { mon: ['09:00', '20:00'], tue: ['09:00', '20:00'], wed: ['09:00', '20:00'], thu: ['09:00', '20:00'], fri: ['09:00', '20:00'], sat: ['09:00', '20:00'], sun: ['09:00', '20:00'] };
      t.hours = h;
      root.Desk.leave();
      S.addTenant(t);
      go('desk');
      U.toast(t.agent.name + ' is on the desk — say something', 'spark');
    }
  }

  root.App = { go: go };

  if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', boot);
  else boot();
})(typeof window !== 'undefined' ? window : globalThis);
