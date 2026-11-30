/* ত্রিশালের নামাজের সময় (Owner-এর অনুরোধ ২০২৬-১১-৩০) — app-এর server থেকে (GET /api/public/prayer: আজ ও সামনের ৩০ দিন, app-এর একই হিসাব)।
   "এখন কোন ওয়াক্ত" server-এর ঘড়ি ধরে (ফোনের ঘড়ি ভুল থাকলেও), হিসাব app-এর waqtNow-এর মতো। হোমের কার্ড (live.js) আর prayer.html দুই জায়গাতেই
   window.AHPrayer ব্যবহার হয়। পুরনো ফোনের কথা মাথায় রেখে সাধারণ JavaScript; লেখা textContent দিয়ে। */
(function () {
  'use strict';
  var BN = '০১২৩৪৫৬৭৮৯';
  var bn = function (s) {
    return String(s).replace(/\d/g, function (d) {
      return BN[d];
    });
  };
  var NAMES = { fajr: 'ফজর', sunrise: 'সূর্যোদয়', dhuhr: 'যোহর', asr: 'আসর', maghrib: 'মাগরিব', isha: 'ইশা' };
  var OF = { fajr: 'ফজরের', dhuhr: 'যোহরের', asr: 'আসরের', maghrib: 'মাগরিবের', isha: 'ইশার' };
  var FORBIDDEN = { sunrise: 'সূর্যোদয়ের সময়', zawal: 'দুপুর — সূর্য মাথার উপরে', sunset: 'সূর্যাস্তের আগে' };
  var FORBIDDEN_SHORT = { sunrise: 'সূর্যোদয়', zawal: 'দুপুর', sunset: 'সূর্যাস্ত' };
  var ORDER = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var FARD = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  var DAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

  var mins = function (hhmm) {
    var p = hhmm.split(':');
    return Number(p[0]) * 60 + Number(p[1]);
  };
  // "17:09" → "৫:০৯"
  var clock = function (hhmm) {
    var m = mins(hhmm);
    var h = Math.floor(m / 60) % 12 || 12;
    var mm = m % 60;
    return bn(h + ':' + (mm < 10 ? '0' : '') + mm);
  };
  // দিনের কোন ভাগ — "ভোর", "দুপুর" …
  var part = function (hhmm) {
    var h = Math.floor(mins(hhmm) / 60);
    if (h < 4) return 'রাত';
    if (h < 6) return 'ভোর';
    if (h < 12) return 'সকাল';
    if (h < 15) return 'দুপুর';
    if (h < 17) return 'বিকাল';
    if (h < 19) return 'সন্ধ্যা';
    return 'রাত';
  };
  var until = function (m) {
    var h = Math.floor(m / 60);
    var r = m % 60;
    if (!h) return bn(r) + ' মিনিট';
    return bn(h) + ' ঘণ্টা' + (r ? ' ' + bn(r) + ' মিনিট' : '');
  };
  var dateText = function (iso) {
    var p = iso.split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return { day: DAYS[d.getUTCDay()], date: bn(+p[2]) + ' ' + MONTHS[+p[1] - 1] + ' ' + bn(p[0]), short: bn(+p[2]) + ' ' + MONTHS[+p[1] - 1] };
  };

  // বাংলাদেশের এখনকার মিনিট — server-এর ঘড়ি ধরে (offset = server − ফোন)
  var dhakaNow = function (offset) {
    var d = new Date(Date.now() + offset + 6 * 3600 * 1000);
    return { date: d.toISOString().slice(0, 10), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() };
  };

  // app-এর waqtNow (mobile/src/features/prayer/labels.js) — এখন কোন ভাগ ও তার পরে কী
  function waqtNow(data, minutes) {
    var t = {};
    ORDER.forEach(function (k) {
      t[k] = mins(data.times[k]);
    });
    var f = {};
    data.forbidden.forEach(function (x) {
      f[x.key] = { from: mins(x.from), to: mins(x.to) };
    });
    var segs = [
      { kind: 'prayer', key: 'isha', from: 0, to: t.fajr },
      { kind: 'prayer', key: 'fajr', from: t.fajr, to: t.sunrise },
      { kind: 'forbidden', key: 'sunrise', from: f.sunrise.from, to: f.sunrise.to },
      { kind: 'duha', key: 'duha', from: f.sunrise.to, to: f.zawal.from },
      { kind: 'forbidden', key: 'zawal', from: f.zawal.from, to: f.zawal.to },
      { kind: 'prayer', key: 'dhuhr', from: t.dhuhr, to: t.asr },
      { kind: 'prayer', key: 'asr', from: t.asr, to: f.sunset.from },
      { kind: 'forbidden', key: 'sunset', from: f.sunset.from, to: f.sunset.to },
      { kind: 'prayer', key: 'maghrib', from: t.maghrib, to: t.isha },
      { kind: 'prayer', key: 'isha', from: t.isha, to: 24 * 60 },
    ];
    var now = segs[segs.length - 1];
    for (var i = 0; i < segs.length; i++) {
      if (minutes >= segs[i].from && minutes < segs[i].to) {
        now = segs[i];
        break;
      }
    }
    var starts = FARD.map(function (k) {
      return { key: k, at: t[k], time: data.times[k] };
    }).concat([{ key: 'fajr', at: 24 * 60 + mins(data.tomorrow.fajr), time: data.tomorrow.fajr }]);
    var next = starts[starts.length - 1];
    for (var j = 0; j < starts.length; j++) {
      if (starts[j].at > minutes) {
        next = starts[j];
        break;
      }
    }
    var nextText = NAMES[next.key] + ' ' + clock(next.time) + '-এ';
    if (now.kind === 'forbidden') {
      return {
        forbidden: true,
        current: now.key,
        title: 'এখন নিষিদ্ধ সময় (' + FORBIDDEN_SHORT[now.key] + ')',
        then: nextText,
        left: now.to - minutes,
      };
    }
    if (now.kind === 'duha') return { current: 'duha', title: 'এখন ইশরাক/চাশতের সময়', then: nextText, left: next.at - minutes };
    if (now.key === 'fajr')
      return { current: 'fajr', title: 'এখন ফজরের ওয়াক্ত', then: 'সূর্যোদয় ' + clock(data.times.sunrise) + '-এ', left: t.sunrise - minutes };
    return { current: now.key, title: 'এখন ' + OF[now.key] + ' ওয়াক্ত', then: nextText, left: next.at - minutes };
  }

  var el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  // আজকের সময়ের তালিকা (হোমের কার্ড ও prayer.html) — এখনকার ওয়াক্ত উজ্জ্বল
  function timesList(data, current) {
    var ul = el('ul', 'pt-list');
    ORDER.forEach(function (k) {
      var li = el('li', 'pt-row' + (k === current ? ' is-now' : '') + (k === 'sunrise' ? ' is-sun' : ''));
      li.appendChild(el('span', 'pt-name', NAMES[k]));
      var time = el('span', 'pt-time');
      time.appendChild(el('small', null, part(data.times[k]) + ' '));
      time.appendChild(document.createTextNode(clock(data.times[k])));
      li.appendChild(time);
      ul.appendChild(li);
    });
    return ul;
  }

  // "এখন …" পট্টি — প্রতি ৩০ সেকেন্ডে হালনাগাদ; দিন বদলালে onNewDay
  function nowBanner(data, offset, onTick) {
    var box = el('div', 'pt-now');
    var title = el('strong');
    var then = el('span');
    box.appendChild(title);
    box.appendChild(then);
    var draw = function () {
      var n = dhakaNow(offset);
      if (n.date !== data.date) return onTick && onTick(true);
      var w = waqtNow(data, n.minutes);
      box.className = 'pt-now' + (w.forbidden ? ' is-forbidden' : '');
      title.textContent = (w.forbidden ? '⚠ ' : '') + w.title;
      then.textContent = w.then + ' (আর ' + until(Math.max(0, w.left)) + ')';
      if (onTick) onTick(false, w);
    };
    draw();
    setInterval(draw, 30000);
    return box;
  }

  function load(api) {
    return fetch(api)
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        if (!data || !data.ok) throw new Error('prayer');
        data.offset = data.now - Date.now();
        return data;
      });
  }

  window.AHPrayer = {
    load: load,
    waqtNow: waqtNow,
    timesList: timesList,
    nowBanner: nowBanner,
    dhakaNow: dhakaNow,
    clock: clock,
    part: part,
    dateText: dateText,
    NAMES: NAMES,
    FORBIDDEN: FORBIDDEN,
    bn: bn,
  };

  // ---------- prayer.html ----------
  var page = document.getElementById('prayer-page');
  if (!page || !window.fetch) return;
  var api = page.getAttribute('data-api');
  var todayBox = document.getElementById('pp-today');
  var tableBox = document.getElementById('pp-month');

  function render(data) {
    page.hidden = false;
    var err = document.getElementById('pp-error');
    if (err) err.hidden = true;
    todayBox.innerHTML = '';
    var d = dateText(data.date);
    var head = el('div', 'pp-head');
    head.appendChild(el('strong', null, d.day + ', ' + d.date));
    head.appendChild(el('span', null, data.place));
    todayBox.appendChild(head);
    var list = timesList(data, null);
    todayBox.appendChild(
      nowBanner(data, data.offset, function (newDay, w) {
        if (newDay) return location.reload();
        [].forEach.call(list.children, function (li, k) {
          li.classList.toggle('is-now', w && ORDER[k] === w.current);
        });
      }),
    );
    todayBox.appendChild(list);

    var fb = el('div', 'pp-forbidden');
    fb.appendChild(el('h3', null, 'নামাজের নিষিদ্ধ সময়'));
    var ful = el('ul');
    data.forbidden.forEach(function (x) {
      var li = el('li');
      li.appendChild(el('span', null, FORBIDDEN[x.key]));
      li.appendChild(el('strong', null, clock(x.from) + ' – ' + clock(x.to)));
      ful.appendChild(li);
    });
    fb.appendChild(ful);
    todayBox.appendChild(fb);

    // ৩০ দিনের সময়সূচি
    tableBox.innerHTML = '';
    var table = el('table', 'pp-table');
    var thead = el('thead');
    var hr = el('tr');
    hr.appendChild(el('th', null, 'তারিখ'));
    ORDER.forEach(function (k) {
      hr.appendChild(el('th', null, NAMES[k]));
    });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tb = el('tbody');
    data.days.forEach(function (day, i) {
      var tr = el('tr', (i === 0 ? 'is-today' : '') + (new Date(day.date + 'T00:00:00Z').getUTCDay() === 5 ? ' is-friday' : ''));
      var dt = dateText(day.date);
      var th = el('th');
      th.scope = 'row';
      th.appendChild(el('span', null, dt.short));
      th.appendChild(el('small', null, i === 0 ? 'আজ' : dt.day));
      tr.appendChild(th);
      ORDER.forEach(function (k) {
        tr.appendChild(el('td', null, clock(day.times[k])));
      });
      tb.appendChild(tr);
    });
    table.appendChild(tb);
    tableBox.appendChild(table);
  }

  load(api)
    .then(render)
    .catch(function () {
      var err = document.getElementById('pp-error');
      if (err) err.hidden = false;
    });
})();
