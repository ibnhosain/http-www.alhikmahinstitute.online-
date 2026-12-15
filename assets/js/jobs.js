/* শিক্ষক নিয়োগ আবেদন (Owner-এর অনুরোধ ২০২৬-১২-০৭) — CV-র মতো ফর্ম; জমা দিলে app-এর server-এ যায় (POST /api/public/job-application),
   প্রিন্সিপাল app-এর "শিক্ষক নিয়োগ আবেদন" পাতায় দেখেন। পাতা খুললে server-এ কিছু যায় না — শুধু জমা দিলে।
   লম্বা ফর্ম, তাই লেখা ফোনেই খসড়া হিসেবে থাকে (localStorage, ছবি ছাড়া) — নেট কাটলে বা পাতা বন্ধ হলেও হারায় না; জমা হলে মুছে যায়।
   ছবি ব্রাউজারেই ছোট করা হয় (লম্বা দিক ৪৮০px, JPEG)। লুকানো ঘর আর পাতা খোলার সময় (openedAt) যন্ত্রের জমা আটকাতে।
   ২০২৬-১২-১০ থেকে (migration 0099, Owner-এর অনুরোধ) আবেদন শুধু চালু নিয়োগ বিজ্ঞপ্তির বিষয়ে: পাতা খুললে app-এর server থেকে বিজ্ঞপ্তি আসে
   (GET /api/public/job-circulars — server-এর memory থেকে, ডেটাবেস জাগে না), উপরে বিজ্ঞপ্তি দেখায়, ফর্মের বিষয়ের ঘর ঐ বিজ্ঞপ্তির পদ থেকেই;
   চালু বিজ্ঞপ্তি না থাকলে ফর্মই দেখায় না। server-ও যাচাই করে।
   ২০২৬-১২-১৪ (Owner): বিজ্ঞপ্তির কোনো পদে নিয়োগ হয়ে গেলে (`closed`) সেটা দেখায় কিন্তু বাছা যায় না — চাপ দিলে popup; বেতন নির্ধারিত (`salary`) পদে
   বেতনের ঘর আটকানো — বদলাতে গেলে popup: রাজি থাকলে চালিয়ে যান, নইলে ক্যান্সেল (ফর্ম সরে যায়, লেখা ফোনে থাকে)। দুটোই app-এর বিজ্ঞপ্তি থেকে।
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
  var ROWS = { takhassus: 1, education: 1, experience: 1, references: 2 };
  // কওমি মাদরাসার ফলাফল — [জমা হওয়া লেখা, দেখানো লেখা]
  var RESULTS = [
    ['', '— বাছাই করুন —'],
    ['মুমতায', 'মুমতায (স্টার)'],
    ['জায়্যিদ জিদ্দান', 'জায়্যিদ জিদ্দান (১ম বিভাগ)'],
    ['জায়্যিদ', 'জায়্যিদ (২য় বিভাগ)'],
    ['মাকবুল', 'মাকবুল (৩য় বিভাগ)'],
    ['ফল এখনো বের হয়নি', 'ফল এখনো বের হয়নি'],
    ['পরীক্ষা দেওয়া হয়নি', 'পরীক্ষা দেওয়া হয়নি'],
  ];
  var photo = null;
  var circulars = []; // চালু বিজ্ঞপ্তি (server থেকে)
  var chosen = null; // যে বিজ্ঞপ্তিতে আবেদন
  // শুধু কুরআন/কিতাবের পদ হলে "কোন শ্রেণিতে" ঘর লাগে না
  var NO_CLASS = ['নূরানী', 'নাযেরা', 'হিফজ', 'কিতাব বিভাগ', 'হোস্টেল তত্ত্বাবধান', 'অফিস সহকারী'];
  var MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  var DAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];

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
  var el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  };
  // '2026-12-24' → "২৪ ডিসেম্বর ২০২৬, বৃহস্পতিবার" (দিনটা তারিখ থেকেই — ফোনের ঘড়ি নয়)
  var dateText = function (iso) {
    var p = iso.split('-');
    var day = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay();
    return toBn(+p[2]) + ' ' + MONTHS[+p[1] - 1] + ' ' + toBn(p[0]) + ', ' + DAYS[day];
  };
  var daysBetween = function (from, to) {
    var a = from.split('-');
    var b = to.split('-');
    return Math.round((Date.UTC(+b[0], +b[1] - 1, +b[2]) - Date.UTC(+a[0], +a[1] - 1, +a[2])) / 86400000);
  };
  var postLabel = function (p) {
    return p.subject + (p.post ? ' — ' + p.post : '') + (p.seats ? ' (' + toBn(p.seats) + ' জন)' : '');
  };
  // 10000 → "১০,০০০ টাকা"
  var taka = function (n) {
    return toBn(String(n).replace(/(\d)(?=(\d\d)+\d$)/g, '$1,')) + ' টাকা';
  };
  var openPosts = function (c) {
    return c.posts.filter(function (p) {
      return !p.closed;
    });
  };

  // ---------- ছোট বার্তা (popup) — people.js/notices.js-এর একই .pmodal, <dialog> নয় ----------
  // actions: [{ text, cls, href | run }] — প্রতিটায় চাপ দিলে বন্ধ হয়
  var FACEBOOK = 'https://www.facebook.com/profile.php?id=61571009259680';
  function popup(icon, title, paras, actions) {
    var back = document.activeElement;
    var root = document.createElement('div');
    root.className = 'pmodal jmodal';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'jmodal-title');
    var card = root.appendChild(el('div', 'pmodal-card'));
    var x = card.appendChild(el('button', 'pmodal-close'));
    x.innerHTML = '<svg class="icon" aria-hidden="true"><use href="assets/img/icons.svg#i-close" /></svg>';
    x.type = 'button';
    x.setAttribute('aria-label', 'বন্ধ করুন');
    var mark = card.appendChild(el('div', 'jmodal-icon', icon));
    mark.setAttribute('aria-hidden', 'true');
    var body = card.appendChild(el('div', 'pmodal-body'));
    body.appendChild(el('h3', '', title)).id = 'jmodal-title';
    each(paras, function (t) {
      body.appendChild(el('p', t.cls || '', t.text || t));
    });
    var bar = card.appendChild(el('div', 'pmodal-actions'));
    function close() {
      document.removeEventListener('keydown', onKey, true);
      document.documentElement.classList.remove('pmodal-open');
      if (root.parentNode) root.parentNode.removeChild(root);
      if (back && back.focus) back.focus({ preventScroll: true });
    }
    function onKey(e) {
      if (e.key === 'Escape' || e.key === 'Esc') return close();
      if (e.key !== 'Tab') return;
      // ট্যাব popup-এর বোতামগুলোর ভেতরেই ঘোরে
      var f = card.querySelectorAll('button, a[href]');
      var last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === f[0]) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        f[0].focus();
      }
    }
    var first = null;
    each(actions, function (a) {
      var b = bar.appendChild(el(a.href ? 'a' : 'button', 'btn ' + a.cls, a.text));
      if (a.href) {
        b.href = a.href;
        b.target = '_blank';
        b.rel = 'noopener';
      } else b.type = 'button';
      b.addEventListener('click', function () {
        close();
        if (a.run) a.run();
      });
      first = first || b;
    });
    x.addEventListener('click', close);
    root.addEventListener('click', function (e) {
      if (e.target === root) close();
    });
    document.body.appendChild(root);
    document.documentElement.classList.add('pmodal-open');
    document.addEventListener('keydown', onKey, true);
    if (first) first.focus({ preventScroll: true });
  }

  function closedPopup(p) {
    popup(
      '✓',
      'এই পদে নিয়োগ সম্পন্ন হয়েছে',
      [
        'আলহামদুলিল্লাহ, “' + p.subject + (p.post ? ' — ' + p.post : '') + '” পদে আমাদের নিয়োগ হয়ে গেছে। তাই এই পদে আবেদন আপাতত বন্ধ আছে।',
        'সামনে আবার নিয়োগ চালু হলে আমাদের Facebook পেজ ও এই ওয়েবসাইটে জানতে পারবেন, ইনশাআল্লাহ। নিয়মিত ফলো করে রাখুন।',
        { cls: 'jmodal-thanks', text: 'আমাদের সাথে কাজ করার আগ্রহের জন্য জাযাকাল্লাহু খাইরান।' },
      ],
      [
        { text: 'Facebook পেজ ফলো করুন', cls: 'btn-facebook', href: FACEBOOK },
        { text: 'ঠিক আছে', cls: 'btn-outline' },
      ],
    );
  }
  var showError = function (text) {
    errBox.textContent = text;
    errBox.hidden = !text;
    if (text && errBox.scrollIntoView) errBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // দক্ষতার মাপকাঠি, কওমি ফলাফল
  function fillOptions(list, options) {
    each(list, function (sel) {
      each(options, function (l) {
        var o = document.createElement('option');
        o.value = l[0];
        o.textContent = l[1];
        sel.appendChild(o);
      });
    });
  }
  fillOptions(form.querySelectorAll('.jf-level'), LEVELS);
  fillOptions(form.querySelectorAll('.jf-result'), RESULTS);

  // ---------- শিক্ষাগত যোগ্যতা (Owner ২০২৬-১২-১৪) — যা বাছা হয় শুধু তার ঘর খোলে; বন্ধ ঘরের লেখা জমায় যায় না ----------
  var edu = $('jb-edu');
  function show(id, on) {
    $(id).hidden = !on;
  }
  function syncEdu() {
    var hz = val('jb-hafiz');
    show('jb-hifz-paras-f', hz === 'partial');
    show('jb-hifz-year-f', hz === 'yes');
    show('jb-hifz-result-f', hz === 'yes');
    show('jb-hifz-madrasa-f', hz === 'yes' || hz === 'partial');
    // কিতাব: দাওরা শেষ হলে আগে উলয়ায় অংশ নিয়েছেন কিনা — হ্যাঁ হলে উলয়ার রেজাল্ট, না হলে মাদরাসার বার্ষিক পরীক্ষার
    var jamat = val('jb-jamat');
    var on = !!jamat && jamat !== 'none';
    var dawra = jamat.indexOf('দাওরায়ে হাদীস') === 0;
    var ulya = val('jb-ulya');
    show('jb-jamat-other-f', jamat === 'other');
    show('jb-kitab-madrasa-f', on);
    show('jb-kitab-year-f', on);
    show('jb-ulya-f', dawra);
    show('jb-kitab-result-f', on && (!dawra || !!ulya));
    show('jb-kitab-board-f', on && !dawra);
    var label = 'বার্ষিক পরীক্ষার রেজাল্ট';
    if (dawra) label = ulya === 'yes' ? 'আল-হাইআতুল উলয়ার রেজাল্ট' : 'মাদরাসার বার্ষিক পরীক্ষার রেজাল্ট';
    $('jb-kitab-result-label').textContent = label;
    show('jb-takhassus-box', val('jb-takhassus-done') === 'yes');
    var g = $('jb-general');
    show('jb-general-box', !!(g.value && g.options[g.selectedIndex].getAttribute('data-rows')));
  }
  edu.addEventListener('change', function (e) {
    syncEdu();
    if (e.target.getAttribute('data-k') === 'subject') syncOther(e.target.parentNode.parentNode);
  });
  // তাখাসসুসের "অন্য বিষয়" বাছলে নাম লেখার ঘর
  function syncOther(row) {
    var other = row.querySelector('[data-k="other"]');
    if (other) other.parentNode.hidden = row.querySelector('[data-k="subject"]').value !== 'other';
  }
  // শিক্ষার অংশের এখন বন্ধ থাকা ঘর কিনা
  function closedField(node) {
    if (!edu.contains(node)) return false;
    for (; node !== edu; node = node.parentNode) if (node.hidden) return true;
    return false;
  }

  // সারি (শিক্ষা, অভিজ্ঞতা, সুপারিশ) — <template> নকল
  function addRow(kind, values) {
    var tpl = $('tpl-' + kind);
    var box = $('jb-' + kind);
    if (!tpl || !box || !tpl.content) return;
    var row = tpl.content.firstElementChild.cloneNode(true);
    fillOptions(row.querySelectorAll('.jf-result'), RESULTS);
    if (values) {
      each(row.querySelectorAll('[data-k]'), function (el) {
        var v = values[el.getAttribute('data-k')];
        if (el.type === 'checkbox') el.checked = !!v;
        else if (v) el.value = v;
      });
    }
    box.appendChild(row);
    syncCurrent(row);
    syncOther(row);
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
      else {
        each(row.querySelectorAll('[data-k]'), function (el) {
          if (el.type === 'checkbox') el.checked = false;
          else el.value = '';
        });
        syncOther(row);
      }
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

  // ---------- তিলাওয়াতের ভিডিও ও আরবি হাতের লেখা (Owner ২০২৬-১২-১২) ----------
  // বিজ্ঞপ্তির যে পদে লাগে (needsVideo / needsHandwriting) সেটা বাছলে তবেই দেখায়, তখন না দিলে জমা হয় না (server-ও দেখে)।
  // ভিডিও বড়, তাই server দিয়ে নয়: server থেকে একটা সই (video-ticket) নিয়ে ব্রাউজার সরাসরি Cloudinary-তে পাঠায়, বাছাই করার সাথে সাথেই —
  // জমার সময় শুধু নামটা যায়। হাতের লেখার ছবি ফোনেই ছোট করে (লম্বা দিক ১৬০০px) জমার সাথে যায়।
  var MAX_VIDEO = 100 * 1024 * 1024; // ফ্রি Cloudinary-র সীমা
  var needs = { video: false, handwriting: false, certificate: false };
  var video = null; // { publicId } — Cloudinary-তে পৌঁছে গেছে
  var videoXhr = null; // এখন যাচ্ছে
  var videoNote = $('jb-video-note');

  function note(box, text, kind) {
    box.textContent = text || '';
    box.className = 'jf-small jf-sample-note' + (kind ? ' is-' + kind : '');
  }

  function syncSamples() {
    var picked = checked('jb-subjects');
    needs = { video: false, handwriting: false, certificate: false };
    if (chosen)
      each(chosen.posts, function (p) {
        if (picked.indexOf(p.subject) < 0) return;
        if (p.needsVideo) needs.video = true;
        if (p.needsHandwriting) needs.handwriting = true;
        if (p.needsCertificate) needs.certificate = true;
      });
    $('jb-video-part').hidden = !needs.video;
    $('jb-hand-part').hidden = !needs.handwriting;
    $('jb-samples').hidden = !needs.video && !needs.handwriting;
    // সনদের ছবি সবসময় দেওয়া যায়; app থেকে বাধ্যতামূলক করলে এখানেও তাই লেখা থাকে
    $('jb-cert-opt').textContent = needs.certificate ? '*' : '(ঐচ্ছিক)';
    $('jb-cert-hint').textContent = needs.certificate
      ? 'এই পদে সনদ বা মার্কশিটের ছবি লাগবে — সর্বশেষ সনদটা আগে, সর্বোচ্চ ৪টা। লেখা যেন স্পষ্ট পড়া যায়।'
      : 'সনদ, মার্কশিট বা প্রশংসাপত্র হাতের কাছে থাকলে ছবি তুলে দিন — সর্বোচ্চ ৪টা। না থাকলে পরে দেখালেও চলবে।';
    syncSalary(picked);
  }

  // ---------- নির্ধারিত বেতন ----------
  var salaryBox = $('jb-salary');
  var fixed = []; // বাছাই করা যে পদগুলোর বেতন নির্ধারিত
  var ownSalary = ''; // আটকানোর আগে নিজে যা লিখেছিলেন — নির্ধারিত বেতনের পদ তুলে দিলে ফিরে আসে
  function syncSalary(picked) {
    var was = fixed.length > 0;
    fixed = !chosen
      ? []
      : chosen.posts.filter(function (p) {
          return p.salary && picked.indexOf(p.subject) >= 0;
        });
    var lock = fixed.length > 0;
    if (lock && !was) ownSalary = salaryBox.value;
    if (!lock && was) salaryBox.value = ownSalary;
    if (lock)
      salaryBox.value = fixed
        .map(function (p) {
          return (picked.length > 1 ? p.subject + ': ' : '') + taka(p.salary);
        })
        .join(' · ');
    salaryBox.readOnly = lock;
    $('jb-salary-field').classList.toggle('is-fixed', lock);
    $('jb-salary-label').textContent = lock ? 'মাসিক বেতন (নির্ধারিত)' : 'প্রত্যাশিত মাসিক বেতন';
    $('jb-salary-note').hidden = !lock;
  }
  function salaryPopup() {
    var names = fixed
      .map(function (p) {
        return '“' + p.subject + (p.post ? ' ' + p.post : '') + '” পদের মাসিক বেতন ' + taka(p.salary);
      })
      .join(', ');
    popup(
      '৳',
      'বেতন নিয়ে আমাদের আন্তরিক কথা',
      [
        names + ' নির্ধারিত আছে।',
        'আপাতত আমাদের সাধ্যের মধ্যে এর চাইতে বাড়িয়ে দিতে পারছি না। সামনে সুযোগ হলে বাড়ানো হবে, ইনশাআল্লাহ।',
        { cls: 'jmodal-ask', text: 'আপনি এই বেতনে রাজি থাকলে আবেদন চালিয়ে যান, না থাকলে ক্যান্সেল করুন।' },
      ],
      [
        { text: 'রাজি আছি — আবেদন চালিয়ে যান', cls: 'btn-green' },
        { text: 'ক্যান্সেল করুন', cls: 'btn-outline', run: cancelForm },
      ],
    );
  }
  salaryBox.addEventListener('click', function () {
    if (fixed.length) salaryPopup();
  });
  salaryBox.addEventListener('keydown', function (e) {
    var key = e.key || '';
    if (fixed.length && !e.ctrlKey && !e.metaKey && (key.length === 1 || key === 'Backspace' || key === 'Delete')) {
      e.preventDefault();
      salaryPopup();
    }
  });
  // বেতনে রাজি নন — কিছুই জমা হয় না; লেখা ফোনে থাকে, মত বদলালে এখান থেকেই আবার
  function cancelForm() {
    showError('');
    form.hidden = true;
    var box = $('job-cancelled');
    box.hidden = false;
    if (box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function reopenForm() {
    $('job-cancelled').hidden = true;
    if (!submitted) form.hidden = false;
  }
  $('job-reopen').addEventListener('click', function () {
    reopenForm();
    if (form.scrollIntoView) form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  $('jb-subjects').addEventListener('change', syncSamples);

  function setProgress(part) {
    $('jb-video-progress').hidden = part === null;
    $('jb-video-bar').style.width = Math.round((part || 0) * 100) + '%';
  }

  function uploadVideo(file, ticket) {
    var fd = new FormData();
    for (var k in ticket.fields) if (ticket.fields.hasOwnProperty(k)) fd.append(k, ticket.fields[k]);
    fd.append('file', file);
    var xhr = new XMLHttpRequest();
    videoXhr = xhr;
    xhr.open('POST', ticket.uploadUrl);
    xhr.upload.onprogress = function (e) {
      if (!e.lengthComputable) return;
      setProgress(e.loaded / e.total);
      note(videoNote, 'ভিডিও যাচ্ছে… ' + toBn(Math.floor((e.loaded / e.total) * 100)) + '% — শেষ না হওয়া পর্যন্ত পাতা বন্ধ করবেন না');
    };
    xhr.onload = function () {
      if (videoXhr !== xhr) return;
      videoXhr = null;
      var res = null;
      try {
        res = JSON.parse(xhr.responseText);
      } catch (e) {
        res = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && res && res.public_id === ticket.publicId) {
        video = { publicId: ticket.publicId };
        setProgress(1);
        note(videoNote, '✓ ভিডিও পৌঁছে গেছে। বদলাতে আবার বাছাই করুন।', 'ok');
      } else {
        setProgress(null);
        var why = res && res.error && res.error.message ? ' (' + res.error.message + ')' : '';
        note(videoNote, 'ভিডিও পাঠানো যায়নি' + why + ' — আবার বাছাই করুন, বা ভিডিওর লিংক দিন।', 'bad');
      }
    };
    xhr.onerror = function () {
      if (videoXhr !== xhr) return;
      videoXhr = null;
      setProgress(null);
      note(videoNote, 'নেট কেটে গেছে — ভিডিও আবার বাছাই করুন, বা ভিডিওর লিংক দিন।', 'bad');
    };
    xhr.send(fd);
  }

  $('jb-video').addEventListener('change', function () {
    var input = this;
    var file = input.files && input.files[0];
    if (videoXhr) videoXhr.abort();
    videoXhr = null;
    video = null;
    setProgress(null);
    note(videoNote, '');
    if (!file) return;
    if (file.type && !/^video\//.test(file.type)) return note(videoNote, 'শুধু ভিডিও ফাইল দিন।', 'bad');
    if (file.size > MAX_VIDEO) {
      input.value = '';
      return note(
        videoNote,
        'ভিডিওটা ' +
          toBn(Math.round(file.size / 1048576)) +
          ' MB — ১০০ MB-এর বেশি। ছোট ভিডিও দিন, বা ভিডিও YouTube/Google Drive-এ তুলে নিচে লিংক দিন।',
        'bad',
      );
    }
    setProgress(0);
    note(videoNote, 'ভিডিও পাঠানোর প্রস্তুতি…');
    fetch(api + '/video-ticket', { method: 'POST' })
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        if (!data || !data.ok) throw new Error((data && data.error && data.error.message) || '');
        uploadVideo(file, data);
      })
      .catch(function (e) {
        setProgress(null);
        note(videoNote, (e && e.message) || 'ভিডিও পাঠানো যায়নি — নেট দেখে আবার বাছাই করুন, বা ভিডিওর লিংক দিন।', 'bad');
      });
  });

  // ছবি ছোট করা — লম্বা দিক maxSide, data URL maxLength-এর মধ্যে (JPEG)
  function shrinkImage(file, maxSide, maxLength, done) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        var ctx = canvas.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        var q = 0.85;
        var data = canvas.toDataURL('image/jpeg', q);
        while (data.length > maxLength && q > 0.4) {
          q -= 0.15;
          data = canvas.toDataURL('image/jpeg', q);
        }
        done(data.length <= maxLength ? data : null);
      };
      img.onerror = function () {
        done(null);
      };
      img.src = reader.result;
    };
    reader.onerror = function () {
      done(null);
    };
    reader.readAsDataURL(file);
  }

  // কয়েকটা ছবি বাছাই, ছোট করা, দেখানো ও বাদ দেওয়া — আরবি হাতের লেখা ও সনদ দুটোতেই (id = 'jb-hand' | 'jb-cert')
  function imagePicker(id, max, alt) {
    var images = []; // ছোট করা ছবি (data URL)
    var noteBox = $(id + '-note');
    function render() {
      var list = $(id + '-list');
      list.innerHTML = '';
      each(images, function (data, i) {
        var item = list.appendChild(el('div', 'jf-hand-item'));
        var img = item.appendChild(el('img'));
        img.src = data;
        img.alt = alt + ' ' + toBn(i + 1);
        var rm = item.appendChild(el('button', '', '✕'));
        rm.type = 'button';
        rm.setAttribute('aria-label', 'এই ছবি বাদ দিন');
        rm.addEventListener('click', function () {
          images.splice(i, 1);
          render();
          note(noteBox, '');
        });
      });
    }
    $(id).addEventListener('change', function () {
      var input = this;
      var files = [];
      each(input.files || [], function (f) {
        files.push(f);
      });
      input.value = ''; // একই ছবি আবার বাছলেও যেন change আসে
      var room = max - images.length;
      var most = 'বড়জোর ' + toBn(max) + 'টা ছবি';
      if (!files.length) return;
      if (room <= 0) return note(noteBox, most + ' — আগে একটা বাদ দিন (✕)।', 'bad');
      var take = files.slice(0, room);
      var bad = 0;
      var left = take.length;
      note(noteBox, 'ছবি তৈরি হচ্ছে…');
      each(take, function (file) {
        var finish = function (data) {
          if (data) images.push(data);
          else bad++;
          if (--left) return;
          render();
          if (bad) note(noteBox, toBn(bad) + 'টা ছবি খোলা যায়নি — অন্য ছবি দিন।', 'bad');
          else if (files.length > take.length) note(noteBox, most + ' নেওয়া হলো।', 'bad');
          else note(noteBox, '✓ ' + toBn(images.length) + 'টা ছবি নেওয়া হয়েছে।', 'ok');
        };
        if (!/^image\//.test(file.type)) finish(null);
        else shrinkImage(file, 1600, 900000, finish);
      });
    });
    return images;
  }
  var hand = imagePicker('jb-hand', 3, 'হাতের লেখা');
  var certs = imagePicker('jb-cert', 4, 'সনদ');

  // ভিডিওর লিংক — "youtu.be/…" লিখলেও https:// বসে
  function videoLink() {
    var v = val('jb-video-link');
    if (!v) return null;
    if (/^http:\/\//i.test(v)) return 'https://' + v.slice(7);
    return /^https:\/\//i.test(v) ? v : 'https://' + v;
  }

  // ফর্মের সব লেখা একসাথে
  var FIELDS = {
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
    hifzParas: 'jb-hifz-paras',
    hifzYear: 'jb-hifz-year',
    hifzResult: 'jb-hifz-result',
    hifzMadrasa: 'jb-hifz-madrasa',
    jamat: 'jb-jamat',
    jamatOther: 'jb-jamat-other',
    kitabMadrasa: 'jb-kitab-madrasa',
    kitabYear: 'jb-kitab-year',
    ulya: 'jb-ulya',
    kitabResult: 'jb-kitab-result',
    kitabBoard: 'jb-kitab-board',
    takhassusDone: 'jb-takhassus-done',
    generalHighest: 'jb-general',
    awards: 'jb-awards',
    extraNote: 'jb-extra-note',
    tajweed: 'jb-tajweed',
    arabic: 'jb-arabic',
    english: 'jb-english',
    computer: 'jb-computer',
    training: 'jb-training',
    about: 'jb-about',
    murabbiName: 'jb-murabbi-name',
    murabbiPhone: 'jb-murabbi-phone',
    murabbiAddress: 'jb-murabbi-address',
    videoLink: 'jb-video-link',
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
    for (var k in FIELDS) if (FIELDS.hasOwnProperty(k)) body[k] = (!closedField($(FIELDS[k])) && val(FIELDS[k])) || null;
    if (same.checked) body.permanentAddress = body.presentAddress;
    body.salaryAgreed = fixed.length > 0; // নির্ধারিত বেতন দেখে জমা দিচ্ছেন — server-ও মেলায়
    body.circularId = chosen ? chosen.id : null;
    body.subjects = checked('jb-subjects');
    body.classes = checked('jb-classes');
    body.extras = checked('jb-extras');
    body.education = $('jb-general-box').hidden ? [] : rowsOf('education');
    body.takhassus = $('jb-takhassus-box').hidden ? [] : rowsOf('takhassus');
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
        if (fixed.length) d.expectedSalary = ownSalary || null;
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
    if (!d) return syncEdu();
    for (var k in FIELDS) if (FIELDS.hasOwnProperty(k) && d[k]) $(FIELDS[k]).value = d[k];
    // বিজ্ঞপ্তি ও বিষয় — খসড়ার বিজ্ঞপ্তি এখনো চালু থাকলে তবেই
    if (d.circularId && circulars.length > 1) {
      for (var c = 0; c < circulars.length; c++) if (circulars[c].id === d.circularId) chooseCircular(circulars[c]);
    }
    if (chosen && d.circularId === chosen.id && d.subjects && d.subjects.length) {
      each($('jb-subjects').querySelectorAll('input'), function (el) {
        el.checked = d.subjects.indexOf(el.value) >= 0;
      });
    }
    each($('jb-classes').querySelectorAll('input'), function (el) {
      el.checked = (d.classes || []).indexOf(el.value) >= 0;
    });
    each($('jb-extras').querySelectorAll('input'), function (el) {
      el.checked = (d.extras || []).indexOf(el.value) >= 0;
    });
    syncEdu();
    same.checked = !!d.same;
    syncSame();
    // খসড়ার বেতন এইমাত্র বসল — নির্ধারিত বেতনের পদ বাছা থাকলে আবার আটকাও
    if (fixed.length) ownSalary = d.expectedSalary || '';
    syncSamples();
  }
  // ---------- নিয়োগ বিজ্ঞপ্তি ----------
  function renderDetails(text) {
    var box = el('div', 'jc-details');
    var list = null;
    each(String(text || '').split(/\r?\n/), function (line) {
      var t = line.trim();
      if (!t) {
        list = null;
        return;
      }
      if (/^#\s*/.test(t)) {
        list = null;
        box.appendChild(el('h4', '', t.replace(/^#\s*/, '')));
      } else if (/^[-◆▪•*]\s*/.test(t)) {
        if (!list) list = box.appendChild(el('ul'));
        list.appendChild(el('li', '', t.replace(/^[-◆▪•*]\s*/, '')));
      } else {
        list = null;
        box.appendChild(el('p', '', t));
      }
    });
    return box;
  }

  function renderCircular(c, today) {
    var card = el('article', 'card jc-card');
    var head = card.appendChild(el('header', 'jc-head'));
    head.appendChild(el('h3', '', c.title));
    if (c.lastDate) {
      var left = daysBetween(today, c.lastDate);
      var dl = head.appendChild(el('span', 'jc-deadline', 'আবেদনের শেষ তারিখ: ' + dateText(c.lastDate) + ' '));
      dl.appendChild(el('small', '', left <= 0 ? '(আজই শেষ দিন)' : '(আর ' + toBn(left) + ' দিন)'));
    }
    // বিস্তারিতের প্রথম শিরোনামের আগের অংশ (ভূমিকা) পদের আগে, বাকিটা পরে — ছাপা বিজ্ঞপ্তির ক্রমে
    var lines = String(c.details || '').split(/\r?\n/);
    var cut = 0;
    while (cut < lines.length && !/^\s*#/.test(lines[cut])) cut++;
    if (cut) card.appendChild(renderDetails(lines.slice(0, cut).join('\n')));
    var posts = card.appendChild(el('div', 'jc-posts'));
    each(c.posts, function (p) {
      var box = posts.appendChild(el('div', 'jc-post' + (p.closed ? ' is-closed' : '')));
      var ph = box.appendChild(el('div', 'jc-post-head'));
      ph.appendChild(el('b', '', p.subject));
      if (p.post) ph.appendChild(el('span', '', p.post));
      if (p.closed) {
        box.appendChild(el('div', 'jc-seats jc-filled', '✓ নিয়োগ সম্পন্ন — আপাতত বন্ধ'));
        box.setAttribute('role', 'button');
        box.setAttribute('aria-label', postLabel(p) + ' — নিয়োগ সম্পন্ন, আপাতত বন্ধ');
        box.tabIndex = 0;
        box.addEventListener('click', function () {
          closedPopup(p);
        });
        box.addEventListener('keydown', function (e) {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          closedPopup(p);
        });
      } else {
        box.appendChild(el('div', 'jc-seats', p.seats ? 'পদ সংখ্যা: ' + toBn(p.seats) + ' জন' : 'পদ সংখ্যা: —'));
        if (p.salary) box.appendChild(el('div', 'jc-salary', 'মাসিক বেতন: ' + taka(p.salary)));
      }
      var ul = box.appendChild(el('ul'));
      each(String(p.note || '').split(/\n/), function (line) {
        if (line.trim()) ul.appendChild(el('li', '', line.trim()));
      });
    });
    if (cut < lines.length) card.appendChild(renderDetails(lines.slice(cut).join('\n')));
    var actions = card.appendChild(el('div', 'jc-actions'));
    var open = openPosts(c);
    // কিছু পদ বন্ধ থাকলে বোতামেই লেখা থাকে কোন পদে আবেদন চলছে; সব বন্ধ হলে বোতাম নেই
    if (open.length) {
      var names = open
        .map(function (p) {
          return p.subject;
        })
        .join(', ');
      var go = actions.appendChild(
        el('a', 'btn btn-gold', open.length < c.posts.length ? names + ' পদে অনলাইনে আবেদন করুন' : 'এই বিজ্ঞপ্তিতে অনলাইনে আবেদন করুন'),
      );
      go.href = '#apply';
      go.addEventListener('click', function () {
        reopenForm();
        chooseCircular(c);
      });
    }
    if (c.attachment && /^https:\/\//.test(c.attachment)) {
      var pdf = actions.appendChild(el('a', 'btn btn-outline', 'ছাপা বিজ্ঞপ্তি দেখুন / নামান'));
      pdf.href = c.attachment;
      pdf.target = '_blank';
      pdf.rel = 'noopener';
      // ছাপা কাগজ আগের — পরে পদ বন্ধ বা বেতন নির্ধারিত হলে সেটা ওখানে থাকে না
      var changed =
        open.length < c.posts.length ||
        open.some(function (p) {
          return p.salary;
        });
      if (changed)
        card.appendChild(
          el('p', 'jc-pdf-note', 'ছাপা বিজ্ঞপ্তিটি আগের — কোন পদ চালু আছে আর বেতন কত, তাতে এই পাতার লেখাই চূড়ান্ত।'),
        );
    }
    return card;
  }

  // ফর্মে কোন বিজ্ঞপ্তি — বিষয়ের ঘর ঐ বিজ্ঞপ্তির পদ থেকে
  function chooseCircular(c) {
    if (chosen && chosen.id === c.id) return;
    chosen = c;
    each($('jb-circular').querySelectorAll('input'), function (r) {
      r.checked = r.value === c.id;
    });
    var one = $('jb-circular-one');
    one.textContent = 'নিয়োগ বিজ্ঞপ্তি: ' + c.title;
    one.hidden = circulars.length > 1;
    var box = $('jb-subjects');
    box.innerHTML = '';
    var needClass = false;
    each(c.posts, function (p) {
      if (p.closed) {
        // বাছা যায় না — চাপ দিলে কেন, আর সামনে কোথায় জানা যাবে
        var shut = box.appendChild(el('button', 'jf-check is-closed', p.subject + (p.post ? ' — ' + p.post : '')));
        shut.type = 'button';
        shut.appendChild(el('small', '', 'নিয়োগ সম্পন্ন'));
        shut.addEventListener('click', function () {
          closedPopup(p);
        });
        return;
      }
      var label = box.appendChild(el('label', 'jf-check'));
      var input = el('input');
      input.type = 'checkbox';
      input.value = p.subject;
      input.checked = c.posts.length === 1; // একটাই পদ হলে আগেই বাছাই
      label.appendChild(input);
      label.appendChild(document.createTextNode(postLabel(p)));
      if (NO_CLASS.indexOf(p.subject) < 0) needClass = true;
    });
    $('jb-classes-field').hidden = !needClass;
    if (!needClass)
      each($('jb-classes').querySelectorAll('input'), function (i) {
        i.checked = false;
      });
    syncSamples();
  }

  function setupCirculars(list) {
    circulars = list;
    var field = $('jb-circular-field');
    var box = $('jb-circular');
    box.innerHTML = '';
    field.hidden = list.length < 2;
    each(list, function (c) {
      var label = box.appendChild(el('label', 'jf-check'));
      var r = el('input');
      r.type = 'radio';
      r.name = 'jb-circular';
      r.value = c.id;
      r.addEventListener('change', function () {
        chooseCircular(c);
        saveDraft();
      });
      label.appendChild(r);
      label.appendChild(document.createTextNode(c.title));
    });
    chooseCircular(list[0]);
  }

  var listBox = $('job-circulars');
  var started = false;
  function loadCirculars() {
    $('job-load-error').hidden = true;
    var loading = $('jc-loading');
    if (loading) loading.hidden = false;
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (ctrl) ctrl.abort();
    }, 30000);
    fetch(listBox.getAttribute('data-api'), { signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        clearTimeout(timer);
        if (!data || !data.ok) throw new Error('bad');
        listBox.innerHTML = '';
        var list = data.circulars || [];
        if (!list.length) {
          $('job-closed').hidden = false;
          $('apply').hidden = true;
          return;
        }
        each(list, function (c) {
          listBox.appendChild(renderCircular(c, data.today));
        });
        // সব পদে নিয়োগ হয়ে গেছে এমন বিজ্ঞপ্তি দেখায়, কিন্তু ফর্মে নয়
        var usable = list.filter(function (c) {
          return openPosts(c).length > 0;
        });
        $('apply').hidden = !usable.length;
        if (!usable.length) return;
        setupCirculars(usable);
        if (!started) {
          started = true;
          loadDraft();
          form.addEventListener('input', saveDraft);
          form.addEventListener('change', saveDraft);
        }
      })
      .catch(function () {
        clearTimeout(timer);
        if (loading) loading.hidden = true;
        $('job-load-error').hidden = false;
      });
  }
  $('jc-retry').addEventListener('click', loadCirculars);
  loadCirculars();

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showError('');
    var body = collect();
    if (!body.circularId) return showError('কোন নিয়োগ বিজ্ঞপ্তিতে আবেদন করছেন — বাছাই করুন।');
    if (!body.subjects.length) return showError('কোন বিষয়/বিভাগে আবেদন করছেন — অন্তত একটা বাছাই করুন।');
    if (!body.fullName || body.fullName.length < 2) return showError('আপনার পূর্ণ নাম লিখুন।');
    if (!body.gender) return showError('পুরুষ / মহিলা বাছাই করুন।');
    if ((body.phone || '').replace(/[^0-9০-৯]/g, '').length < 10) return showError('মোবাইল নম্বর লিখুন — যেমন ০১৭১২৩৪৫৬৭৮।');
    var chose = function (v) {
      return !!v && v !== 'none' && v !== 'no';
    };
    if (!chose(body.hafiz) && !chose(body.jamat) && !chose(body.generalHighest))
      return showError('শিক্ষাগত যোগ্যতায় হিফজ, কিতাব বিভাগ বা জেনারেল — অন্তত একটা বাছাই করে পূরণ করুন।');
    if (body.jamat === 'other' && !body.jamatOther) return showError('কিতাব বিভাগে কোন জামাত পর্যন্ত পড়েছেন — জামাতের নাম লিখুন।');
    if (!$('jb-ulya-f').hidden && !body.ulya) return showError('দাওরায়ে হাদীসে আল-হাইআতুল উলয়ার পরীক্ষায় অংশ নিয়েছেন কিনা বাছাই করুন।');
    var hasTakhassus = false;
    each(body.takhassus, function (r) {
      if (r.subject && (r.subject !== 'other' || r.other)) hasTakhassus = true;
    });
    if (body.takhassusDone === 'yes' && !hasTakhassus) return showError('তাখাসসুসের বিষয় বাছাই করুন।');
    // তিলাওয়াতের ভিডিও ও আরবি হাতের লেখা — যে পদে লাগে
    body.videoLink = needs.video ? videoLink() : null;
    body.video = needs.video && video ? video.publicId : null;
    body.handwriting = needs.handwriting ? hand : [];
    body.certificates = certs;
    if (needs.video && videoXhr) return showError('তিলাওয়াতের ভিডিও এখনো যাচ্ছে — শেষ হওয়া পর্যন্ত একটু অপেক্ষা করুন।');
    if (needs.video && !body.video && !body.videoLink) return showError('তিলাওয়াতের ভিডিও দিন — ভিডিও বাছাই করুন, বা ভিডিওর লিংক দিন।');
    if (needs.handwriting && !hand.length) return showError('আরবি হাতের লেখার ছবি দিন — কাগজে লিখে ছবি তুলে দিন।');
    if (needs.certificate && !certs.length) return showError('সনদ বা মার্কশিটের ছবি দিন — শিক্ষাগত যোগ্যতার নিচে।');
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
    }, 120000); // হাতের লেখার ছবি থাকলে server Cloudinary-তে তোলে — সময় লাগে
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
