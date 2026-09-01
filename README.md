# Switchboard

A voice AI front desk for small businesses. Someone rings; the agent answers out
loud, listens, and deals with what they actually want — books the work, quotes a
price, looks a job up, takes a message — and when it should stop trying, it puts
them through to a named person with a summary of everything said so far.

It is built to hold **85% of calls without a human**, and it reports honestly on
whether it is doing that.

Open `dist/index.html` in a browser. No build, no server, no keys.

## The demo company

**Meridian Auto Care** — a Sacramento service centre with eight bays. It is set
up end to end: four staff with extensions, skills and shift patterns, seven
priced services, ten answers to the questions it actually gets, escalation
rules, and four live jobs in the workshop. The agent, *Vale*, is linked to all of
it, which is why it can say "the coil pack failed, we need your go-ahead on $268"
instead of "let me take a message".

Three more businesses run alongside it — a dental practice, a London family law
firm and a Lagos barbershop — so the operator console has a real fleet to report
on, with different hours, currencies, manner and rules.

## The call is voice, and it takes turns

Tap the orb and the agent speaks. When it finishes, the floor passes to you —
the stage says *your turn, go ahead* and shows your words as they land. Stop
talking and it answers. That last part is the whole trick, and the browser will
not do it for you, so Switchboard decides for itself:

- recognition runs continuously and never ends a turn on its own
- every word heard, and every frame of real speech from the microphone, pushes
  an end-of-turn timer back out — so a pause mid-sentence does not cut you off
- audio that produced no words is only treated as a failed utterance if there
  was enough of it to be speech; a passing noise leaves the floor open in silence
  rather than answering "sorry, I did not catch that" to an empty room
- when that timer runs down, a beat of silence after you were talking, the turn
  closes and the agent answers
- silence is judged against a noise floor learned from your own room, so a noisy
  line cannot hold the turn open forever
- tapping the orb ends your turn immediately, and a hard cap stops a turn running away
- talk over the agent and it stops and listens

The pause length is a setting per business — quick, natural or patient — because
a barbershop wants it snappier than a law firm. The ring closes in over that last
beat so you can see the turn about to pass back. Everything the agent says is
rewritten for speech first: prices become "420 dollars", not "$420".

Where a browser has no speech recognition, or the microphone is blocked, the same
call runs from a **sample call** — the agent still speaks every line aloud — and
typing always works as a fallback. Nothing about the demo depends on a permission
being granted.

## Handing over to a person

The point is not to trap anyone. Ask for a human and the agent makes **one**
offer to help, names who it would transfer you to, and puts you through the
moment you say no. It goes straight through, with no offer at all, when:

- the caller raises a complaint or wants a refund
- an escalation keyword fires (brakes gone, smoke, stranded)
- the caller sounds frustrated twice
- two questions in a row fall outside the knowledge base

It picks **who** by matching the topic to each person's skills and shift — parts
questions to the parts desk, complaints to the service manager — and if nobody is
free or the shop is shut, it takes a number and books a callback rather than
leaving anyone hanging.

Whoever picks up gets a card first: who is calling, their number, what it is
about, the job reference, what has been collected, their mood, and their last
words verbatim. Nobody has to start again.

## Two dashboards

**Business** — for the shop. Containment leads: what share of callers got what
they needed without anyone picking up, measured against the 85% target. Then
where the calls went, when they arrived against opening hours, **why** the ones
that needed a person needed one, and the questions the agent could not answer —
each with a button that opens Studio with that question ready to answer. Plus the
diary, what is waiting on the team, and every transcript.

**Operations** — for whoever runs the platform. Every business on one screen:
containment against target, call volume, minutes against plan, spend, and open
knowledge gaps. Accounts below target are called out with how many points short
they are and what is causing it. Click any account to drop into its dashboard.

**Studio** — everything the agent knows, editable, applying on the very next
turn: manner and greeting, hours, services and prices, the answers, the team it
can transfer to and when each of them is on, and the words that mean *stop and
fetch someone*. Every pane has a test box.

