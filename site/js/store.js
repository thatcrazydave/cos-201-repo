/* store.js — one state tree, persisted per browser, with a change subscription.
   Every view reads from here; nothing else holds state. */
(function (root) {
  'use strict';
  var KEY = 'switchboard.v1';
  var listeners = [];
  var state = null;

  function fresh() {
    var tenants = JSON.parse(JSON.stringify(root.Seed.tenants));
    var bookings = [];
    var conversations = [];
    tenants.forEach(function (t) {
      bookings = bookings.concat(root.Seed.upcoming(t, 14));
      conversations = conversations.concat(root.Seed.history(t, 14).map(function (h) {
        h.tenantId = t.id;
        return h;
      }));
    });
    return {
      version: 1,
      tenants: tenants,
      activeId: tenants[0].id,
      bookings: bookings,
      conversations: conversations,
      messages: [],
      escalations: [],
      transfers: [],
      callbacks: [],
      gaps: [],
      settings: { voice: true, showTrace: true }
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return fresh();
      var parsed = JSON.parse(raw);
      if (!parsed || parsed.version !== 1 || !parsed.tenants || !parsed.tenants.length) return fresh();
      // top up seeded diary entries that have fallen into the past
      var now = Date.now();
      var future = parsed.bookings.filter(function (b) { return !b.seeded || b.at > now; });
      parsed.tenants.forEach(function (t) {
        var has = future.some(function (b) { return b.tenantId === t.id && b.seeded; });
        if (!has && !t.custom) future = future.concat(root.Seed.upcoming(t, 14));
      });
      parsed.bookings = future;
      return parsed;
    } catch (e) {
      return fresh();
    }
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode: run in memory */ }
  }

  function emit(reason) {
    save();
    for (var i = 0; i < listeners.length; i++) listeners[i](state, reason);
  }

  var api = {
    init: function () { if (!state) state = load(); return state; },
    get: function () { return state; },
    on: function (fn) { listeners.push(fn); return function () { listeners = listeners.filter(function (l) { return l !== fn; }); }; },
    tenant: function () {
      for (var i = 0; i < state.tenants.length; i++) if (state.tenants[i].id === state.activeId) return state.tenants[i];
      return state.tenants[0];
    },
    setActive: function (id) { state.activeId = id; emit('tenant'); },
    addTenant: function (t) { state.tenants.push(t); state.activeId = t.id; emit('tenant'); },
    removeTenant: function (id) {
      state.tenants = state.tenants.filter(function (t) { return t.id !== id; });
      state.bookings = state.bookings.filter(function (b) { return b.tenantId !== id; });
      state.conversations = state.conversations.filter(function (c) { return c.tenantId !== id; });
      if (state.activeId === id) state.activeId = state.tenants[0].id;
      emit('tenant');
    },
    touch: function (reason) { emit(reason || 'update'); },
    setSetting: function (k, v) { state.settings[k] = v; emit('settings'); },

    bookings: function (id) {
      return state.bookings.filter(function (b) { return b.tenantId === (id || state.activeId) && !b.cancelled; });
    },
    addBooking: function (b) { state.bookings.push(b); emit('booking'); },
    cancelBooking: function (id) {
      state.bookings.forEach(function (b) { if (b.id === id) b.cancelled = true; });
      emit('booking');
    },
    addMessage: function (m) {
      m.id = 'm' + Date.now().toString(36);
      m.tenantId = state.activeId;
      m.at = Date.now();
      m.read = false;
      state.messages.unshift(m);
      emit('message');
    },
    addTransfer: function (rec) {
      rec.id = 't' + Date.now().toString(36);
      rec.tenantId = state.activeId;
      rec.at = Date.now();
      state.transfers.unshift(rec);
      emit('transfer');
    },
    addCallback: function (rec) {
      rec.id = 'cb' + Date.now().toString(36);
      rec.tenantId = state.activeId;
      rec.at = Date.now();
      rec.done = false;
      state.callbacks.unshift(rec);
      emit('callback');
    },
    /* every question the agent could not answer, counted — this is the list
       that closes the gap between today's containment and the target */
    addGap: function (question) {
      var key = String(question).trim().toLowerCase();
      if (key.length < 4) return;
      var row = null;
      for (var i = 0; i < state.gaps.length; i++) {
        if (state.gaps[i].tenantId === state.activeId && state.gaps[i].key === key) row = state.gaps[i];
      }
      if (row) { row.n++; row.at = Date.now(); }
      else state.gaps.push({ tenantId: state.activeId, key: key, q: String(question).trim(), n: 1, at: Date.now() });
      emit('gap');
    },
    addEscalation: function (e) {
      e.id = 'e' + Date.now().toString(36);
      e.tenantId = state.activeId;
      e.at = Date.now();
      state.escalations.unshift(e);
      emit('escalation');
    },
    messages: function () { return state.messages.filter(function (m) { return m.tenantId === state.activeId; }); },
    escalations: function () { return state.escalations.filter(function (e) { return e.tenantId === state.activeId; }); },
    transfers: function (id) { return state.transfers.filter(function (t) { return t.tenantId === (id || state.activeId); }); },
    callbacks: function (id) { return state.callbacks.filter(function (c) { return c.tenantId === (id || state.activeId); }); },
    gaps: function (id) {
      var tid = id || state.activeId;
      var t = null;
      for (var i = 0; i < state.tenants.length; i++) if (state.tenants[i].id === tid) t = state.tenants[i];
      var seeded = (t && t.gaps ? t.gaps : []).map(function (g) { return { q: g.q, n: g.n, seeded: true }; });
      var live = state.gaps.filter(function (g) { return g.tenantId === tid; }).map(function (g) { return { q: g.q, n: g.n, at: g.at }; });
      return live.concat(seeded).sort(function (a, b) { return b.n - a.n; });
    },

    /* fold a finished live session into the record the dashboard reads */
    archive: function (session, outcome) {
      if (!session || session.turns.length < 2) return;
      var callerTurns = session.turns.filter(function (t) { return t.who === 'caller'; });
      if (!callerTurns.length) return;
      var last = session.turns[session.turns.length - 1].at;
      state.conversations.push({
        id: session.id,
        tenantId: session.tenantId,
        startedAt: session.startedAt,
        channel: session.channel,
        intent: session.intent || 'unknown',
        turns: session.turns.length,
        seconds: Math.max(20, Math.round((last - session.startedAt) / 1000)),
        contained: !session.escalated,
        escalated: !!session.escalated,
        escalationReason: outcome && outcome.escalationReason ? outcome.escalationReason : (session.escalated ? 'Handed to a person during the call' : null),
        booked: !!(outcome && outcome.booked),
        transcript: session.turns.map(function (t) { return { who: t.who, text: t.text, trace: t.trace || null }; }),
        live: true
      });
      emit('conversation');
    },
    conversations: function (id) {
      return state.conversations.filter(function (c) { return c.tenantId === (id || state.activeId); });
    },

    /* ---- derived numbers the dashboard shows ---- */
    stats: function (now) {
      now = now || new Date();
      var t = api.tenant();
      var convos = api.conversations();
      var since = now.getTime() - 14 * 86400000;
      var recent = convos.filter(function (c) { return c.startedAt >= since; });
      var handled = recent.length;
      var escalated = recent.filter(function (c) { return c.escalated; }).length;
      var reasons = {};
      recent.forEach(function (c) { if (c.escalated && c.escalationReason) reasons[c.escalationReason] = (reasons[c.escalationReason] || 0) + 1; });
      var booked = recent.filter(function (c) { return c.booked; }).length;
      var afterHours = recent.filter(function (c) {
        var d = new Date(c.startedAt);
        return !root.Agent.isOpenNow(t, d);
      }).length;
      var secs = recent.reduce(function (a, c) { return a + c.seconds; }, 0);
      var byDay = {};
      for (var i = 13; i >= 0; i--) {
        var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        byDay[d.toDateString()] = { date: d, total: 0, escalated: 0 };
      }
      recent.forEach(function (c) {
        var k = new Date(c.startedAt).toDateString();
        if (byDay[k]) { byDay[k].total++; if (c.escalated) byDay[k].escalated++; }
      });
      var byIntent = {};
      recent.forEach(function (c) { byIntent[c.intent] = (byIntent[c.intent] || 0) + 1; });
      var intents = Object.keys(byIntent).map(function (k) { return { intent: k, n: byIntent[k] }; })
        .sort(function (a, b) { return b.n - a.n; });
      var byHour = new Array(24).fill(0);
      recent.forEach(function (c) { byHour[new Date(c.startedAt).getHours()]++; });
      return {
        handled: handled,
        escalated: escalated,
        booked: booked,
        afterHours: afterHours,
        containment: handled ? Math.round(((handled - escalated) / handled) * 100) : 0,
        reasons: Object.keys(reasons).map(function (k) { return { reason: k, n: reasons[k] }; })
          .sort(function (a, b) { return b.n - a.n; }),
        avgSeconds: handled ? Math.round(secs / handled) : 0,
        revenue: api.bookings().filter(function (b) { return b.at >= now.getTime(); })
          .reduce(function (a, b) { return a + (b.price || 0); }, 0),
        days: Object.keys(byDay).map(function (k) { return byDay[k]; }),
        intents: intents,
        byHour: byHour
      };
    },
    /* the whole estate, for whoever runs the platform */
    fleet: function (now) {
      now = now || new Date();
      var since = now.getTime() - 14 * 86400000;
      var rows = state.tenants.map(function (t) {
        var convos = state.conversations.filter(function (c) { return c.tenantId === t.id && c.startedAt >= since; });
        var esc = convos.filter(function (c) { return c.escalated; }).length;
        var secs = convos.reduce(function (a, c) { return a + c.seconds; }, 0);
        var minutes = Math.round(secs / 60);
        var plan = t.plan || { tier: 'Starter', minutes: 600, rate: 0.18 };
        var containment = convos.length ? Math.round(((convos.length - esc) / convos.length) * 100) : 0;
        var gapCount = api.gaps(t.id).reduce(function (a, g) { return a + g.n; }, 0);
        return {
          id: t.id,
          name: t.name,
          industry: t.industry,
          agent: t.agent.name,
          calls: convos.length,
          escalated: esc,
          containment: containment,
          minutes: minutes,
          plan: plan,
          usage: plan.minutes ? Math.round((minutes / plan.minutes) * 100) : 0,
          spend: Math.round(minutes * plan.rate),
          gaps: gapCount,
          bookings: convos.filter(function (c) { return c.booked; }).length,
          health: containment >= 85 ? 'good' : containment >= 75 ? 'watch' : 'poor',
          custom: !!t.custom
        };
      });
      var calls = rows.reduce(function (a, r) { return a + r.calls; }, 0);
      var esc = rows.reduce(function (a, r) { return a + r.escalated; }, 0);
      return {
        rows: rows.sort(function (a, b) { return b.calls - a.calls; }),
        calls: calls,
        escalated: esc,
        containment: calls ? Math.round(((calls - esc) / calls) * 100) : 0,
        minutes: rows.reduce(function (a, r) { return a + r.minutes; }, 0),
        revenue: rows.reduce(function (a, r) { return a + r.spend; }, 0),
        bookings: rows.reduce(function (a, r) { return a + r.bookings; }, 0),
        atRisk: rows.filter(function (r) { return r.health !== 'good'; })
      };
    },
    reset: function () { state = fresh(); emit('reset'); }
  };

  root.Store = api;
})(typeof window !== 'undefined' ? window : globalThis);
