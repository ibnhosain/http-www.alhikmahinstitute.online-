/* ওয়েবসাইটে ঢোকার সাথে সাথে বিজ্ঞাপনের মতো পপ-আপ (Owner-এর অনুরোধ ২০২৬-১২-১৪) — নতুন কিছু থাকলে (চালু নিয়োগ বিজ্ঞপ্তি, নতুন নোটিশ,
   প্রকাশিত ফলাফল, app থেকে লেখা বিশেষ ঘোষণা) পাতা ঢেকে কয়েক সেকেন্ড দেখায়, তারপর **নিজে থেকেই চলে যায়** — কোথাও চাপ দিতে হয় না;
   বোতামে চাপ দিলে সরাসরি ঐ পাতায়। কী দেখাবে ও কয় সেকেন্ড — app-এর "ওয়েবসাইট" পাতা (GET /api/public/popup, server-এর memory থেকে)।
   একবার ঢোকায় একবারই (sessionStorage) — পাতা বদলালে আবার নয়; নতুন কিছু এলে আবার। যে পাতায় আছেন সেটারই খবর দেখায় না। ফর্ম লেখা শুরু
   করলে বা নেট এত ধীর যে ১০ সেকেন্ড পার — দেখায় না (পড়ার মাঝখানে আসা বিরক্তিকর)। ঠিকানায় ?popup=1 দিলে সবসময় দেখায় (app থেকে পরীক্ষা)।
   লেখা সবসময় textContent-এ। পুরনো ফোনের জন্য সাধারণ JavaScript।
   ২০২৬-১২-১৫ থেকে "ভর্তি চলছে" (kind admission → apply.html); `data-no-popup` দেওয়া পাতায় পপ-আপ নেই। */
