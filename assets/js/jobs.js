/* শিক্ষক নিয়োগ আবেদন (Owner-এর অনুরোধ ২০২৬-১২-০৭) — CV-র মতো ফর্ম; জমা দিলে app-এর server-এ যায় (POST /api/public/job-application),
   প্রিন্সিপাল app-এর "শিক্ষক নিয়োগ আবেদন" পাতায় দেখেন। পাতা খুললে server-এ কিছু যায় না — শুধু জমা দিলে।
   লম্বা ফর্ম, তাই লেখা ফোনেই খসড়া হিসেবে থাকে (localStorage, ছবি ছাড়া) — নেট কাটলে বা পাতা বন্ধ হলেও হারায় না; জমা হলে মুছে যায়।
   ছবি ব্রাউজারেই ছোট করা হয় (লম্বা দিক ৪৮০px, JPEG)। লুকানো ঘর আর পাতা খোলার সময় (openedAt) যন্ত্রের জমা আটকাতে।
   পুরনো ফোনের কথা মাথায় রেখে সাধারণ JavaScript। */
(function () {
  'use strict';
  var form = document.getElementById('job-form');
  if (!form || !window.fetch) return;
  var api = form.getAttribute('data-api');
  var openedAt = Date.now();
  var btn = document.getElementById('jb-submit');
  var errBox = document.getElementById('jb-error');
  var DRAFT_KEY = 'alhikmah.jobDraft';
  var OFFLINE = 'জমা দেওয়া যায়নি — ইন্টারনেট চালু আছে কিনা দেখে আবার চেষ্টা করুন (আপনার লেখা হারায়নি), বা সরাসরি ০১৭১৩-৯৬০৯০৯ নম্বরে কল করুন।';
  var LEVELS = [
    ['', '— বাছাই করুন —'],
    ['excellent', 'খুব ভালো'],
    ['good', 'ভালো'],
    ['fair', 'মোটামুটি'],
    ['weak', 'দুর্বল'],
  ];
  var ROWS = { education: 2, experience: 1, references: 2 };
  var photo = null;

  var $ = function (id) {
    return document.getElementById(id);
  };
  var val = function (id) {
    var el = $(id);
    return el ? el.value.trim() : '';
  };
  var toBn = function (s) {
    return String(s).replace(/\d/g, function (d) {
      return '০১২৩৪৫৬৭৮৯'.charAt(+d);
    });
  };
  var each = function (list, fn) {
    for (var i = 0; i < list.length; i++) fn(list[i], i);
  };
  var showError = function (text) {
    errBox.textContent = text;
    errBox.hidden = !text;
    if (text && errBox.scrollIntoView) errBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // দক্ষতার মাপকাঠি
  each(form.querySelectorAll('.jf-level'), function (sel) {
    each(LEVELS, function (l) {
      var o = document.createElement('option');
      o.value = l[0];
      o.textContent = l[1];
      sel.appendChild(o);
    });
  });

  // সারি (শিক্ষা, অভিজ্ঞতা, রেফারেন্স) — <template> নকল
  function addRow(kind, values) {
    var tpl = $('tpl-' + kind);
    var box = $('jb-' + kind);
    if (!tpl || !box || !tpl.content) return;
    var row = tpl.content.firstElementChild.cloneNode(true);
    if (values) {
      each(row.querySelectorAll('[data-k]'), function (el) {
        var v = values[el.getAttribute('data-k')];
        if (el.type === 'checkbox') el.checked = !!v;
        else if (v) el.value = v;
      });
    }
    box.appendChild(row);
    syncCurrent(row);
  }
  function rowsOf(kind) {
    var out = [];
    each($('jb-' + kind).children, function (row) {
      var r = {};
      var filled = false;
      each(row.querySelectorAll('[data-k]'), function (el) {
        var k = el.getAttribute('data-k');
        if (el.type === 'checkbox') {
          r[k] = el.checked;
        } else {
          r[k] = el.value.trim() || null;
          if (r[k]) filled = true;
        }
      });
      if (filled) out.push(r);
    });
    return out;
  }
  function syncCurrent(row) {
    var cur = row.querySelector('[data-k="current"]');
    var to = row.querySelector('[data-k="to"]');
    if (cur && to) to.disabled = cur.checked;
  }
  form.addEventListener('click', function (e) {
    var t = e.target;
    if (t.getAttribute && t.getAttribute('data-add')) {
      addRow(t.getAttribute('data-add'));
      saveDraft();
    } else if (t.className === 'jf-remove') {
      var row = t.parentNode;
      var box = row.parentNode;
      if (box.children.length > 1) box.removeChild(row);
      else
        each(row.querySelectorAll('[data-k]'), function (el) {
          if (el.type === 'checkbox') el.checked = false;
          else el.value = '';
        });
      saveDraft();
    }
  });
  form.addEventListener('change', function (e) {
    if (e.target.getAttribute && e.target.getAttribute('data-k') === 'current') syncCurrent(e.target.parentNode.parentNode);
  });

  // স্থায়ী ঠিকানা = বর্তমান
  var same = $('jb-same');
  function syncSame() {
    if (same.checked) $('jb-permanent').value = $('jb-present').value;
    $('jb-permanent').disabled = same.checked;
  }
  same.addEventListener('change', syncSame);
  $('jb-present').addEventListener('input', function () {
    if (same.checked) syncSame();
  });

  // ছবি — ব্রাউজারেই ছোট করা
  $('jb-photo').addEventListener('change', function () {
    var file = this.files && this.files[0];
    var note = $('jb-photo-note');
    photo = null;
    $('jb-photo-preview').hidden = true;
    $('jb-photo-empty').hidden = false;
    if (!file) return;
    if (!/^image\//.test(file.type)) {
      note.textContent = 'শুধু ছবি (JPG/PNG) দিন।';
      return;
    }
    note.textContent = 'ছবি তৈরি হচ্ছে…';
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 480;
        var scale = Math.min(1, max / Math.max(img.width, img.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        var q = 0.85;
        var data = canvas.toDataURL('image/jpeg', q);
        while (data.length > 500000 && q > 0.4) {
          q -= 0.15;
          data = canvas.toDataURL('image/jpeg', q);
        }
        photo = data;
        $('jb-photo-preview').src = data;
        $('jb-photo-preview').hidden = false;
        $('jb-photo-empty').hidden = true;
        note.textContent = 'ছবি নেওয়া হয়েছে। বদলাতে আবার বাছাই করুন।';
      };
      img.onerror = function () {
        note.textContent = 'এই ছবি খোলা যায়নি — অন্য একটা ছবি দিন।';
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  // ফর্মের সব লেখা একসাথে
  var FIELDS = {
    otherSubject: 'jb-other-subject',
    jobType: 'jb-job-type',
    residential: 'jb-residential',
    expectedSalary: 'jb-salary',
    joinDate: 'jb-join-date',
    fullName: 'jb-name',
    gender: 'jb-gender',
    fatherName: 'jb-father',
    motherName: 'jb-mother',
    dob: 'jb-dob',
    marital: 'jb-marital',
    nid: 'jb-nid',
    phone: 'jb-phone',
    whatsapp: 'jb-whatsapp',
    email: 'jb-email',
    presentAddress: 'jb-present',
    permanentAddress: 'jb-permanent',
    hafiz: 'jb-hafiz',
    tajweed: 'jb-tajweed',
    arabic: 'jb-arabic',
    english: 'jb-english',
    computer: 'jb-computer',
    training: 'jb-training',
    about: 'jb-about',
  };
  function checked(id) {
    var out = [];
    each($(id).querySelectorAll('input:checked'), function (el) {
      out.push(el.value);
    });
    return out;
  }
  function collect() {
    var body = {};
    for (var k in FIELDS) if (FIELDS.hasOwnProperty(k)) body[k] = val(FIELDS[k]) || null;
    if (same.checked) body.permanentAddress = body.presentAddress;
    body.subjects = checked('jb-subjects');
    body.classes = checked('jb-classes');
    body.education = rowsOf('education');
    body.experience = rowsOf('experience');
    body.references = rowsOf('references');
    body.declaration = $('jb-declare').checked;
    return body;
  }

  // খসড়া — ফোনেই (ছবি ছাড়া)
  var draftTimer = null;
  var submitted = false; // জমা হয়ে গেলে আর খসড়া নয় (অপেক্ষমাণ খসড়া জমার পরে আবার লিখে ফেলত)
  function saveDraft() {
    clearTimeout(draftTimer);
    if (submitted) return;
    draftTimer = setTimeout(function () {
      try {
        var d = collect();
        d.same = same.checked;
        localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
      } catch (e) {
        /* storage বন্ধ থাকলেও ফর্ম চলে */
      }
    }, 600);
  }
  function loadDraft() {
    var d = null;
    try {
      d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    } catch (e) {
      d = null;
    }
    for (var kind in ROWS) {
      if (!ROWS.hasOwnProperty(kind)) continue;
      var saved = (d && d[kind]) || [];
      var n = Math.max(ROWS[kind], saved.length);
      for (var i = 0; i < n; i++) addRow(kind, saved[i]);
    }
    if (!d) return;
    for (var k in FIELDS) if (FIELDS.hasOwnProperty(k) && d[k]) $(FIELDS[k]).value = d[k];
    each($('jb-subjects').querySelectorAll('input'), function (el) {
      el.checked = (d.subjects || []).indexOf(el.value) >= 0;
    });
    each($('jb-classes').querySelectorAll('input'), function (el) {
      el.checked = (d.classes || []).indexOf(el.value) >= 0;
    });
    same.checked = !!d.same;
    syncSame();
  }
  loadDraft();
  form.addEventListener('input', saveDraft);
  form.addEventListener('change', saveDraft);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showError('');
    var body = collect();
    if (!body.subjects.length && !body.otherSubject) return showError('কোন বিষয়/বিভাগ পড়াতে চান — অন্তত একটা বাছাই করুন।');
    if (!body.fullName || body.fullName.length < 2) return showError('আপনার পূর্ণ নাম লিখুন।');
    if (!body.gender) return showError('পুরুষ / মহিলা বাছাই করুন।');
    if ((body.phone || '').replace(/[^0-9০-৯]/g, '').length < 10) return showError('মোবাইল নম্বর লিখুন — যেমন ০১৭১২৩৪৫৬৭৮।');
    var hasExam = false;
    each(body.education, function (r) {
      if (r.exam) hasExam = true;
    });
    if (!hasExam) return showError('শিক্ষাগত যোগ্যতায় অন্তত একটা পরীক্ষা/ডিগ্রি লিখুন।');
    if (!body.declaration) return showError('শেষের ঘোষণায় টিক দিন।');
    body.photo = photo;
    body.website = val('jb-website');
    body.openedAt = openedAt;

    btn.disabled = true;
    var old = btn.firstChild.textContent;
    btn.firstChild.textContent = 'পাঠানো হচ্ছে… ';
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (ctrl) ctrl.abort();
    }, 60000);
    fetch(api, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl ? ctrl.signal : undefined,
    })
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        clearTimeout(timer);
        if (!data || !data.ok) return showError((data && data.error && data.error.message) || OFFLINE);
        submitted = true;
        clearTimeout(draftTimer);
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch (err) {
          /* কিছু করার নেই */
        }
        if (data.applicationNo) {
          $('job-no').textContent = toBn(data.applicationNo);
          $('job-no-line').hidden = false;
        }
        form.hidden = true;
        var done = $('job-done');
        done.hidden = false;
        if (done.scrollIntoView) done.scrollIntoView({ behavior: 'smooth', block: 'center' });
      })
      .catch(function () {
        clearTimeout(timer);
        showError(OFFLINE);
      })
      .then(function () {
        btn.disabled = false;
        btn.firstChild.textContent = old;
      });
  });
})();
