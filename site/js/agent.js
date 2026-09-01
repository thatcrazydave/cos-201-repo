/* agent.js — the front desk itself.
   Deterministic, tenant-driven dialogue: classify -> extract -> fill slots ->
   act -> speak. Every turn emits a trace so the console can show its working. */
(function (root) {
  'use strict';

  var DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var DAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  var CURRENCY = { USD: '$', GBP: '£', EUR: '€', NGN: '₦', CAD: 'CA$', AUD: 'A$', ZAR: 'R', KES: 'KSh', INR: '₹' };

  function money(amount, code) {
    var sym = CURRENCY[code] || '$';
    if (amount === 0) return 'free';
    return sym + Number(amount).toLocaleString('en-US');
  }

  function norm(s) {
    return ' ' + String(s || '').toLowerCase().replace(/[^a-z0-9:'\s\/\.-]/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
  }
  function words(s) { return norm(s).trim().split(' ').filter(Boolean); }

  function hasAny(text, list) {
    for (var i = 0; i < list.length; i++) if (text.indexOf(' ' + list[i]) !== -1 || text.indexOf(list[i] + ' ') !== -1) return list[i];
    return null;
  }
  function countAny(text, list) {
    var n = 0, hit = [];
    for (var i = 0; i < list.length; i++) {
      if (text.indexOf(list[i]) !== -1) {
        // "how much" is far better evidence than a lone "appointment"
        n += list[i].indexOf(' ') !== -1 ? 1.6 : 1;
        hit.push(list[i]);
      }
    }
    return { n: n, hit: hit };
  }

  /* ---- intents --------------------------------------------------------- */
  var INTENTS = [
    { id: 'status', weight: 2.9, kw: ['is my car ready', 'my car ready', 'ready yet', 'is it ready', 'how is my car', 'any news on', 'update on my', 'status of my', 'checking on my', 'progress on my', 'finished with my', 'done with my', 'how is it going with', 'chasing my', 'still working on'] },
    { id: 'complaint', weight: 2.9, kw: ['complaint', 'complain', 'unacceptable', 'disgusted', 'want a refund', 'refund', 'ripped off', 'overcharged', 'not happy', 'unhappy', 'poor service', 'made it worse', 'still not fixed', 'third time'] },
    { id: 'human', weight: 3.2, kw: ['speak to a human', 'real person', 'actual person', 'speak to someone', 'talk to someone',
      'talk to a person', 'speak to a person', 'want a person', 'person please', 'put me through', 'transfer me', 'human',
      'receptionist', 'manager', 'a person', 'somebody real', 'someone else', 'operator', 'representative', 'not a robot', 'not a bot'] },
    { id: 'cancel', weight: 3.0, kw: ['cancel my', 'cancel the', 'cancel an', 'cancel appointment', 'cancel my appointment', 'i want to cancel', 'need to cancel'] },
    { id: 'reschedule', weight: 3.0, kw: ['reschedule', 'move my appointment', 'change my appointment', 'push my appointment', 'different time', 'another day instead'] },
    { id: 'book', weight: 2.6, kw: ['book', 'booking', 'appointment', 'schedule', 'slot', 'availability', 'available', 'fit me in', 'squeeze me in', 'come in', 'reserve', 'get in', 'see someone', 'openings', 'opening', 'make an appointment'] },
    { id: 'pricing', weight: 2.4, kw: ['how much', 'cost', 'costs', 'price', 'prices', 'pricing', 'charge', 'charges', 'fee', 'fees', 'rate', 'rates', 'quote', 'expensive', 'afford'] },
    { id: 'hours', weight: 2.4, kw: ['what time', 'open', 'opening', 'close', 'closing', 'closed', 'hours', 'still open', 'today open', 'weekend', 'sunday', 'saturday'] },
    { id: 'location', weight: 2.3, kw: ['where are you', 'where is', 'address', 'located', 'location', 'directions', 'how do i get', 'find you', 'park', 'parking'] },
    { id: 'services', weight: 2.1, kw: ['what do you do', 'what do you offer', 'services', 'service list', 'treatments', 'options', 'what can you do', 'do you do'] },
    { id: 'message', weight: 2.3, kw: ['leave a message', 'take a message', 'call me back', 'callback', 'call back', 'get back to me', 'pass on a message', 'tell them'] },
    { id: 'greeting', weight: 1.0, kw: ['hello', 'hi ', 'hey', 'good morning', 'good afternoon', 'good evening', 'how are you'] },
    { id: 'bye', weight: 1.6, kw: ['goodbye', 'bye', 'thats all', 'that is all', 'nothing else', 'thank you thats', 'im done', 'that will be all'] },
    { id: 'thanks', weight: 1.0, kw: ['thanks', 'thank you', 'cheers', 'appreciate it', 'brilliant', 'perfect'] }
  ];

  var FRUSTRATION = ['no you are not', 'that is not what i', 'youre not listening', 'you are not listening', 'not what i asked',
    'i already said', 'i just said', 'for the third time', 'again', 'useless', 'stupid', 'this is ridiculous',
    'waste of time', 'just answer', 'forget it', 'seriously'];

  var AFFIRM = ['yes', 'yeah', 'yep', 'yup', 'sure', 'ok', 'okay', 'please do', 'go ahead', 'correct', 'thats right', 'that works', 'sounds good', 'do it', 'confirm', 'book it', 'lets do it', 'perfect', 'great'];
  var ANYTIME = ['whenever', 'any time', 'anytime', 'soonest', 'as soon as', 'asap', 'first available',
    'next available', 'earliest', 'you choose', 'you pick', 'whatever you have', 'what have you got',
    'whats available', 'what is available', 'up to you', 'dont mind', 'do not mind', 'no preference', 'surprise me'];

  var DENY = ['no', 'nope', 'not now', 'dont', 'do not', 'nah', 'cancel that', 'never mind', 'nevermind', 'wrong', 'not right', 'change it'];

  var SERVICE_SYNONYMS = {
    clean: ['clean', 'cleaning', 'checkup', 'check up', 'check-up', 'hygiene', 'scale', 'polish', 'teeth cleaned'],
    filling: ['filling', 'fillings', 'cavity', 'cavities', 'hole', 'decay', 'tooth ache', 'toothache'],
    whitening: ['whitening', 'whiten', 'white', 'bleach', 'brighter'],
    emergency: ['emergency', 'urgent', 'today', 'asap', 'right away', 'pain'],
    consult: ['consult', 'consultation', 'first visit', 'new patient', 'initial', 'meet', 'chat first'],
    divorce: ['divorce', 'separation', 'separate', 'split up', 'dissolution'],
    custody: ['custody', 'access', 'children arrangement', 'child arrangement', 'contact order', 'my kids', 'my children'],
    wills: ['will', 'wills', 'probate', 'estate', 'inheritance', 'testament'],
    mediation: ['mediation', 'mediate', 'mediator'],
    cut: ['fade', 'skin fade', 'haircut', 'hair cut', 'cut my hair', 'taper'],
    trim: ['trim', 'line up', 'line-up', 'lineup', 'shape up', 'tidy up', 'quick one'],
    beard: ['beard', 'shave', 'facial hair', 'moustache', 'goatee'],
    combo: ['cut and beard', 'both', 'the works', 'full', 'everything'],
    kids: ['kid', 'kids', 'child', 'children', 'my son', 'my boy', 'under 12'],
    full: ['full service', 'major service', 'big service', 'annual service', 'yearly service', 'full one'],
    interim: ['interim', 'minor service', 'small service', 'oil change', 'oil and filter', 'basic service', 'six month'],
    inspection: ['inspection', 'safety check', 'mot', 'roadworthy', 'certificate', 'smog', 'emissions'],
    brakes: ['brake', 'brakes', 'pads', 'discs', 'rotors', 'squealing', 'grinding when i stop'],
    diagnostic: ['diagnostic', 'diagnostics', 'engine light', 'check engine', 'warning light', 'fault code', 'scan', 'dashboard light', 'something wrong'],
    tyres: ['tyre', 'tyres', 'tire', 'tires', 'puncture', 'flat', 'tread', 'wheel balance', 'alignment'],
    aircon: ['aircon', 'air con', 'air conditioning', 'ac', 'a/c', 'blowing warm', 'not cold', 'regas', 're-gas']
  };

  function matchService(tenant, text) {
    var best = null, bestScore = 0;
    for (var i = 0; i < tenant.services.length; i++) {
      var svc = tenant.services[i];
      var score = 0, why = [];
      var syn = SERVICE_SYNONYMS[svc.id] || [];
      for (var j = 0; j < syn.length; j++) {
        if (text.indexOf(syn[j]) !== -1) { score += syn[j].indexOf(' ') !== -1 ? 3 : 2; why.push(syn[j]); }
      }
      var nameTokens = words(svc.name).filter(function (w) { return w.length > 3 && ['and', 'with', 'the', 'under'].indexOf(w) === -1; });
      for (var k = 0; k < nameTokens.length; k++) {
        if (text.indexOf(nameTokens[k]) !== -1) { score += 2; why.push(nameTokens[k]); }
      }
      if (score > bestScore) { bestScore = score; best = { service: svc, score: score, why: why }; }
    }
    return bestScore >= 2 ? best : null;
  }

  /* ---- dates and times -------------------------------------------------- */
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }

  function parseDate(text, now) {
    var today = startOfDay(now);
    var m;
    if (/\bday after tomorrow\b/.test(text)) return { date: addDays(today, 2), said: 'day after tomorrow' };
    if (/\btomorrow\b|\btmrw\b/.test(text)) return { date: addDays(today, 1), said: 'tomorrow' };
    if (/\btoday\b|\bthis afternoon\b|\bthis morning\b|\bthis evening\b|\bright now\b|\basap\b/.test(text)) return { date: today, said: 'today' };
    if (/\btonight\b/.test(text)) return { date: today, said: 'tonight' };
    m = text.match(/\bin (\d+) (day|days|week|weeks)\b/);
    if (m) return { date: addDays(today, parseInt(m[1], 10) * (m[2].charAt(0) === 'w' ? 7 : 1)), said: m[0].trim() };
    if (/\bnext week\b/.test(text)) return { date: addDays(today, 7), said: 'next week' };
    if (/\bthis weekend\b|\bweekend\b/.test(text)) {
      var toSat = (6 - today.getDay() + 7) % 7 || 7;
      return { date: addDays(today, toSat), said: 'this weekend' };
    }
    for (var i = 0; i < 7; i++) {
      var re = new RegExp('\\b(next )?(' + DAY_FULL[i].toLowerCase() + '|' + DAYS[i] + ')\\b');
      var hit = text.match(re);
      if (hit) {
        var delta = (i - today.getDay() + 7) % 7;
        if (delta === 0) delta = 7;
        if (hit[1]) delta = delta <= 6 ? delta + 7 : delta;
        return { date: addDays(today, delta), said: hit[0].trim() };
      }
    }
    m = text.match(/\b(\d{1,2})(st|nd|rd|th)\b(?: of)?(?: (january|february|march|april|may|june|july|august|september|october|november|december))?/);
    if (m) {
      var day = parseInt(m[1], 10);
      var month = m[3] ? MONTHS.indexOf(m[3]) : today.getMonth();
      var cand = new Date(today.getFullYear(), month, day);
      if (cand < today) cand = new Date(today.getFullYear() + (m[3] ? 1 : 0), month + (m[3] ? 0 : 1), day);
      return { date: cand, said: m[0].trim() };
    }
    m = text.match(/\b(january|february|march|april|may|june|july|august|september|october|november|december) (\d{1,2})\b/);
    if (m) {
      var c2 = new Date(today.getFullYear(), MONTHS.indexOf(m[1]), parseInt(m[2], 10));
      if (c2 < today) c2 = new Date(today.getFullYear() + 1, MONTHS.indexOf(m[1]), parseInt(m[2], 10));
      return { date: c2, said: m[0].trim() };
    }
    return null;
  }

  var NUMWORD = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };

  function parseTime(text) {
    var m = text.match(/\b(\d{1,2})[:.](\d{2})\s*(am|pm)?\b/);
    if (m) {
      var h = parseInt(m[1], 10), mi = parseInt(m[2], 10);
      if (m[3] === 'pm' && h < 12) h += 12;
      if (m[3] === 'am' && h === 12) h = 0;
      if (!m[3] && h < 8) h += 12;
      return { mins: h * 60 + mi, said: m[0].trim(), vague: false };
    }
    m = text.match(/\b(\d{1,2})\s*(am|pm)\b/);
    if (m) {
      var h2 = parseInt(m[1], 10);
      if (m[2] === 'pm' && h2 < 12) h2 += 12;
      if (m[2] === 'am' && h2 === 12) h2 = 0;
      return { mins: h2 * 60, said: m[0].trim(), vague: false };
    }
    m = text.match(/\b(half past|quarter past|quarter to)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/);
    if (m) {
      var base = NUMWORD[m[2]] || parseInt(m[2], 10);
      if (base < 8) base += 12;
      var off = m[1] === 'half past' ? 30 : (m[1] === 'quarter past' ? 15 : -15);
      if (m[1] === 'quarter to') base += 1;
      return { mins: base * 60 + (m[1] === 'quarter to' ? -15 : off), said: m[0].trim(), vague: false };
    }
    if (/\bnoon\b|\bmidday\b/.test(text)) return { mins: 12 * 60, said: 'noon', vague: false };
    if (/\bfirst thing\b/.test(text)) return { mins: 0, said: 'first thing', vague: true, prefer: 'open' };
    if (/\bmorning\b/.test(text)) return { mins: 10 * 60, said: 'the morning', vague: true, prefer: 'morning' };
    if (/\bafternoon\b/.test(text)) return { mins: 14 * 60, said: 'the afternoon', vague: true, prefer: 'afternoon' };
    if (/\bevening\b|\bafter work\b|\btonight\b/.test(text)) return { mins: 17 * 60 + 30, said: 'the evening', vague: true, prefer: 'evening' };
    m = text.match(/\bat (\d{1,2})\b/);
    if (m) {
      var h3 = parseInt(m[1], 10);
      if (h3 < 8) h3 += 12;
      return { mins: h3 * 60, said: m[0].trim(), vague: false };
    }
    return null;
  }

  function fmtTime(mins) {
    var h = Math.floor(mins / 60), m = mins % 60;
    var ap = h >= 12 ? 'pm' : 'am';
    var hh = h % 12; if (hh === 0) hh = 12;
    return hh + (m ? ':' + (m < 10 ? '0' + m : m) : '') + ap;
  }
  function fmtDate(date, now) {
    var t = startOfDay(now).getTime(), d = startOfDay(date).getTime();
    if (d === t) return 'today';
    if (d === t + 86400000) return 'tomorrow';
    var within = (d - t) / 86400000;
    var label = DAY_FULL[date.getDay()];
    if (within > 0 && within < 7) return label;
    return label + ' the ' + ordinal(date.getDate());
  }
  function ordinal(n) {
    var s = ['th', 'st', 'nd', 'rd'], v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  }
  function toMins(hhmm) { return parseInt(hhmm.slice(0, 2), 10) * 60 + parseInt(hhmm.slice(3, 5), 10); }

  /* ---- availability ----------------------------------------------------- */
  function dayHours(tenant, date) { return tenant.hours[DAYS[date.getDay()]] || null; }

  function isOpenNow(tenant, now) {
    var h = dayHours(tenant, now);
    if (!h) return false;
    var m = now.getHours() * 60 + now.getMinutes();
    return m >= toMins(h[0]) && m < toMins(h[1]);
  }

  function slotFree(tenant, bookings, date, mins, minutes) {
    var h = dayHours(tenant, date);
    if (!h) return { ok: false, why: 'closed' };
    if (mins < toMins(h[0])) return { ok: false, why: 'early' };
    if (mins + minutes > toMins(h[1])) return { ok: false, why: 'late' };
    var key = startOfDay(date).getTime();
    for (var i = 0; i < bookings.length; i++) {
      var b = bookings[i];
      if (b.tenantId !== tenant.id || b.cancelled) continue;
      if (startOfDay(new Date(b.at)).getTime() !== key) continue;
      var bs = new Date(b.at).getHours() * 60 + new Date(b.at).getMinutes();
      if (mins < bs + b.minutes && bs < mins + minutes) return { ok: false, why: 'taken' };
    }
    return { ok: true };
  }

  function suggestSlots(tenant, bookings, fromDate, minutes, prefer, limit, now) {
    var out = [];
    var start = startOfDay(fromDate);
    for (var d = 0; d < 21 && out.length < (limit || 3); d++) {
      var date = addDays(start, d);
      var h = dayHours(tenant, date);
      if (!h) continue;
      var from = toMins(h[0]), to = toMins(h[1]);
      if (startOfDay(now).getTime() === date.getTime()) {
        var nowMins = now.getHours() * 60 + now.getMinutes() + 30;
        from = Math.max(from, Math.ceil(nowMins / 15) * 15);
      }
      if (prefer === 'morning') to = Math.min(to, 12 * 60);
      if (prefer === 'afternoon') from = Math.max(from, 12 * 60);
      if (prefer === 'evening') from = Math.max(from, 16 * 60);
      for (var m = from; m + minutes <= to && out.length < (limit || 3); m += 15) {
        if (slotFree(tenant, bookings, date, m, minutes).ok) {
          out.push({ date: date, mins: m });
          m += Math.max(45, minutes) - 15;
        }
      }
    }
    return out;
  }

  function hoursSentence(tenant) {
    var groups = [], last = null;
    for (var i = 1; i <= 7; i++) {
      var key = DAYS[i % 7];
      var h = tenant.hours[key];
      var sig = h ? h[0] + '-' + h[1] : 'closed';
      if (last && last.sig === sig) last.days.push(key);
      else { last = { sig: sig, days: [key], h: h }; groups.push(last); }
    }
    var parts = groups.map(function (g) {
      var span = g.days.length === 1 ? cap(g.days[0]) : cap(g.days[0]) + ' to ' + cap(g.days[g.days.length - 1]);
      if (!g.h) return span + ' we are closed';
      return span + ' ' + fmtTime(toMins(g.h[0])) + ' to ' + fmtTime(toMins(g.h[1]));
    });
    return parts.join(', ');
  }
  function cap(k) { return DAY_FULL[DAYS.indexOf(k)]; }

  /* ---- knowledge retrieval ---------------------------------------------- */
  var STOP = { the: 1, a: 1, an: 1, is: 1, are: 1, do: 1, does: 1, you: 1, i: 1, my: 1, to: 1, of: 1, for: 1, and: 1, in: 1, on: 1, it: 1, can: 1, will: 1, would: 1, have: 1, has: 1, what: 1, how: 1, me: 1, we: 1, be: 1, at: 1, with: 1, your: 1, if: 1 };

  function retrieveFaq(tenant, text, min) {
    var toks = words(text).filter(function (w) { return !STOP[w] && w.length > 2; });
    var best = null;
    for (var i = 0; i < tenant.faqs.length; i++) {
      var f = tenant.faqs[i], score = 0, why = [];
      for (var t = 0; t < (f.tags || []).length; t++) {
        if (text.indexOf(f.tags[t]) !== -1) { score += f.tags[t].indexOf(' ') !== -1 ? 3.5 : 2.5; why.push(f.tags[t]); }
      }
      var qt = words(f.q).filter(function (w) { return !STOP[w] && w.length > 2; });
      for (var j = 0; j < toks.length; j++) {
        if (qt.indexOf(toks[j]) !== -1 && why.indexOf(toks[j]) === -1) { score += 1.2; why.push(toks[j]); }
      }
      if (!best || score > best.score) best = { faq: f, score: score, why: why };
    }
    return best && best.score >= (min === undefined ? 2.5 : min) ? best : null;
  }

  function classify(tenant, text) {
    var scores = [];
    for (var i = 0; i < INTENTS.length; i++) {
      var it = INTENTS[i];
      var c = countAny(text, it.kw);
      if (c.n) scores.push({ id: it.id, score: c.n * it.weight, hits: c.hit });
    }
    scores.sort(function (a, b) { return b.score - a.score; });
    return scores;
  }

  function extractPhone(text) {
    var m = text.match(/(\+?\d[\d\s().-]{7,}\d)/);
    return m ? m[1].replace(/\s+/g, ' ').trim() : null;
  }
  function extractEmail(text) {
    var m = String(text).match(/[\w.+-]+@[\w-]+\.[\w.]+/);
    return m ? m[0] : null;
  }
  var NAME_CUE = /\b(?:my name is|name is|the name is|name'?s|this is|it'?s|i am|i'm|call me|under)\s+/i;

  function extractName(raw) {
    var m = String(raw).match(/\b(?:my name is|name is|the name is|name'?s|this is|it'?s|i am|i'm|call me|under)\s+([a-z][a-z'-]+(?:\s+[a-z][a-z'-]+)?)/i);
    if (m) return titleCase(m[1]);
    var cleaned = String(raw).trim().replace(/[.,!?]+$/, '');
    if (/^[a-z][a-z'-]*(\s+[a-z][a-z'-]*)?$/i.test(cleaned) && cleaned.length <= 30) {
      var low = cleaned.toLowerCase();
      if (AFFIRM.indexOf(low) === -1 && DENY.indexOf(low) === -1 && !/^(yes|no|ok|sure|hi|hello|hey|thanks|maybe|today|tomorrow)$/i.test(low)) return titleCase(cleaned);
    }
    return null;
  }
  function titleCase(s) {
    return String(s).split(/\s+/).map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }).join(' ');
  }

  /* ---- phrasing --------------------------------------------------------- */
  var STYLE = {
    warm: { ack: ['Of course.', 'Happily.', 'Sure thing.', 'Not a problem.'], ask: 'Could I take', ok: 'Lovely.', link: 'And' },
    brisk: { ack: ['Yep.', 'Sure.', 'Got it.', 'No wahala.'], ask: 'What is', ok: 'Nice one.', link: 'Right' },
    formal: { ack: ['Certainly.', 'Of course.', 'Very good.', 'Understood.'], ask: 'May I take', ok: 'Thank you.', link: 'Further' }
  };
  function styleOf(tenant) { return STYLE[tenant.agent.style] || STYLE.warm; }
  function pick(list, session) {
    session.seq = (session.seq || 0) + 1;
    return list[session.seq % list.length];
  }

  /* ---- who a call should go to ------------------------------------------ */
  var TOPIC_SKILL = {
    complaint: 'complaint', refund: 'complaint', pricing: 'quote', parts: 'parts',
    status: 'status', book: 'booking', reschedule: 'booking', cancel: 'booking',
    urgent: 'escalation', technical: 'technical'
  };

  function onDutyToday(member, now) {
    if (!member.onDuty || !member.onDuty.length) return true;
    return member.onDuty.indexOf(DAYS[now.getDay()]) !== -1;
  }

  /* Pick the best-matched person who is actually on shift. Falls back through
     skill -> general -> anyone, and reports whether they can be reached now. */
  function chooseStaff(tenant, topic, now) {
    var roster = tenant.staff && tenant.staff.length ? tenant.staff : null;
    if (!roster) {
      return { name: tenant.contact.human || 'the team', role: '', ext: '', available: isOpenNow(tenant, now), generic: true };
    }
    var want = TOPIC_SKILL[topic] || 'general';
    var ranked = roster.slice().sort(function (a, b) {
      var as = (a.skills || []).indexOf(want) !== -1 ? 2 : ((a.skills || []).indexOf('general') !== -1 ? 1 : 0);
      var bs = (b.skills || []).indexOf(want) !== -1 ? 2 : ((b.skills || []).indexOf('general') !== -1 ? 1 : 0);
      if (as !== bs) return bs - as;
      return (onDutyToday(b, now) ? 1 : 0) - (onDutyToday(a, now) ? 1 : 0);
    });
    var open = isOpenNow(tenant, now);
    for (var i = 0; i < ranked.length; i++) {
      var m = ranked[i];
      if (open && onDutyToday(m, now) && !m.inBay) {
        return { id: m.id, name: m.name, role: m.role, ext: m.ext, available: true };
      }
    }
    var first = ranked[0];
    return { id: first.id, name: first.name, role: first.role, ext: first.ext, available: false, why: open ? 'busy' : 'closed' };
  }

  /* What the human is handed the moment they pick up. */
  function handoff(tenant, session, reason, about) {
    var said = session.turns.filter(function (t) { return t.who === 'caller'; }).slice(-3).map(function (t) { return t.text; });
    var s = session.slots || {};
    return {
      reason: reason,
      caller: s.name || (session.job ? session.job.customer : null) || 'not given',
      phone: s.phone || (session.job ? session.job.phone : null) || 'not given',
      about: about || session.intent || 'general',
      job: session.job ? session.job.ref + ' · ' + session.job.vehicle : null,
      collected: [
        s.service ? 'wants ' + s.service.name : null,
        s.date ? 'for ' + fmtDate(s.date, new Date()) : null,
        s.time && !s.time.vague ? 'at ' + fmtTime(s.time.mins) : null
      ].filter(Boolean),
      mood: session.frustration >= 2 ? 'frustrated' : session.frustration >= 1 ? 'impatient' : 'calm',
      said: said,
      turns: session.turns.length
    };
  }

  /* Every route that decides a person is needed comes through here, so the
     wording, the routing and the summary handed over are always the same. */
  function toHuman(tenant, session, topic, reason, say, trace, actions, now, lead) {
    var who = chooseStaff(tenant, topic, now);
    session.escalated = true;
    if (lead) say.push(lead);
    if (who.available) {
      trace.action = 'transfer';
      say.push('Putting you through to ' + who.name + (who.role ? ', ' + who.role.toLowerCase() : '') + ' now. Stay on the line.');
      actions.push({ type: 'transfer', to: who, summary: handoff(tenant, session, reason, trace.intent) });
    } else {
      trace.action = 'callback';
      say.push(who.why === 'closed'
        ? 'We are closed right now, so there is genuinely nobody to put you through to. What I can do is have ' + who.name + ' ring you back the moment we open. What is the best number?'
        : who.name + ' is with someone this minute. I can have them call you back within the hour — what is the best number for you?');
      session.pending = 'phone';
      session.task = 'callback';
      session.callbackTo = who;
      actions.push({ type: 'escalation', reason: reason, priority: 'normal' });
    }
    return who;
  }

  /* ---- looking things up in the workshop --------------------------------- */
  function findJob(tenant, text, raw) {
    if (!tenant.jobs || !tenant.jobs.length) return null;
    var up = String(raw).toUpperCase().replace(/[^A-Z0-9]/g, '');
    for (var i = 0; i < tenant.jobs.length; i++) {
      var j = tenant.jobs[i];
      if (up.length >= 5 && up.indexOf(j.reg.replace(/[^A-Z0-9]/g, '')) !== -1) return { job: j, by: 'plate' };
      if (up.indexOf(j.ref.replace(/[^A-Z0-9]/g, '')) !== -1) return { job: j, by: 'reference' };
      var digits = String(raw).replace(/\D/g, '');
      if (digits.length >= 7 && j.phone.replace(/\D/g, '').indexOf(digits.slice(-7)) !== -1) return { job: j, by: 'number' };
      var last = j.customer.split(' ').pop().toLowerCase();
      var first = j.customer.split(' ')[0].toLowerCase();
      if (text.indexOf(' ' + last) !== -1 || text.indexOf(' ' + first) !== -1) return { job: j, by: 'name' };
    }
    return null;
  }

  var STATUS_LINE = {
    'ready': function (j) { return 'Good news — ' + j.vehicle + ' is finished and ready to collect. ' + j.note; },
    'in-progress': function (j) { return j.vehicle + ' is with us now. ' + j.note; },
    'waiting-parts': function (j) { return j.vehicle + ' is waiting on a part. ' + j.note; },
    'awaiting-authority': function (j) { return 'We have looked at ' + j.vehicle + ' and we are waiting on you. ' + j.note; }
  };

  /* ---- what the voice actually says -------------------------------------- */
  var SPOKEN_CURRENCY = { USD: 'dollars', GBP: 'pounds', EUR: 'euros', NGN: 'naira', CAD: 'Canadian dollars', AUD: 'Australian dollars', ZAR: 'rand', KES: 'shillings', INR: 'rupees' };

  function speakable(text, currency) {
    var word = SPOKEN_CURRENCY[currency] || 'dollars';
    return String(text)
      .replace(/([$£€₦])([\d,]+(?:\.\d+)?)/g, function (m, sym, n) { return n + ' ' + word; })
      .replace(/\s*&\s*/g, ' and ')
      .replace(/\s*·\s*/g, ', ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ---- session ---------------------------------------------------------- */
  function newSession(tenant, channel, now) {
    var greeting = tenant.agent.greeting && tenant.agent.greeting.trim()
      ? tenant.agent.greeting
      : 'Thanks for calling ' + tenant.name + ', this is ' + tenant.agent.name + '. How can I help?';
    var open = isOpenNow(tenant, now || new Date());
    var lines = [greeting];
    if (!open && channel === 'phone') {
      lines.push('We are closed right now, but I can answer questions and book you in for when we open.');
    }
    return {
      id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      tenantId: tenant.id,
      currency: tenant.currency,
      channel: channel || 'voice',
      startedAt: (now || new Date()).getTime(),
      turns: [{ who: 'agent', text: lines.join(' '), at: (now || new Date()).getTime() }],
      slots: {},
      pending: null,
      intent: 'greeting',
      seq: 0,
      outcomes: [],
      escalated: false,
      ended: false
    };
  }

  /* ---- the turn --------------------------------------------------------- */
  function respond(tenant, session, raw, ctx) {
    var now = (ctx && ctx.now) || new Date();
    var bookings = (ctx && ctx.bookings) || [];
    var text = norm(raw);
    var st = styleOf(tenant);
    var say = [];
    var actions = [];
    var trace = { intent: null, confidence: 0, entities: {}, matched: [], source: null, action: null, slots: null };
    var chips = [];

    session.turns.push({ who: 'caller', text: String(raw).trim(), at: now.getTime() });

    /* 0. is this going badly? two strikes and we stop trying to be clever */
    session.frustration = session.frustration || 0;
    if (hasAny(text, FRUSTRATION)) session.frustration++;
    if (session.frustration >= 2 && !session.escalated) {
      var rescue = chooseStaff(tenant, session.task || 'general', now);
      trace.intent = 'human';
      trace.confidence = 0.95;
      trace.source = 'Frustration guard';
      trace.action = 'proactive_transfer';
      trace.matched = ['repeated dissatisfaction'];
      session.escalated = true;
      if (rescue.available) {
        say.push('I am not getting this right, and I am not going to keep you here. Putting you through to ' + rescue.name + ' now.');
        actions.push({ type: 'transfer', to: rescue, summary: handoff(tenant, session, 'Agent could not resolve it and the caller was frustrated', session.task || 'general') });
      } else {
        say.push('I am not getting this right and there is nobody at the desk this minute. Let me take your number and have ' + rescue.name + ' call you back.');
        session.pending = 'phone';
        session.task = 'callback';
        session.callbackTo = rescue;
        actions.push({ type: 'escalation', reason: 'Agent could not resolve it; caller frustrated', priority: 'high' });
      }
      return finish(session, say, trace, actions, chips, now);
    }

    /* 1. life-safety and time-critical routing always wins */
    var urgentHit = tenant.urgent && tenant.urgent.keywords.length ? hasAny(text, tenant.urgent.keywords) : null;
    if (urgentHit && !session.slots.urgentHandled) {
      session.slots.urgentHandled = true;
      trace.intent = 'urgent';
      trace.confidence = 0.98;
      trace.matched = [urgentHit];
      trace.source = 'Escalation rules';
      trace.action = 'flag_urgent';
      say.push(tenant.urgent.message);
      session.escalated = true;
      actions.push({ type: 'escalation', reason: 'Urgent: "' + urgentHit + '"', priority: 'high' });
      if (tenant.id === 'brightleaf') {
        session.pending = 'name';
        say.push(st.ask + ' your name so I can put it against the slot?');
      }
      return finish(session, say, trace, actions, chips, now);
    }

    /* 1b. they were asked what it was about after asking for a person.
       Anything that is not a topic means: just put me through. */
    if (session.pending === 'human_offer') {
      session.pending = null;
      var humanKw = INTENTS.filter(function (x) { return x.id === 'human'; })[0].kw;
      if (hasAny(text, DENY) || countAny(text, humanKw).n > 0) {
        trace.intent = 'human';
        trace.confidence = 0.94;
        trace.source = 'Hand-off policy';
        trace.matched = ['insisted'];
        toHuman(tenant, session, session.task || 'general', 'Caller asked for a person and would not be diverted', say, trace, actions, now);
        return finish(session, say, trace, actions, chips, now);
      }
    }

    /* 2. a slot we are waiting on, unless the caller changed the subject */
    var scores = classify(tenant, text);
    var top = scores[0];
    var override = top && ['human', 'pricing', 'hours', 'location', 'services'].indexOf(top.id) !== -1 && top.score >= 2.3;

    if (session.pending && !override) {
      var awaiting = session.pending;
      var filled = fillSlot(tenant, session, raw, text, now, bookings, trace);
      if (filled) {
        trace.intent = session.task || 'book';
        trace.confidence = 0.9;
        trace.source = 'Slot filling · ' + awaiting;
        trace.matched = [awaiting];
        trace.slots = summariseSlots(session);
        return advanceBooking(tenant, session, say, trace, actions, chips, now, bookings);
      }
    }

    /* 3. classify */
    if (!top) {
      var faq = retrieveFaq(tenant, text);
      if (faq) return answerFaq(tenant, session, faq, say, trace, actions, chips, now);
      /* Someone just naming a service — "interim service", "brake pads" — is
         asking to book it, even with no verb attached. */
      var bare = matchService(tenant, text);
      if (bare) {
        trace.intent = 'book';
        trace.confidence = 0.72;
        trace.source = 'Service list';
        trace.matched = bare.why.slice(0, 4);
        trace.entities.service = bare.service.name;
        session.task = 'book';
        session.slots.service = bare.service;
        return advanceBooking(tenant, session, say, trace, actions, chips, now, bookings);
      }
      return missed(tenant, session, text, raw, say, trace, actions, now);
    }

    trace.intent = top.id;
    trace.confidence = Math.min(0.97, top.score / (top.score + 1.6));
    trace.matched = top.hits;

    /* an FAQ that beats the intent keywords answers instead */
    var faqHit = retrieveFaq(tenant, text);
    if (faqHit && faqHit.score > top.score + 0.5 && ['book', 'human', 'cancel', 'reschedule'].indexOf(top.id) === -1) {
      return answerFaq(tenant, session, faqHit, say, trace, actions, chips, now);
    }

    switch (top.id) {
      case 'human': {
        session.humanAsks = (session.humanAsks || 0) + 1;
        trace.source = 'Hand-off policy';
        var topic = session.task || 'general';
        /* One honest offer to help, then straight through. Never a second
           deflection — that is what makes people hate these things. */
        if (session.humanAsks === 1 && session.frustration === 0 && !session.complaintRaised) {
          var maybe = chooseStaff(tenant, topic, now);
          trace.action = 'offer_to_help_first';
          session.pending = 'human_offer';
          say.push('I can almost certainly sort that out for you right here. What is it about? If it turns out I cannot, I will put you straight through to ' + maybe.name + '.');
          chips = ['Book an appointment', 'Check on my job', 'I have a complaint'];
          break;
        }
        toHuman(tenant, session, topic, 'Caller asked for a person', say, trace, actions, now, 'Of course.');
        break;
      }
      case 'complaint': {
        session.complaintRaised = true;
        session.escalated = true;
        trace.source = 'Escalation rules';
        var boss = chooseStaff(tenant, 'complaint', now);
        say.push('I am sorry, that is not how this should have gone. I am not going to try to settle that myself — ' + boss.name + ' handles these personally.');
        if (boss.available) {
          trace.action = 'transfer';
          say.push('Putting you through now.');
          actions.push({ type: 'transfer', to: boss, summary: handoff(tenant, session, 'Complaint', 'complaint') });
        } else {
          trace.action = 'callback';
          say.push('They are not at the desk this minute, so let me take your number and they will call you back today. What is the best number?');
          session.pending = 'phone';
          session.task = 'callback';
          session.callbackTo = boss;
          actions.push({ type: 'escalation', reason: 'Complaint raised', priority: 'high' });
        }
        break;
      }
      case 'status': {
        trace.source = 'Workshop records';
        var found = findJob(tenant, text, raw);
        if (found) {
          session.job = found.job;
          trace.action = 'job_lookup';
          trace.entities.job = found.job.ref;
          trace.matched = trace.matched.concat([found.by]);
          say.push((STATUS_LINE[found.job.status] || function (j) { return j.vehicle + ' is with us. ' + j.note; })(found.job));
          if (found.job.status === 'awaiting-authority') {
            say.push('Do you want me to give them the go-ahead?');
            session.pending = 'confirm_authority';
          } else if (found.job.status === 'ready') {
            say.push('We are here until ' + closingToday(tenant, now) + ' if you want to come and get it.');
          }
        } else if (tenant.jobs && tenant.jobs.length) {
          trace.action = 'ask_identifier';
          session.pending = 'lookup';
          say.push('Let me find it. What is the licence plate, or the name it was booked under?');
        } else {
          trace.action = 'check_diary';
          var mine = bookings.filter(function (b) { return b.tenantId === tenant.id && !b.cancelled && b.at > now.getTime(); });
          if (mine.length) {
            var m0 = mine[0], md = new Date(m0.at);
            say.push('I have you down for ' + m0.serviceName + ' ' + fmtDate(md, now) + ' at ' + fmtTime(md.getHours() * 60 + md.getMinutes()) + '. That is all still going ahead.');
          } else {
            say.push('I cannot see anything open under this number. What name would it be under?');
            session.pending = 'name';
          }
        }
        break;
      }
      case 'book': {
        trace.source = 'Booking flow';
        session.task = 'book';
        seedSlotsFromText(tenant, session, raw, text, now, trace);
        trace.slots = summariseSlots(session);
        return advanceBooking(tenant, session, say, trace, actions, chips, now, bookings);
      }
      case 'reschedule':
      case 'cancel': {
        trace.source = 'Booking flow';
        trace.action = top.id;
        session.task = top.id;
        var mine = bookings.filter(function (b) { return b.tenantId === tenant.id && !b.cancelled && b.at > now.getTime(); });
        if (!mine.length) {
          say.push('I cannot see a booking under this number. If it was made under a different name, tell me the name and I will look again.');
          session.pending = 'name';
        } else {
          var b0 = mine[0];
          var when = fmtDate(new Date(b0.at), now) + ' at ' + fmtTime(new Date(b0.at).getHours() * 60 + new Date(b0.at).getMinutes());
          if (top.id === 'cancel') {
            say.push('I have you down for ' + b0.serviceName + ' ' + when + '. I have cancelled that. ' + (tenant.policies.cancellation || ''));
            actions.push({ type: 'cancel', bookingId: b0.id });
          } else {
            session.slots.service = { id: b0.serviceId, name: b0.serviceName, minutes: b0.minutes, price: b0.price };
            session.slots.reschedulingId = b0.id;
            say.push('You are down for ' + b0.serviceName + ' ' + when + '. When would you like to move it to?');
            session.pending = 'date';
            session.whenAsks = 1;
          }
        }
        break;
      }
      case 'pricing': {
        var svc = matchService(tenant, text);
        trace.source = 'Service list';
        trace.action = 'quote';
        if (svc) {
          trace.entities.service = svc.service.name;
          trace.matched = trace.matched.concat(svc.why);
          say.push(svc.service.name + ' is ' + money(svc.service.price, tenant.currency) + (svc.service.minutes ? ', and it takes about ' + svc.service.minutes + ' minutes' : '') + '.' + (svc.service.note ? ' ' + svc.service.note : ''));
          say.push('Would you like me to book that in?');
          session.slots.service = svc.service;
          session.pending = 'confirm_book_offer';
        } else if (tenant.services.length) {
          say.push(priceList(tenant));
          say.push('Which of those did you want?');
          session.pending = 'service';
        } else {
          say.push('I do not have prices loaded yet. I can take your number and have someone come back to you with a quote.');
          session.pending = 'phone';
        }
        chips = tenant.services.slice(0, 3).map(function (s) { return 'How much is a ' + s.name.toLowerCase() + '?'; });
        break;
      }
      case 'hours': {
        trace.source = 'Opening hours';
        trace.action = 'answer';
        var openNow = isOpenNow(tenant, now);
        var todayH = dayHours(tenant, now);
        if (/still open|open now|open right now|are you open/.test(text)) {
          say.push(openNow
            ? 'Yes, we are open until ' + fmtTime(toMins(todayH[1])) + ' today.'
            : 'We are closed right now. ' + nextOpenSentence(tenant, now));
        } else {
          say.push(hoursSentence(tenant) + '.');
          if (!openNow) say.push(nextOpenSentence(tenant, now));
        }
        chips = ['Can I book for tomorrow?', 'Where are you?'];
        break;
      }
      case 'location': {
        trace.source = 'Business profile';
        trace.action = 'answer';
        if (/park/.test(text) && tenant.contact.parking) {
          say.push(tenant.contact.parking);
        } else {
          say.push('We are at ' + (tenant.contact.address || 'the address on our website') + '.');
          if (tenant.contact.parking) say.push(tenant.contact.parking);
        }
        chips = ['What are your hours?', 'Can I book an appointment?'];
        break;
      }
      case 'services': {
        trace.source = 'Service list';
        trace.action = 'answer';
        say.push('We do ' + humanList(tenant.services.map(function (s) { return s.name.toLowerCase(); })) + '.');
        say.push('Anything there you want booked in?');
        session.pending = 'service';
        chips = tenant.services.slice(0, 3).map(function (s) { return 'Book a ' + s.name.toLowerCase(); });
        break;
      }
      case 'message': {
        trace.source = 'Message taking';
        trace.action = 'take_message';
        session.task = 'message';
        say.push('Of course. What would you like me to pass on?');
        session.pending = 'message';
        break;
      }
      case 'greeting': {
        trace.source = 'Small talk';
        trace.action = 'answer';
        say.push(pick(['Hello. What can I do for you?', 'Hi there. How can I help?', 'Hello. What did you need?'], session));
        chips = defaultChips(tenant);
        break;
      }
      case 'thanks': {
        trace.source = 'Small talk';
        trace.action = 'answer';
        say.push(pick(['You are very welcome.', 'Any time.', 'No trouble at all.'], session));
        say.push('Anything else I can do?');
        break;
      }
      case 'bye': {
        trace.source = 'Small talk';
        trace.action = 'end';
        say.push(tenant.agent.signoff || 'Thanks for calling. Goodbye.');
        session.ended = true;
        break;
      }
      default: {
        var f2 = retrieveFaq(tenant, text);
        if (f2) return answerFaq(tenant, session, f2, say, trace, actions, chips, now);
        return missed(tenant, session, text, raw, say, trace, actions, now);
      }
    }

    trace.slots = summariseSlots(session);
    return finish(session, say, trace, actions, chips, now);
  }

  function closingToday(tenant, now) {
    var h = dayHours(tenant, now);
    return h ? fmtTime(toMins(h[1])) : 'we close';
  }

  function nextOpenSentence(tenant, now) {
    for (var d = 0; d < 8; d++) {
      var date = addDays(now, d);
      var h = dayHours(tenant, date);
      if (!h) continue;
      var mins = toMins(h[0]);
      if (d === 0 && (now.getHours() * 60 + now.getMinutes()) >= mins) continue;
      return 'We open again ' + fmtDate(date, now) + ' at ' + fmtTime(mins) + '.';
    }
    return '';
  }

  function priceList(tenant) {
    return tenant.services.map(function (s) {
      return s.name + ' is ' + money(s.price, tenant.currency);
    }).join(', ') + '.';
  }
  function humanList(items) {
    if (items.length <= 1) return items[0] || '';
    return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
  }
  function humanListOr(items) {
    if (items.length <= 1) return items[0] || '';
    return items.slice(0, -1).join(', ') + ' or ' + items[items.length - 1];
  }
  /* "Thursday at 12pm, 12:45pm or 1:30pm" rather than repeating the day. */
  function listSlots(slots, now, omitDay) {
    var groups = [];
    for (var i = 0; i < slots.length; i++) {
      var key = slots[i].date.toDateString();
      var g = null;
      for (var j = 0; j < groups.length; j++) if (groups[j].key === key) g = groups[j];
      if (!g) { g = { key: key, date: slots[i].date, times: [] }; groups.push(g); }
      g.times.push(fmtTime(slots[i].mins));
    }
    return humanListOr(groups.map(function (g) {
      var t = humanListOr(g.times);
      return omitDay ? t : fmtDate(g.date, now) + ' at ' + t;
    }));
  }
  function defaultChips(tenant) {
    var out = ['What are your opening hours?'];
    if (tenant.services.length) out.push('Book a ' + tenant.services[0].name.toLowerCase());
    if (tenant.faqs.length) out.push(tenant.faqs[0].q);
    out.push('Can I speak to someone?');
    return out;
  }
  function unknownReply(tenant, session) {
    var can = tenant.jobs && tenant.jobs.length
      ? 'I can book you in, check on a job that is with us, give you prices and opening hours, or take a message.'
      : 'I can book you in, give you prices and opening hours, or take a message for the team.';
    return pick([
      'Sorry, I did not quite catch that. ' + can,
      'I want to get that right rather than guess. ' + can,
      'Say that another way for me. ' + can
    ], session);
  }

  /* Nothing matched. Offer the nearest thing we do know, record the gap so it
     can be answered next time, and after two misses fetch a person rather than
     making them ask. */
  function missed(tenant, session, text, raw, say, trace, actions, now) {
    var near = retrieveFaq(tenant, text, 1.2);
    session.misses = (session.misses || 0) + 1;
    trace.intent = 'unknown';
    trace.confidence = near ? 0.35 : 0.18;
    trace.source = near ? 'Fallback · nearest answer' : 'Fallback';
    trace.action = near ? 'suggest_nearest' : 'clarify';
    actions.push({ type: 'gap', question: String(raw).trim() });

    if (session.misses >= 2 && !session.escalated) {
      toHuman(tenant, session, session.task || 'general', 'Question outside the knowledge base', say, trace, actions, now,
        'That is outside what I can answer, and I would rather not guess.');
      return finish(session, say, trace, actions, [], now);
    }

    if (near) say.push('I am not certain I have that one. Did you mean ' + lowerFirst(near.faq.q).replace(/\?$/, '') + '?');
    else say.push(unknownReply(tenant, session));
    return finish(session, say, trace, actions, defaultChips(tenant), now);
  }

  function answerFaq(tenant, session, hit, say, trace, actions, chips, now) {
    trace.intent = 'faq';
    trace.confidence = Math.min(0.96, hit.score / (hit.score + 1.2));
    trace.matched = hit.why.slice(0, 4);
    trace.source = 'Knowledge base · "' + hit.faq.q + '"';
    trace.action = 'answer';
    say.push(hit.faq.a);
    chips = ['Can I book an appointment?', 'What are your hours?'];
    trace.slots = summariseSlots(session);
    return finish(session, say, trace, actions, chips, now);
  }

  /* ---- booking ---------------------------------------------------------- */
  function seedSlotsFromText(tenant, session, raw, text, now, trace) {
    var svc = matchService(tenant, text);
    if (svc && !session.slots.service) {
      session.slots.service = svc.service;
      trace.entities.service = svc.service.name;
    }
    var d = parseDate(text, now);
    if (d) { session.slots.date = d.date; trace.entities.date = d.said; }
    var t = parseTime(text);
    if (t) { session.slots.time = t; trace.entities.time = t.said; }
    var ph = extractPhone(raw);
    if (ph) { session.slots.phone = ph; trace.entities.phone = ph; }
    var nm = extractName(raw);
    if (nm && NAME_CUE.test(raw)) { session.slots.name = nm; trace.entities.name = nm; }
  }

  function fillSlot(tenant, session, raw, text, now, bookings, trace) {
    var p = session.pending;
    if (p === 'service') {
      var svc = matchService(tenant, text);
      if (svc) { session.slots.service = svc.service; trace.entities.service = svc.service.name; session.pending = null; return true; }
      return false;
    }
    if (p === 'date' || p === 'time') {
      var got = false;
      var d = parseDate(text, now);
      if (d) { session.slots.date = d.date; trace.entities.date = d.said; got = true; }
      var t = parseTime(text);
      if (t) { session.slots.time = t; trace.entities.time = t.said; got = true; }
      if (!got && session.slots.options) {
        var idx = matchOption(text, session.slots.options, now);
        if (idx >= 0) {
          session.slots.date = session.slots.options[idx].date;
          session.slots.time = { mins: session.slots.options[idx].mins, said: fmtTime(session.slots.options[idx].mins), vague: false };
          trace.entities.time = fmtTime(session.slots.options[idx].mins);
          got = true;
        }
      }
      // "whenever suits you" is a real answer — now we offer what is free
      if (!got && hasAny(text, ANYTIME)) { session.slots.anyTime = true; trace.entities.when = 'no preference'; got = true; }
      // asked twice and still nothing to go on — stop asking and offer
      if (!got && (session.whenAsks || 0) >= 2 && !session.slots.options) { session.slots.anyTime = true; got = true; }
      // a bare yes against a list of offers means the first one
      if (!got && session.slots.options && session.slots.options.length && hasAny(text, AFFIRM)) {
        var first = session.slots.options[0];
        session.slots.date = first.date;
        session.slots.time = { mins: first.mins, said: fmtTime(first.mins), vague: false };
        trace.entities.time = fmtDate(first.date, now) + ' at ' + fmtTime(first.mins);
        got = true;
      }
      if (got) session.pending = null;
      return got;
    }
    if (p === 'name') {
      var nm = extractName(raw);
      if (nm) { session.slots.name = nm; trace.entities.name = nm; session.pending = null; return true; }
      return false;
    }
    if (p === 'phone') {
      var ph = extractPhone(raw) || extractEmail(raw);
      if (ph) { session.slots.phone = ph; trace.entities.phone = ph; session.pending = null; return true; }
      return false;
    }
    if (p === 'lookup') {
      var hit = findJob(tenant, text, raw);
      if (hit) { session.job = hit.job; session.lookupHit = hit; trace.entities.job = hit.job.ref; session.pending = null; return true; }
      return false;
    }
    if (p === 'confirm_authority') {
      if (hasAny(text, AFFIRM)) { session.authorised = true; session.pending = null; return true; }
      if (hasAny(text, DENY)) { session.authorised = false; session.pending = null; return true; }
      return false;
    }
    if (p === 'message') {
      session.slots.message = String(raw).trim();
      trace.entities.message = session.slots.message.slice(0, 40);
      session.pending = null;
      return true;
    }
    if (p === 'confirm' || p === 'confirm_book_offer') {
      if (hasAny(text, AFFIRM)) { session.slots.confirmed = true; session.pending = null; return true; }
      if (hasAny(text, DENY)) { session.slots.confirmed = false; session.pending = null; return true; }
      return false;
    }
    return false;
  }

  function matchOption(text, options, now) {
    if (/\bfirst\b|\bthe first\b|\b1\b|\bone\b/.test(text)) return 0;
    if (/\bsecond\b|\b2\b|\btwo\b/.test(text)) return 1;
    if (/\bthird\b|\blast\b|\b3\b|\bthree\b/.test(text)) return 2;
    for (var i = 0; i < options.length; i++) {
      if (text.indexOf(fmtTime(options[i].mins)) !== -1) return i;
      if (text.indexOf(fmtDate(options[i].date, now).toLowerCase()) !== -1) return i;
    }
    return -1;
  }

  function summariseSlots(session) {
    var s = session.slots;
    return {
      service: s.service ? s.service.name : null,
      date: s.date ? s.date.toDateString() : null,
      time: s.time ? fmtTime(s.time.mins) : null,
      name: s.name || null,
      phone: s.phone || null
    };
  }

  function advanceBooking(tenant, session, say, trace, actions, chips, now, bookings) {
    var s = session.slots;
    trace.source = trace.source || 'Booking flow';

    /* found the job the caller was chasing */
    if (session.lookupHit) {
      var j = session.lookupHit.job;
      session.lookupHit = null;
      trace.source = 'Workshop records';
      trace.action = 'job_lookup';
      say.push((STATUS_LINE[j.status] || function (x) { return x.vehicle + ' is with us. ' + x.note; })(j));
      if (j.status === 'awaiting-authority') {
        say.push('Do you want me to give them the go-ahead?');
        session.pending = 'confirm_authority';
      } else if (j.status === 'ready') {
        say.push('We are open until ' + closingToday(tenant, now) + ' if you want to come and collect it.');
      }
      return finish(session, say, trace, actions, chips, now);
    }

    /* authorising the work is a real decision, so it is logged like one */
    if (session.authorised !== undefined && session.authorised !== null) {
      var authJob = session.job;
      trace.source = 'Workshop records';
      if (session.authorised) {
        trace.action = 'work_authorised';
        say.push('Authorised. I have put it through as approved on ' + authJob.ref + ' and the workshop will crack on.');
        actions.push({ type: 'authorise', job: authJob });
      } else {
        trace.action = 'work_declined';
        say.push('Understood, nothing goes ahead. I have marked it as declined and someone will call you to talk through the options.');
        actions.push({ type: 'escalation', reason: 'Declined the quote on ' + authJob.ref, priority: 'normal' });
      }
      session.authorised = null;
      say.push('Anything else?');
      return finish(session, say, trace, actions, chips, now);
    }

    /* a call back, with the context already gathered */
    if (session.task === 'callback') {
      trace.source = 'Hand-off policy';
      if (!s.phone) {
        trace.action = 'ask_phone';
        session.pending = 'phone';
        say.push('What is the best number to reach you on?');
      } else if (!s.name) {
        trace.action = 'ask_name';
        session.pending = 'name';
        say.push('And who shall I say is calling?');
      } else {
        var to = session.callbackTo || chooseStaff(tenant, 'general', now);
        trace.action = 'callback_booked';
        actions.push({ type: 'callback', to: to, name: s.name, phone: s.phone, summary: handoff(tenant, session, 'Callback requested') });
        say.push('Done. ' + to.name + ' will call you back on ' + s.phone + '. I have passed over everything we have covered, so you will not have to start again.');
        session.task = null;
        session.slots = {};
      }
      return finish(session, say, trace, actions, chips, now);
    }

    if (session.pending === 'message' || (s.message && !s.service)) {
      if (s.message) {
        if (!s.name) { session.pending = 'name'; say.push('I have that. And who is it from?'); }
        else if (!s.phone) { session.pending = 'phone'; say.push('Thank you ' + firstName(s.name) + '. What is the best number to reach you on?'); }
        else {
          trace.action = 'message_taken';
          actions.push({ type: 'message', from: s.name, phone: s.phone, body: s.message });
          say.push('Got it. I have logged that from ' + s.name + ' on ' + s.phone + ', and ' + (tenant.contact.human || 'the team') + ' will see it as soon as they are in.');
          say.push('Anything else?');
          session.slots = {};
        }
        trace.slots = summariseSlots(session);
        return finish(session, say, trace, actions, chips, now);
      }
      say.push('What would you like me to pass on?');
      return finish(session, say, trace, actions, chips, now);
    }

    if (s.confirmed === false) {
      trace.action = 'restart_booking';
      say.push('No problem, let us change it. What day works better?');
      s.date = null; s.time = null; s.confirmed = undefined;
      session.pending = 'date';
      return finish(session, say, trace, actions, chips, now);
    }

    if (!s.service) {
      if (!tenant.services.length) {
        say.push('I can take your details and have someone call you to arrange it. What is your name?');
        session.pending = 'name';
        return finish(session, say, trace, actions, chips, now);
      }
      trace.action = 'ask_service';
      session.pending = 'service';
      say.push('Certainly. What are you booking in for? We do ' + humanList(tenant.services.map(function (x) { return x.name.toLowerCase(); })) + '.');
      chips = tenant.services.slice(0, 3).map(function (x) { return x.name; });
      return finish(session, say, trace, actions, chips, now);
    }

    /* Nobody rings up wanting three times read at them. Ask when suits, and
       only offer availability once they have said something about when — or
       said they do not mind. */
    if (!s.date && !s.time && !s.anyTime) {
      trace.action = 'ask_when';
      session.pending = 'date';
      session.whenAsks = (session.whenAsks || 0) + 1;
      say.push('When would suit you?');
      chips = ['Tomorrow morning', DAY_FULL[addDays(now, 3).getDay()] + ' afternoon', 'Whenever you have space'];
      return finish(session, say, trace, actions, chips, now);
    }

    if (!s.date || !s.time || s.time.vague) {
      var prefer = s.time && s.time.prefer;
      var from = s.date || addDays(now, isOpenNow(tenant, now) ? 0 : 1);
      var opts = suggestSlots(tenant, bookings, from, s.service.minutes, prefer, 3, now);
      if (!opts.length) opts = suggestSlots(tenant, bookings, addDays(now, 1), s.service.minutes, null, 3, now);
      s.options = opts;
      trace.action = 'offer_slots';
      session.pending = 'time';
      var sameDay = !!s.date && opts.length > 0 && opts.every(function (o) { return o.date.toDateString() === s.date.toDateString(); });
      var lead = sameDay ? 'For ' + fmtDate(s.date, now) + ' I have ' : 'I can do ';
      if (!opts.length) {
        say.push('I am not finding anything in the next three weeks, which is unusual. Let me take your number and have ' + (tenant.contact.human || 'the team') + ' call you.');
        session.pending = 'phone';
      } else {
        say.push(lead + listSlots(opts, now, sameDay) + '. Which works for you?');
        chips = opts.map(function (o) { return fmtDate(o.date, now) + ' at ' + fmtTime(o.mins); });
      }
      return finish(session, say, trace, actions, chips, now);
    }

    var check = slotFree(tenant, bookings, s.date, s.time.mins, s.service.minutes);
    if (!check.ok) {
      var alt = suggestSlots(tenant, bookings, s.date, s.service.minutes, null, 3, now);
      s.options = alt;
      trace.action = 'slot_unavailable_' + check.why;
      var reason = check.why === 'closed' ? 'we are closed ' + fmtDate(s.date, now)
        : check.why === 'taken' ? 'that one has just gone'
          : 'that is outside our hours ' + fmtDate(s.date, now);
      say.push('Ah, ' + reason + '. The nearest I have is ' + listSlots(alt, now) + '. Any good?');
      session.pending = 'time';
      chips = alt.map(function (o) { return fmtDate(o.date, now) + ' at ' + fmtTime(o.mins); });
      return finish(session, say, trace, actions, chips, now);
    }

    if (!s.name) {
      trace.action = 'ask_name';
      session.pending = 'name';
      say.push(fmtDate(s.date, now).replace(/^./, function (c) { return c.toUpperCase(); }) + ' at ' + fmtTime(s.time.mins) + ' is free. ' + styleOf(tenant).ask + ' your name?');
      return finish(session, say, trace, actions, chips, now);
    }
    if (!s.phone) {
      trace.action = 'ask_phone';
      session.pending = 'phone';
      say.push('Thank you ' + firstName(s.name) + '. And a mobile number, in case we need to reach you?');
      return finish(session, say, trace, actions, chips, now);
    }
    if (!s.confirmed) {
      trace.action = 'confirm';
      session.pending = 'confirm';
      say.push('So that is ' + s.service.name + ' for ' + s.name + ', ' + fmtDate(s.date, now) + ' at ' + fmtTime(s.time.mins) + ', ' + money(s.service.price, tenant.currency) + '. Shall I lock that in?');
      chips = ['Yes, book it', 'Actually, a different time'];
      return finish(session, say, trace, actions, chips, now);
    }

    var at = new Date(s.date.getFullYear(), s.date.getMonth(), s.date.getDate(), Math.floor(s.time.mins / 60), s.time.mins % 60);
    var booking = {
      id: 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      tenantId: tenant.id,
      at: at.getTime(),
      minutes: s.service.minutes,
      serviceId: s.service.id,
      serviceName: s.service.name,
      price: s.service.price,
      name: s.name,
      phone: s.phone,
      channel: session.channel,
      createdAt: now.getTime()
    };
    trace.action = 'booking_created';
    actions.push({ type: 'booking', booking: booking });
    if (s.reschedulingId) actions.push({ type: 'cancel', bookingId: s.reschedulingId });
    say.push('Done. ' + s.service.name + ', ' + fmtDate(s.date, now) + ' at ' + fmtTime(s.time.mins) + ', under ' + s.name + '.');
    say.push(session.channel === 'sms' ? 'Confirmation sent to this number.' : 'You will get a confirmation by text.' + (tenant.policies.cancellation ? ' If you need to move it, our policy is ' + lowerFirst(tenant.policies.cancellation) : ''));
    say.push('Anything else I can help with?');
    session.slots = {};
    session.pending = null;
    trace.slots = null;
    return finish(session, say, trace, actions, chips, now);
  }

  function firstName(n) { return String(n).split(' ')[0]; }
  function lowerFirst(s) { return String(s).charAt(0).toLowerCase() + String(s).slice(1); }

  function finish(session, say, trace, actions, chips, now) {
    if (trace.matched && trace.matched.length) {
      trace.matched = trace.matched.filter(function (m, i, all) { return all.indexOf(m) === i; });
    }
    var text = say.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
    var spoken = speakable(text, session.currency);
    session.turns.push({ who: 'agent', text: text, at: now.getTime(), trace: trace });
    session.intent = trace.intent || session.intent;
    return { text: text, speech: spoken, trace: trace, actions: actions, chips: chips || [], ended: !!session.ended };
  }

  root.Agent = {
    newSession: newSession,
    respond: respond,
    money: money,
    fmtTime: fmtTime,
    fmtDate: fmtDate,
    toMins: toMins,
    hoursSentence: hoursSentence,
    isOpenNow: isOpenNow,
    dayHours: dayHours,
    suggestSlots: suggestSlots,
    parseDate: parseDate,
    parseTime: parseTime,
    retrieveFaq: retrieveFaq,
    matchService: matchService,
    classify: classify,
    chooseStaff: chooseStaff,
    findJob: findJob,
    handoff: handoff,
    speakable: speakable,
    CURRENCY: CURRENCY,
    DAY_FULL: DAY_FULL
  };
})(typeof window !== 'undefined' ? window : globalThis);
