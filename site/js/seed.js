/* seed.js — the businesses the agent answers for.
   Meridian Auto Care is the flagship: staff, routing, live jobs and customer
   records, so the agent can look things up rather than just talk. The other
   three exist so the operator console has a real fleet to report on. */
(function (root) {
  'use strict';

  var DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var DAY_LABEL = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' };

  function weekdays(open, close) {
    return { mon: [open, close], tue: [open, close], wed: [open, close], thu: [open, close], fri: [open, close], sat: null, sun: null };
  }

  /* ---------------------------------------------------------------- flagship */
  var MERIDIAN = {
    id: 'meridian',
    name: 'Meridian Auto Care',
    industry: 'Vehicle servicing and repair',
    blurb: 'Eight bays, four advisers. Most calls are "is my car ready", booking a service, and what something will cost.',
    currency: 'USD',
    flagship: true,
    plan: { tier: 'Scale', minutes: 4000, rate: 0.12, since: '2025-09-14' },
    agent: {
      name: 'Vale',
      style: 'warm',
      greeting: 'Meridian Auto Care, you are through to Vale. What can I do for you?',
      signoff: 'Thanks for calling Meridian. Take care.',
      persona: 'Calm and capable. Looks things up rather than guessing, and never quotes a repair it cannot see.'
    },
    contact: {
      phone: '(916) 555-0148',
      email: 'service@meridianauto.com',
      address: '2200 Corbin Ave, Sacramento',
      parking: 'Pull into the service lane on Corbin, the desk is straight ahead. Free customer lot on the north side.',
      human: 'Dana, the service manager'
    },
    hours: { mon: ['07:30', '18:00'], tue: ['07:30', '18:00'], wed: ['07:30', '18:00'], thu: ['07:30', '18:00'], fri: ['07:30', '18:00'], sat: ['08:00', '14:00'], sun: null },
    staff: [
      { id: 'dana', name: 'Dana Whitcombe', role: 'Service manager', ext: '201', skills: ['complaint', 'refund', 'manager', 'escalation', 'quote'], onDuty: ['mon', 'tue', 'wed', 'thu', 'fri'] },
      { id: 'priya', name: 'Priya Anand', role: 'Service adviser', ext: '202', skills: ['booking', 'status', 'general'], onDuty: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'] },
      { id: 'marcus', name: 'Marcus Reyes', role: 'Parts desk', ext: '204', skills: ['parts', 'order', 'tyre', 'availability'], onDuty: ['mon', 'tue', 'wed', 'thu', 'fri'] },
      { id: 'tomas', name: 'Tomas Beck', role: 'Workshop lead', ext: '210', skills: ['technical', 'diagnostic', 'fault'], onDuty: ['tue', 'wed', 'thu', 'fri', 'sat'], inBay: true }
    ],
    services: [
      { id: 'full', name: 'Full service', minutes: 180, price: 289, note: 'Fifty-point check, oil, filters, fluids.' },
      { id: 'interim', name: 'Interim service', minutes: 90, price: 149, note: 'Oil, filter and safety check. Every six months.' },
      { id: 'inspection', name: 'Safety inspection', minutes: 60, price: 65, note: 'Required annually in this state.' },
      { id: 'brakes', name: 'Brake replacement', minutes: 150, price: 420, note: 'Pads and discs, per axle. Pads alone are less.' },
      { id: 'diagnostic', name: 'Diagnostic check', minutes: 60, price: 95, note: 'Refunded against the repair if you go ahead with us.' },
      { id: 'tyres', name: 'Tyres', minutes: 45, price: 130, note: 'Per tyre fitted and balanced, mid-range.' },
      { id: 'aircon', name: 'Air conditioning recharge', minutes: 60, price: 175, note: 'Includes leak check.' }
    ],
    faqs: [
      { q: 'How long will it take?', a: 'A full service is most of a day, so drop it before nine and it is ready by five. An interim service or an inspection is about ninety minutes and you are welcome to wait.', tags: ['how long', 'take', 'wait', 'same day', 'ready by', 'duration', 'quick'] },
      { q: 'Do you do courtesy cars?', a: 'We have four courtesy cars. They are free on any job over two hundred dollars, otherwise twenty a day, and they need booking with the work because they go quickly.', tags: ['courtesy', 'loan car', 'loaner', 'replacement car', 'get to work', 'while its in'] },
      { q: 'Do you work on my make?', a: 'We service every make except heavy commercial. We are factory-trained on Toyota, Ford, Honda and Volkswagen, and we can still stamp the book on anything under warranty.', tags: ['make', 'model', 'brand', 'toyota', 'ford', 'honda', 'bmw', 'audi', 'volkswagen', 'tesla', 'do you work on'] },
      { q: 'Will servicing here void my warranty?', a: 'No. As long as we use the right parts and stamp the book, your manufacturer warranty stands. That has been the law since 2012 and we do it every day.', tags: ['warranty', 'void', 'invalidate', 'main dealer', 'stamp', 'book'] },
      { q: 'What does a diagnostic cost?', a: 'Ninety-five dollars for the diagnostic, and we take that straight off the repair if you have the work done with us.', tags: ['diagnostic', 'diagnostics', 'fault code', 'engine light', 'check engine', 'scan', 'what is wrong'] },
      { q: 'Can I pay in instalments?', a: 'Anything over five hundred can be split over three months, no interest. We set that up at collection, it takes about two minutes.', tags: ['instalment', 'installment', 'finance', 'split', 'payment plan', 'afford', 'monthly'] },
      { q: 'Do you collect and deliver?', a: 'Within ten miles, yes, and it is free on services. We collect between eight and ten, and drop back between four and six.', tags: ['collect', 'pick up', 'delivery', 'deliver', 'come to me', 'collection'] },
      { q: 'Do I need an appointment?', a: 'For anything on the ramp, yes. But if a light has come on and you are worried, drive in and we will scan it at the desk for nothing.', tags: ['appointment', 'walk in', 'drop in', 'without booking', 'just turn up'] },
      { q: 'What is your guarantee?', a: 'Two years or twenty-four thousand miles on parts and labour, on everything we fit.', tags: ['guarantee', 'guaranteed', 'warranty on the work', 'if it goes wrong', 'covered'] },
      { q: 'Can I wait while it is done?', a: 'Yes, there is a waiting room with wifi and decent coffee. Worth it for anything under two hours, less so for a full service.', tags: ['wait', 'waiting room', 'stay', 'sit', 'coffee', 'wifi'] }
    ],
    policies: {
      payment: 'Card, cash or bank transfer on collection. Anything over five hundred can be split over three months, interest free.',
      cancellation: 'A day’s notice if you can, so we can give the bay to someone else. There is no charge either way.'
    },
    escalation: { keywords: ['complaint', 'refund', 'lawyer', 'ombudsman', 'unacceptable'], note: 'Complaints and refunds go to Dana. Never argue on the phone.' },
    urgent: {
      keywords: ['brakes have gone', 'no brakes', 'smoke', 'smoking', 'grinding', 'steering', 'wheel came', 'accident', 'crashed', 'undrivable', 'broken down', 'on the highway', 'stranded'],
      message: 'Stop driving it if you can do that safely. I am flagging this to the workshop right now and putting you through to someone who can get you recovered.'
    },
    /* live workshop — lets the agent answer "is my car ready" without a human */
    jobs: [
      { ref: 'MA-4471', reg: '7XKD204', vehicle: '2019 Toyota RAV4', customer: 'Alicia Moreno', phone: '(916) 555 0192', work: 'Full service and brake pads', status: 'ready', note: 'Ready since 1:40pm, payment $412.', total: 412 },
      { ref: 'MA-4468', reg: '6TRB819', vehicle: '2021 Ford Transit', customer: 'Devon Pryce', phone: '(916) 555 0173', work: 'Diagnostic — engine light', status: 'awaiting-authority', note: 'Coil pack failed. Needs your go-ahead on $268 before we start.', total: 268 },
      { ref: 'MA-4473', reg: '2NLH556', vehicle: '2017 Honda Civic', customer: 'Bilal Rahman', phone: '(916) 555 0166', work: 'Safety inspection', status: 'in-progress', note: 'On the ramp now, about forty minutes left.', total: 65 },
      { ref: 'MA-4465', reg: '9QWE137', vehicle: '2020 VW Golf', customer: 'Grace Hollis', phone: '(916) 555 0181', work: 'Air conditioning recharge', status: 'waiting-parts', note: 'Condenser arrives tomorrow morning, back on the road by noon.', total: 340 }
    ],
    gaps: [
      { q: 'Do you take trade-ins or buy cars?', n: 9 },
      { q: 'Is there an EV charger on site?', n: 7 },
      { q: 'Can I bring my own parts?', n: 5 }
    ]
  };

  /* ------------------------------------------------------------ other tenants */
  var TENANTS = [
    MERIDIAN,
    {
      id: 'brightleaf',
      name: 'Brightleaf Dental',
      industry: 'Dental practice',
      blurb: 'Two-chair family practice. Booking, insurance, and reassuring nervous callers.',
      currency: 'USD',
      plan: { tier: 'Growth', minutes: 1500, rate: 0.14, since: '2026-01-22' },
      agent: {
        name: 'Robin', style: 'warm',
        greeting: 'Thanks for calling Brightleaf Dental, this is Robin. How can I help you today?',
        signoff: 'Thanks for calling Brightleaf. Take care.',
        persona: 'Warm, unhurried, never clinical. Reassures nervous callers before answering.'
      },
      contact: { phone: '(415) 555-0182', email: 'front@brightleafdental.com', address: '1140 Alder St, Suite 3, Portland', parking: 'Free lot behind the building, entrance on Alder.', human: 'Dana at the front desk' },
      hours: { mon: ['08:00', '17:00'], tue: ['08:00', '17:00'], wed: ['08:00', '17:00'], thu: ['08:00', '17:00'], fri: ['08:00', '14:00'], sat: null, sun: null },
      staff: [
        { id: 'dana', name: 'Dana Okafor', role: 'Practice manager', ext: '11', skills: ['complaint', 'refund', 'manager', 'billing'], onDuty: ['mon', 'tue', 'wed', 'thu', 'fri'] },
        { id: 'sam', name: 'Sam Ellery', role: 'Front desk', ext: '10', skills: ['booking', 'general', 'insurance'], onDuty: ['mon', 'tue', 'wed', 'thu', 'fri'] }
      ],
      services: [
        { id: 'clean', name: 'Cleaning & check-up', minutes: 45, price: 129, note: 'Includes x-rays for new patients.' },
        { id: 'filling', name: 'Filling', minutes: 60, price: 240, note: 'Composite, colour-matched.' },
        { id: 'whitening', name: 'Whitening', minutes: 60, price: 349, note: 'In-chair, one session.' },
        { id: 'emergency', name: 'Emergency visit', minutes: 30, price: 95, note: 'Same-day slots held until 10am.' },
        { id: 'consult', name: 'New patient consult', minutes: 30, price: 0, note: 'Free, 30 minutes with Dr Osei.' }
      ],
      faqs: [
        { q: 'Do you take insurance?', a: 'We take Delta Dental, Cigna, MetLife and Aetna, and we bill them directly. If you are with someone else we can give you an itemised receipt to claim back.', tags: ['insurance', 'delta', 'cigna', 'aetna', 'metlife', 'claim', 'cover', 'covered'] },
        { q: 'Does a filling hurt?', a: 'You will be numbed first, so you should feel pressure but not pain. Dr Osei goes slowly and will stop any time you raise a hand.', tags: ['hurt', 'pain', 'painful', 'numb', 'anaesthetic', 'scared', 'nervous', 'afraid'] },
        { q: 'Are you taking new patients?', a: 'Yes, we are open to new patients. The first visit is a free thirty-minute consult so you can meet Dr Osei before booking any treatment.', tags: ['new patient', 'accepting', 'taking', 'register', 'sign up', 'join'] },
        { q: 'What if I need to cancel?', a: 'Just let us know a day ahead and there is no charge. Inside twenty-four hours there is a forty dollar late-cancellation fee.', tags: ['cancel', 'cancellation', 'reschedule', 'move', 'fee', 'charge'] },
        { q: 'Do you see children?', a: 'We see children from age three. The first visit is a ride-along so they can sit in the chair without anything happening.', tags: ['child', 'children', 'kid', 'kids', 'baby', 'toddler', 'family', 'age'] },
        { q: 'Where do I park?', a: 'There is a free lot behind the building, the entrance is on Alder. Street parking on Alder is two hours, free.', tags: ['park', 'parking', 'car', 'lot', 'garage'] }
      ],
      policies: { payment: 'Card, cash or HSA. Payment plans over three months on anything above five hundred.', cancellation: 'A day’s notice, or a forty dollar fee.' },
      escalation: { keywords: ['complaint', 'lawyer', 'refund', 'malpractice'], note: 'Complaints and refunds go straight to Dana.' },
      urgent: { keywords: ['bleeding', 'knocked out', 'swollen', 'swelling', 'severe', 'agony', 'abscess'], message: 'That needs to be seen today. I am holding an emergency slot for you now and flagging it to the practice.' },
      gaps: [{ q: 'Do you offer sedation?', n: 6 }, { q: 'Do you do Invisalign?', n: 11 }]
    },
    {
      id: 'marrow',
      name: 'Marrow & Cole',
      industry: 'Family law firm',
      blurb: 'Three partners. Callers are often distressed; the desk screens, quotes and books consultations.',
      currency: 'GBP',
      plan: { tier: 'Growth', minutes: 1500, rate: 0.14, since: '2026-03-05' },
      agent: {
        name: 'Ines', style: 'formal',
        greeting: 'Good day, Marrow and Cole, Ines speaking. How may I direct your enquiry?',
        signoff: 'Thank you for calling Marrow and Cole. Goodbye.',
        persona: 'Composed and precise. Never gives legal advice, only process and price.'
      },
      contact: { phone: '020 7946 0417', email: 'clerk@marrowcole.co.uk', address: '18 Bellham Row, London EC1', parking: 'No client parking. Farringdon is a four-minute walk.', human: 'Priya, the senior clerk' },
      hours: weekdays('09:00', '18:00'),
      staff: [
        { id: 'priya', name: 'Priya Raman', role: 'Senior clerk', ext: '2', skills: ['general', 'booking', 'urgent', 'complaint'], onDuty: ['mon', 'tue', 'wed', 'thu', 'fri'] },
        { id: 'cole', name: 'Adaeze Cole', role: 'Partner', ext: '4', skills: ['manager', 'escalation'], onDuty: ['mon', 'wed', 'fri'] }
      ],
      services: [
        { id: 'consult', name: 'Initial consultation', minutes: 45, price: 0, note: 'Free, no obligation, in person or by phone.' },
        { id: 'divorce', name: 'Divorce proceedings', minutes: 60, price: 1800, note: 'Fixed fee for an uncontested filing.' },
        { id: 'custody', name: 'Custody and access', minutes: 60, price: 260, note: 'Charged hourly.' },
        { id: 'wills', name: 'Wills and probate', minutes: 45, price: 450, note: 'Fixed fee, single will.' },
        { id: 'mediation', name: 'Mediation session', minutes: 90, price: 320, note: 'Per session, split between parties.' }
      ],
      faqs: [
        { q: 'How much does a divorce cost?', a: 'An uncontested divorce is a fixed fee of one thousand eight hundred pounds plus the court fee. Contested matters are charged at two hundred and sixty an hour, and we give you a written estimate before anything starts.', tags: ['cost', 'price', 'fee', 'divorce', 'how much', 'charge', 'expensive'] },
        { q: 'Is the first meeting free?', a: 'Yes. The initial consultation is forty-five minutes, free, and there is no obligation to instruct us afterwards.', tags: ['free', 'first', 'initial', 'consultation', 'meeting', 'obligation'] },
        { q: 'Do you offer legal aid?', a: 'We do not hold a legal aid contract, but we can point you to two firms nearby that do. I can send those details by text if that helps.', tags: ['legal aid', 'aid', 'funding', 'afford', 'free representation'] },
        { q: 'How long does a divorce take?', a: 'The statutory minimum is around six months from application to final order. Where finances are contested it is usually nine to eighteen months.', tags: ['how long', 'take', 'timeline', 'months', 'duration', 'quick'] },
        { q: 'Can you advise me on my case now?', a: 'I am the front desk, so I cannot give you legal advice. What I can do is book you in with a solicitor, and the first meeting is free.', tags: ['advice', 'advise', 'tell me', 'should i', 'my case', 'opinion'] }
      ],
      policies: { payment: 'Bank transfer or card. Fixed-fee work is billed half up front, half on completion.', cancellation: 'Two days notice on consultations.' },
      escalation: { keywords: ['urgent injunction', 'court tomorrow', 'complaint', 'sra'], note: 'Injunctions and anything court-dated inside 72 hours goes to Priya immediately.' },
      urgent: { keywords: ['injunction', 'court tomorrow', 'arrested', 'social services', 'taken my child', 'domestic'], message: 'That is time-critical, so I am putting you through to Priya, our senior clerk, rather than leaving it with me.' },
      gaps: [{ q: 'Do you handle immigration?', n: 8 }]
    },
    {
      id: 'fadelab',
      name: 'Fadelab',
      industry: 'Barbershop',
      blurb: 'Four chairs, walk-ins and bookings. High volume, short calls.',
      currency: 'NGN',
      plan: { tier: 'Starter', minutes: 600, rate: 0.18, since: '2026-05-30' },
      agent: {
        name: 'Tobi', style: 'brisk',
        greeting: 'Fadelab, Tobi here. What can I get you booked in for?',
        signoff: 'Sorted. See you soon.',
        persona: 'Fast and friendly. Gets to the booking in as few turns as possible.'
      },
      contact: { phone: '0803 555 0119', email: 'bookings@fadelab.ng', address: '7 Awolowo Road, Ikoyi, Lagos', parking: 'Street parking outside, and the lot next to the pharmacy after 6pm.', human: 'Sam, the shop manager' },
      hours: { mon: null, tue: ['10:00', '20:00'], wed: ['10:00', '20:00'], thu: ['10:00', '20:00'], fri: ['09:00', '21:00'], sat: ['09:00', '21:00'], sun: ['12:00', '18:00'] },
      staff: [
        { id: 'sam', name: 'Sam Adeleke', role: 'Shop manager', ext: '1', skills: ['complaint', 'manager', 'general', 'booking'], onDuty: ['tue', 'wed', 'thu', 'fri', 'sat', 'sun'] }
      ],
      services: [
        { id: 'cut', name: 'Skin fade', minutes: 45, price: 8000, note: 'Our most booked cut.' },
        { id: 'trim', name: 'Trim and line-up', minutes: 25, price: 5000, note: 'In and out.' },
        { id: 'beard', name: 'Beard sculpt', minutes: 30, price: 4500, note: 'Hot towel included.' },
        { id: 'combo', name: 'Cut and beard', minutes: 60, price: 11000, note: 'Saves fifteen hundred against booking separately.' },
        { id: 'kids', name: 'Kids cut (under 12)', minutes: 30, price: 4000, note: 'Weekdays only.' }
      ],
      faqs: [
        { q: 'Do you take walk-ins?', a: 'We do, but Friday and Saturday you will be waiting an hour or more. Booking takes thirty seconds and you walk straight to the chair.', tags: ['walk in', 'walk-in', 'without booking', 'queue', 'wait', 'waiting'] },
        { q: 'Which barber should I ask for?', a: 'Kelechi does the sharpest skin fades, Sam is best on beards, and Tunde is quickest if you are in a rush. Any of them can do the lot.', tags: ['barber', 'who', 'which', 'ask for', 'kelechi', 'sam', 'tunde', 'best'] },
        { q: 'Do you take card?', a: 'Card, transfer or cash. Transfer is easiest, we send the details when you arrive.', tags: ['card', 'pay', 'payment', 'cash', 'transfer', 'pos'] },
        { q: 'What time do you close?', a: 'Nine on Friday and Saturday, eight Tuesday to Thursday, six on Sunday. Closed Mondays.', tags: ['close', 'closing', 'shut', 'open', 'opening', 'time'] },
        { q: 'Do you cut children?', a: 'Yes, under-twelves are four thousand and weekdays only, when the shop is quieter.', tags: ['child', 'children', 'kid', 'kids', 'son', 'boy'] }
      ],
      policies: { payment: 'Card, transfer or cash.', cancellation: 'Two hours notice. Three no-shows and we ask for a deposit.' },
      escalation: { keywords: ['complaint', 'refund', 'bad cut', 'manager'], note: 'Anything about a bad cut goes to Sam, he fixes it free.' },
      urgent: { keywords: [], message: '' },
      gaps: [{ q: 'Do you do dreadlocks or twists?', n: 12 }]
    }
  ];

  /* deterministic PRNG so the dashboards never reshuffle on reload */
  function rng(seed) {
    var s = 0;
    for (var i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
    return function () {
      s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  var INTENT_MIX = [
    ['status', 0.20], ['book', 0.19], ['pricing', 0.15], ['faq', 0.15],
    ['hours', 0.09], ['services', 0.06], ['location', 0.05],
    ['message', 0.05], ['reschedule', 0.04], ['human', 0.02]
  ];
  var ESCALATION_REASONS = [
    'Asked for a person and would not be helped',
    'Complaint about previous work',
    'Question outside the knowledge base',
    'Caller frustrated after a repeated answer',
    'Payment dispute',
    'Time-critical, routed by rule'
  ];

  function pickWeighted(rand, table) {
    var r = rand(), acc = 0;
    for (var i = 0; i < table.length; i++) {
      acc += table[i][1];
      if (r <= acc) return table[i][0];
    }
    return table[table.length - 1][0];
  }

  /* Fourteen days of calls. Containment is tuned to sit near the 85% target so
     the dashboards show a believable number rather than a flattering one. */
  function history(tenant, days) {
    var rand = rng(tenant.id + 'v2');
    var out = [];
    var now = new Date();
    var target = tenant.id === 'meridian' ? 0.87 : tenant.id === 'fadelab' ? 0.89 : tenant.id === 'marrow' ? 0.79 : 0.85;
    for (var d = days; d >= 1; d--) {
      var day = new Date(now.getTime() - d * 86400000);
      var key = DAYS[day.getDay()];
      var open = tenant.hours[key];
      var volume = open ? 6 + Math.floor(rand() * 11) : 2 + Math.floor(rand() * 5);
      if (tenant.id === 'meridian') volume += 4;
      for (var i = 0; i < volume; i++) {
        var hour;
        if (open && rand() < 0.74) {
          var openH = parseInt(open[0].slice(0, 2), 10);
          var closeH = parseInt(open[1].slice(0, 2), 10);
          hour = openH + Math.floor(rand() * Math.max(1, closeH - openH));
        } else {
          hour = 7 + Math.floor(rand() * 15);
        }
        var when = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, Math.floor(rand() * 60));
        var intent = pickWeighted(rand, INTENT_MIX);
        var escalated = rand() > target;
        out.push({
          id: tenant.id + '-h' + d + '-' + i,
          tenantId: tenant.id,
          startedAt: when.getTime(),
          channel: rand() < 0.78 ? 'voice' : (rand() < 0.6 ? 'chat' : 'sms'),
          intent: intent,
          turns: 3 + Math.floor(rand() * 7),
          seconds: 40 + Math.floor(rand() * 170),
          contained: !escalated,
          escalated: escalated,
          escalationReason: escalated ? ESCALATION_REASONS[Math.floor(rand() * ESCALATION_REASONS.length)] : null,
          booked: intent === 'book' && rand() < 0.74,
          seeded: true
        });
      }
    }
    return out;
  }

  var NAMES = ['Amara Obi', 'Joel Whitfield', 'Priya Raman', 'Tomas Beck', 'Nneka Eze', 'Sarah Lindqvist',
    'Marcus Bell', 'Yara Haddad', 'Daniel Okonkwo', 'Ruth Mbeki', 'Owen Carter', 'Lena Fischer',
    'Ade Balogun', 'Grace Hollis', 'Ivan Petrov', 'Chloe Nwosu'];

  /* Appointments already on the book, so the diary is not empty and the agent
     has real conflicts to schedule around. */
  function upcoming(tenant, days) {
    var rand = rng(tenant.id + 'diary');
    var out = [];
    var now = new Date();
    for (var d = 0; d <= days; d++) {
      var date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d);
      var h = tenant.hours[DAYS[date.getDay()]];
      if (!h) continue;
      var openM = parseInt(h[0].slice(0, 2), 10) * 60;
      var closeM = parseInt(h[1].slice(0, 2), 10) * 60;
      var n = 1 + Math.floor(rand() * 3);
      for (var i = 0; i < n; i++) {
        var svc = tenant.services[Math.floor(rand() * tenant.services.length)];
        var slot = openM + Math.floor(rand() * Math.max(1, (closeM - openM - svc.minutes) / 30)) * 30;
        var at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Math.floor(slot / 60), slot % 60);
        if (at.getTime() < now.getTime()) continue;
        out.push({
          id: tenant.id + '-d' + d + '-' + i,
          tenantId: tenant.id,
          at: at.getTime(),
          minutes: svc.minutes,
          serviceId: svc.id,
          serviceName: svc.name,
          price: svc.price,
          name: NAMES[Math.floor(rand() * NAMES.length)],
          phone: '',
          channel: rand() < 0.7 ? 'voice' : 'chat',
          createdAt: now.getTime() - Math.floor(rand() * 6) * 86400000,
          seeded: true
        });
      }
    }
    return out.sort(function (a, b) { return a.at - b.at; });
  }

  root.Seed = {
    DAYS: DAYS,
    DAY_LABEL: DAY_LABEL,
    tenants: TENANTS,
    history: history,
    upcoming: upcoming,
    weekdays: weekdays,
    blank: function (name, industry) {
      return {
        id: 'own-' + Date.now().toString(36),
        name: name || 'My business',
        industry: industry || 'Business',
        blurb: 'Set up in the wizard.',
        currency: 'USD',
        custom: true,
        plan: { tier: 'Starter', minutes: 600, rate: 0.18, since: new Date().toISOString().slice(0, 10) },
        agent: { name: 'Alex', style: 'warm', greeting: '', signoff: 'Thanks for calling. Goodbye.', persona: 'Friendly and efficient.' },
        contact: { phone: '', email: '', address: '', parking: '', human: 'the team' },
        hours: weekdays('09:00', '17:00'),
        staff: [{ id: 'owner', name: 'the team', role: 'Reception', ext: '1', skills: ['general', 'manager', 'complaint'], onDuty: ['mon', 'tue', 'wed', 'thu', 'fri'] }],
        services: [],
        faqs: [],
        policies: { payment: '', cancellation: '' },
        escalation: { keywords: [], note: '' },
        urgent: { keywords: [], message: '' },
        gaps: []
      };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
