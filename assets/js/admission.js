/* ভর্তি ইচ্ছুক শিক্ষার্থীর তথ্য ফরম (apply.html — Owner-এর অনুরোধ ২০২৬-১২-১৫; আগে ভর্তি পাতার ভেতরে, ২০২৬-১১-৩০ থেকে)।
   জমা দিলে app-এর server-এ যায় (POST /api/public/admission) → অফিস app-এর "ভর্তি ইচ্ছুক শিক্ষার্থী" তালিকায় দেখে কল/WhatsApp করে।
   পাতা খুললে server-এ কিছু যায় না — শুধু জমা দিলে। লুকানো ঘর আর পাতা খোলার সময় (openedAt) যন্ত্রের জমা আটকাতে।
   বাছাইগুলো radio "চিপ" — আবার চাপ দিলে বাছাই উঠে যায়। ডানে লিংক কপি/শেয়ার। পুরনো ফোনের কথা মাথায় রেখে সাধারণ JavaScript। */
(function () {
  'use strict';
  var PAGE_URL = 'https://www.alhikmahinstitute.online/apply.html';
  var $ = function (id) {
    return document.getElementById(id);
  };

  /* ---------- লিংক শেয়ার ---------- */
  (function () {
    var box = $('apply-share');
    if (!box) return;
    var url = box.getAttribute('data-url') || PAGE_URL;
    var message = 'আল-হিকমাহ্ ইনস্টিটিউট, ত্রিশাল — ২০২৭ শিক্ষাবর্ষে ভর্তি চলছে। ভর্তি ইচ্ছুক শিক্ষার্থীর তথ্য দিতে এই ফরমটি পূরণ করুন:';
    var status = $('apply-copied');
    var timer = null;
    var say = function (text) {
      status.textContent = text;
      clearTimeout(timer);
      timer = setTimeout(function () {
        status.textContent = '';
      }, 4000);
    };
    var wa = $('apply-share-wa');
    if (wa) wa.href = 'https://wa.me/?text=' + encodeURIComponent(message + '\n' + url);

    var fallbackCopy = function () {
      var area = document.createElement('textarea');
      area.value = url;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.top = '-1000px';
      document.body.appendChild(area);
      area.select();
      var ok = false;
      try {
        ok = document.execCommand('copy');
      } catch (e) {
        ok = false;
      }
      document.body.removeChild(area);
      return ok;
    };
    var copied = function () {
      say('✓ লিংক কপি হয়েছে — WhatsApp, Messenger বা যেকোনো জায়গায় Paste করে পাঠান।');
    };
    var notCopied = function () {
      var input = $('apply-link');
      if (input) {
        input.value = url;
        input.select();
      }
      say('লিংকটা বাছাই করা আছে — চেপে ধরে কপি করুন।');
    };
    $('apply-copy').addEventListener('click', function () {
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
        navigator.clipboard.writeText(url).then(copied, function () {
          if (fallbackCopy()) copied();
          else notCopied();
        });
      } else if (fallbackCopy()) copied();
      else notCopied();
    });
    $('apply-link').addEventListener('focus', function () {
      this.select();
    });

    var more = $('apply-share-more');
    if (more && navigator.share) {
      more.hidden = false;
      more.addEventListener('click', function () {
        navigator.share({ title: 'ভর্তি ইচ্ছুক শিক্ষার্থীর তথ্য ফরম — আল-হিকমাহ্ ইনস্টিটিউট', text: message, url: url }).catch(function () {});
      });
    }
  })();

  /* ---------- ফরম ---------- */
  var form = $('apply-form');
  if (!form || !window.fetch) return;
  var api = form.getAttribute('data-api');
  var openedAt = Date.now();
  var btn = $('ap-submit');
  var btnText = btn.querySelector('span');
  var errBox = $('ap-error');
  var done = $('apply-done');
  var bar = $('ap-progress');
  var OFFLINE = 'জমা দেওয়া যায়নি — দয়া করে চেক করবেন আপনার নেট চালু আছে কিনা, নেট চালু করে আবার চেষ্টা করুন; বা সরাসরি ০১৭১৩-৯৬০৯০৯ নম্বরে কল করুন।';
  var GROUPS = ['ap-gender', 'ap-class', 'ap-quran', 'ap-residency', 'ap-relation'];
  var TEXTS = ['ap-name', 'ap-guardian', 'ap-phone', 'ap-address'];

  var val = function (id) {
    var el = $(id);
    return el ? el.value.replace(/^\s+|\s+$/g, '') : '';
  };
  var radios = function (name) {
    return form.querySelectorAll('input[name="' + name + '"]');
  };
  var picked = function (name) {
    var list = radios(name);
    for (var i = 0; i < list.length; i++) if (list[i].checked) return list[i];
    return null;
  };
  var pickedValue = function (name) {
    var el = picked(name);
    return el ? el.value : null;
  };
  var pickedText = function (name) {
    var el = picked(name);
    if (!el) return '';
    var label = el.parentNode.querySelector('b') || el.parentNode.querySelector('span');
    return label ? label.textContent : el.value;
  };
  var showError = function (text, focusId) {
    errBox.textContent = text || '';
    errBox.hidden = !text;
    if (!text) return;
    var target = focusId ? $(focusId) : errBox;
    if (target && target.focus) target.focus();
    if (errBox.scrollIntoView) errBox.scrollIntoView({ block: 'center' });
  };

  // কতটা পূরণ হলো — উপরের সোনালি দাগ
  var progress = function () {
    var total = GROUPS.length + TEXTS.length;
    var filled = 0;
    for (var i = 0; i < GROUPS.length; i++) if (picked(GROUPS[i])) filled++;
    for (var j = 0; j < TEXTS.length; j++) if (val(TEXTS[j])) filled++;
    if (bar) bar.style.width = Math.round((filled / total) * 100) + '%';
  };

  // বাছাই করা চিপে আবার চাপ দিলে বাছাই উঠে যায় (radio নিজে তা দেয় না)
  var last = {};
  for (var g = 0; g < GROUPS.length; g++) last[GROUPS[g]] = pickedValue(GROUPS[g]); // ফিরে এলে ব্রাউজার আগের বাছাই রাখতে পারে
  form.addEventListener('click', function (e) {
    var el = e.target;
    if (!el || el.type !== 'radio' || !(el.name in last)) return;
    if (last[el.name] === el.value) {
      el.checked = false;
      last[el.name] = null;
    } else last[el.name] = el.value;
    progress();
  });
  form.addEventListener('input', progress);
  form.addEventListener('change', progress);
  progress();

  // কোন মাধ্যমে জেনেছেন — একাধিক টিক; "অন্যান্য" টিক দিলে তবেই লেখার ঘর
  var heardPicked = function () {
    var list = radios('ap-heard');
    var out = [];
    for (var i = 0; i < list.length; i++) if (list[i].checked) out.push(list[i].value);
    return out;
  };
  var syncHeardOther = function () {
    var on = $('ap-heard-other-box').checked;
    $('ap-heard-other-field').hidden = !on;
  };
  $('ap-heard-other-box').addEventListener('change', function () {
    syncHeardOther();
    if ($('ap-heard-other-box').checked) $('ap-heard-other').focus();
  });
  syncHeardOther();

  var summary = function (body) {
    var rows = [
      ['শিক্ষার্থী', body.studentName],
      ['শ্রেণি', body.classWanted],
      ['কুরআন বিভাগ', body.quranWanted],
      ['থাকার ব্যবস্থা', pickedText('ap-residency')],
      ['মোবাইল', body.phone],
    ];
    var box = $('apply-summary');
    box.innerHTML = '';
    for (var i = 0; i < rows.length; i++) {
      if (!rows[i][1]) continue;
      var dt = document.createElement('dt');
      dt.textContent = rows[i][0];
      var dd = document.createElement('dd');
      dd.textContent = rows[i][1];
      box.appendChild(dt);
      box.appendChild(dd);
    }
    $('apply-done-text').textContent = body.studentName + '-এর তথ্য আল-হিকমাহ্‌র অফিসে পৌঁছেছে।';
  };
  // ফরম নম্বর (server-এর সারির নম্বর — অফিসের তালিকার "নং") বাংলা অঙ্কে
  var bnDigits = function (text) {
    return String(text).replace(/[0-9]/g, function (d) {
      return '০১২৩৪৫৬৭৮৯'.charAt(+d);
    });
  };

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showError('');
    var name = val('ap-name');
    var phone = val('ap-phone');
    if (name.length < 2) return showError('শিক্ষার্থীর নাম লিখুন।', 'ap-name');
    if (phone.replace(/[^0-9০-৯]/g, '').length < 10) return showError('মোবাইল নম্বর লিখুন — যেমন ০১৭১২৩৪৫৬৭৮।', 'ap-phone');
    var body = {
      studentName: name,
      gender: pickedValue('ap-gender'),
      classWanted: pickedValue('ap-class'),
      quranWanted: pickedValue('ap-quran'),
      residency: pickedValue('ap-residency'),
      guardianName: val('ap-guardian') || null,
      guardianRelation: pickedValue('ap-relation'),
      phone: phone,
      address: val('ap-address') || null,
      message: val('ap-message') || null,
      heardVia: heardPicked(),
      heardViaOther: $('ap-heard-other-box').checked ? val('ap-heard-other') || null : null,
      referredBy: val('ap-referred') || null,
      website: val('ap-website'),
      openedAt: openedAt,
    };
    btn.disabled = true;
    var old = btnText.textContent;
    btnText.textContent = 'পাঠানো হচ্ছে…';
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (ctrl) ctrl.abort();
    }, 30000);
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
        summary(body);
        $('apply-no-line').hidden = !data.no;
        $('apply-no').textContent = data.no ? bnDigits(data.no) : '';
        form.hidden = true;
        done.hidden = false;
        if (done.focus) done.focus();
        if (done.scrollIntoView) done.scrollIntoView({ block: 'start' });
      })
      .catch(function () {
        clearTimeout(timer);
        showError(OFFLINE);
      })
      .then(function () {
        btn.disabled = false;
        btnText.textContent = old;
      });
  });

  // আরেক সন্তান — শিক্ষার্থীর ঘর খালি, অভিভাবকের তথ্য (আর কীভাবে জেনেছেন) থাকে
  $('apply-again').addEventListener('click', function () {
    var childGroups = ['ap-gender', 'ap-class', 'ap-quran', 'ap-residency'];
    for (var i = 0; i < childGroups.length; i++) {
      var list = radios(childGroups[i]);
      for (var j = 0; j < list.length; j++) list[j].checked = false;
      last[childGroups[i]] = null;
    }
    $('ap-name').value = '';
    $('ap-message').value = '';
    openedAt = Date.now();
    done.hidden = true;
    form.hidden = false;
    progress();
    if (form.scrollIntoView) form.scrollIntoView({ block: 'start' });
    $('ap-name').focus();
  });
})();
