/* "সংখ্যায় আল-হিকমাহ্" (Owner-এর অনুরোধ ২০২৬-১১-৩০, ধাপ ১) — app-এর server থেকে শুধু মোট সংখ্যা ও হার (GET /api/public/stats; কারো নাম/ছবি নয়):
   শিক্ষার্থী, আরবি বিভাগ, আবাসিক, শিক্ষক/কর্মকর্তা, গত মাসের গড় উপস্থিতি (app-এ চালু থাকলে), এ বছরের পরীক্ষার সাফল্য; আর আজকের নামাজের সময় (prayer.js)।
   হোমে #live, ফলাফল পাতায় #result-stats। কোন সংখ্যা দেখাবে তা app-এর "ওয়েবসাইট" পাতা থেকে চালু/বন্ধ — বন্ধ অংশ server null পাঠায়, এখানে বাদ।
   তথ্য না এলে অংশটাই লুকানো থাকে (ফাঁকা বাক্স নয়)। সংখ্যা গুনে গুনে বাড়ে — অ্যানিমেশন বন্ধ রাখা ফোনে সরাসরি। */
(function () {
  'use strict';
  if (!window.fetch) return;
  var home = document.getElementById('live');
  var resultBox = document.getElementById('result-stats');
  if (!home && !resultBox) return;
  var api = (home || resultBox).getAttribute('data-api');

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
        box.appendChild(el('span', 'live-card-kicker', 'এ বছরের অন্য পরীক্ষায় A+'));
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

  // ফলাফল পাতার "এ বছরের সাফল্য" — পরীক্ষা বাছাই করে
  function renderResultStats(stats) {
    if (!stats.results || !stats.results.length) return;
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
      if (resultBox) renderResultStats(stats);
    })
    .catch(function () {});

  if (home && window.AHPrayer) {
    window.AHPrayer.load(api + '/prayer')
      .then(renderPrayer)
      .catch(function () {});
  }
})();
