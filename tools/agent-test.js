/* tools/agent-test.js — scripted conversations run against the agent core.
   node tools/agent-test.js   (add --verbose to print every turn) */
require('../site/js/seed.js');
require('../site/js/agent.js');
var Seed = globalThis.Seed, Agent = globalThis.Agent;
var VERBOSE = process.argv.indexOf('--verbose') !== -1;
var NOW = new Date(2026, 8, 1, 10, 30); // Tue 1 Sep 2026, 10:30

var SCRIPTS = [
  {
    tenant: 'brightleaf', channel: 'phone', name: 'Books a cleaning across several turns',
    turns: [
      { say: 'hi, i need to book a cleaning', expect: /what day|i can do|free/i },
      { say: 'thursday afternoon', expect: /\d(am|pm)/i },
      { say: 'the first one', expect: /your name/i },
      { say: 'my name is Amara Obi', expect: /number/i },
      { say: '0803 555 0119', expect: /shall i lock that in|so that is/i },
      { say: 'yes please', expect: /done/i }
    ],
    wants: { booking: 1 }
  },
  {
    tenant: 'fadelab', channel: 'phone', name: 'Everything in one sentence',
    turns: [
      { say: 'book me a skin fade friday at 5pm, my name is Dave, 08031234567', expect: /shall i lock|so that is/i },
      { say: 'yeah', expect: /done/i }
    ],
    wants: { booking: 1 }
  },
  {
    tenant: 'brightleaf', channel: 'phone', name: 'Answers insurance from the knowledge base',
    turns: [{ say: 'do you take my delta dental insurance?', expect: /delta dental/i, intent: 'faq' }]
  },
  {
    tenant: 'brightleaf', channel: 'phone', name: 'Nervous caller gets the reassurance answer',
    turns: [{ say: 'im really scared, does a filling hurt', expect: /numbed|pain/i, intent: 'faq' }]
  },
  {
    tenant: 'marrow', channel: 'phone', name: 'Refuses to give legal advice, books instead',
    turns: [{ say: 'should i take him to court over the house?', expect: /cannot give you legal advice|front desk/i }]
  },
  {
    tenant: 'marrow', channel: 'phone', name: 'Time-critical matter escalates immediately',
    turns: [{ say: 'i need an injunction, im in court tomorrow', expect: /priya|senior clerk/i, intent: 'urgent' }],
    wants: { escalation: 1 }
  },
  {
    tenant: 'brightleaf', channel: 'phone', name: 'Dental emergency is flagged same-day',
    turns: [{ say: 'my face is swollen and its bleeding', expect: /today|emergency/i, intent: 'urgent' }],
    wants: { escalation: 1 }
  },
  {
    tenant: 'fadelab', channel: 'phone', name: 'Quotes a price then offers the booking',
    turns: [
      { say: 'how much for a beard sculpt', expect: /4,500|₦4,500/, intent: 'pricing' },
      { say: 'yes go ahead', expect: /i can do|what day|free/i }
    ]
  },
  {
    tenant: 'fadelab', channel: 'phone', name: 'Opening hours, including the day they are shut',
    turns: [{ say: 'what time do you close on sunday?', expect: /sunday|6pm|closed/i }]
  },
  {
    tenant: 'brightleaf', channel: 'phone', name: 'Takes a message when asked',
    turns: [
      { say: 'can you take a message for dr osei', expect: /pass on/i, intent: 'message' },
      { say: 'the crown he fitted has come loose', expect: /who is it from|from\?/i },
      { say: 'Tunde Bello', expect: /number/i },
      { say: '07700 900461', expect: /logged/i }
    ],
    wants: { message: 1 }
  },
  {
    tenant: 'brightleaf', channel: 'phone', name: 'Asks for a human and is transferred',
    turns: [{ say: 'can i speak to a real person please', expect: /put you through|dana/i, intent: 'human' }],
    wants: { transfer: 1 }
  },
  {
    tenant: 'fadelab', channel: 'phone', name: 'Changes the subject mid-booking',
    turns: [
      { say: 'i want to book a trim', expect: /i can do|which works/i },
      { say: 'actually where are you located', expect: /awolowo|ikoyi/i, intent: 'location' }
    ]
  },
  {
    tenant: 'brightleaf', channel: 'phone', name: 'Refuses a slot outside opening hours',
    turns: [
      { say: 'can i come in saturday at 9am for a filling', expect: /closed|nearest/i }
    ]
  },
  {
    tenant: 'marrow', channel: 'chat', name: 'Quotes a fixed fee from the knowledge base',
    turns: [{ say: 'how much is a divorce', expect: /1,800|£1,800/ }]
  },
  {
    tenant: 'fadelab', channel: 'phone', name: 'Unknown input asks a useful question back',
    turns: [{ say: 'do you sell bicycles', expect: /booking|price|message|another way/i }]
  }
];

var bookings = [];
var pass = 0, fail = 0, failures = [];

SCRIPTS.forEach(function (script) {
  var tenant = Seed.tenants.filter(function (t) { return t.id === script.tenant; })[0];
  var session = Agent.newSession(tenant, script.channel, NOW);
  var counts = {};
  var ok = true, detail = '';
  if (VERBOSE) console.log('\n\x1b[1m' + script.name + '\x1b[0m (' + tenant.name + ')\n  agent: ' + session.turns[0].text);
  script.turns.forEach(function (t, i) {
    if (!ok) return;
    var res = Agent.respond(tenant, session, t.say, { now: NOW, bookings: bookings });
    res.actions.forEach(function (a) {
      counts[a.type] = (counts[a.type] || 0) + 1;
      if (a.type === 'booking') bookings.push(a.booking);
    });
    if (VERBOSE) {
      console.log('  caller: ' + t.say);
      console.log('  agent: ' + res.text);
      console.log('    \x1b[2m[' + res.trace.intent + ' ' + Math.round(res.trace.confidence * 100) + '% · ' + (res.trace.source || '-') + ' · ' + (res.trace.action || '-') + ']\x1b[0m');
    }
    if (t.expect && !t.expect.test(res.text)) { ok = false; detail = 'turn ' + (i + 1) + ' "' + t.say + '" -> "' + res.text + '" did not match ' + t.expect; }
    if (ok && t.intent && res.trace.intent !== t.intent) { ok = false; detail = 'turn ' + (i + 1) + ' intent was "' + res.trace.intent + '", expected "' + t.intent + '"'; }
  });
  if (ok && script.wants) {
    Object.keys(script.wants).forEach(function (k) {
      if ((counts[k] || 0) < script.wants[k]) { ok = false; detail = 'expected ' + script.wants[k] + ' ' + k + ' action(s), got ' + (counts[k] || 0); }
    });
  }
  if (ok) { pass++; console.log('\x1b[32m  ok  \x1b[0m' + script.name); }
  else { fail++; failures.push(script.name + '\n      ' + detail); console.log('\x1b[31m FAIL \x1b[0m' + script.name + '\n      ' + detail); }
});

console.log('\n' + pass + ' passed, ' + fail + ' failed, ' + bookings.length + ' bookings created');
if (fail) { console.log('\nFailures:\n  ' + failures.join('\n  ')); process.exit(1); }