(function () {
  'use strict';
  var me = document.currentScript;
  if (!me || !window.fetch) return;
  var api = me.getAttribute('data-api');
  var base = me.src.split('assets/js/')[0]; // 404-এর মতো পাতাতেও ছবি-আইকন ঠিক জায়গা থেকে
  var SEEN = 'alhikmah.popupSeen';
  var started = Date.now();
  var force = /[?&]popup=1\b/.test(location.search);
  var page = location.pathname.split('/').pop() || 'index.html';
  if (page.indexOf('.') < 0) page += '.html';
  // ফরমের পাতা (apply.html — শেয়ার করা লিংকে লোকে ফরম পূরণ করতেই আসেন): পপ-আপ ফরম ঢেকে দেবে না
  if (!force && document.querySelector('[data-no-popup]')) return;

  var KINDS = {
    admission: { tag: 'ভর্তি চলছে', icon: 'i-cap', button: 'ফরম পূরণ করুন' },
    job: { tag: 'শিক্ষক নিয়োগ চলছে', icon: 'i-users', button: 'বিস্তারিত ও আবেদন' },
    notice: { tag: 'নতুন নোটিশ', icon: 'i-bell', button: 'পুরো নোটিশ পড়ুন' },
    result: { tag: 'ফলাফল প্রকাশিত', icon: 'i-award', button: 'ফলাফল দেখুন' },
    custom: { tag: 'বিশেষ ঘোষণা', icon: 'i-star', button: 'বিস্তারিত দেখুন' },
  };
  var MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  function bn(s) {
    return String(s).replace(/\d/g, function (d) {
      return '০১২৩৪৫৬৭৮৯'[d];
    });
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function icon(name) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(NS, 'use');
    use.setAttribute('href', base + 'assets/img/icons.svg#' + name);
    svg.appendChild(use);
    return svg;
  }
  function seen() {
    try {
      return (sessionStorage.getItem(SEEN) || '').split(',');
    } catch (e) {
      return [];
    }
  }
  function remember(items) {
    try {
      var all = seen().filter(Boolean);
      items.forEach(function (i) {
        if (all.indexOf(i.id) < 0) all.push(i.id);
      });
      sessionStorage.setItem(SEEN, all.join(','));
    } catch (e) {
      /* storage বন্ধ থাকলে পরের পাতাতেও দেখাতে পারে — ক্ষতি নেই */
    }
  }
  function typing() {
    var a = document.activeElement;
    return !!a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName);
  }

  fetch(api)
    .then(function (r) {
      return r.json();
    })
    .then(function (data) {
      if (!data || !data.ok || !data.items) return;
      var old = force ? [] : seen();
      var items = data.items.filter(function (i) {
        var here = i.kind !== 'notice' && i.url && i.url.split('#')[0] === page;
        return old.indexOf(i.id) < 0 && KINDS[i.kind] && (force || !here);
      });
      if (!items.length) return;
      // পাতাটা একঝলক দেখা যাক, তারপর
      setTimeout(
        function () {
          var late = Date.now() - started > 10000;
          if (!force && (late || typing() || document.querySelector('.pmodal:not([hidden])'))) return;
          show(items, Math.max(4, Number(data.seconds) || 8), data.today);
        },
        Math.max(0, 900 - (Date.now() - started)),
      );
    })
    .catch(function () {
      /* server না পেলে পাতা যেমন ছিল */
    });

  function daysLeft(last, today) {
    if (!last || !today) return null;
    return Math.round((Date.parse(last + 'T00:00:00Z') - Date.parse(today + 'T00:00:00Z')) / 86400000);
  }
  function lastDateText(item, today) {
    var left = daysLeft(item.lastDate, today);
    if (left === null || left < 0) return null;
    var p = item.lastDate.split('-');
    var day = bn(Number(p[2])) + ' ' + MONTHS[Number(p[1]) - 1];
    return ['আবেদনের শেষ তারিখ ' + day, left === 0 ? 'আজই শেষ দিন' : 'আর ' + bn(left) + ' দিন'];
  }

  function show(items, seconds, today) {
    remember(items);
    var first = items[0];
    var kind = KINDS[first.kind];
    var lastFocus = document.activeElement;
    var box = el('div', 'annc');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-labelledby', 'annc-title');
    var frame = box.appendChild(el('div', 'annc-frame'));
    var card = frame.appendChild(el('div', 'annc-card'));
    card.tabIndex = -1;
    card.appendChild(el('div', 'pattern')).setAttribute('aria-hidden', 'true');

    var close = card.appendChild(el('button', 'annc-close'));
    close.type = 'button';
    close.setAttribute('aria-label', 'বন্ধ করুন');
    close.appendChild(icon('i-close'));
    close.addEventListener('click', leave);

    var head = card.appendChild(el('div', 'annc-head'));
    var logo = head.appendChild(el('img', 'annc-logo'));
    logo.src = base + 'assets/img/logo-128.png';
    logo.alt = '';
    logo.width = 60;
    logo.height = 60;
    var brand = head.appendChild(el('div'));
    brand.appendChild(el('strong', '', 'আল-হিকমাহ্ ইনস্টিটিউট'));
    brand.appendChild(el('span', '', 'ত্রিশাল, ময়মনসিংহ'));

    var body = card.appendChild(el('div', 'annc-body'));
    var tag = body.appendChild(el('span', 'annc-tag'));
    tag.appendChild(icon(kind.icon));
    tag.appendChild(document.createTextNode(kind.tag));
    body.appendChild(el('h2', 'annc-title', first.title)).id = 'annc-title';
    if (first.text) body.appendChild(el('p', 'annc-text', first.text));
    if (first.lines && first.lines.length) {
      var ul = body.appendChild(el('ul', 'annc-lines'));
      first.lines.forEach(function (line) {
        var li = ul.appendChild(el('li'));
        li.appendChild(icon('i-check-circle'));
        li.appendChild(document.createTextNode(line));
      });
    }
    var until = lastDateText(first, today);
    if (until) {
      var date = body.appendChild(el('p', 'annc-date'));
      date.appendChild(icon('i-calendar'));
      date.appendChild(el('span', '', until[0]));
      date.appendChild(el('b', '', until[1]));
    }
    if (first.url) {
      var go = link(first, 'btn btn-gold annc-go');
      go.appendChild(document.createTextNode(first.button || kind.button));
      go.appendChild(icon('i-arrow'));
      body.appendChild(go);
    }

    if (items.length > 1) {
      var more = card.appendChild(el('div', 'annc-more'));
      more.appendChild(el('p', '', 'আরও নতুন'));
      items.slice(1).forEach(function (i) {
        var row = i.url ? link(i, 'annc-row') : el('div', 'annc-row');
        row.appendChild(icon(KINDS[i.kind].icon));
        var t = row.appendChild(el('span'));
        t.appendChild(el('small', '', KINDS[i.kind].tag));
        t.appendChild(el('b', '', i.title));
        if (i.url) row.appendChild(icon('i-arrow'));
        more.appendChild(row);
      });
    }

    var foot = card.appendChild(el('div', 'annc-foot'));
    var count = foot.appendChild(el('small'));
    var bar = foot.appendChild(el('div', 'annc-bar')).appendChild(el('span'));

    document.body.appendChild(box);
    document.documentElement.classList.add('pmodal-open');
    card.focus();

    // সময় — মাউস বা আঙুল কার্ডে থাকলে থামে (পড়তে দেওয়া), ট্যাব আড়ালে থাকলেও; সরলে আবার চলে
    var total = seconds * 1000;
    var left = total;
    var last = Date.now();
    var held = false;
    var timer = setInterval(tick, 100);
    tick();
    function tick() {
      var now = Date.now();
      if (!held && !document.hidden) left -= now - last;
      last = now;
      bar.style.transform = 'scaleX(' + Math.max(0, left / total) + ')';
      var text = bn(Math.max(1, Math.ceil(left / 1000))) + ' সেকেন্ড পরে নিজে থেকেই বন্ধ হবে';
      if (count.textContent !== text) count.textContent = text;
      if (left <= 0) leave();
    }
    card.addEventListener('mouseenter', function () {
      held = true;
    });
    card.addEventListener('mouseleave', function () {
      held = false;
    });
    card.addEventListener(
      'touchstart',
      function () {
        held = true;
      },
      { passive: true },
    );
    card.addEventListener('touchend', function () {
      // ছোঁয়ার পরে ফোন নকল mouseenter পাঠায় — তাই একটু পরে ছাড়া
      setTimeout(function () {
        held = false;
      }, 700);
    });
    box.addEventListener('click', function (e) {
      if (e.target === box) leave();
    });
    document.addEventListener('keydown', onKey);
    function onKey(e) {
      if (e.key === 'Escape' || e.key === 'Esc') leave();
      if (e.key !== 'Tab') return;
      // Tab পপ-আপের ভেতরেই ঘোরে
      var able = card.querySelectorAll('button, a[href]');
      var edge = e.shiftKey ? able[0] : able[able.length - 1];
      if (document.activeElement === edge || document.activeElement === card) {
        e.preventDefault();
        able[e.shiftKey ? able.length - 1 : 0].focus();
      }
    }

    var gone = false;
    function leave() {
      if (gone) return;
      gone = true;
      clearInterval(timer);
      document.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('pmodal-open');
      box.classList.add('is-leaving');
      setTimeout(function () {
        if (box.parentNode) box.parentNode.removeChild(box);
      }, 420);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }

    function link(item, cls) {
      var a = el('a', cls);
      a.href = /^https:/.test(item.url) ? item.url : base + item.url;
      if (/^https:/.test(item.url)) {
        a.target = '_blank';
        a.rel = 'noopener';
      }
      a.addEventListener('click', leave); // একই পাতার #নোটিশ হলে পাতা নতুন করে খোলে না — পপ-আপ আগে সরুক
      return a;
    }
  }
})();
