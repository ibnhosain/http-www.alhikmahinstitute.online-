/* হোম পাতার উপরে চলমান নোটিশ (Owner-এর অনুরোধ ২০২৬-১১-৩০) — app-এ "ওয়েবসাইটেও দেখান" টিক দিয়ে প্রকাশিত নোটিশ
   app-এর server থেকে (GET /api/public/notices, login নেই)। শিরোনামগুলো ডান থেকে বাঁয়ে চলতে থাকে, মাউস রাখলে/ছুঁলে থামে;
   চাপ দিলে পুরো নোটিশ popup-এ। নোটিশ না থাকলে বা server না পেলে বাক্সটাই দেখায় না।
   লেখা সবসময় textContent দিয়ে বসে (HTML হিসেবে নয়)। পুরনো ফোনের কথা মাথায় রেখে সাধারণ JavaScript — <dialog> নয়। */
(function () {
  'use strict';
  var bar = document.getElementById('notice-bar');
  var roll = document.getElementById('notice-roll');
  if (!bar || !roll || !window.fetch) return;

  var BN = '০১২৩৪৫৬৭৮৯';
  var MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  var NEW_DAYS = 7;
  var bn = function (s) {
    return String(s).replace(/\d/g, function (d) {
      return BN[d];
    });
  };
  // বাংলাদেশের দিন (UTC+6) — দর্শকের ফোন যে দেশেরই হোক
  var dhaka = function (iso) {
    return new Date(new Date(iso).getTime() + 6 * 3600 * 1000);
  };
  var dateText = function (iso) {
    var d = dhaka(iso);
    return bn(d.getUTCDate()) + ' ' + MONTHS[d.getUTCMonth()] + ' ' + bn(d.getUTCFullYear());
  };
  var shortDate = function (iso) {
    var d = dhaka(iso);
    return bn(d.getUTCDate()) + ' ' + MONTHS[d.getUTCMonth()];
  };
  var isNew = function (iso) {
    return iso && Date.now() - new Date(iso).getTime() < NEW_DAYS * 24 * 3600 * 1000;
  };
  var el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };

  function load() {
    var url = bar.getAttribute('data-api');
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (ctrl) ctrl.abort();
    }, 15000);
    fetch(url, ctrl ? { signal: ctrl.signal } : {})
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        clearTimeout(timer);
        if (data && data.ok && data.notices && data.notices.length) {
          show(data.notices);
          openFromHash();
        }
      })
      .catch(function () {
        clearTimeout(timer); // server না পেলে নোটিশ ছাড়াই পাতা যেমন ছিল
      });
  }

  // ---------- চলমান সারি ----------
  // শিরোনামের পরে নোটিশের পুরো লেখাও চলে (Owner ২০২৬-১১-৩০ — শুধু শিরোনাম দেখে পুরোটা বোঝা যাচ্ছিল না); এক লাইনে, ছকের ঘর " – " দিয়ে।
  // খুব লম্বা হলে ৬০০ অক্ষরে থামে — পুরোটা "বিস্তারিত"-এ
  var MAX_RUN = 600;
  function oneLine(text) {
    var s = String(text || '')
      .split(/\r?\n/)
      .map(function (line) {
        return line.replace(/^\s*\||\|\s*$/g, '').replace(/\s*\|\s*/g, ' – ').trim();
      })
      .filter(Boolean)
      .join('  ');
    return s.length > MAX_RUN ? s.slice(0, MAX_RUN).replace(/\s+\S*$/, '') + ' …' : s;
  }

  function item(n, copy) {
    var b = el('button', 'notice-item');
    b.type = 'button';
    if (copy) {
      b.tabIndex = -1; // দ্বিতীয় কপি শুধু চলার ধারাবাহিকতার জন্য
      b.setAttribute('aria-hidden', 'true');
    }
    if (isNew(n.publishedAt)) b.appendChild(el('span', 'notice-new', 'নতুন'));
    if (n.publishedAt) b.appendChild(el('span', 'notice-date', shortDate(n.publishedAt)));
    b.appendChild(el('span', 'notice-title', n.title));
    var text = oneLine(n.body);
    if (text) b.appendChild(el('span', 'notice-text', '— ' + text));
    b.appendChild(el('span', 'notice-more', 'বিস্তারিত'));
    b.addEventListener('click', function () {
      openModal(n);
    });
    return b;
  }

  function show(notices) {
    window.__notices = notices;
    var first = el('div', 'notice-copy');
    var second = el('div', 'notice-copy notice-copy-2');
    second.setAttribute('aria-hidden', 'true');
    notices.forEach(function (n) {
      first.appendChild(item(n, false));
      second.appendChild(item(n, true));
    });
    roll.appendChild(first);
    roll.appendChild(second);
    bar.hidden = false;
    var hero = bar.closest ? bar.closest('.hero') : null;
    if (hero) hero.classList.add('has-notice');
    // গতি লেখার দৈর্ঘ্য ধরে — সেকেন্ডে ~৫০px, কম লেখাতেও অন্তত ১৪ সেকেন্ডে এক পাক
    var width = first.scrollWidth || 600;
    roll.style.setProperty('--notice-dur', Math.max(14, Math.round(width / 50)) + 's');
    roll.classList.add('running');
  }

  // ---------- পুরো নোটিশ ----------
  var modal = null;
  var lastFocus = null;

  // নোটিশের লেখা: পরপর "|" দেওয়া লাইন = ছক (প্রথম সারি শিরোনাম), ফাঁকা লাইনে নতুন অনুচ্ছেদ — app-এর নোটিশের মতোই
  function bodyNodes(text) {
    var out = [];
    var lines = String(text || '').split(/\r?\n/);
    var i = 0;
    var para = [];
    var flush = function () {
      if (para.length) {
        var p = el('p');
        para.forEach(function (line, k) {
          if (k) p.appendChild(document.createElement('br'));
          p.appendChild(document.createTextNode(line));
        });
        out.push(p);
        para = [];
      }
    };
    while (i < lines.length) {
      var line = lines[i];
      if (line.indexOf('|') !== -1) {
        flush();
        var rows = [];
        while (i < lines.length && lines[i].indexOf('|') !== -1) {
          rows.push(lines[i].replace(/^\s*\||\|\s*$/g, '').split('|'));
          i++;
        }
        var wrapBox = el('div', 'nmodal-table');
        var table = el('table');
        rows.forEach(function (cells, r) {
          var tr = el('tr');
          cells.forEach(function (c) {
            tr.appendChild(el(r === 0 ? 'th' : 'td', null, c.trim()));
          });
          table.appendChild(tr);
        });
        wrapBox.appendChild(table);
        out.push(wrapBox);
        continue;
      }
      if (line.trim() === '') flush();
      else para.push(line);
      i++;
    }
    flush();
    return out;
  }

  function closeModal() {
    if (!modal) return;
    modal.hidden = true;
    document.documentElement.classList.remove('pmodal-open');
    roll.classList.remove('paused');
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function buildModal() {
    modal = el('div', 'pmodal nmodal');
    modal.hidden = true;
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'nmodal-title');
    modal.addEventListener('click', function (e) {
      if (e.target === modal) closeModal();
    });
    document.addEventListener('keydown', function (e) {
      if (!modal.hidden && (e.key === 'Escape' || e.key === 'Esc')) closeModal();
    });
    document.body.appendChild(modal);
  }

  function openModal(n) {
    if (!modal) buildModal();
    lastFocus = document.activeElement;
    modal.innerHTML = '';
    var card = el('div', 'pmodal-card nmodal-card');
    var close = el('button', 'pmodal-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'বন্ধ করুন');
    close.innerHTML = '<svg class="icon" aria-hidden="true"><use href="assets/img/icons.svg#i-close" /></svg>';
    close.addEventListener('click', closeModal);
    card.appendChild(close);

    var head = el('div', 'nmodal-head');
    head.appendChild(el('span', 'nmodal-label', 'নোটিশ'));
    if (n.publishedAt) head.appendChild(el('span', 'nmodal-date', dateText(n.publishedAt)));
    if (isNew(n.publishedAt)) head.appendChild(el('span', 'notice-new', 'নতুন'));
    card.appendChild(head);

    var title = el('h3', 'nmodal-title', n.title);
    title.id = 'nmodal-title';
    card.appendChild(title);

    var body = el('div', 'nmodal-body');
    bodyNodes(n.body).forEach(function (node) {
      body.appendChild(node);
    });
    card.appendChild(body);

    // সংযুক্তি (যেমন রুটিনের PDF) — নতুন ট্যাবে খোলে, সেখান থেকে নামানো যায়
    if (typeof n.attachment === 'string' && /^https:\/\//.test(n.attachment)) {
      var pdf = /\.pdf(\?|#|$)/i.test(n.attachment);
      var link = el('a', 'btn btn-royal nmodal-attach', pdf ? 'PDF দেখুন ও নামান' : 'সংযুক্তি দেখুন');
      link.href = n.attachment;
      link.target = '_blank';
      link.rel = 'noopener';
      card.appendChild(link);
    }

    // অন্য নোটিশ — এক চাপে পড়া যায়
    var others = (window.__notices || []).filter(function (o) {
      return o.id !== n.id;
    });
    if (others.length) {
      var more = el('div', 'nmodal-more');
      more.appendChild(el('p', 'nmodal-more-title', 'আরও নোটিশ'));
      others.forEach(function (o) {
        var b = el('button', 'nmodal-more-item');
        b.type = 'button';
        if (o.publishedAt) b.appendChild(el('span', 'notice-date', shortDate(o.publishedAt)));
        b.appendChild(el('span', null, o.title));
        b.addEventListener('click', function () {
          openModal(o);
        });
        more.appendChild(b);
      });
      card.appendChild(more);
    }

    modal.appendChild(card);
    modal.hidden = false;
    document.documentElement.classList.add('pmodal-open');
    roll.classList.add('paused');
    close.focus();
  }

  // "#notice-389" — ঢোকার পপ-আপ (announce.js) বা অন্য পাতার লিংক থেকে এলে ঐ নোটিশ সরাসরি খোলে
  function openFromHash() {
    var m = /^#notice-(\d+)$/.exec(location.hash || '');
    if (!m) return false;
    var found = (window.__notices || []).filter(function (n) {
      return String(n.id) === m[1];
    })[0];
    if (found) openModal(found);
    return !!found;
  }
  window.addEventListener('hashchange', openFromHash);

  load();
})();
