/* "সংখ্যায় আল-হিকমাহ্" (Owner-এর অনুরোধ ২০২৬-১১-৩০, ধাপ ১) — app-এর server থেকে শুধু মোট সংখ্যা ও হার (GET /api/public/stats; কারো নাম/ছবি নয়):
   শিক্ষার্থী, আরবি বিভাগ, আবাসিক, শিক্ষক/কর্মকর্তা, গত মাসের গড় উপস্থিতি (app-এ চালু থাকলে), এ বছরের পরীক্ষার সাফল্য; আর আজকের নামাজের সময় (prayer.js)।
   হোমে #live, ফলাফল পাতায় #result-stats। কোন সংখ্যা দেখাবে তা app-এর "ওয়েবসাইট" পাতা থেকে চালু/বন্ধ — বন্ধ অংশ server null পাঠায়, এখানে বাদ।
   তথ্য না এলে অংশটাই লুকানো থাকে (ফাঁকা বাক্স নয়)। সংখ্যা গুনে গুনে বাড়ে — অ্যানিমেশন বন্ধ রাখা ফোনে সরাসরি। */
(function () {
  'use strict';
  if (!window.fetch) return;
  var home = document.getElementById('live');
  var resultBox = document.getElementById('result-stats');
  var menuBox = document.getElementById('meal-menu'); // আবাসিক জীবন — সাপ্তাহিক খাবারের তালিকা
  var subjectsBox = document.getElementById('class-subjects'); // বিভাগ — শ্রেণি ধরে বিষয়
  var quranBox = document.getElementById('quran-month'); // বিভাগ — কুরআনের মাসিক অর্জন
  var root = home || resultBox || menuBox || subjectsBox || quranBox;
  if (!root) return;
  var api = root.getAttribute('data-api');

  var BN = '০১২৩৪৫৬৭৮৯';
  var bn = function (s) {
    return String(s).replace(/\d/g, function (d) {
      return BN[d];
    });
  };
  var fmt = function (n, dec) {
    var f = Math.pow(10, dec || 0);
    return bn(Math.round(n * f) / f);
  };
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  var icon = function (name) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    var use = document.createElementNS(ns, 'use');
    use.setAttribute('href', 'assets/img/icons.svg#' + name);
    svg.appendChild(use);
    return svg;
  };
  var MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  var monthText = function (ym) {
    var p = ym.split('-');
    return MONTHS[+p[1] - 1] + ' ' + bn(p[0]);
  };

  // সংখ্যা ০ থেকে গুনে ওঠা — পর্দায় এলে তবেই
  function countUp(node, value, dec, suffix) {
    var final = fmt(value, dec) + (suffix || '');
    if (reduce || !window.requestAnimationFrame || !window.IntersectionObserver) {
      node.textContent = final;
      return;
    }
    node.textContent = bn(0) + (suffix || '');
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      var t0 = null;
      var step = function (t) {
        if (t0 === null) t0 = t;
        var k = Math.min(1, (t - t0) / 1400);
        var eased = 1 - Math.pow(1 - k, 3);
        node.textContent = k < 1 ? fmt(value * eased, dec) + (suffix || '') : final;
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    io.observe(node);
  }

  function tile(iconName, value, label, sub, opts) {
    opts = opts || {};
    var t = el('div', 'live-tile' + (opts.cls ? ' ' + opts.cls : ''));
    var ic = el('span', 'live-icon');
    ic.appendChild(icon(iconName));
    t.appendChild(ic);
    var num = el('strong', 'live-num');
    t.appendChild(num);
    countUp(num, value, opts.dec, opts.suffix);
    t.appendChild(el('span', 'live-label', label));
    if (sub) t.appendChild(el('span', 'live-sub', sub));
    return t;
  }

  // হোমের ফলাফলের কার্ড — সর্বশেষ বড় পরীক্ষা (অর্ধবার্ষিক/বার্ষিক), না থাকলে সর্বশেষটা
  var featured = function (results) {
    for (var i = 0; i < results.length; i++) if (results[i].examType === 'semester') return results[i];
    return results[0];
  };

  // একটা পরীক্ষার সংখ্যাগুলো — হোম ও ফলাফল পাতা দুই জায়গাতেই
  function examFigures(r) {
    var box = el('div', 'live-exam');
    var g = r.grades || {};
    var big = el('div', 'live-exam-big');
    var bigNum = el('strong');
    big.appendChild(bigNum);
    countUp(bigNum, g['A+'] || 0, 0, ' জন');
    big.appendChild(el('span', null, 'A+ পেয়েছে'));
    box.appendChild(big);

    var rows = [
      ['পরীক্ষা দিয়েছে', fmt(r.appeared) + ' জন'],
      ['A ও A- পেয়েছে', fmt((g.A || 0) + (g['A-'] || 0)) + ' জন'],
      ['গড় নম্বর', fmt(r.average, 1) + '%'],
    ];
    if (r.passRate != null) rows.push(['পাসের হার', fmt(r.passRate, 1) + '%']);
    var dl = el('dl', 'live-exam-list');
    rows.forEach(function (row) {
      var d = el('div');
      d.appendChild(el('dt', null, row[0]));
      d.appendChild(el('dd', null, row[1]));
      dl.appendChild(d);
    });
    box.appendChild(dl);
    return box;
  }

  function renderHome(stats) {
    var grid = document.getElementById('live-counters');
    var any = false;
    var s = stats.students;
    if (s) {
      grid.appendChild(tile('i-users', s.total, 'মোট শিক্ষার্থী', 'ছেলে ' + fmt(s.male) + ' · মেয়ে ' + fmt(s.female)));
      var hifz = null;
      var others = [];
      (s.sections || []).forEach(function (x) {
        if (x.code === 'HIFZ') hifz = x;
        else others.push(x.name + ' ' + fmt(x.count));
      });
      if (hifz) grid.appendChild(tile('i-quran', hifz.count, 'হিফজ বিভাগে', others.join(' · ')));
      if (s.residential) grid.appendChild(tile('i-home', s.residential, 'আবাসিক শিক্ষার্থী', '২৪ ঘণ্টা তত্ত্বাবধানে'));
      any = true;
    }
    if (stats.staff) {
      grid.appendChild(
        tile('i-cap', stats.staff.total, 'শিক্ষক ও কর্মকর্তা', stats.staff.teachers ? 'শিক্ষক ' + fmt(stats.staff.teachers) + ' জন' : null),
      );
      any = true;
    }
    if (stats.syllabus) {
      grid.appendChild(
        tile('i-books', stats.syllabus.percent, 'সিলেবাস শেষ', fmt(stats.syllabus.covered) + ' / ' + fmt(stats.syllabus.total) + ' লেকচার', {
          dec: 1,
          suffix: '%',
        }),
      );
      any = true;
    }
    if (stats.attendance) {
      grid.appendChild(tile('i-calendar', stats.attendance.percent, 'গড় উপস্থিতি', monthText(stats.attendance.month), { dec: 1, suffix: '%' }));
      any = true;
    }
    grid.hidden = !any;

    if (stats.results && stats.results.length) {
      var r = featured(stats.results);
      var card = document.getElementById('live-result');
      var head = el('div', 'live-card-head');
      head.appendChild(icon('i-award'));
      var ht = el('div');
      ht.appendChild(el('span', 'live-card-kicker', 'সর্বশেষ পরীক্ষার সাফল্য'));
      ht.appendChild(el('h3', null, r.name));
      head.appendChild(ht);
      card.appendChild(head);
      card.appendChild(examFigures(r));
      // এ বছরের অন্য পরীক্ষাগুলোতে কতজন A+
      var others = stats.results.filter(function (x) {
        return x !== r && x.grades && x.grades['A+'];
      });
      if (others.length) {
        var box = el('div', 'live-others');
        box.appendChild(el('span', 'live-card-kicker', yearText(r) + ' অন্য পরীক্ষায় A+'));
        var ul = el('ul');
        others.slice(0, 4).forEach(function (x) {
          var li = el('li');
          li.appendChild(el('span', null, x.name));
          li.appendChild(el('strong', null, fmt(x.grades['A+']) + ' জন'));
          ul.appendChild(li);
        });
        box.appendChild(ul);
        card.appendChild(box);
      }
      var a = el('a', 'btn btn-gold live-btn', 'নিজের সন্তানের ফলাফল দেখুন ');
      a.href = 'result.html';
      a.appendChild(icon('i-arrow'));
      card.appendChild(a);
      card.hidden = false;
      any = true;
    }
    if (any) home.hidden = false;
  }

  // হোমের নামাজের সময়ের কার্ড
  function renderPrayer(data) {
    var P = window.AHPrayer;
    var card = document.getElementById('live-prayer');
    if (!P || !card) return;
    var head = el('div', 'live-card-head');
    head.appendChild(icon('i-moon'));
    var ht = el('div');
    ht.appendChild(el('span', 'live-card-kicker', data.place));
    ht.appendChild(el('h3', null, 'আজকের নামাজের সময়'));
    head.appendChild(ht);
    card.appendChild(head);
    var list = P.timesList(data, null);
    var ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
    card.appendChild(
      P.nowBanner(data, data.offset, function (newDay, w) {
        if (newDay) return;
        [].forEach.call(list.children, function (li, k) {
          li.classList.toggle('is-now', !!w && ORDER[k] === w.current);
        });
      }),
    );
    card.appendChild(list);
    var a = el('a', 'btn btn-ghost live-btn', 'পুরো মাসের সময়সূচি ');
    a.href = 'prayer.html';
    a.appendChild(icon('i-arrow'));
    card.appendChild(a);
    card.hidden = false;
    home.hidden = false;
  }

  // ---------- ধাপ ২: সামনের ছুটি ও পরীক্ষা, খাবারের তালিকা, শ্রেণি ধরে বিষয় ----------
  var DAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  var parts = function (iso) {
    var p = iso.split('-');
    return { y: +p[0], m: +p[1], d: +p[2], dow: new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay() };
  };
  var dayMonth = function (iso) {
    var x = parts(iso);
    return bn(x.d) + ' ' + MONTHS[x.m - 1];
  };
  // "৯ ডিসেম্বর (বুধবার)" বা "৯ – ১৮ ডিসেম্বর"
  var rangeText = function (from, to) {
    if (from === to) return dayMonth(from) + ' (' + DAYS[parts(from).dow] + ')';
    var a = parts(from);
    var b = parts(to);
    return a.m === b.m ? bn(a.d) + ' – ' + dayMonth(to) : dayMonth(from) + ' – ' + dayMonth(to);
  };
  // বাংলাদেশের আজ (ফোনের ঘড়ি দিয়ে — শুধু "আর কয় দিন" দেখাতে)
  var todayIso = function () {
    return new Date(Date.now() + 6 * 3600 * 1000).toISOString().slice(0, 10);
  };
  var daysBetween = function (a, b) {
    return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
  };

  function renderCalendar(items) {
    var card = document.getElementById('live-calendar');
    if (!card || !items) return false;
    var today = todayIso();
    var list = items.filter(function (x) {
      return x.to >= today;
    });
    if (!list.length) return false;
    var head = el('div', 'live-card-head');
    head.appendChild(icon('i-calendar'));
    var ht = el('div');
    ht.appendChild(el('span', 'live-card-kicker', 'ছুটি ও পরীক্ষা'));
    ht.appendChild(el('h3', null, 'সামনে যা আছে'));
    head.appendChild(ht);
    card.appendChild(head);
    var ul = el('ul', 'live-cal');
    list.slice(0, 6).forEach(function (x) {
      var li = el('li', 'live-cal-item is-' + x.kind);
      li.appendChild(el('span', 'live-cal-tag', x.kind === 'exam' ? 'পরীক্ষা' : 'ছুটি'));
      var body = el('div');
      body.appendChild(el('strong', null, x.name));
      body.appendChild(el('span', null, rangeText(x.from, x.to)));
      if (x.kind === 'holiday' && (x.quranOpen || x.residentialOpen)) {
        body.appendChild(el('small', null, [x.quranOpen && 'আরবি বিভাগ', x.residentialOpen && 'আবাসিক'].filter(Boolean).join(' ও ') + ' চলবে'));
      }
      li.appendChild(body);
      var left = daysBetween(today, x.from);
      li.appendChild(el('span', 'live-cal-left', left <= 0 ? (x.kind === 'exam' ? 'চলছে' : 'আজ') : 'আর ' + bn(left) + ' দিন'));
      ul.appendChild(li);
    });
    card.appendChild(ul);
    var note = el('p', 'live-cal-note', 'শুক্রবার সাপ্তাহিক ছুটি। ');
    var more = el('a', null, 'পুরো একাডেমিক ক্যালেন্ডার ২০২৭ →');
    more.href = 'calendar.html';
    note.appendChild(more);
    card.appendChild(note);
    card.hidden = false;
    return true;
  }

  // আবাসিক জীবন পাতার খাবারের তালিকা — app-এ মেনু লেখা থাকলে পাতার ছকের জায়গায় সেটাই (শনিবার থেকে শুক্রবার); না থাকলে পাতার লেখা ছকই থাকে
  var WEEK = [6, 0, 1, 2, 3, 4, 5];
  function renderMenu(menu) {
    if (!menuBox || !menu) return;
    var table = menuBox.querySelector('table');
    if (!table) return;
    var used = menu.slots.filter(function (sl) {
      return menu.items.some(function (it) {
        return it.slot === sl.slot;
      });
    });
    var cell = function (dow, slot) {
      for (var i = 0; i < menu.items.length; i++) if (menu.items[i].dow === dow && menu.items[i].slot === slot) return menu.items[i].items;
      return '—';
    };
    var thead = el('thead');
    var hr = el('tr');
    hr.appendChild(el('th', null, 'বার'));
    used.forEach(function (sl) {
      hr.appendChild(el('th', null, sl.name));
    });
    thead.appendChild(hr);
    var tb = el('tbody');
    WEEK.forEach(function (dow) {
      var tr = el('tr');
      tr.appendChild(el('td', null, DAYS[dow]));
      used.forEach(function (sl) {
        tr.appendChild(el('td', null, cell(dow, sl.slot)));
      });
      tb.appendChild(tr);
    });
    table.innerHTML = '';
    table.appendChild(thead);
    table.appendChild(tb);
    var kicker = menuBox.querySelector('.kicker');
    if (kicker) kicker.textContent = 'খাবারের রুটিন — অ্যাপ থেকে সরাসরি';
  }

  // বিভাগ পাতার "শ্রেণি ধরে বিষয়" — app-এর class_subjects; পাশাপাশি দুই শ্রেণির বিষয় এক হলে এক সারিতে ("প্লে ও নার্সারি")।
  // app-এ নেই এমন সারি (৬ষ্ঠ শ্রেণি — data-keep) যেমন আছে তেমনই থাকে। app-এর ছোট নাম ওয়েবসাইটে পুরো লেখা হয়।
  var FULL = {
    'সা. জ্ঞান': 'সাধারণ জ্ঞান',
    'সা. জ্ঞান ও কম্পি.': 'সাধারণ জ্ঞান ও কম্পিউটার',
    'বা ও বি': 'বাংলাদেশ ও বিশ্বপরিচয়',
    ইংরেজী: 'ইংরেজি',
    আরবী: 'আরবি',
  };
  var SHORT_CLASS = { 'প্রথম শ্রেণি': '১ম', 'দ্বিতীয় শ্রেণি': '২য়', 'তৃতীয় শ্রেণি': '৩য়', 'চতুর্থ শ্রেণি': '৪র্থ', 'পঞ্চম শ্রেণি': '৫ম' };
  var groupName = function (names) {
    if (names.length === 1) return SHORT_CLASS[names[0]] ? SHORT_CLASS[names[0]] + ' শ্রেণি' : names[0];
    var all = names.every(function (n) {
      return SHORT_CLASS[n];
    });
    if (!all) return names.join(' ও ');
    return (
      names
        .map(function (n) {
          return SHORT_CLASS[n];
        })
        .join(' ও ') + ' শ্রেণি'
    );
  };
  function renderSubjects(classes) {
    if (!subjectsBox || !classes) return;
    var tbody = subjectsBox.querySelector('tbody');
    if (!tbody) return;
    var groups = [];
    classes.forEach(function (c) {
      var text = c.subjects
        .map(function (n) {
          return FULL[n] || n;
        })
        .join(', ');
      var last = groups[groups.length - 1];
      if (last && last.text === text) last.names.push(c.name);
      else groups.push({ names: [c.name], text: text });
    });
    var keep = [].slice.call(tbody.querySelectorAll('tr[data-keep]'));
    tbody.innerHTML = '';
    groups.forEach(function (g) {
      var tr = el('tr');
      tr.appendChild(el('td', null, groupName(g.names)));
      tr.appendChild(el('td', null, g.text));
      tbody.appendChild(tr);
    });
    keep.forEach(function (tr) {
      tbody.appendChild(tr);
    });
  }

  // ---------- ধাপ ৩: কুরআনের মাসিক অর্জন (Owner — দৈনিক নয়, মাসিক রিপোর্ট) ----------
  // যে বিভাগে অর্ধেকের কম শিক্ষার্থীর মাসের লেখা আছে সেটা দেখানো হয় না (লেখা শুরুর সময় সংখ্যা খুব কম দেখাত)
  var Q_ORDER = [
    ['hifz', 'হিফজ বিভাগ'],
    ['nazera', 'নাযেরা বিভাগ'],
    ['noorani', 'নূরানী বিভাগ'],
  ];
  function quranFigures(q) {
    var grid = el('div', 'live-quran');
    var shown = 0;
    Q_ORDER.forEach(function (pair) {
      var s = q.sections[pair[0]];
      if (!s || !s.written || s.written * 2 < s.students) return;
      var box = el('div', 'live-q');
      box.appendChild(el('span', 'live-q-name', pair[1]));
      var big = el('strong', 'live-q-big');
      var label;
      var rows = [];
      if (pair[0] === 'hifz') {
        countUp(big, s.sabqiPages + s.amukhtaPages, 0, ' পৃষ্ঠা');
        label = 'সবকী ও আমুখতায় শুনিয়েছে';
        if (s.sabaqDays) rows.push(['নতুন সবক', fmt(s.sabaqDays) + ' দিন']);
        if (s.amukhtaPages) rows.push(['আমুখতা', fmt(s.amukhtaPages, 1) + ' পৃষ্ঠা (≈ ' + fmt(s.amukhtaPages / 20, 1) + ' পাড়া)']);
        if (s.shabinaParas) rows.push(['শবিনা', fmt(s.shabinaParas) + ' পাড়া']);
        if (s.tilawatParas) rows.push(['দৈনিক ও নামাজে তিলাওয়াত', fmt(s.tilawatParas, 1) + ' পাড়া']);
      } else if (s.pages || s.lines) {
        countUp(big, s.pages + s.lines / 15, 0, ' পৃষ্ঠা');
        label = pair[0] === 'nazera' ? 'কুরআন দেখে শুনিয়েছে (প্রায়)' : 'সবক শুনিয়েছে (প্রায়)';
        rows.push(['শোনানো বেলা', fmt(s.recitedSlots)]);
      } else {
        countUp(big, s.recitedSlots, 0, ' বেলা');
        label = 'সবক শুনিয়েছে';
      }
      if (s.categories && s.categories.A) rows.push(['A ক্যাটাগরি', fmt(s.categories.A) + ' জন']);
      rows.push(['শিক্ষার্থী', fmt(s.students) + ' জন']);
      box.appendChild(big);
      box.appendChild(el('span', 'live-q-label', label));
      var dl = el('dl', 'live-exam-list');
      rows.forEach(function (row) {
        var d = el('div');
        d.appendChild(el('dt', null, row[0]));
        d.appendChild(el('dd', null, row[1]));
        dl.appendChild(d);
      });
      box.appendChild(dl);
      grid.appendChild(box);
      shown += 1;
    });
    return shown ? grid : null;
  }

  function quranCard(q, target) {
    var figures = quranFigures(q);
    if (!figures) return false;
    var head = el('div', 'live-card-head');
    head.appendChild(icon('i-quran'));
    var ht = el('div');
    ht.appendChild(el('span', 'live-card-kicker', 'কুরআনের মাসিক অর্জন'));
    ht.appendChild(el('h3', null, monthText(q.month) + (q.partial ? ' — এ পর্যন্ত' : '')));
    head.appendChild(ht);
    target.appendChild(head);
    target.appendChild(figures);
    target.appendChild(el('p', 'live-cal-note', 'অ্যাপে উস্তাদদের প্রতিদিনের লেখা থেকে মাস ধরে গোনা — সব শিক্ষার্থী মিলিয়ে।'));
    target.hidden = false;
    return true;
  }

  // নতুন শিক্ষাবর্ষ চালুর পরে প্রথম ফল না আসা পর্যন্ত আগের বছরের সাফল্যই দেখায় — তখন "এ বছরের" নয়, বছরের নাম
  function yearText(r) {
    return r && r.currentYear === false && r.yearName ? bn(r.yearName) + ' শিক্ষাবর্ষের' : 'এ বছরের';
  }

  // ফলাফল পাতার "এ বছরের সাফল্য" — পরীক্ষা বাছাই করে
  function renderResultStats(stats) {
    if (!stats.results || !stats.results.length) return;
    document.getElementById('rsx-title').textContent = yearText(stats.results[0]) + ' পরীক্ষায় আমাদের সাফল্য';
    var pickWrap = document.getElementById('rsx-pick');
    var body = document.getElementById('rsx-body');
    var sel = el('select');
    sel.setAttribute('aria-label', 'পরীক্ষা');
    var start = stats.results.indexOf(featured(stats.results));
    stats.results.forEach(function (r, k) {
      var o = el('option', null, r.name);
      o.value = String(k);
      if (k === start) o.selected = true;
      sel.appendChild(o);
    });
    pickWrap.appendChild(sel);
    var draw = function () {
      body.innerHTML = '';
      body.appendChild(examFigures(stats.results[Number(sel.value)]));
    };
    sel.addEventListener('change', draw);
    draw();
    resultBox.hidden = false;
  }

  fetch(api + '/stats')
    .then(function (r) {
      return r.json();
    })
    .then(function (stats) {
      if (!stats || !stats.ok) return;
      if (home) renderHome(stats);
      if (home && renderCalendar(stats.calendar)) home.hidden = false;
      if (home && stats.quran && quranCard(stats.quran, document.getElementById('live-quran'))) home.hidden = false;
      if (quranBox && stats.quran) quranCard(stats.quran, quranBox.querySelector('.live-card'));
      if (quranBox && !quranBox.querySelector('.live-card').hidden) quranBox.hidden = false;
      if (resultBox) renderResultStats(stats);
      renderMenu(stats.menu);
      renderSubjects(stats.subjects);
    })
    .catch(function () {});

  if (home && window.AHPrayer) {
    window.AHPrayer.load(api + '/prayer')
      .then(renderPrayer)
      .catch(function () {});
  }
})();
