/* voice.js — turn taking.
   A call alternates: the agent speaks, then the caller speaks, then the agent
   answers. The hard part is knowing when the caller has finished, because the
   browser will not reliably tell you. So this owns the decision:

     - recognition runs continuously and never ends the turn by itself
     - every interim word, and every frame of real speech from the microphone,
       pushes an end-of-turn timer out
     - when that timer runs down — a beat of silence after they were talking —
       the turn is closed and handed to the agent
     - tapping ends the turn immediately, and a hard cap stops a turn running away

   Silence is measured against a noise floor learned from the caller's own room,
   so a noisy line does not hold the turn open forever. */
(function (root) {
  'use strict';

  var synth = root.speechSynthesis || null;
  var voices = [];

  function Rec() { return root.SpeechRecognition || root.webkitSpeechRecognition || null; }

  function refresh() { try { voices = synth ? synth.getVoices() : []; } catch (e) { voices = []; } }
  if (synth) { refresh(); try { synth.onvoiceschanged = refresh; } catch (e) { /* older engines */ } }

  function choose(style) {
    if (!voices.length) refresh();
    var en = voices.filter(function (v) { return /^en/i.test(v.lang); });
    var pool = en.length ? en : voices;
    var wanted = style === 'formal' ? /daniel|serena|google uk english|arthur|libby/i
      : style === 'brisk' ? /alex|google us english|aaron|fred|guy/i
        : /samantha|karen|moira|jenny|aria|google uk english female|zira/i;
    for (var i = 0; i < pool.length; i++) if (wanted.test(pool[i].name)) return pool[i];
    for (var j = 0; j < pool.length; j++) if (!/novelty|whisper|bad news|bells/i.test(pool[j].name)) return pool[j];
    return pool[0] || null;
  }

  function probe() {
    var R = Rec();
    return {
      speak: !!synth,
      listen: !!R,
      why: !R ? 'Speaking back needs Chrome or Edge — everything else still works.' : null
    };
  }

  /* ---- microphone: level, and whether that level is actually speech ------- */
  function Mic(onFrame) {
    var ctx = null, stream = null, raf = null, dead = false;
    var floor = 0.04;              // learned from the room
    this.ready = false;
    var self = this;

    this.start = function () {
      var md = root.navigator && root.navigator.mediaDevices;
      if (!md || !md.getUserMedia) return;
      md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        .then(function (s) {
          if (dead) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
          stream = s;
          var AC = root.AudioContext || root.webkitAudioContext;
          if (!AC) return;
          ctx = new AC();
          var src = ctx.createMediaStreamSource(s);
          var an = ctx.createAnalyser();
          an.fftSize = 512;
          an.smoothingTimeConstant = 0.6;
          src.connect(an);
          var buf = new Uint8Array(an.frequencyBinCount);
          self.ready = true;
          (function tick() {
            if (dead) return;
            an.getByteTimeDomainData(buf);
            var peak = 0;
            for (var i = 0; i < buf.length; i++) {
              var d = Math.abs(buf[i] - 128);
              if (d > peak) peak = d;
            }
            var level = Math.min(1, peak / 48);
            // quiet frames teach us what this room sounds like when nobody talks
            if (level < floor + 0.05) floor = floor * 0.97 + level * 0.03;
            onFrame(level, floor);
            raf = root.requestAnimationFrame(tick);
          })();
        })
        .catch(function () { /* no permission — recognition alone drives the turn */ });
    };

    this.stop = function () {
      dead = true;
      if (raf) root.cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      if (ctx && ctx.close) { try { ctx.close(); } catch (e) { /* already closed */ } }
    };
  }

  /* ---- one call ---------------------------------------------------------- */
  function Call(opts) {
    var ENDPOINT_MS = opts.endpointMs || 1250;   // silence that ends a turn
    var NO_SPEECH_MS = 9000;                     // nothing said at all
    var MAX_TURN_MS = 22000;                     // one person cannot hold the floor forever
    var BARGE_MS = 380;                          // sustained speech that cuts the agent off

    var self = this;
    var style = opts.style || 'warm';
    var R = Rec();
    var rec = null, recRunning = false, listening = false, closed = false;
    var finals = '', interim = '', heardAnything = false, voicedMs = 0, emptyTurns = 0;
    var endpointAt = 0, endpointTimer = null, noSpeechTimer = null, maxTurnTimer = null, progressRaf = null;
    var mic = null, speaking = false, loudFor = 0, lastFrame = 0, nudged = false;

    function state(s, extra) { if (opts.onState) opts.onState(s, extra); }

    this.canListen = !!R;
    this.canSpeak = !!synth;

    this.open = function () {
      mic = new Mic(onFrame);
      mic.start();
      if (!R) return;
      rec = new R();
      rec.lang = opts.lang || 'en-GB';
      rec.interimResults = true;
      rec.continuous = true;            // we decide when the turn ends, not the browser
      rec.maxAlternatives = 1;
      rec.onresult = function (ev) {
        var live = '';
        for (var i = ev.resultIndex; i < ev.results.length; i++) {
          var chunk = ev.results[i][0].transcript;
          if (ev.results[i].isFinal) finals += (finals ? ' ' : '') + chunk.trim();
          else live += chunk;
        }
        interim = live.trim();
        var said = (finals + ' ' + interim).trim();
        if (said) {
          heardAnything = true;
          if (opts.onPartial) opts.onPartial(said);
          pushEndpoint();               // still talking — hold the turn open
        }
      };
      rec.onerror = function (ev) {
        var e = ev.error || 'error';
        if (e === 'no-speech' || e === 'aborted') return;   // normal; the timers handle it
        listening = false;
        if (opts.onError) opts.onError(e);
      };
      rec.onend = function () {
        recRunning = false;
        if (listening && !closed) startRec();               // Chrome stops on its own; keep the floor open
      };
    };

    function startRec() {
      if (!rec || recRunning || closed) return;
      try { rec.start(); recRunning = true; }
      catch (e) { /* start() raced with a stop — onend restarts it */ }
    }

    /* ---- the end-of-turn decision --------------------------------------- */
    function pushEndpoint() {
      if (!listening) return;
      endpointAt = Date.now() + ENDPOINT_MS;
      clearTimeout(endpointTimer);
      endpointTimer = setTimeout(closeTurn, ENDPOINT_MS);
    }

    function onFrame(level, floor) {
      if (opts.onLevel) opts.onLevel(level);
      var now = Date.now();
      var dt = lastFrame ? now - lastFrame : 16;
      lastFrame = now;

      if (speaking) {
        // barge-in: the caller talks over the agent
        if (opts.bargeIn !== false && level > floor + 0.26) {
          loudFor += dt;
          if (loudFor > BARGE_MS) { loudFor = 0; self.interrupt(); }
        } else { loudFor = 0; }
        return;
      }
      if (!listening) return;

      if (level > floor + 0.11) {
        loudFor += dt;
        voicedMs += dt;
        if (loudFor > 120) {                     // sustained, so not a click
          heardAnything = true;
          // audio alone only closes a turn once there has been real speech in it
          if (finals || interim || voicedMs > 400) pushEndpoint();
        }
      } else {
        loudFor = 0;
      }
    }

    function tickProgress() {
      if (!listening || closed) return;
      if (opts.onClosing) {
        var left = endpointAt - Date.now();
        opts.onClosing(heardAnything && left > 0 && left < ENDPOINT_MS ? 1 - left / ENDPOINT_MS : 0);
      }
      progressRaf = root.requestAnimationFrame(tickProgress);
    }

    /* explicit: the caller tapped to say they had finished, so they always get
       an answer. Otherwise the silence timer ran down on its own. */
    function closeTurn(explicit) {
      if (!listening || closed) return;
      var said = (finals + ' ' + interim).trim();
      if (!said) {
        /* No words. If there was barely any voiced audio it was the room, not
           the caller — say nothing and keep the floor open, because answering
           "sorry, I did not catch that" to a passing noise is worse than
           waiting. Only a genuine utterance that produced no text earns a
           request to repeat. */
        if (!explicit && voicedMs < 600 && emptyTurns < 3) {
          emptyTurns++;
          finals = ''; interim = ''; heardAnything = false; voicedMs = 0; loudFor = 0;
          clearTimeout(endpointTimer);
          endpointAt = 0;
          return;
        }
        stopListening();
        if (opts.onNothingHeard) opts.onNothingHeard();
        else beginTurn();
        return;
      }
      stopListening();
      nudged = false;
      state('thinking');
      if (opts.onHeard) opts.onHeard(said);
    }

    function stopListening() {
      listening = false;
      clearTimeout(endpointTimer);
      clearTimeout(noSpeechTimer);
      clearTimeout(maxTurnTimer);
      if (progressRaf) root.cancelAnimationFrame(progressRaf);
      if (opts.onClosing) opts.onClosing(0);
      try { if (rec) rec.stop(); } catch (e) { /* not running */ }
    }

    /* hand the floor to the caller */
    function beginTurn() {
      if (closed) return;
      finals = ''; interim = ''; heardAnything = false; loudFor = 0; voicedMs = 0; emptyTurns = 0;
      if (!R) { state('waiting'); return; }
      listening = true;
      startRec();
      state('listening');
      endpointAt = 0;
      clearTimeout(noSpeechTimer);
      noSpeechTimer = setTimeout(function () {
        if (!listening || heardAnything) return;
        if (!nudged && opts.onSilence) { nudged = true; opts.onSilence(); }
        else if (opts.onTimeout) opts.onTimeout();
      }, NO_SPEECH_MS);
      clearTimeout(maxTurnTimer);
      maxTurnTimer = setTimeout(function () { if (listening) closeTurn(); }, MAX_TURN_MS);
      if (progressRaf) root.cancelAnimationFrame(progressRaf);
      tickProgress();
    }
    this.listen = beginTurn;

    /* the caller taps to say they are done */
    this.finishTurn = function () {
      if (!listening) return false;
      clearTimeout(endpointTimer);
      closeTurn(true);
      return true;
    };

    /* ---- speaking -------------------------------------------------------- */
    this.say = function (text, thenListen, onDone) {
      stopListening();
      speaking = true;
      loudFor = 0;
      state('speaking', text);
      var finished = false;
      function next() {
        if (finished) return;
        finished = true;
        speaking = false;
        clearTimeout(guard);
        clearInterval(keep);
        if (closed) return;
        if (onDone) onDone();
        if (thenListen) beginTurn(); else state('waiting');
      }
      var keep = null;
      /* Some engines (headless, muted, a tab that lost audio focus) never fire
         onend. The call must not hang on that, so whichever lands first wins. */
      var guard = setTimeout(next, Math.min(24000, 900 + String(text || '').length * 62));
      if (!synth || !text) { clearTimeout(guard); guard = setTimeout(next, 120); return; }
      try {
        synth.cancel();
        var u = new SpeechSynthesisUtterance(String(text));
        var v = choose(style);
        if (v) u.voice = v;
        u.rate = style === 'brisk' ? 1.12 : style === 'formal' ? 0.97 : 1.03;
        u.pitch = style === 'formal' ? 0.95 : 1.02;
        u.onend = next;
        u.onerror = next;
        synth.speak(u);
        keep = setInterval(function () {                 // Chrome truncates long utterances
          if (!synth.speaking) { clearInterval(keep); return; }
          try { synth.pause(); synth.resume(); } catch (e) { clearInterval(keep); }
        }, 9000);
      } catch (e) { next(); }
    };

    /* cut the agent off and hand the floor over immediately */
    this.interrupt = function () {
      try { if (synth) synth.cancel(); } catch (e) { /* nothing playing */ }
      speaking = false;
      if (opts.onBargeIn) opts.onBargeIn();
      beginTurn();
    };

    this.hush = function () { stopListening(); state('waiting'); };
    this.isListening = function () { return listening; };
    this.isSpeaking = function () { return speaking; };

    this.close = function () {
      closed = true;
      stopListening();
      speaking = false;
      try { if (synth) synth.cancel(); } catch (e) { /* nothing playing */ }
      try { if (rec) rec.abort(); } catch (e) { /* not running */ }
      if (mic) mic.stop();
      state('ended');
    };
  }

  root.Voice = {
    probe: probe,
    call: function (opts) { return new Call(opts); },
    stop: function () { try { if (synth) synth.cancel(); } catch (e) { /* noop */ } }
  };
})(typeof window !== 'undefined' ? window : globalThis);
