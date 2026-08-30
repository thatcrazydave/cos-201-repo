/* voice.js — speech in and out, both optional. Everything degrades to typing. */
(function (root) {
  'use strict';
  var synth = root.speechSynthesis || null;
  var Rec = root.SpeechRecognition || root.webkitSpeechRecognition || null;
  var voices = [];
  var recogniser = null;

  function refresh() { try { voices = synth ? synth.getVoices() : []; } catch (e) { voices = []; } }
  if (synth) { refresh(); try { synth.onvoiceschanged = refresh; } catch (e) { /* older engines */ } }

  function choose(style) {
    if (!voices.length) refresh();
    var en = voices.filter(function (v) { return /^en/i.test(v.lang); });
    var pool = en.length ? en : voices;
    var wanted = style === 'formal' ? /daniel|serena|google uk english|arthur/i
      : style === 'brisk' ? /alex|google us english|aaron|fred/i
        : /samantha|karen|moira|google uk english female|zira/i;
    for (var i = 0; i < pool.length; i++) if (wanted.test(pool[i].name)) return pool[i];
    return pool[0] || null;
  }

  var api = {
    canSpeak: function () { return !!synth; },
    canListen: function () { return !!Rec; },
    speak: function (text, style, onEnd) {
      if (!synth || !text) { if (onEnd) onEnd(); return; }
      try {
        synth.cancel();
        var u = new SpeechSynthesisUtterance(String(text));
        var v = choose(style);
        if (v) u.voice = v;
        u.rate = style === 'brisk' ? 1.12 : style === 'formal' ? 0.96 : 1.02;
        u.pitch = style === 'formal' ? 0.94 : 1.02;
        u.onend = function () { if (onEnd) onEnd(); };
        u.onerror = function () { if (onEnd) onEnd(); };
        synth.speak(u);
      } catch (e) { if (onEnd) onEnd(); }
    },
    stop: function () { try { if (synth) synth.cancel(); } catch (e) { /* noop */ } },
    listen: function (handlers) {
      if (!Rec) { handlers.error && handlers.error('unsupported'); return null; }
      try {
        recogniser = new Rec();
        recogniser.lang = 'en-GB';
        recogniser.interimResults = true;
        recogniser.continuous = false;
        recogniser.onresult = function (ev) {
          var interim = '', final = '';
          for (var i = ev.resultIndex; i < ev.results.length; i++) {
            if (ev.results[i].isFinal) final += ev.results[i][0].transcript;
            else interim += ev.results[i][0].transcript;
          }
          if (final) handlers.final && handlers.final(final.trim());
          else handlers.interim && handlers.interim(interim.trim());
        };
        recogniser.onerror = function (ev) { handlers.error && handlers.error(ev.error || 'error'); };
        recogniser.onend = function () { handlers.end && handlers.end(); };
        recogniser.start();
        return recogniser;
      } catch (e) {
        handlers.error && handlers.error('blocked');
        return null;
      }
    },
    hush: function () { try { if (recogniser) recogniser.stop(); } catch (e) { /* noop */ } }
  };

  root.Voice = api;
})(typeof window !== 'undefined' ? window : globalThis);
