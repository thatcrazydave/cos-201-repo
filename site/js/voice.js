/* voice.js — the speaking and listening loop.
   A call is: speak -> listen -> hand the transcript back -> speak again.
   Recognition is paused while the agent talks, because otherwise it hears the
   agent; the caller interrupts by tapping, which cuts the speech immediately.
   Everything degrades: no speech engine still leaves a working typed call. */
(function (root) {
  'use strict';

  var synth = root.speechSynthesis || null;
  var Rec = root.SpeechRecognition || root.webkitSpeechRecognition || null;
  var voices = [];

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
    return {
      speak: !!synth,
      listen: !!Rec,
      why: !Rec ? (root.chrome ? 'This browser has no speech recognition.' : 'Speech recognition needs Chrome or Edge.') : null
    };
  }

  /* ---- microphone level, for the meter ---------------------------------- */
  function Meter(onLevel) {
    var ctx = null, stream = null, raf = null, dead = false;
    this.start = function () {
      if (!root.navigator || !root.navigator.mediaDevices || !root.navigator.mediaDevices.getUserMedia) return;
      root.navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
        if (dead) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        stream = s;
        var AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
        var src = ctx.createMediaStreamSource(s);
        var an = ctx.createAnalyser();
        an.fftSize = 512;
        src.connect(an);
        var buf = new Uint8Array(an.frequencyBinCount);
        (function tick() {
          if (dead) return;
          an.getByteTimeDomainData(buf);
          var peak = 0;
          for (var i = 0; i < buf.length; i++) peak = Math.max(peak, Math.abs(buf[i] - 128));
          onLevel(Math.min(1, peak / 48));
          raf = root.requestAnimationFrame(tick);
        })();
      }).catch(function () { /* no permission: the meter simply stays flat */ });
    };
    this.stop = function () {
      dead = true;
      if (raf) root.cancelAnimationFrame(raf);
      if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
      if (ctx && ctx.close) { try { ctx.close(); } catch (e) { /* already closed */ } }
    };
  }

  /* ---- one call --------------------------------------------------------- */
  function Call(opts) {
    var self = this;
    var style = opts.style || 'warm';
    var rec = null, recRunning = false, wantListen = false, closed = false;
    var silence = null, nudged = false;
    var meter = null;

    function state(s, extra) { if (opts.onState) opts.onState(s, extra); }

    this.canListen = !!Rec;
    this.canSpeak = !!synth;

    this.open = function () {
      if (Rec) {
        rec = new Rec();
        rec.lang = opts.lang || 'en-GB';
        rec.interimResults = true;
        rec.continuous = false;
        rec.maxAlternatives = 1;
        rec.onresult = function (ev) {
          var interim = '', final = '';
          for (var i = ev.resultIndex; i < ev.results.length; i++) {
            if (ev.results[i].isFinal) final += ev.results[i][0].transcript;
            else interim += ev.results[i][0].transcript;
          }
          if (interim && opts.onPartial) opts.onPartial(interim.trim());
          if (final.trim()) {
            clearTimeout(silence);
            nudged = false;
            wantListen = false;
            try { rec.stop(); } catch (e) { /* already stopping */ }
            state('thinking');
            if (opts.onHeard) opts.onHeard(final.trim());
          }
        };
        rec.onerror = function (ev) {
          var e = ev.error || 'error';
          if (e === 'no-speech' || e === 'aborted') return;      // normal, keep the call up
          wantListen = false;
          if (opts.onError) opts.onError(e);
        };
        rec.onend = function () {
          recRunning = false;
          if (wantListen && !closed) startRec();                  // Chrome ends every utterance
        };
        meter = new Meter(function (l) { if (opts.onLevel) opts.onLevel(l); });
        meter.start();
      }
    };

    function startRec() {
      if (!rec || recRunning || closed) return;
      try { rec.start(); recRunning = true; state('listening'); }
      catch (e) { /* start() while already starting — the onend handler retries */ }
    }

    /* say something, then hand the floor back to the caller */
    this.say = function (text, thenListen, onDone) {
      state('speaking', text);
      var next = function () {
        if (closed) return;
        if (onDone) onDone();
        if (thenListen && rec) {
          wantListen = true;
          startRec();
          armSilence();
        } else {
          /* no recogniser, or the caller is not expected to answer yet —
             either way the call is still up, so never fall back to idle */
          state('waiting');
        }
      };
      if (!synth || !text) { setTimeout(next, 120); return; }
      /* Some engines (headless, muted, or a tab that lost audio focus) never
         fire onend. The call must not hang on that, so whichever lands first
         moves things on. */
      var done = false;
      var once = function () { if (done) return; done = true; clearTimeout(guard); clearInterval(keep); next(); };
      var estimate = Math.min(24000, 900 + String(text).length * 62);
      var guard = setTimeout(once, estimate);
      var keep = null;
      try {
        synth.cancel();
        var u = new SpeechSynthesisUtterance(String(text));
        var v = choose(style);
        if (v) u.voice = v;
        u.rate = style === 'brisk' ? 1.12 : style === 'formal' ? 0.97 : 1.03;
        u.pitch = style === 'formal' ? 0.95 : 1.02;
        u.onend = once;
        u.onerror = once;
        synth.speak(u);
        // Chrome cuts long utterances off unless it is nudged
        keep = setInterval(function () {
          if (!synth.speaking) { clearInterval(keep); return; }
          try { synth.pause(); synth.resume(); } catch (e) { clearInterval(keep); }
        }, 9000);
      } catch (e) { once(); }
    };

    /* the caller talks over the agent */
    this.interrupt = function () {
      try { if (synth) synth.cancel(); } catch (e) { /* nothing playing */ }
      if (rec) { wantListen = true; startRec(); armSilence(); }
      else state('waiting');
    };

    this.hush = function () {
      wantListen = false;
      clearTimeout(silence);
      try { if (rec) rec.stop(); } catch (e) { /* not running */ }
      state('waiting');
    };

    function armSilence() {
      clearTimeout(silence);
      silence = setTimeout(function () {
        if (closed || !wantListen) return;
        if (!nudged && opts.onSilence) { nudged = true; opts.onSilence(); }
        else if (opts.onTimeout) opts.onTimeout();
      }, nudged ? 14000 : 12000);
    }

    this.close = function () {
      closed = true;
      wantListen = false;
      clearTimeout(silence);
      try { if (synth) synth.cancel(); } catch (e) { /* nothing playing */ }
      try { if (rec) rec.abort(); } catch (e) { /* not running */ }
      if (meter) meter.stop();
      state('ended');
    };
  }

  root.Voice = {
    probe: probe,
    call: function (opts) { return new Call(opts); },
    stop: function () { try { if (synth) synth.cancel(); } catch (e) { /* noop */ } }
  };
})(typeof window !== 'undefined' ? window : globalThis);