## How the agent works

No model call. A deterministic pipeline, which is what lets the trace beside the
call be honest about what happened:

1. **Safety and escalation rules** match first and route straight to a person.
2. **Frustration guard** — two signs of annoyance and it stops trying to be clever.
3. **Intent scoring**, with multi-word phrases weighted above single words, so
   "how much" beats a stray "appointment".
4. **Knowledge retrieval** over the business's own answers; a strong match
   outranks the intent.
5. **Extraction** — dates (`thursday morning`, `the 5th`, `in two weeks`), times
   (`half past three`, `first thing`), services, names, numbers, licence plates
   and job references.
6. **Slot filling** in any order, from one sentence or six, surviving a change of
   subject mid-booking. It asks *when would suit you* before reading any times
   out — availability is offered only once the caller has said something about
   when, said they do not mind, or asked for a slot that turns out to be taken.
7. **Real scheduling** against opening hours *and* the existing diary, offering
   the nearest three slots that genuinely work.
8. **Acting** — bookings, cancellations, authorisations, messages, callbacks and
   transfers, all written to the store and visible on the dashboards.

Behaviour is keyed entirely to the tenant, so a barbershop and a law firm differ
because their data differs, not because of special cases in the code.

## Layout

```
site/
  index.html          shell
  styles.css          design tokens, both themes, responsive
  js/seed.js          the businesses, staff, live jobs, seeded history
  js/agent.js         the dialogue engine — route, retrieve, schedule, hand over
  js/voice.js         the speak/listen loop, level meter, interruption
  js/store.js         state, persistence, containment and fleet maths
  js/ui.js            DOM helpers, icons, toasts, modals
  js/desk.js          the call, the sample calls, the transfer screen
  js/studio.js        configuration, including the team roster
  js/activity.js      the business dashboard
  js/operator.js      the platform operations console
  js/app.js           routing, tenant switching, onboarding wizard
  build.js            inlines the above into dist/
tools/
  agent-test.js       scripted conversations against the engine
  browser-test.js     drives the built page in Chromium, shoots screens
```

## Running the checks

```sh
node site/build.js            # rebuild dist/
node tools/agent-test.js      # 27 checks — scripted calls  (--verbose to read them)
node tools/browser-test.js    # 45 checks in a real browser (--shots for screenshots)
```

The conversation tests assert on what the agent actually says, so rephrasing a
reply fails the suite until the test is updated with it. The browser suite pins
the clock to a Tuesday mid-morning so the roster is on shift and results do not
drift with the time of day — except the turn-taking checks, which run on a real
clock because they are about elapsed silence. Those drive a stand-in speech
recogniser, so the rules can be tested exactly: emit words, pause mid-sentence,
go quiet, and assert what happens.

## Putting it somewhere people can open

The demo is a single static file, so any host will do — but every route needs
one human action, because this repo's automation is not allowed to grant itself
hosting permissions.

**GitHub Pages** (free, on this repo, auto-deploys after that):
Settings → Pages → Build and deployment → Source: **GitHub Actions**. That is
the whole setup. `.github/workflows/pages.yml` then publishes `dist/` on every
push to the default branch. The workflow cannot switch Pages on for you — a
workflow token is refused with *Resource not accessible by integration*.

**Netlify:** `netlify.toml` already points at `dist/`, so from a clone:
`npx netlify deploy --prod`.

**Vercel:** connect the repo in Vercel's GitHub app, then set the project's
root directory to `dist`.

## Notes

- State persists in `localStorage` under `switchboard.v1`, per browser, falling
  back to memory in private mode.
- Speech uses the Web Speech API. A watchdog moves the call on if an engine never
  reports that it finished speaking, which is what happens in headless browsers
  and muted tabs.
- Containment in the seeded data sits at 85% across the fleet, and individual
  businesses sit above and below it. It is a measured number with a target line,
  not a promise.
- Light and dark are designed separately. The chart palette was validated for
  lightness, chroma, colour-vision separation and contrast against each mode's
  own surface.
