/* ভর্তির আগ্রহ (Owner-এর অনুরোধ ২০২৬-১১-৩০, "অ্যাপ থেকে ওয়েবসাইটে" ধাপ ৪) — ভর্তি পাতার ফর্ম জমা দিলে app-এর server-এ যায়
   (POST /api/public/admission), অফিস app-এর "ভর্তির আগ্রহ" পাতায় দেখে কল/WhatsApp করে। পাতা খুললে server-এ কিছু যায় না —
   শুধু জমা দিলে। লুকানো ঘর আর পাতা খোলার সময় (openedAt) যন্ত্রের জমা আটকাতে। পুরনো ফোনের কথা মাথায় রেখে সাধারণ JavaScript। */
(function () {
  'use strict';
  var form = document.getElementById('apply-form');
  if (!form || !window.fetch) return;
  var api = form.getAttribute('data-api');
  var openedAt = Date.now();
  var btn = document.getElementById('ap-submit');
  var errBox = document.getElementById('ap-error');
  var done = document.getElementById('apply-done');
  var val = function (id) {
    var el = document.getElementById(id);
    return el ? el.value.trim() : '';
  };
  var showError = function (text) {
    errBox.textContent = text;
    errBox.hidden = !text;
  };
  var OFFLINE = 'জমা দেওয়া যায়নি — ইন্টারনেট চালু আছে কিনা দেখে আবার চেষ্টা করুন, বা সরাসরি ০১৭১৩-৯৬০৯০৯ নম্বরে কল করুন।';

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    showError('');
    var name = val('ap-name');
    var phone = val('ap-phone');
    if (name.length < 2) return showError('শিক্ষার্থীর নাম লিখুন।');
    if (phone.replace(/[^0-9০-৯]/g, '').length < 10) return showError('মোবাইল নম্বর লিখুন — যেমন ০১৭১২৩৪৫৬৭৮।');
    var body = {
      studentName: name,
      gender: val('ap-gender') || null,
      classWanted: val('ap-class') || null,
      quranWanted: val('ap-quran') || null,
      residency: val('ap-residency') || null,
      guardianName: val('ap-guardian') || null,
      phone: phone,
      address: val('ap-address') || null,
      message: val('ap-message') || null,
      website: val('ap-website'),
      openedAt: openedAt,
    };
    btn.disabled = true;
    var old = btn.firstChild.textContent;
    btn.firstChild.textContent = 'পাঠানো হচ্ছে… ';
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
        form.hidden = true;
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
