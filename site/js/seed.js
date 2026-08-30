/* seed.js — demo tenants. Every business that uses Switchboard is one of these
   objects; the onboarding wizard produces the same shape. The agent reads
   nothing but the tenant, so editing a tenant in Studio changes the agent live. */
(function (root) {
  'use strict';

  var DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  var DAY_LABEL = { sun: 'Sunday', mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday' };

  function weekdays(open, close) {
    return { mon: [open, close], tue: [open, close], wed: [open, close], thu: [open, close], fri: [open, close], sat: null, sun: null };
  }

  var TENANTS = [
    {
      id: 'brightleaf',
      name: 'Brightleaf Dental',
      industry: 'Dental practice',
      blurb: 'Two-chair family practice. Most calls are booking, insurance and "does it hurt".',
      currency: 'USD',
      agent: {
        name: 'Robin',
        style: 'warm',
        greeting: 'Thanks for calling Brightleaf Dental, this is Robin. How can I help you today?',
        signoff: 'Thanks for calling Brightleaf. Take care.',
        persona: 'Warm, unhurried, never clinical. Reassures nervous callers before answering.'
      },
      contact: {
        phone: '(415) 555-0182',
        email: 'front@brightleafdental.com',
        address: '1140 Alder St, Suite 3, Portland',
        parking: 'Free lot behind the building, entrance on Alder.',
        human: 'Dana at the front desk'
      },
      hours: { mon: ['08:00', '17:00'], tue: ['08:00', '17:00'], wed: ['08:00', '17:00'], thu: ['08:00', '17:00'], fri: ['08:00', '14:00'], sat: null, sun: null },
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
        { q: 'Are you taking new patients?', a: 'Yes, we are open to new patients. The first visit is a free 30-minute consult so you can meet Dr Osei before booking any treatment.', tags: ['new patient', 'accepting', 'taking', 'register', 'sign up', 'join'] },
        { q: 'What if I need to cancel?', a: 'Just let us know 24 hours ahead and there is no charge. Inside 24 hours there is a $40 late-cancellation fee.', tags: ['cancel', 'cancellation', 'reschedule', 'move', 'fee', 'charge'] },
        { q: 'Do you see children?', a: 'We see children from age three. Dr Osei does the first visit as a ride-along so they can sit in the chair without anything happening.', tags: ['child', 'children', 'kid', 'kids', 'baby', 'toddler', 'family', 'age'] },
        { q: 'Where do I park?', a: 'There is a free lot behind the building, the entrance is on Alder. Street parking on Alder is two hours, free.', tags: ['park', 'parking', 'car', 'lot', 'garage'] }
      ],
      policies: { payment: 'Card, cash or HSA. Payment plans over three months on anything above $500.', cancellation: '24 hours notice, or a $40 fee.' },
      escalation: { keywords: ['complaint', 'lawyer', 'refund', 'malpractice'], note: 'Anything about a complaint or refund goes straight to Dana.' },
      urgent: { keywords: ['bleeding', 'knocked out', 'swollen', 'swelling', 'severe', 'agony', 'abscess'], message: 'That needs to be seen today. I am holding an emergency slot for you now and flagging it to the practice.' }
    },
    {
      id: 'marrow',
      name: 'Marrow & Cole',
      industry: 'Family law firm',
      blurb: 'Three partners. Callers are often distressed; the desk screens, quotes and books consults.',
      currency: 'GBP',
      agent: {
        name: 'Ines',
        style: 'formal',
        greeting: 'Good day, Marrow and Cole, Ines speaking. How may I direct your enquiry?',
        signoff: 'Thank you for calling Marrow and Cole. Goodbye.',
        persona: 'Composed and precise. Never gives legal advice, only process and price.'
      },
      contact: {
        phone: '020 7946 0417',
        email: 'clerk@marrowcole.co.uk',
        address: '18 Bellham Row, London EC1',
        parking: 'No client parking. Farringdon is a four-minute walk.',
        human: 'Priya, the senior clerk'
      },
      hours: weekdays('09:00', '18:00'),
      services: [
        { id: 'consult', name: 'Initial consultation', minutes: 45, price: 0, note: 'Free, no obligation, in person or by phone.' },
        { id: 'divorce', name: 'Divorce proceedings', minutes: 60, price: 1800, note: 'Fixed fee for an uncontested filing.' },
        { id: 'custody', name: 'Custody and access', minutes: 60, price: 260, note: 'Charged hourly.' },
        { id: 'wills', name: 'Wills and probate', minutes: 45, price: 450, note: 'Fixed fee, single will.' },
        { id: 'mediation', name: 'Mediation session', minutes: 90, price: 320, note: 'Per session, split between parties.' }
      ],
      faqs: [
        { q: 'How much does a divorce cost?', a: 'An uncontested divorce is a fixed fee of £1,800 plus the £593 court fee. Contested matters are charged at £260 an hour and we will give you a written estimate before anything starts.', tags: ['cost', 'price', 'fee', 'divorce', 'how much', 'charge', 'expensive'] },
        { q: 'Is the first meeting free?', a: 'Yes. The initial consultation is forty-five minutes, free, and there is no obligation to instruct us afterwards.', tags: ['free', 'first', 'initial', 'consultation', 'meeting', 'obligation'] },
        { q: 'Do you offer legal aid?', a: 'We do not hold a legal aid contract, but we can point you to two firms nearby that do. I can send those details by text if that helps.', tags: ['legal aid', 'aid', 'funding', 'afford', 'free representation'] },
        { q: 'How long does a divorce take?', a: 'The statutory minimum is around six months from application to final order. Where finances are contested it is usually nine to eighteen months.', tags: ['how long', 'take', 'timeline', 'months', 'duration', 'quick'] },
        { q: 'Can you advise me on my case now?', a: 'I am the front desk, so I cannot give you legal advice. What I can do is book you in with a solicitor, and the first meeting is free.', tags: ['advice', 'advise', 'tell me', 'should i', 'my case', 'opinion'] }
      ],
      policies: { payment: 'Bank transfer or card. Fixed-fee work is billed half up front, half on completion.', cancellation: '48 hours notice on consultations.' },
      escalation: { keywords: ['urgent injunction', 'court tomorrow', 'complaint', 'sra'], note: 'Injunctions and anything court-dated inside 72 hours goes to Priya immediately.' },
      urgent: { keywords: ['injunction', 'court tomorrow', 'arrested', 'social services', 'taken my child', 'domestic'], message: 'That is time-critical, so I am putting you through to Priya, our senior clerk, rather than leaving it with me.' }
    },
    {
      id: 'fadelab',
      name: 'Fadelab',
      industry: 'Barbershop',
      blurb: 'Four chairs, walk-ins and bookings. High call volume, short calls, lots of "what time do you shut".',
      currency: 'NGN',
      agent: {
        name: 'Tobi',
        style: 'brisk',
        greeting: 'Fadelab, Tobi here. What can I get you booked in for?',
        signoff: 'Sorted. See you soon.',
        persona: 'Fast and friendly. Gets to the booking in as few turns as possible.'
      },
      contact: {
        phone: '0803 555 0119',
        email: 'bookings@fadelab.ng',
        address: '7 Awolowo Road, Ikoyi, Lagos',
        parking: 'Street parking outside, and the lot next to the pharmacy after 6pm.',
        human: 'Sam, the shop manager'
      },
      hours: { mon: null, tue: ['10:00', '20:00'], wed: ['10:00', '20:00'], thu: ['10:00', '20:00'], fri: ['09:00', '21:00'], sat: ['09:00', '21:00'], sun: ['12:00', '18:00'] },
      services: [
        { id: 'cut', name: 'Skin fade', minutes: 45, price: 8000, note: 'Our most booked cut.' },
        { id: 'trim', name: 'Trim and line-up', minutes: 25, price: 5000, note: 'In and out.' },
        { id: 'beard', name: 'Beard sculpt', minutes: 30, price: 4500, note: 'Hot towel included.' },
        { id: 'combo', name: 'Cut and beard', minutes: 60, price: 11000, note: 'Saves 1,500 against booking separately.' },
        { id: 'kids', name: 'Kids cut (under 12)', minutes: 30, price: 4000, note: 'Weekdays only.' }
      ],
      faqs: [
        { q: 'Do you take walk-ins?', a: 'We do, but Friday and Saturday you will be waiting an hour or more. Booking takes thirty seconds and you walk straight to the chair.', tags: ['walk in', 'walk-in', 'without booking', 'queue', 'wait', 'waiting'] },
        { q: 'Which barber should I ask for?', a: 'Kelechi does the sharpest skin fades, Sam is best on beards, and Tunde is quickest if you are in a rush. Any of them can do the lot.', tags: ['barber', 'who', 'which', 'ask for', 'kelechi', 'sam', 'tunde', 'best'] },
        { q: 'Do you take card?', a: 'Card, transfer or cash. Transfer is easiest, we send the details when you arrive.', tags: ['card', 'pay', 'payment', 'cash', 'transfer', 'pos'] },
        { q: 'What time do you close?', a: 'Nine on Friday and Saturday, eight Tuesday to Thursday, six on Sunday. Closed Mondays.', tags: ['close', 'closing', 'shut', 'open', 'opening', 'time'] },
        { q: 'Do you cut children?', a: 'Yes, under-twelves are 4,000 and weekdays only, when the shop is quieter.', tags: ['child', 'children', 'kid', 'kids', 'son', 'boy'] }
      ],
      policies: { payment: 'Card, transfer or cash.', cancellation: 'Let us know two hours ahead. Three no-shows and we ask for a deposit.' },
      escalation: { keywords: ['complaint', 'refund', 'bad cut', 'manager'], note: 'Anything about a bad cut goes to Sam, he fixes it free.' },
      urgent: { keywords: [], message: '' }
    }
  ];

  /* deterministic PRNG so the analytics look real and never shuffle on reload */
  function rng(seed) {
    var s = 0;
    for (var i = 0; i < seed.length; i++) s = (s * 31 + seed.charCodeAt(i)) >>> 0;
    return function () {
      s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
      return s / 4294967296;
    };
  }

  var HISTORY_INTENTS = ['book', 'hours', 'pricing', 'faq', 'message', 'human', 'services', 'location'];

  /* Fourteen days of resolved conversations, so the dashboard has a past
     before the visitor has said anything. */
  function history(tenant, days) {
    var rand = rng(tenant.id);
    var out = [];
    var now = new Date();
    for (var d = days; d >= 1; d--) {
      var day = new Date(now.getTime() - d * 86400000);
      var key = DAYS[day.getDay()];
      var open = tenant.hours[key];
      // people ring when it suits them, not when you are open — a closed day
      // still takes calls, and roughly a quarter of the rest land out of hours
      var volume = open ? 4 + Math.floor(rand() * 9) : 1 + Math.floor(rand() * 4);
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
        var intent = HISTORY_INTENTS[Math.floor(rand() * HISTORY_INTENTS.length)];
        var escalated = rand() < 0.09;
        out.push({
          id: tenant.id + '-h' + d + '-' + i,
          startedAt: when.getTime(),
          channel: rand() < 0.62 ? 'phone' : (rand() < 0.6 ? 'chat' : 'sms'),
          intent: intent,
          turns: 3 + Math.floor(rand() * 7),
          seconds: 40 + Math.floor(rand() * 180),
          resolved: !escalated,
          escalated: escalated,
          booked: intent === 'book' && rand() < 0.72,
          seeded: true
        });
      }
    }
    return out;
  }

  /* A handful of appointments already on the book, so the diary is not empty
     and the agent has real conflicts to schedule around. */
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
          channel: rand() < 0.5 ? 'phone' : 'chat',
          createdAt: now.getTime() - Math.floor(rand() * 6) * 86400000,
          seeded: true
        });
      }
    }
    return out.sort(function (a, b) { return a.at - b.at; });
  }

  var NAMES = ['Amara Obi', 'Joel Whitfield', 'Priya Raman', 'Tomas Beck', 'Nneka Eze', 'Sarah Lindqvist',
    'Marcus Bell', 'Yara Haddad', 'Daniel Okonkwo', 'Ruth Mbeki', 'Owen Carter', 'Lena Fischer',
    'Ade Balogun', 'Grace Hollis', 'Ivan Petrov', 'Chloe Nwosu'];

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
        agent: { name: 'Alex', style: 'warm', greeting: '', signoff: 'Thanks for calling. Goodbye.', persona: 'Friendly and efficient.' },
        contact: { phone: '', email: '', address: '', parking: '', human: 'the team' },
        hours: weekdays('09:00', '17:00'),
        services: [],
        faqs: [],
        policies: { payment: '', cancellation: '' },
        escalation: { keywords: [], note: '' },
        urgent: { keywords: [], message: '' }
      };
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
