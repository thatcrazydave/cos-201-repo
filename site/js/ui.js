/* ui.js — small DOM helpers, the icon set, toasts and modals. */
(function (root) {
  'use strict';
  var doc = root.document;

  function esc(s) {
    return String(s === null || s === undefined ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function frag(html) {
    var t = doc.createElement('template');
    t.innerHTML = String(html).trim();
    return t.content.firstElementChild;
  }

  var PATHS = {
    phone: 'M4.5 3h3l1.5 4-2 1.2a12 12 0 0 0 5 5L13.2 11l4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A13 13 0 0 1 3 4.6 1.5 1.5 0 0 1 4.5 3z',
    chat: 'M3 5.5A2.5 2.5 0 0 1 5.5 3h9A2.5 2.5 0 0 1 17 5.5v6a2.5 2.5 0 0 1-2.5 2.5H8l-4 3v-3H5.5A2.5 2.5 0 0 1 3 11.5z',
    sms: 'M3 6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-4l-4 3v-3H5a2 2 0 0 1-2-2zM6.5 9h.01M10 9h.01M13.5 9h.01',
    mic: 'M10 3a2.5 2.5 0 0 1 2.5 2.5v4a2.5 2.5 0 0 1-5 0v-4A2.5 2.5 0 0 1 10 3zM5 9.5a5 5 0 0 0 10 0M10 14.5V17M7.5 17h5',
    send: 'M3.5 10 17 3.5 12.5 17l-2.8-5z',
    calendar: 'M4 5.5A1.5 1.5 0 0 1 5.5 4h9A1.5 1.5 0 0 1 16 5.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 4 14.5zM4 8h12M7 3v3M13 3v3',
    check: 'M4 10.5 8 14l8-8',
    note: 'M5 3.5h7L15 7v9.5H5zM11.5 3.5V7H15',
    alert: 'M10 3.5 17.5 16.5h-15zM10 8.5v3.5M10 14.5h.01',
    pin: 'M10 17s5.5-5.2 5.5-9A5.5 5.5 0 0 0 4.5 8c0 3.8 5.5 9 5.5 9zM10 10.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
    clock: 'M10 3.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM10 6.5V10l2.5 1.8',
    mail: 'M3.5 5.5h13v9h-13zM3.5 6l6.5 5 6.5-5',
    user: 'M10 10.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM4 17c.7-3 3.1-4.5 6-4.5s5.3 1.5 6 4.5',
    plus: 'M10 4.5v11M4.5 10h11',
    trash: 'M4.5 6h11M8 6V4.5h4V6M6 6l.7 10h6.6L14 6',
    transfer: 'M3 7h11l-3-3M17 13H6l3 3',
    money: 'M10 4v12M13 7.2c0-1.2-1.3-2-3-2s-3 .8-3 2 1.3 1.7 3 2.3 3 1.1 3 2.3-1.3 2-3 2-3-.8-3-2',
    spark: 'M10 3l1.6 4.4L16 9l-4.4 1.6L10 15l-1.6-4.4L4 9l4.4-1.6z',
    close: 'M5 5l10 10M15 5 5 15',
    play: 'M6 4.5 15 10l-9 5.5z',
    board: 'M5 16V9a3 3 0 0 1 6 0v2a3 3 0 0 0 6 0V4'
  };
  var FILLED = { send: 1, play: 1, spark: 1 };

  function icon(name, extra) {
    var d = PATHS[name] || PATHS.spark;
    var fill = FILLED[name] ? 'currentColor' : 'none';
    var stroke = FILLED[name] ? 'none' : 'currentColor';
    return '<svg class="' + esc(extra || '') + '" viewBox="0 0 20 20" aria-hidden="true" fill="' + fill + '" stroke="' + stroke +
      '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="' + d + '"/></svg>';
  }

  function toast(text, iconName) {
    var host = $('#toasts');
    if (!host) return;
    var t = frag('<div class="toast">' + icon(iconName || 'check') + '<span>' + esc(text) + '</span></div>');
    host.appendChild(t);
    setTimeout(function () {
      t.style.transition = 'opacity .3s ease, transform .3s ease';
      t.style.opacity = '0';
      t.style.transform = 'translateY(6px)';
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 320);
    }, 3200);
  }

  var lastFocus = null;
  function modal(html, onMount) {
    var host = $('#modalRoot');
    lastFocus = doc.activeElement;
    host.hidden = false;
    host.innerHTML = '<div class="modal-veil"></div><div class="modal" role="dialog" aria-modal="true">' + html + '</div>';
    var box = $('.modal', host);
    $('.modal-veil', host).addEventListener('click', close);
    doc.addEventListener('keydown', onKey);
    var first = box.querySelector('input, select, textarea, button');
    if (first) first.focus();
    if (onMount) onMount(box, close);
    function onKey(e) {
      if (e.key === 'Escape') close();
      if (e.key === 'Tab') {
        var f = $$('a[href], button:not([disabled]), input, select, textarea', box);
        if (!f.length) return;
        var i = f.indexOf(doc.activeElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    }
    function close() {
      doc.removeEventListener('keydown', onKey);
      host.hidden = true;
      host.innerHTML = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    return close;
  }

  function relative(ts, now) {
    var diff = ((now || Date.now()) - ts) / 1000;
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.round(diff / 60) + 'm ago';
    if (diff < 86400) return Math.round(diff / 3600) + 'h ago';
    var d = Math.round(diff / 86400);
    return d === 1 ? 'yesterday' : d + 'd ago';
  }
  function clock(ts) {
    var d = new Date(ts);
    return root.Agent.fmtTime(d.getHours() * 60 + d.getMinutes());
  }
  function dayStamp(ts) {
    var d = new Date(ts);
    return root.Agent.DAY_FULL[d.getDay()].slice(0, 3) + ' ' + d.getDate() + ' ' +
      ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
  }
  function mmss(sec) {
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ':' + (s < 10 ? '0' + s : s);
  }
  function initials(name) {
    return String(name || '?').split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
  }

  root.UI = {
    esc: esc, $: $, $$: $$, frag: frag, icon: icon, toast: toast, modal: modal,
    relative: relative, clock: clock, dayStamp: dayStamp, mmss: mmss, initials: initials
  };
})(typeof window !== 'undefined' ? window : globalThis);
