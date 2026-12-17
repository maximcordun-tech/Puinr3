/* Pui Corjeuți: the page's own script (not part of the kit).
   - words: [data-tw] text appears a whole word at a time when it reaches the screen (all at once while skimming)
   - live: open / closed now in Chisinau time; the sign-up line of each weight with the days left
   - review form; chat with typed answers (the order form is in comanda.html) */
(function () {
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TZ = 'Europe/Chisinau';

  /* ---------------------------------------------------------------- words */
  /* [data-tw] text appears a whole word at a time, never letter by letter: each word is its own span that
     starts see-through, a little low and soft, and settles in place when its turn comes. The words keep their
     places from the start, so nothing reflows. A reader who scrolls fast gets the whole text at once, with the
     same settle, instead of watching it written out from left to right. */
  function prepare(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = walker.nextNode())) if (n.data.trim()) nodes.push(n);
    var words = [];
    nodes.forEach(function (t) {
      var frag = document.createDocumentFragment();
      t.data.split(/(\s+)/).forEach(function (w) {
        if (!w) return;
        if (/^\s+$/.test(w)) { frag.appendChild(document.createTextNode(w)); return; }
        var s = document.createElement('span'); s.className = 'w'; s.textContent = w;
        frag.appendChild(s); words.push(s);
      });
      t.parentNode.replaceChild(frag, t);
    });
    el._tw = words;
  }
  /* one writer: texts on screen start one after another, in page order, a beat apart.
     A menu click jumps: what was still queued is shown at once and the chosen section is written again, quicker. */
  var queue = [], gen = 0, active = 0, lastStart = 0;
  /* scroll speed (px per second, smoothed): past FAST the reader is skimming, so texts appear whole */
  var FAST = 1400, vel = 0, lastY = window.scrollY, lastT = performance.now();
  window.addEventListener('scroll', function () {
    var t = performance.now(), dt = Math.max(16, t - lastT), v = Math.abs(window.scrollY - lastY) / dt * 1000;
    vel = vel * 0.6 + v * 0.4; lastY = window.scrollY; lastT = t;
  }, { passive: true });
  setInterval(function () { if (performance.now() - lastT > 150) vel *= 0.8; }, 100);
  function skimming() { return vel > FAST; }
  function passed(el) { return el.getBoundingClientRect().bottom < 60; }
  function enqueue(el) {
    if (el._twQ || el._twDone) return; el._twQ = true; queue.push(el);
    queue.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; });
    next();
  }
  function next() {
    while (queue.length && active < 6) {
      var el = queue.shift();
      if (passed(el) || (skimming() && !el._fast)) { show(el); continue; }
      var wait = Math.max(0, lastStart + 120 - performance.now()); lastStart = performance.now() + wait;
      /* data-tw-delay: a text that should follow the one before it a moment later (the hero's line) */
      var extra = el._fast ? 0 : (+el.getAttribute('data-tw-delay') || 0);
      active++;
      (function (el, my) {
        setTimeout(function () {
          if (my !== gen && !el._fast) { show(el); finish(); return; }
          write(el, finish);
        }, wait + extra);
      })(el, gen);
    }
  }
  function finish() { active = Math.max(0, active - 1); next(); }
  /* scrolling on: what was left behind, or everything while skimming, is finished at once */
  window.addEventListener('scroll', function () {
    var skim = skimming();
    queue = queue.filter(function (el) { if (passed(el) || (skim && !el._fast)) { show(el); return false; } return true; });
    document.querySelectorAll('[data-tw]').forEach(function (el) { if (el._twRun && (skim || passed(el))) el._twFlush = true; });
    next();
  }, { passive: true });
  function show(el) { (el._tw || []).forEach(function (w) { w.classList.add('on'); }); el._twDone = true; el._twQ = false; }
  /* blank at once (no fade-out to watch): the transition is off while the words are cleared */
  function blank(el) { el.classList.add('tw-instant'); (el._tw || []).forEach(function (w) { w.classList.remove('on'); }); void el.offsetWidth; el.classList.remove('tw-instant'); el._twDone = false; el._twQ = false; }
  function write(el, done) {
    if (el._twDone) { done(); return; } el._twDone = true;
    var my = gen, words = el._tw, i = 0; el._twRun = true; el._twFlush = false;
    /* a heading word every 110ms, running text every 45ms (a menu jump: 60 and 25) */
    var big = el.matches('h1,h2,h3'), beat = el._fast ? (big ? 60 : 25) : (+el.getAttribute('data-tw-beat') || (big ? 110 : 45));
    (function step() {
      if (my !== gen) { el._twRun = false; if (!el._fast) show(el); return; }
      if (el._twFlush) { for (; i < words.length; i++) words[i].classList.add('on'); }
      if (i >= words.length) { el._fast = false; el._twRun = false; setTimeout(done, 40); return; }
      words[i++].classList.add('on');
      setTimeout(step, beat);
    })();
  }
  var tws = document.querySelectorAll('[data-tw]');
  if (!reduce && 'IntersectionObserver' in window) {
    tws.forEach(prepare);
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        /* data-tw-hold: the home page's intro is still running; the text is written when it lets go (tw:release) */
        if (e.target.hasAttribute('data-tw-hold')) { e.target._twWait = true; return; }
        io.unobserve(e.target); enqueue(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    tws.forEach(function (el) { io.observe(el); });
    document.addEventListener('tw:release', function () {
      tws.forEach(function (el) { if (el._twWait && !el.hasAttribute('data-tw-hold')) { el._twWait = false; io.unobserve(el); enqueue(el); } });
    });
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href*="#"]');
      if (!a) return;
      var u = new URL(a.href, location.href);
      if (u.pathname !== location.pathname || !u.hash) return;
      var sec = document.getElementById(decodeURIComponent(u.hash.slice(1)));
      if (!sec) return;
      gen++; queue.forEach(show); queue = []; active = 0; lastStart = 0; vel = 0;
      var els = sec.querySelectorAll('[data-tw]');
      els.forEach(function (el) { io.unobserve(el); blank(el); el._fast = true; });
      setTimeout(function () { els.forEach(enqueue); }, 450);
      sec.querySelectorAll('.rise3d, .swing3d, .slidein').forEach(function (el, i) {
        el.style.transition = 'none'; el.classList.add('is-off'); void el.offsetWidth; el.style.transition = '';
        setTimeout(function () { el.classList.remove('is-off'); }, 450 + i * 140);
      });
    });
  }

  tws.forEach(function (el) { el.setAttribute('data-tw-ready', ''); });

  /* ---------------------------------------------------------------- live: open now */
  function nowParts() {
    var o = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(function (p) { o[p.type] = +p.value; });
    return o;
  }
  function liveOpen() {
    var t = nowParts(), m = t.hour * 60 + t.minute, open = m >= 420 && m < 1140, text;
    if (open) {
      var left = 1140 - m, h = Math.floor(left / 60), mm = left % 60;
      text = 'Deschis acum, până la 19:00 (încă ' + (h ? h + ' h ' : '') + mm + ' min)';
    } else {
      text = 'Închis acum. Deschidem ' + (m >= 1140 ? 'mâine' : 'azi') + ' la 7:00';
    }
    document.querySelectorAll('[data-live-open]').forEach(function (el) {
      el.dataset.state = open ? 'open' : 'closed';
      el.querySelector('[data-live-open-text]').textContent = text;
    });
  }
  if (document.querySelector('[data-live-open]')) { liveOpen(); setInterval(liveOpen, 30000); }

  /* ---------------------------------------------------------------- live: sign-ups by month */
  var MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
  function signups() {
    var t = nowParts(), today = Date.UTC(t.year, t.month - 1, t.day);
    document.querySelectorAll('[data-signup]').forEach(function (el) {
      var start = +el.dataset.signup;
      if (t.month >= start && t.month <= 10) {
        el.dataset.open = '1';
        el.textContent = 'Înscrierile sunt deschise acum, până în octombrie.';
      } else {
        var y = t.month < start ? t.year : t.year + 1;
        var days = Math.round((Date.UTC(y, start - 1, 1) - today) / 864e5);
        el.dataset.open = '0';
        el.textContent = 'Înscrierile se deschid pe 1 ' + MONTHS[start - 1] + ', peste ' + (days === 1 ? 'o zi.' : days + (days % 100 < 20 ? ' zile.' : ' de zile.'));
      }
    });
  }
  signups();

  /* ---------------------------------------------------------------- order */
  /* the order form lives in comanda.html's own inline script, so its price works even where this file cannot load */
  function setErr(id, bad, field) {
    var e = document.getElementById(id); if (e) e.hidden = !bad;
    if (field) field.setAttribute('aria-invalid', bad ? 'true' : 'false');
    return bad;
  }

  /* ---------------------------------------------------------------- review */
  var rf = document.getElementById('review');
  if (rf) rf.addEventListener('submit', function (e) {
    e.preventDefault();
    var t = document.getElementById('r-t');
    if (setErr('r-t-err', !t.value.trim(), t)) { t.focus(); return; }
    rf.querySelector('[data-review-status]').textContent = 'Mulțumim pentru recenzie!';
    rf.reset();
  });

  /* ---------------------------------------------------------------- chat */
  var FAQ = [
    { q: 'Cât costă puii?', k: ['pret', 'cost', 'lei', 'tarif'], a: 'Prețuri pentru puii Hubbard vii:\n• 500–600g: 46 lei bucata\n• 1kg: 50 lei bucata\n• 2kg+: 100 lei bucata\n\nDe exemplu, 10 pui de 1kg costă 500 lei. Pentru 2kg+ se plătește un avans de 10%.' },
    { q: 'Ce program aveți?', k: ['program', 'orar', 'ora', 'deschis', 'cand pot veni'], a: 'Vânzările sunt de la 7:00 la 19:00, în zilele stabilite (nu în fiecare zi), din martie până în octombrie. După comandă vă sunăm noi ca să vă spunem când să veniți.' },
    { q: 'Unde vă aflați?', k: ['unde', 'locatie', 'adresa', 'harta', 'drum', 'corjeuti'], a: 'Ferma e în Corjeuți, raionul Briceni.\nHarta: https://www.google.com/maps?q=48.193331,27.046609\n\nDacă nu găsiți drumul, sunați la 069 132 335.' },
    { q: 'Când mă pot înscrie?', k: ['inscri', 'sezon', 'martie', 'mai', 'anul nou', 'limitat'], a: 'Puii sunt limitați, înscrieți-vă din timp:\n• 500–600g: după Anul Nou\n• 1kg: din martie\n• 2kg+: din mai\n\nPuii se ridică din martie până în octombrie.' },
    { q: 'Trebuie avans?', k: ['avans', 'procent', 'inainte'], a: 'Avans doar pentru 2kg+: 10% din cost. Pentru 10 pui de 2kg+ (1000 lei), avansul e 100 lei. La 500–600g și 1kg plătiți totul la ridicare.' },
    { q: 'Cum se plătește?', k: ['plat', 'card', 'numerar', 'cash'], a: 'În lei, cu numerar, sau cu cardul.' },
    { q: 'Sunt vaccinați?', k: ['vaccin', 'boli', 'sanatos', 'bolnav'], a: 'Da. Toți puii sunt vaccinați cu toate vaccinurile, conform vârstei, înainte să fie vânduți.' },
    { q: 'Ce să iau cu mine?', k: ['aduc', 'iau cu mine', 'cutie', 'sac', 'transport', 'lad'], a: 'Luați ceva în care să puneți puii: o cutie, o ladă sau un sac.' },
    { q: 'Cum fac mâncarea?', k: ['mancare', 'hrana', 'reteta', 'porumb', 'furaj', 'hranesc'], a: 'Rețeta pentru 100 kg:\n• Porumb 58 kg\n• Grâu 15 kg\n• Șrot de soia 15 kg\n• Macuc 6 kg\n• Făină de pește 2 kg\n• Premix 2 kg\n• Meluză 2 kg\n\nPentru 50 kg, luați jumătate din fiecare.' },
    { q: 'Cum comand?', k: ['comand', 'rezerv', 'cumpar', 'vreau'], a: 'Completați formularul „Comandă pui” de pe pagină sau sunați la administrator: 069 132 335.' },
    { q: 'Telefoane', k: ['telefon', 'contact', 'numar', 'suna', 'viber', 'whatsapp'], a: 'Administrator: 069 132 335\nSuport: 069 045 002\nSuport: 069 026 436\nFix: 0247 57 166' }
  ];
  var FALLBACK = 'Nu știu răspunsul la această întrebare. Sunați la administrator, 069 132 335, și vă răspundem cu drag.';
  var panel = document.getElementById('chat'), log = panel.querySelector('[data-chat-log]'), chips = panel.querySelector('[data-chat-chips]'), cform = panel.querySelector('[data-chat-form]'), cin = cform.querySelector('input'), opener = null, started = false;
  function fold(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function answer(q) {
    var f = ' ' + fold(q) + ' ', best = null, bs = 0;
    FAQ.forEach(function (e) { var s = 0; e.k.forEach(function (k) { if (f.indexOf(k) !== -1) s += k.length; }); if (s > bs) { bs = s; best = e; } });
    return best ? best.a : FALLBACK;
  }
  function bubble(who) { var m = document.createElement('div'); m.className = 'msg ' + who; log.appendChild(m); return m; }
  function fill(m, text) {
    String(text).split(/(https?:\/\/\S+)/).forEach(function (part) {
      if (/^https?:\/\//.test(part)) { var a = document.createElement('a'); a.href = part; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Vezi pe hartă'; m.appendChild(a); }
      else m.appendChild(document.createTextNode(part));
    });
  }
  function botSay(text) {
    var m = bubble('bot');
    if (reduce) { fill(m, text); log.scrollTop = log.scrollHeight; return; }
    var parts = String(text).split(/(https?:\/\/\S+)/), pi = 0, ci = 0, node = null;
    (function step() {
      if (pi >= parts.length) return;
      var part = parts[pi];
      if (/^https?:\/\//.test(part)) { fill(m, part); pi++; node = null; }
      else {
        if (!node) { node = document.createTextNode(''); m.appendChild(node); }
        var k = Math.min(3, part.length - ci); node.data += part.substr(ci, k); ci += k;
        if (ci >= part.length) { pi++; ci = 0; node = null; }
      }
      log.scrollTop = log.scrollHeight; setTimeout(step, 18);
    })();
  }
  function ask(q) {
    q = String(q || '').trim(); if (!q) return;
    fill(bubble('me'), q); log.scrollTop = log.scrollHeight;
    var dots = bubble('bot typing'); dots.setAttribute('aria-label', 'Se gândește');
    dots.innerHTML = '<i></i><i></i><i></i>'; log.scrollTop = log.scrollHeight;
    setTimeout(function () { dots.remove(); botSay(answer(q)); }, 2000);
  }
  FAQ.forEach(function (e) { var b = document.createElement('button'); b.type = 'button'; b.textContent = e.q; b.onclick = function () { ask(e.q); }; chips.appendChild(b); });
  function setExp(v) { document.querySelectorAll('[data-chat-open]').forEach(function (b) { b.setAttribute('aria-expanded', v); }); }
  function open() { panel.hidden = false; panel.classList.remove('is-opening'); void panel.offsetWidth; panel.classList.add('is-opening'); setExp('true'); if (!started) { started = true; botSay('Bună ziua! Alegeți o întrebare de mai jos sau scrieți-o pe a dumneavoastră.'); } cin.focus(); }
  function close() { panel.hidden = true; setExp('false'); if (opener) opener.focus(); }
  document.querySelectorAll('[data-chat-open]').forEach(function (b) { b.addEventListener('click', function () { opener = b; panel.hidden ? open() : close(); }); });
  panel.querySelector('[data-chat-close]').addEventListener('click', close);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) close(); });
  cform.addEventListener('submit', function (e) { e.preventDefault(); ask(cin.value); cin.value = ''; });
  /* ---------------------------------------------------------------- 3D entrances */
  var offs = document.querySelectorAll('.rise3d, .swing3d, .slidein');
  if (!reduce && 'IntersectionObserver' in window) {
    offs.forEach(function (el) { el.classList.add('is-off'); });
    var io3 = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return; io3.unobserve(e.target);
        var i = Array.prototype.indexOf.call(e.target.parentNode.children, e.target);
        setTimeout(function () { e.target.classList.remove('is-off'); }, i * 140);
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    offs.forEach(function (el) { io3.observe(el); });
  }

  /* ---------------------------------------------------------------- smooth page change */
  /* a move to another page of the site is marked, so the home page skips its intro when you come back */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && /\.html(\?|#|$)/.test(a.getAttribute('href') || '') && !a.target) { try { sessionStorage.setItem('pc-inside', '1'); } catch (x) {} }
  }, true);
  if (!reduce && !('onpagereveal' in window)) {
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
      var u = new URL(a.href, location.href);
      if (u.origin !== location.origin || u.pathname === location.pathname || !/\.html$/.test(u.pathname)) return;
      try { sessionStorage.setItem('pc-inside', '1'); } catch (x) {}
      e.preventDefault(); document.body.classList.add('is-leaving');
      setTimeout(function () { location.href = a.href; }, 260);
    });
    window.addEventListener('pageshow', function () { document.body.classList.remove('is-leaving'); });
  }
})();
