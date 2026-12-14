/* পরীক্ষার ফলাফল (Owner-এর অনুরোধ ২০২৬-১১-৩০) — শ্রেণি + রোল + আইডি দিলে app-এর server থেকে (GET /api/public/results, login নেই)
   শিক্ষার্থীর প্রকাশিত পরীক্ষার ফল, মার্কশিটের মতো — একটার বেশি শিক্ষাবর্ষে ফল থাকলে ফর্মে শিক্ষাবর্ষও বাছাই (শ্রেণি ও রোল তখন ঐ বছরের); কোন পরীক্ষা তা ফর্মেই বাছাই (শ্রেণি বাছলে শুধু ঐ শ্রেণির পরীক্ষা), পরেও বদলানো যায়;
   "প্রিন্ট / PDF" — শুধু মার্কশিট ছাপে।
   লেখা সবসময় textContent দিয়ে (HTML হিসেবে নয়)। পুরনো ফোনের কথা মাথায় রেখে সাধারণ JavaScript। */
(function () {
  'use strict';
  var form = document.getElementById('result-form');
  var out = document.getElementById('result-out');
  if (!form || !out || !window.fetch) return;
  var api = form.getAttribute('data-api');
  var sel = document.getElementById('rf-class');
  var examSel = document.getElementById('rf-exam');
  var yearField = document.getElementById('rf-year-field');
  var yearSel = document.getElementById('rf-year');
  var yearHint = document.getElementById('rf-year-hint');
  var years = []; // যে শিক্ষাবর্ষগুলোতে ফল প্রকাশ হয়েছে, নতুনটা আগে
  var exams = [];
  var roll = document.getElementById('rf-roll');
  var sid = document.getElementById('rf-id');
  var btn = document.getElementById('rf-submit');
  var errBox = document.getElementById('rf-error');

  var BN = '০১২৩৪৫৬৭৮৯';
  var bn = function (s) {
    return String(s).replace(/\d/g, function (d) {
      return BN[d];
    });
  };
  var num = function (x) {
    if (x === null || x === undefined) return '—';
    return bn(Math.round(x * 100) / 100);
  };
  var ORD = { 1: '১ম', 2: '২য়', 3: '৩য়', 4: '৪র্থ', 5: '৫ম', 6: '৬ষ্ঠ', 7: '৭ম', 8: '৮ম', 9: '৯ম', 10: '১০ম' };
  var position = function (p) {
    return p ? ORD[p] || bn(p) + 'তম' : '—';
  };
  var el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  var MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  var dateText = function (iso) {
    var d = new Date(new Date(iso).getTime() + 6 * 3600 * 1000); // বাংলাদেশের দিন
    return bn(d.getUTCDate()) + ' ' + MONTHS[d.getUTCMonth()] + ' ' + bn(d.getUTCFullYear());
  };

  function get(url) {
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (ctrl) ctrl.abort();
    }, 30000);
    return fetch(url, ctrl ? { signal: ctrl.signal } : {})
      .then(function (r) {
        return r.json();
      })
      .then(
        function (data) {
          clearTimeout(timer);
          return data;
        },
        function (e) {
          clearTimeout(timer);
          throw e;
        },
      );
  }

  function showError(text) {
    errBox.textContent = text;
    errBox.hidden = !text;
  }

  // ছাপার সময় শুধু মার্কশিট (style.css-এর html.rs-printing) — বোতামে আর Ctrl+P দুটোতেই
  window.addEventListener('beforeprint', function () {
    if (document.getElementById('rs-sheet')) document.documentElement.classList.add('rs-printing');
  });
  window.addEventListener('afterprint', function () {
    document.documentElement.classList.remove('rs-printing');
  });

  // পরীক্ষার তালিকা — শ্রেণি বাছলে শুধু ঐ শ্রেণির পরীক্ষা আর আরবি গ্রুপের পরীক্ষা (কেরাত ও তাজভীদ — যেকোনো শ্রেণির শিক্ষার্থীর হতে পারে)
  function fillExams() {
    if (!examSel) return;
    var keep = examSel.value;
    while (examSel.options.length > 1) examSel.remove(1);
    exams.forEach(function (x) {
      if (sel.value && !x.byGroup && x.classIds.indexOf(sel.value) < 0) return;
      var o = el('option', null, x.name);
      o.value = x.name;
      if (x.name === keep) o.selected = true;
      examSel.appendChild(o);
    });
  }
  sel.addEventListener('change', fillExams);

  // শিক্ষাবর্ষ বদলালে ঐ বছরের পরীক্ষা; আগের বছর হলে বলে দেওয়া — শ্রেণি ও রোল তখনকার (নতুন বছরে শ্রেণি-রোল বদলে যায়)
  function pickYear() {
    var year = years.filter(function (y) {
      return y.id === yearSel.value;
    })[0];
    if (!year) return;
    exams = year.exams || [];
    fillExams();
    if (!yearHint) return;
    yearHint.textContent = bn(year.name) + ' শিক্ষাবর্ষে শিক্ষার্থী যে শ্রেণিতে ছিল, সেই শ্রেণি ও সেই বছরের রোল দিন।';
    yearHint.hidden = year.isCurrent !== false;
  }
  if (yearSel) yearSel.addEventListener('change', pickYear);

  // শ্রেণি ও পরীক্ষার তালিকা
  get(api + '/options')
    .then(function (data) {
      if (!data || !data.ok) throw new Error();
      data.classes.forEach(function (c) {
        var o = el('option', null, c.name);
        o.value = c.id;
        sel.appendChild(o);
      });
      exams = data.exams || [];
      years = data.years || [];
      // নতুন শিক্ষাবর্ষ চালুর পরে প্রথম ফল না আসা পর্যন্ত শুধু আগের বছর থাকে — তখনও দেখানো, কারণ শ্রেণি-রোল আগেরটা লাগবে
      if (yearSel && (years.length > 1 || (years[0] && years[0].isCurrent === false))) {
        years.forEach(function (y) {
          var o = el('option', null, bn(y.name));
          o.value = y.id;
          yearSel.appendChild(o);
        });
        yearField.hidden = false;
        pickYear();
      }
      fillExams();
    })
    .catch(function () {
      showError('এখন ফলাফলের ব্যবস্থা পাওয়া যাচ্ছে না — একটু পরে আবার চেষ্টা করুন। ইন্টারনেট চালু আছে কিনা দেখে নিন।');
    });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showError('');
    var r = roll.value.trim();
    var i = sid.value.trim();
    if (!sel.value) return showError('শ্রেণি বাছাই করুন।');
    if (!r) return showError('রোল নম্বর লিখুন।');
    if (!i) return showError('আইডি লিখুন — আইডি কার্ডে লেখা আছে।');
    btn.disabled = true;
    var old = btn.firstChild.textContent;
    btn.firstChild.textContent = 'খোঁজা হচ্ছে… ';
    out.innerHTML = '';
    var url = api + '?classSectionId=' + encodeURIComponent(sel.value) + '&roll=' + encodeURIComponent(r) + '&studentId=' + encodeURIComponent(i);
    if (yearSel && yearSel.value) url += '&yearId=' + encodeURIComponent(yearSel.value);
    get(url)
      .then(function (data) {
        if (!data.ok) return showError(data.error && data.error.message ? data.error.message : 'ফলাফল পাওয়া যায়নি।');
        render(data, examSel ? examSel.value : '');
      })
      .catch(function () {
        showError('সংযোগ হয়নি — ইন্টারনেট চালু আছে কিনা দেখে আবার চেষ্টা করুন।');
      })
      .then(function () {
        btn.disabled = false;
        btn.firstChild.textContent = old;
      });
  });

  // ---------- ফলাফল ----------
  function render(data, wanted) {
    out.innerHTML = '';
    var start = 0;
    if (wanted) {
      start = -1;
      data.results.forEach(function (res, k) {
        if (start < 0 && res.exam.name === wanted) start = k;
      });
      if (start < 0) {
        showError('“' + wanted + '”-এর ফল এই শিক্ষার্থীর জন্য পাওয়া যায়নি।' + (data.results.length ? ' নিচে অন্য প্রকাশিত পরীক্ষার ফল দেওয়া হলো।' : ''));
        start = 0;
      }
    }
    if (!data.results.length) {
      var none = el('div', 'card rs-none');
      none.appendChild(el('h3', null, data.student.name));
      none.appendChild(el('p', null, bn(data.student.year) + ' শিক্ষাবর্ষে এই শিক্ষার্থীর কোনো পরীক্ষার ফল প্রকাশ হয়নি। ফল প্রকাশ হলে এখানেই দেখা যাবে।'));
      out.appendChild(none);
      return;
    }
    var bar = el('div', 'rs-toolbar');
    var pick = null;
    if (data.results.length > 1) {
      var label = el('label', 'rs-pick');
      label.appendChild(el('span', null, 'পরীক্ষা'));
      pick = el('select');
      data.results.forEach(function (res, k) {
        var o = el('option', null, res.exam.name);
        o.value = String(k);
        if (k === start) o.selected = true;
        pick.appendChild(o);
      });
      label.appendChild(pick);
      bar.appendChild(label);
    }
    var print = el('button', 'btn btn-royal rs-print', 'প্রিন্ট / PDF');
    print.type = 'button';
    print.addEventListener('click', function () {
      document.documentElement.classList.add('rs-printing'); // পুরনো ব্রাউজারে beforeprint না থাকলেও
      window.print();
    });
    bar.appendChild(print);
    out.appendChild(bar);

    var holder = el('div');
    out.appendChild(holder);
    var draw = function (k) {
      holder.innerHTML = '';
      holder.appendChild(sheet(data.student, data.results[k]));
    };
    if (pick)
      pick.addEventListener('change', function () {
        draw(Number(pick.value));
      });
    draw(start);
    if (out.scrollIntoView) out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function sheet(student, res) {
    var art = el('article', 'rs-sheet');
    art.id = 'rs-sheet';

    var head = el('header', 'rs-head');
    var logo = el('img');
    logo.src = 'assets/img/logo-256.png';
    logo.alt = '';
    logo.width = 72;
    logo.height = 72;
    head.appendChild(logo);
    var t = el('div', 'rs-head-text');
    t.appendChild(el('strong', 'rs-inst', 'আল-হিকমাহ্ ইনস্টিটিউট'));
    t.appendChild(el('span', 'rs-addr', 'জাতীয় কবি কাজী নজরুল ইসলাম বিশ্ববিদ্যালয় রোড, ত্রিশাল, ময়মনসিংহ'));
    t.appendChild(el('span', 'rs-title', 'ফলাফল · ' + res.exam.name));
    head.appendChild(t);
    art.appendChild(head);

    var info = el('dl', 'rs-info');
    [
      ['নাম', student.name],
      ['শ্রেণি', student.className],
      ['রোল', bn(student.rollNo)],
      ['আইডি', student.studentCode],
      ['শিক্ষাবর্ষ', bn(student.year)],
      ['প্রকাশ', res.exam.publishedAt ? dateText(res.exam.publishedAt) : '—'],
    ].forEach(function (row) {
      var d = el('div');
      d.appendChild(el('dt', null, row[0]));
      d.appendChild(el('dd', null, row[1]));
      info.appendChild(d);
    });
    art.appendChild(info);

    var split = res.subjects.some(function (s) {
      return s.hasCtMt;
    });
    var wrap = el('div', 'rs-table-wrap');
    var table = el('table', 'rs-table');
    var thead = el('thead');
    var hr = el('tr');
    var heads = ['ক্রম', 'বিষয়', 'পূর্ণমান', 'পাস'].concat(split ? ['পরীক্ষা', 'CT', 'MT', 'মোট প্রাপ্ত'] : ['প্রাপ্ত নম্বর']).concat(['গ্রেড']);
    heads.forEach(function (h) {
      hr.appendChild(el('th', null, h));
    });
    thead.appendChild(hr);
    table.appendChild(thead);
    var tbody = el('tbody');
    res.subjects.forEach(function (s, k) {
      var tr = el('tr', s.passed === false ? 'rs-fail' : null);
      tr.appendChild(el('td', null, bn(k + 1)));
      tr.appendChild(el('td', 'rs-subject', s.name));
      tr.appendChild(el('td', null, num(s.totalMarks)));
      tr.appendChild(el('td', null, num(s.passMarks)));
      var marks = s.absent ? 'অনুপস্থিত' : s.marks === null ? '—' : num(s.marks);
      if (split) {
        tr.appendChild(el('td', null, marks));
        tr.appendChild(el('td', null, s.hasCtMt ? num(s.ct || 0) : '—'));
        tr.appendChild(el('td', null, s.hasCtMt ? num(s.mt || 0) : '—'));
        tr.appendChild(el('td', 'rs-total', s.total === null ? '—' : num(s.total)));
      } else {
        tr.appendChild(el('td', 'rs-total', s.absent ? 'অনুপস্থিত' : s.total === null ? '—' : num(s.total)));
      }
      tr.appendChild(el('td', 'rs-grade', s.grade || '—'));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    art.appendChild(wrap);

    var sum = el('div', 'rs-summary');
    [
      ['মোট নম্বর', num(res.obtained) + ' / ' + num(res.full)],
      ['শতকরা', res.percent == null ? '—' : num(res.percent) + '%'],
      ['গ্রেড', res.absent ? 'অনুপস্থিত' : res.grade || '—'],
      ['ফলাফল', res.absent ? 'অনুপস্থিত' : res.failed ? 'অকৃতকার্য' : 'উত্তীর্ণ'],
      ['মেধাক্রম', res.absent ? 'অনুপস্থিত' : res.failed ? '—' : position(res.position)],
    ].forEach(function (row, k) {
      var d = el('div', 'rs-sum-item' + (k === 3 && !res.absent ? (res.failed ? ' is-fail' : ' is-pass') : ''));
      d.appendChild(el('span', null, row[0]));
      d.appendChild(el('strong', null, row[1]));
      sum.appendChild(d);
    });
    art.appendChild(sum);

    var sign = el('div', 'rs-sign');
    ['শ্রেণি শিক্ষক', 'প্রিন্সিপাল'].forEach(function (who) {
      sign.appendChild(el('span', null, who));
    });
    art.appendChild(sign);
    art.appendChild(el('p', 'rs-note', 'এটি ওয়েবসাইট (alhikmahinstitute.online) থেকে নেওয়া অনলাইন কপি — স্বাক্ষরসহ মূল কপি প্রতিষ্ঠান থেকে সংগ্রহ করুন।'));
    return art;
  }
})();
