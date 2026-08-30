/* tools/agent-test.js — scripted conversations run against the agent core.
   node tools/agent-test.js   (add --verbose to print every turn) */
require('../site/js/seed.js');
require('../site/js/agent.js');
var Seed = globalThis.Seed, Agent = globalThis.Agent;
var VERBOSE = process.argv.indexOf('--verbose') !== -1;
var OPEN = new Date(2026, 8, 1, 10, 30);   // Tue 1 Sep 2026, 10:30 — everyone open
var SHUT = new Date(2026, 8, 1, 21, 30);   // same day, 21:30 — everyone closed

var SCRIPTS = [
  { tenant: 'meridian', name: 'Books a service across several turns',
    turns: [
      { say: 'hi, i need to book a full service', expect: /when would suit you/i },
      { say: 'thursday morning', expect: /\d(am|pm)/i },
      { say: 'the first one', expect: /your name/i },
      { say: 'my name is Amara Obi', expect: /number/i },
      { say: '0803 555 0119', expect: /shall i lock that in|so that is/i },
      { say: 'yes please', expect: /done/i }
    ], wants: { booking: 1 } },

  { tenant: 'meridian', name: 'Everything in one sentence',
    turns: [
      { say: 'book an interim service friday at 9am, name is Dave Chen, 916 555 0134', expect: /shall i lock|so that is/i },
      { say: 'yeah', expect: /done/i }
    ], wants: { booking: 1 } },

  { tenant: 'meridian', name: 'Checks a job by licence plate',
    turns: [{ say: 'is my car ready, plate is 7XKD204', expect: /ready to collect|finished/i, intent: 'status' }] },

  { tenant: 'meridian', name: 'Checks a job by name, asked for it first',
    turns: [
      { say: 'any news on my car?', expect: /licence plate|name it was booked/i, intent: 'status' },
      { say: 'it is under Bilal Rahman', expect: /on the ramp|forty minutes/i }
    ] },

  { tenant: 'meridian', name: 'Authorises held work without a human',
    turns: [
      { say: 'checking on my van, 6TRB819', expect: /waiting on you|go-ahead/i },
      { say: 'yes go ahead', expect: /authorised|crack on/i }
    ], wants: { authorise: 1 } },

  { tenant: 'meridian', name: 'Offers to help once, then transfers on insistence',
    turns: [
      { say: 'can i speak to a real person please', expect: /sort that out for you right here/i, intent: 'human' },
      { say: 'no i really want a person', expect: /putting you through|stay on the line/i }
    ], wants: { transfer: 1 } },

  { tenant: 'meridian', name: 'A complaint goes straight to the manager, no deflection',
    turns: [{ say: 'i want to make a complaint, you overcharged me', expect: /dana|sorry/i, intent: 'complaint' }],
    wants: { transfer: 1 } },

  { tenant: 'meridian', name: 'Routes a parts question to the parts desk',
    turns: [
      { say: 'i need to speak to someone about ordering a part', expect: /sort that out/i },
      { say: 'no, put me through', expect: /marcus|putting you through/i }
    ], wants: { transfer: 1 } },

  { tenant: 'meridian', name: 'Gives up gracefully after two misses',
    turns: [
      { say: 'do you sell helicopters', expect: /did you mean|did not quite catch|another way|get that right/i },
      { say: 'no, helicopters, the flying kind', expect: /put you through|outside what i can answer/i }
    ], wants: { transfer: 1, gap: 2 } },

  { tenant: 'meridian', name: 'Stops arguing when the caller is annoyed',
    turns: [
      { say: 'youre not listening to me', expect: /.+/ },
      { say: 'i already said that, this is ridiculous', expect: /not getting this right/i, intent: 'human' }
    ], wants: { transfer: 1 } },

  { tenant: 'meridian', name: 'Takes a callback when the desk is shut', now: SHUT,
    turns: [
      { say: 'put me through to a person', expect: /sort that out|closed/i },
      { say: 'no i want a person now', expect: /closed|call you back|best number/i },
      { say: '916 555 0177', expect: /who shall i say|name/i },
      { say: 'Rita Alvarez', expect: /will call you back|not have to start again/i }
    ], wants: { callback: 1 } },

  { tenant: 'meridian', name: 'Refuses to guess on a safety problem',
    turns: [{ say: 'my brakes have gone and its grinding badly', expect: /stop driving|recovered/i, intent: 'urgent' }],
    wants: { escalation: 1 } },

  { tenant: 'meridian', name: 'Answers the warranty question from the knowledge base',
    turns: [{ say: 'will servicing with you void my manufacturer warranty', expect: /stands|warranty/i, intent: 'faq' }] },

  { tenant: 'meridian', name: 'Quotes a price then offers the booking',
    turns: [
      { say: 'how much is a diagnostic check', expect: /95|ninety-five/i },
      { say: 'yes go ahead', expect: /when would suit you/i }
    ] },

  { tenant: 'meridian', name: 'Asks when before reading out times',
    turns: [
      { say: 'i want to book an interim service', expect: /when would suit you/i, intent: 'book' }
    ] },

  { tenant: 'meridian', name: 'Only offers times once the caller says they do not mind',
    turns: [
      { say: 'can i book a full service', expect: /when would suit you/i },
      { say: 'whenever you have space', expect: /i can do.*\d(am|pm)/i }
    ] },

  { tenant: 'meridian', name: 'A bare service name is a booking request',
    turns: [
      { say: 'interim service', expect: /when would suit you/i, intent: 'book' },
      { say: 'tomorrow at 11am', expect: /your name/i }
    ] },

  { tenant: 'meridian', name: 'Suggests the nearest answer it does have',
    turns: [{ say: 'can i sit and wait while you do it', expect: /waiting room|wait/i }] },

  { tenant: 'brightleaf', name: 'Answers insurance from the knowledge base',
    turns: [{ say: 'do you take my delta dental insurance?', expect: /delta dental/i, intent: 'faq' }] },

  { tenant: 'brightleaf', name: 'Nervous caller gets the reassurance answer',
    turns: [{ say: 'im really scared, does a filling hurt', expect: /numbed|pain/i, intent: 'faq' }] },

  { tenant: 'brightleaf', name: 'Dental emergency is flagged same-day',
    turns: [{ say: 'my face is swollen and its bleeding', expect: /today|emergency/i, intent: 'urgent' }],
    wants: { escalation: 1 } },

  { tenant: 'marrow', name: 'Refuses to give legal advice, books instead',
    turns: [{ say: 'should i take him to court over the house?', expect: /cannot give you legal advice|front desk/i }] },

  { tenant: 'marrow', name: 'Time-critical matter escalates immediately',
    turns: [{ say: 'i need an injunction, im in court tomorrow', expect: /priya|senior clerk/i, intent: 'urgent' }],
    wants: { escalation: 1 } },

  { tenant: 'marrow', name: 'Quotes a fixed fee from the knowledge base',
    turns: [{ say: 'how much is a divorce', expect: /one thousand eight hundred pounds/i }] },

  { tenant: 'fadelab', name: 'Opening hours, including the day they are shut',
    turns: [{ say: 'what time do you close on sunday?', expect: /sunday|6pm|closed/i }] },

  { tenant: 'fadelab', name: 'Changes the subject mid-booking',
    turns: [
      { say: 'i want to book a trim', expect: /when would suit you/i },
      { say: 'actually where are you located', expect: /awolowo|ikoyi/i, intent: 'location' }
    ] },

  { tenant: 'brightleaf', name: 'Refuses a slot outside opening hours',
    turns: [{ say: 'can i come in saturday at 9am for a filling', expect: /closed|nearest/i }] },

  { tenant: 'brightleaf', name: 'Books a cleaning when the caller names the day',
    turns: [
      { say: 'can i book a cleaning', expect: /when would suit you/i },
      { say: 'thursday afternoon', expect: /\d(am|pm)/i },
      { say: 'the first one', expect: /your name/i }
    ] },

  { tenant: 'brightleaf', name: 'Takes a message when asked',
    turns: [
      { say: 'can you take a message for dr osei', expect: /pass on/i, intent: 'message' },
      { say: 'the crown he fitted has come loose', expect: /who is it from|from\?/i },
      { say: 'Tunde Bello', expect: /number/i },
      { say: '07700 900461', expect: /logged/i }
    ], wants: { message: 1 } }
];

