/* "২০২৭ শিক্ষাবর্ষে ভর্তি চলছে" বাক্স (Owner-এর অনুরোধ ২০২৬-১১-৩০): উপরের অজানা কোনো জায়গা থেকে নেমে এসে নিজের জায়গায় বসে,
   কয়েক সেকেন্ড থাকে, তারপর একেকবার একেক দিকে (ডানে, নিচে, ডান-নিচে, বাঁ-নিচে — পরপর দুবার একই দিকে নয়) চলে যায়, আবার আসে।
   Web Animations API (element.animate); পুরনো ব্রাউজারে না থাকলে বা অ্যানিমেশন বন্ধ রাখা ফোনে বাক্স যেমন আছে স্থির থাকে।
   hero-র overflow: hidden — বাক্স বাইরে গেলে পাতা চওড়া হয় না। */
(function () {
  'use strict';
  var box = document.querySelector('.emblem-badge.one');
  if (!box || !box.animate) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var STAY_MS = 4500; // বসে থাকে
  var GONE_MS = 700; // চলে যাওয়ার পর আবার আসার আগে
  var EXITS = [
    { x: 560, y: 0, r: 10 }, // ডানে
    { x: 0, y: 420, r: -6 }, // নিচে
    { x: 460, y: 360, r: 14 }, // ডান-নিচে
    { x: -380, y: 380, r: -12 }, // বাঁ-নিচে
  ];
  var last = -1;
  var running = [];
  var rand = function (a, b) {
    return a + Math.random() * (b - a);
  };
  var tf = function (x, y, r, s) {
    return 'translate(' + x + 'px, ' + y + 'px) rotate(' + r + 'deg) scale(' + s + ')';
  };
  var stopAll = function () {
    running.forEach(function (a) {
      a.cancel();
    });
    running = [];
  };

  var LAND_MS = 1150;
  var GO_MS = 950;

  // পরের ধাপ ঘড়ি ধরে (setTimeout) — অ্যানিমেশনের onfinish সব ব্রাউজারে সময়মতো আসে না
  function cycle(delay) {
    if (document.hidden) {
      setTimeout(cycle, 1000); // পেছনে থাকলে ঘোরানো নয়
      return;
    }
    delay = delay || 0;
    stopAll();
    // আসে উপরের এলোমেলো জায়গা থেকে, একটু ঘুরে — বসার সময় হালকা দোল (cubic-bezier-এর ১-এর বেশি)
    running.push(
      box.animate(
        [
          { transform: tf(rand(-260, 260), -rand(420, 640), rand(-16, 16), 0.85), opacity: 0 },
          { opacity: 1, offset: 0.35 },
          { transform: tf(0, 0, 0, 1), opacity: 1 },
        ],
        { duration: LAND_MS, delay: delay, easing: 'cubic-bezier(.22, 1.25, .36, 1)', fill: 'both' },
      ),
    );
    setTimeout(leave, delay + LAND_MS + STAY_MS);
  }

  function leave() {
    var i;
    do {
      i = Math.floor(Math.random() * EXITS.length);
    } while (i === last);
    last = i;
    var e = EXITS[i];
    stopAll();
    running.push(
      box.animate(
        [
          { transform: tf(0, 0, 0, 1), opacity: 1 },
          { opacity: 1, offset: 0.55 },
          { transform: tf(e.x, e.y, e.r, 0.9), opacity: 0 },
        ],
        { duration: GO_MS, easing: 'cubic-bezier(.55, 0, .8, .4)', fill: 'both' },
      ),
    );
    setTimeout(cycle, GO_MS + GONE_MS);
  }

  cycle(500); // পাতা খোলার একটু পরে প্রথমবার নামে
})();
