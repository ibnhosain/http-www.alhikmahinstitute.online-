/* শিক্ষক নিয়োগ আবেদন (Owner-এর অনুরোধ ২০২৬-১২-০৭) — CV-র মতো ফর্ম; জমা দিলে app-এর server-এ যায় (POST /api/public/job-application),
   প্রিন্সিপাল app-এর "শিক্ষক নিয়োগ আবেদন" পাতায় দেখেন। পাতা খুললে server-এ কিছু যায় না — শুধু জমা দিলে।
   লম্বা ফর্ম, তাই লেখা ফোনেই খসড়া হিসেবে থাকে (localStorage, ছবি ছাড়া) — নেট কাটলে বা পাতা বন্ধ হলেও হারায় না; জমা হলে মুছে যায়।
   ছবি ব্রাউজারেই ছোট করা হয় (লম্বা দিক ৪৮০px, JPEG)। লুকানো ঘর আর পাতা খোলার সময় (openedAt) যন্ত্রের জমা আটকাতে।
   ২০২৬-১২-১০ থেকে (migration 0099, Owner-এর অনুরোধ) আবেদন শুধু চালু নিয়োগ বিজ্ঞপ্তির বিষয়ে: পাতা খুললে app-এর server থেকে বিজ্ঞপ্তি আসে
   (GET /api/public/job-circulars — server-এর memory থেকে, ডেটাবেস জাগে না), উপরে বিজ্ঞপ্তি দেখায়, ফর্মের বিষয়ের ঘর ঐ বিজ্ঞপ্তির পদ থেকেই;
   চালু বিজ্ঞপ্তি না থাকলে ফর্মই দেখায় না। server-ও যাচাই করে।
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

  // ---------- তিলাওয়াতের ভিডিও ও আরবি হাতের লেখা (Owner ২০২৬-১২-১২) ----------
  // বিজ্ঞপ্তির যে পদে লাগে (needsVideo / needsHandwriting) সেটা বাছলে তবেই দেখায়, তখন না দিলে জমা হয় না (server-ও দেখে)।
  // ভিডিও বড়, তাই server দিয়ে নয়: server থেকে একটা সই (video-ticket) নিয়ে ব্রাউজার সরাসরি Cloudinary-তে পাঠায়, বাছাই করার সাথে সাথেই —
  // জমার সময় শুধু নামটা যায়। হাতের লেখার ছবি ফোনেই ছোট করে (লম্বা দিক ১৬০০px) জমার সাথে যায়।
  var MAX_VIDEO = 100 * 1024 * 1024; // ফ্রি Cloudinary-র সীমা
  var MAX_HAND = 3;
  var needs = { video: false, handwriting: false };
  var video = null; // { publicId } — Cloudinary-তে পৌঁছে গেছে
  var videoXhr = null; // এখন যাচ্ছে
  var hand = []; // ছোট করা ছবি (data URL)
  var videoNote = $('jb-video-note');
  var handNote = $('jb-hand-note');

  function note(box, text, kind) {
    box.textContent = text || '';
    box.className = 'jf-small jf-sample-note' + (kind ? ' is-' + kind : '');
  }

  function syncSamples() {
    var picked = checked('jb-subjects');
    needs = { video: false, handwriting: false };
    if (chosen)
      each(chosen.posts, function (p) {
        if (picked.indexOf(p.subject) < 0) return;
        if (p.needsVideo) needs.video = true;
        if (p.needsHandwriting) needs.handwriting = true;
      });
    $('jb-video-part').hidden = !needs.video;
    $('jb-hand-part').hidden = !needs.handwriting;
    $('jb-samples').hidden = !needs.video && !needs.handwriting;
  }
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

  function renderHand() {
    var list = $('jb-hand-list');
    list.innerHTML = '';
    each(hand, function (data, i) {
      var item = list.appendChild(el('div', 'jf-hand-item'));
      var img = item.appendChild(el('img'));
      img.src = data;
      img.alt = 'হাতের লেখা ' + toBn(i + 1);
      var rm = item.appendChild(el('button', '', '✕'));
      rm.type = 'button';
      rm.setAttribute('aria-label', 'এই ছবি বাদ দিন');
      rm.addEventListener('click', function () {
        hand.splice(i, 1);
        renderHand();
        note(handNote, '');
      });
    });
  }

  $('jb-hand').addEventListener('change', function () {
    var input = this;
    var files = [];
    each(input.files || [], function (f) {
      files.push(f);
    });
    input.value = ''; // একই ছবি আবার বাছলেও যেন change আসে
    var room = MAX_HAND - hand.length;
    if (!files.length) return;
    if (room <= 0) return note(handNote, 'বড়জোর ৩টা ছবি — আগে একটা বাদ দিন (✕)।', 'bad');
    var take = files.slice(0, room);
    var bad = 0;
    var left = take.length;
    note(handNote, 'ছবি তৈরি হচ্ছে…');
    each(take, function (file) {
      var finish = function (data) {
        if (data) hand.push(data);
        else bad++;
        if (--left) return;
        renderHand();
        if (bad) note(handNote, toBn(bad) + 'টা ছবি খোলা যায়নি — অন্য ছবি দিন।', 'bad');
        else if (files.length > take.length) note(handNote, 'বড়জোর ৩টা ছবি নেওয়া হলো।', 'bad');
        else note(handNote, '✓ ' + toBn(hand.length) + 'টা ছবি নেওয়া হয়েছে।', 'ok');
      };
      if (!/^image\//.test(file.type)) finish(null);
      else shrinkImage(file, 1600, 900000, finish);
    });
  });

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
    tajweed: 'jb-tajweed',
    arabic: 'jb-arabic',
    english: 'jb-english',
    computer: 'jb-computer',
    training: 'jb-training',
    about: 'jb-about',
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
    for (var k in FIELDS) if (FIELDS.hasOwnProperty(k)) body[k] = val(FIELDS[k]) || null;
    if (same.checked) body.permanentAddress = body.presentAddress;
    body.circularId = chosen ? chosen.id : null;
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
    // বিজ্ঞপ্তি ও বিষয় — খসড়ার বিজ্ঞপ্তি এখনো চালু থাকলে তবেই
    if (d.circularId && circulars.length > 1) {
      for (var c = 0; c < circulars.length; c++) if (circulars[c].id === d.circularId) chooseCircular(circulars[c]);
    }
    if (chosen && d.circularId === chosen.id && d.subjects && d.subjects.length) {
      each($('jb-subjects').querySelectorAll('input'), function (el) {
        el.checked = d.subjects.indexOf(el.value) >= 0;
      });
      syncSamples();
    }
    each($('jb-classes').querySelectorAll('input'), function (el) {
      el.checked = (d.classes || []).indexOf(el.value) >= 0;
    });
    same.checked = !!d.same;
    syncSame();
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
      var box = posts.appendChild(el('div', 'jc-post'));
      var ph = box.appendChild(el('div', 'jc-post-head'));
      ph.appendChild(el('b', '', p.subject));
      if (p.post) ph.appendChild(el('span', '', p.post));
      box.appendChild(el('div', 'jc-seats', p.seats ? 'পদ সংখ্যা: ' + toBn(p.seats) + ' জন' : 'পদ সংখ্যা: —'));
      var ul = box.appendChild(el('ul'));
      each(String(p.note || '').split(/\n/), function (line) {
        if (line.trim()) ul.appendChild(el('li', '', line.trim()));
      });
    });
    if (cut < lines.length) card.appendChild(renderDetails(lines.slice(cut).join('\n')));
    var actions = card.appendChild(el('div', 'jc-actions'));
    var go = actions.appendChild(el('a', 'btn btn-gold', 'এই বিজ্ঞপ্তিতে অনলাইনে আবেদন করুন'));
    go.href = '#apply';
    go.addEventListener('click', function () {
      chooseCircular(c);
    });
    if (c.attachment && /^https:\/\//.test(c.attachment)) {
      var pdf = actions.appendChild(el('a', 'btn btn-outline', 'ছাপা বিজ্ঞপ্তি দেখুন / নামান'));
      pdf.href = c.attachment;
      pdf.target = '_blank';
      pdf.rel = 'noopener';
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
        setupCirculars(list);
        $('apply').hidden = false;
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
    var hasExam = false;
    each(body.education, function (r) {
      if (r.exam) hasExam = true;
    });
    if (!hasExam) return showError('শিক্ষাগত যোগ্যতায় অন্তত একটা পরীক্ষা/ডিগ্রি লিখুন।');
    // তিলাওয়াতের ভিডিও ও আরবি হাতের লেখা — যে পদে লাগে
    body.videoLink = needs.video ? videoLink() : null;
    body.video = needs.video && video ? video.publicId : null;
    body.handwriting = needs.handwriting ? hand : [];
    if (needs.video && videoXhr) return showError('তিলাওয়াতের ভিডিও এখনো যাচ্ছে — শেষ হওয়া পর্যন্ত একটু অপেক্ষা করুন।');
    if (needs.video && !body.video && !body.videoLink) return showError('তিলাওয়াতের ভিডিও দিন — ভিডিও বাছাই করুন, বা ভিডিওর লিংক দিন।');
    if (needs.handwriting && !hand.length) return showError('আরবি হাতের লেখার ছবি দিন — কাগজে লিখে ছবি তুলে দিন।');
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