var bookings = [];
var pass = 0, fail = 0, failures = [];

SCRIPTS.forEach(function (script) {
  var tenant = Seed.tenants.filter(function (t) { return t.id === script.tenant; })[0];
  var now = script.now || OPEN;
  var session = Agent.newSession(tenant, 'voice', now);
  var counts = {};
  var ok = true, detail = '';
  if (VERBOSE) console.log('\n\x1b[1m' + script.name + '\x1b[0m (' + tenant.name + ')\n  agent: ' + session.turns[0].text);
  script.turns.forEach(function (t, i) {
    if (!ok) return;
    var res = Agent.respond(tenant, session, t.say, { now: now, bookings: bookings });
    res.actions.forEach(function (a) {
      counts[a.type] = (counts[a.type] || 0) + 1;
      if (a.type === 'booking') bookings.push(a.booking);
    });
    if (VERBOSE) {
      console.log('  caller: ' + t.say);
      console.log('  agent: ' + res.text);
      console.log('    \x1b[2m[' + res.trace.intent + ' ' + Math.round(res.trace.confidence * 100) + '% · ' +
        (res.trace.source || '-') + ' · ' + (res.trace.action || '-') + ']\x1b[0m');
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

/* the spoken form must not read symbols aloud */
var m = Seed.tenants[0];
var spoken = Agent.speakable('Brake replacement is $420 & takes 150 minutes', m.currency);
if (/\$|&/.test(spoken)) { fail++; failures.push('speech output still contains symbols: ' + spoken); console.log('\x1b[31m FAIL \x1b[0mspoken output strips symbols'); }
else { pass++; console.log('\x1b[32m  ok  \x1b[0mspoken output strips symbols  \x1b[2m"' + spoken + '"\x1b[0m'); }

/* containment across the seeded fleet should land on the 85% target */
var all = [], contained = 0;
Seed.tenants.forEach(function (t) {
  Seed.history(t, 14).forEach(function (c) { all.push(c); if (c.contained) contained++; });
});
var rate = Math.round((contained / all.length) * 100);
if (rate >= 83 && rate <= 88) { pass++; console.log('\x1b[32m  ok  \x1b[0mfleet containment sits on target  \x1b[2m' + rate + '% of ' + all.length + ' calls\x1b[0m'); }
else { fail++; failures.push('fleet containment ' + rate + '% is outside the 83-88% target band'); console.log('\x1b[31m FAIL \x1b[0mfleet containment ' + rate + '%'); }

console.log('\n' + pass + ' passed, ' + fail + ' failed, ' + bookings.length + ' bookings created');
if (fail) { console.log('\nFailures:\n  ' + failures.join('\n  ')); process.exit(1); }
