# Switchboard

An AI front desk that any business can set up and hand its phone to. A caller
talks to it — by phone, web chat or SMS — and it answers from that business's own
services, hours and knowledge, books the appointment, quotes the price, takes the
message, or fetches a person when it should. Everything it does lands on a
dashboard, and every turn shows its working.

Open `dist/switchboard.html` in a browser. No build, no server, no keys.

## What is in it

**Front desk** — a live call. Pick the channel, talk to the agent, and watch the
right-hand column explain each turn: the intent it settled on and how confident it
was, the entities it heard, which slots are still missing, which piece of the
business's knowledge it answered from, and what it did. Bookings, messages and
hand-offs appear as they happen. The agent can speak out loud, and take
microphone input, where the browser allows it.

**Studio** — everything the agent knows, editable: who it is and how it talks,
the business details, opening hours, services and prices, the answers to questions
you actually get asked, your policies, and the words that mean *stop and fetch a
human*. Changes apply to the very next turn. A test box at the top of every pane
runs a question against the settings without leaving the page.

**Activity** — what the desk did. Calls answered, how many finished without a
person, how many arrived while you were shut, bookings taken and their value,
average call length. Charts for volume by day, what people call about, and when
calls actually arrive against when you are open. Then the diary, the messages
waiting, and every conversation with its transcript.

**Add a business** — a four-step wizard that stands up a new front desk from an
industry preset, with starter services and answers. Three demo businesses ship
with it: a dental practice, a family law firm and a barbershop, each with
different hours, currency, manner and escalation rules.

## How the agent works

There is no model call. It is a deterministic pipeline, which is why the trace can
be honest about what happened:

1. **Escalation first.** Words the business marked as urgent are matched before
   anything else and route straight to a person.
2. **Classify.** Intents are scored against keyword sets, with multi-word phrases
   weighted higher than single words — `"how much"` beats a stray `"appointment"`.
3. **Retrieve.** The business's own questions and answers are scored against the
   utterance by tag and token overlap. A strong knowledge match beats the intent.
4. **Extract.** Dates (`thursday afternoon`, `the 5th`, `in two weeks`), times
   (`half past three`, `5pm`, `first thing`), services, names, phone numbers and
   emails come out of free text.
5. **Fill slots.** Booking collects service, day, time, name and number in any
   order, from one sentence or six. Changing the subject mid-booking is allowed —
   the flow resumes afterwards.
6. **Schedule for real.** Slots are checked against opening hours *and* the
   existing diary. If the time is gone, or you are closed that day, it offers the
   nearest three that actually work.
7. **Act.** Bookings, cancellations, messages and transfers are written to the
   store and show up on the dashboard.

Everything is keyed to the tenant, so a barbershop and a law firm behave
differently because their data differs, not because of special cases in the code.

## Layout

```
site/
  index.html          shell
  styles.css          design tokens, both themes, responsive
  js/seed.js          demo businesses, seeded history and diary
  js/agent.js         the dialogue engine — classify, extract, schedule, act
  js/store.js         state, persistence, derived dashboard numbers
  js/voice.js         speech in and out, both optional
  js/ui.js            DOM helpers, icons, toasts, modals
  js/desk.js          the live call
  js/studio.js        the configuration panes
  js/activity.js      dashboard and charts
  js/app.js           routing, tenant switching, onboarding wizard
  build.js            inlines the above into dist/
tools/
  agent-test.js       scripted conversations against the engine
  browser-test.js     drives the built page in Chromium, shoots screens
```

## Running the checks

```sh
node site/build.js            # rebuild dist/
node tools/agent-test.js      # 15 scripted conversations   (--verbose to read them)
node tools/browser-test.js    # 24 checks in a real browser  (--shots for screenshots)
```

The conversation tests assert on what the agent actually says, so rephrasing a
reply fails the suite until the test is updated with it.

## Notes

- State lives in `localStorage` under `switchboard.v1`, per browser. Private mode
  falls back to memory.
- Light and dark are both designed; the chart palette was validated for contrast
  and colour-vision separation in each mode separately.
- Speech uses the Web Speech API where present and degrades to typing where not.
