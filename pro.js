/* Shared pieces for the lesson, coach, stage and studio screens: full-screen sheets and the small floating bar
   that brings you back to them while a song plays. */
(function () {
  'use strict';
  var open = [];
  function el(html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; }
  function sheet(id, title, cls, onClose) {
    var s = el('<section class="pro ' + (cls || '') + '" id="' + id + '" role="dialog" aria-modal="true" aria-label="' + title + '" hidden><header class="pro-top"><button class="btn sm pro-x" type="button">Close</button><h2>' + title + '</h2><div class="pro-act"></div></header><div class="pro-body"></div></section>');
    document.body.appendChild(s);
    var api = { el: s, body: s.querySelector('.pro-body'), act: s.querySelector('.pro-act'), on: false,
      title: function (t) { s.querySelector('h2').textContent = t; },
      show: function () { if (api.on) return; api.on = true; s.hidden = false; open.push(api); document.body.classList.add('pro-open'); api.back = document.activeElement; s.querySelector('.pro-x').focus({ preventScroll: true }); s.querySelector('.pro-body').scrollTop = 0; },
      hide: function () { if (!api.on) return; api.on = false; s.hidden = true; open = open.filter(function (x) { return x !== api; }); if (!open.length) document.body.classList.remove('pro-open'); if (onClose) onClose(); if (api.back && api.back.focus) api.back.focus({ preventScroll: true }); } };
    s.querySelector('.pro-x').addEventListener('click', api.hide);
    return api;
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open.length) { e.preventDefault(); open[open.length - 1].hide(); } });
  var pillEl = null;
  function pill(text, btns) {   // btns: [[label, fn, primary]]; pill() with no text removes it
    if (pillEl) { pillEl.remove(); pillEl = null; } if (!text) return null;
    pillEl = el('<div class="pro-pill" role="status"><span></span></div>'); pillEl.firstChild.textContent = text;
    (btns || []).forEach(function (b) { var k = el('<button class="btn sm' + (b[2] ? ' primary' : '') + '" type="button"></button>'); k.textContent = b[0]; k.addEventListener('click', b[1]); pillEl.appendChild(k); });
    document.body.appendChild(pillEl); return pillEl.firstChild;
  }
  window.Pro = { el: el, sheet: sheet, pill: pill };
})();
