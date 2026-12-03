/*!
 * SiteBuddy v0.1.0 — a little mascot that notices what happens on your page.
 * MIT License. One <script> tag, no framework, no API key.
 */
(function (global) {
  'use strict';

  var DEFAULTS = {
    name: 'Buddy',
    shape: 'round',      // round | square | ghost | cat | bot
    color: '#FFC93C',
    eyes: 'big',         // big | dot | oval
    hat: 'none',         // none | cap | crown | party | beanie
    extra: 'blush',      // none | blush | glasses | bowtie
    size: 120,
    position: 'bottom-right', // bottom-right | bottom-left | inline
    target: null,        // selector or element when position is "inline"
    events: true,        // react to page events
    idle: 30000,         // ms before falling asleep (0 = never)
    tips: [],            // lines it says when poked
    greeting: '',        // said once on load
    exitMessage: '',     // said when the cursor heads for the browser tabs
    celebrateOn: '[data-buddy="celebrate"], .add_to_cart_button, button[name="add"], .add-to-cart',
    darkMode: 'auto',    // auto | on | off  (auto: sunglasses when the page is dark)
    notFound: 'auto',    // auto | true | false (auto: title contains 404 / not found)
    homeUrl: '/',
    dismissible: true,
    sprite: ''           // URL of a face sheet (4 x 3 frames) made in the builder; replaces the drawn mascot
  };

  // Face sheet layout: 4 columns x 3 rows, read left to right.
  var FRAMES = ['center', 'left', 'right', 'up', 'down', 'happy', 'worried', 'sleep', 'poke', 'confused', 'sad', 'wave'];
  var MOOD_FRAME = { happy: 'happy', worried: 'worried', sleep: 'sleep', poke: 'poke', confused: 'confused', sad: 'sad', wave: 'wave' };

  var INK = '#1d2420';
  var reduceMotion = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = global.matchMedia && global.matchMedia('(pointer: fine)').matches;

  /* ------------------------------------------------------------ drawing */

  function safeColor(c) {
    return /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(c) ? c : DEFAULTS.color;
  }

  function bodySVG(shape, fill, line) {
    var s = ' fill="' + fill + '" stroke="' + line + '" stroke-width="5" stroke-linejoin="round"';
    switch (shape) {
      case 'square':
        return '<rect x="30" y="58" width="140" height="134" rx="38"' + s + '/>';
      case 'ghost':
        return '<path d="M28 125A72 72 0 0 1 172 125V188q-12 14-24 0q-12-14-24 0q-12 14-24 0q-12-14-24 0q-12 14-24 0q-12-14-24 0Z"' + s + '/>';
      case 'cat':
        return '<path d="M44 96L52 34L94 66Z"' + s + '/><path d="M156 96L148 34L106 66Z"' + s + '/>' +
          '<path d="M56 50L60 74L76 64Z" fill="#ff9fbf"/><path d="M144 50L140 74L124 64Z" fill="#ff9fbf"/>' +
          '<ellipse cx="100" cy="127" rx="72" ry="66"' + s + '/>';
      case 'bot':
        return '<line x1="100" y1="58" x2="100" y2="30" stroke="' + line + '" stroke-width="5"/>' +
          '<circle class="sb-antenna" cx="100" cy="25" r="8" fill="#ff6b6b" stroke="' + line + '" stroke-width="4"/>' +
          '<rect x="30" y="58" width="140" height="134" rx="22"' + s + '/>';
      default:
        return '<ellipse cx="100" cy="125" rx="72" ry="68"' + s + '/>';
    }
  }

  function hatSVG(hat) {
    var st = ' stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"';
    switch (hat) {
      case 'cap':
        return '<path d="M60 64Q100 14 140 64Z" fill="#4d7cff"' + st + '/><path d="M132 62h40q6 0 2 7h-42Z" fill="#4d7cff"' + st + '/><circle cx="100" cy="27" r="5" fill="' + INK + '"/>';
      case 'crown':
        return '<path d="M66 64L70 26L87 46L100 18L113 46L130 26L134 64Z" fill="#ffd43b"' + st + '/><circle cx="100" cy="50" r="5" fill="#ff6b6b"/>';
      case 'party':
        return '<path d="M78 64L100 4L122 64Z" fill="#b07bff"' + st + '/><path d="M86 44L114 44M92 26L108 26" stroke="#fff" stroke-width="5"/><circle cx="100" cy="6" r="7" fill="#ffd43b"' + st + '/>';
      case 'beanie':
        return '<path d="M58 66Q100 0 142 66Z" fill="#ff6b6b"' + st + '/><rect x="54" y="56" width="92" height="16" rx="8" fill="#ff8f8f"' + st + '/><circle cx="100" cy="20" r="10" fill="#fff"' + st + '/>';
      default:
        return '';
    }
  }

  // Every expression is drawn from the same parts so states swap instantly.
  function faceSVG(o, mood) {
    var out = '';
    var closed = mood === 'sleep';
    var happy = mood === 'happy' || mood === 'wave';
    // brows
    if (mood === 'worried') out += '<path d="M60 96L86 88M140 96L114 88" stroke="' + INK + '" stroke-width="5" stroke-linecap="round"/>';
    if (mood === 'confused') out += '<path d="M62 92Q74 80 88 90M114 96L138 96" stroke="' + INK + '" stroke-width="5" stroke-linecap="round" fill="none"/>';
    if (mood === 'poke') out += '<path d="M62 86Q75 78 88 86M112 86Q125 78 138 86" stroke="' + INK + '" stroke-width="5" stroke-linecap="round" fill="none"/>';
    // eyes
    if (closed) {
      out += '<path d="M62 116Q75 126 88 116M112 116Q125 126 138 116" stroke="' + INK + '" stroke-width="5" stroke-linecap="round" fill="none"/>';
    } else if (happy) {
      out += '<path d="M62 120Q75 104 88 120M112 120Q125 104 138 120" stroke="' + INK + '" stroke-width="6" stroke-linecap="round" fill="none"/>';
    } else {
      var white = '', pr = 9;
      if (o.eyes === 'big') { white = '<circle cx="75" cy="114" r="18" fill="#fff" stroke="' + INK + '" stroke-width="4"/><circle cx="125" cy="114" r="18" fill="#fff" stroke="' + INK + '" stroke-width="4"/>'; pr = 8; }
      if (o.eyes === 'oval') { white = '<ellipse cx="75" cy="114" rx="13" ry="19" fill="#fff" stroke="' + INK + '" stroke-width="4"/><ellipse cx="125" cy="114" rx="13" ry="19" fill="#fff" stroke="' + INK + '" stroke-width="4"/>'; pr = 7; }
      if (o.eyes === 'dot') pr = 10;
      out += '<g class="sb-eyes">' + white +
        '<g class="sb-pupils"><circle cx="75" cy="114" r="' + pr + '" fill="' + INK + '"/><circle cx="125" cy="114" r="' + pr + '" fill="' + INK + '"/>' +
        '<circle cx="78" cy="110" r="3" fill="#fff"/><circle cx="128" cy="110" r="3" fill="#fff"/></g></g>';
    }
    // cheeks
    if (o.extra === 'blush' || happy) out += '<ellipse cx="58" cy="142" rx="11" ry="6" fill="#ff8fb1" opacity=".7"/><ellipse cx="142" cy="142" rx="11" ry="6" fill="#ff8fb1" opacity=".7"/>';
    // mouth
    var m = {
      idle: '<path d="M88 148Q100 160 112 148" stroke="' + INK + '" stroke-width="5" stroke-linecap="round" fill="none"/>',
      happy: '<path d="M82 144Q100 174 118 144Z" fill="' + INK + '"/><path d="M90 158Q100 166 110 158" fill="#ff6b6b"/>',
      worried: '<path d="M84 158Q92 148 100 155Q108 162 116 152" stroke="' + INK + '" stroke-width="5" stroke-linecap="round" fill="none"/>',
      sleep: '<ellipse cx="100" cy="154" rx="6" ry="4" fill="' + INK + '"/>',
      confused: '<path d="M86 156Q98 148 114 152" stroke="' + INK + '" stroke-width="5" stroke-linecap="round" fill="none"/>',
      poke: '<ellipse cx="100" cy="154" rx="8" ry="10" fill="' + INK + '"/>',
      sad: '<path d="M88 158Q100 146 112 158" stroke="' + INK + '" stroke-width="5" stroke-linecap="round" fill="none"/>'
    };
    m.wave = m.happy;
    out += m[mood] || m.idle;
    // extras
    if (o.extra === 'glasses' && !closed) out += '<g fill="none" stroke="' + INK + '" stroke-width="4"><circle cx="75" cy="114" r="22"/><circle cx="125" cy="114" r="22"/><path d="M97 112h6"/></g>';
    if (o.extra === 'bowtie') out += '<path d="M100 182L80 172V194ZM100 182L120 172V194Z" fill="#ff6b6b" stroke="' + INK + '" stroke-width="4" stroke-linejoin="round"/><circle cx="100" cy="182" r="5" fill="' + INK + '"/>';
    return out;
  }

  function mascotSVG(o, mood, cool) {
    var fill = safeColor(o.color);
    var svg = '<svg viewBox="0 0 200 210" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">' +
      '<ellipse class="sb-shadow" cx="100" cy="202" rx="56" ry="7" fill="' + INK + '" opacity=".12"/>' +
      '<g class="sb-body">' +
      '<g class="sb-arm"><ellipse cx="176" cy="132" rx="11" ry="24" fill="' + fill + '" stroke="' + INK + '" stroke-width="5"/></g>' +
      bodySVG(o.shape, fill, INK) +
      '<path d="M60 84Q72 70 92 68" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity=".45"/>' +
      '<g class="sb-face">' + faceSVG(o, mood) + '</g>' +
      (cool && mood !== 'sleep' ? '<g class="sb-shades"><path d="M50 104h44v10q0 16-22 16t-22-16ZM106 104h44v10q0 16-22 16t-22-16Z" fill="' + INK + '"/><path d="M48 104h104" stroke="' + INK + '" stroke-width="5"/><path d="M58 110l10 0" stroke="#fff" stroke-width="3" opacity=".6"/></g>' : '') +
      hatSVG(o.hat) +
      '</g>' +
      (mood === 'sleep' ? '<g class="sb-zzz" fill="' + INK + '" font-family="system-ui,sans-serif" font-weight="800"><text x="150" y="60" font-size="22">z</text><text x="166" y="38" font-size="16">z</text></g>' : '') +
      (mood === 'confused' ? '<text x="152" y="62" font-family="system-ui,sans-serif" font-weight="800" font-size="34" fill="' + INK + '">?</text>' : '') +
      '</svg>';
    return svg;
  }

  /* ------------------------------------------------------------- styles */

  var CSS = [
    ':host{all:initial;position:fixed;z-index:2147483000;bottom:18px;right:18px;font:500 14px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;color:' + INK + '}',
    ':host([data-pos="bottom-left"]){right:auto;left:18px}',
    ':host([data-pos="inline"]){position:relative;bottom:auto;right:auto;display:inline-block}',
    '.wrap{position:relative;display:flex;flex-direction:column;align-items:flex-end}',
    ':host([data-pos="bottom-left"]) .wrap{align-items:flex-start}',
    ':host([data-pos="inline"]) .wrap{align-items:center}',
    '.poke{all:unset;cursor:pointer;display:block;width:100%;border-radius:50%;-webkit-tap-highlight-color:transparent}',
    '.poke:focus-visible{outline:3px solid #4d7cff;outline-offset:4px}',
    'svg{display:block;width:100%;height:auto;overflow:visible}',
    '.sb-body{transform-origin:100px 200px;transition:transform .25s cubic-bezier(.3,1.6,.5,1)}',
    '.poke:hover .sb-body{transform:scale(1.04,.97)}',
    '.sb-sprite{width:100%;aspect-ratio:1;background-size:400% 300%;background-repeat:no-repeat;transform-origin:50% 100%}',
    '.sb-pupils{transition:transform .12s ease-out}',
    '.sb-eyes{transform-box:fill-box;transform-origin:center}',
    '.blink .sb-eyes{animation:blink .16s ease-in-out}',
    '@keyframes blink{50%{transform:scaleY(.08)}}',
    '.sb-arm{transform-origin:168px 150px;transform:rotate(30deg);opacity:0}',
    '.m-wave .sb-arm{opacity:1;animation:wave .5s ease-in-out 3 alternate}',
    '@keyframes wave{from{transform:rotate(-20deg)}to{transform:rotate(-70deg)}}',
    '.m-happy .sb-body{animation:hop .45s cubic-bezier(.3,1.5,.5,1) 2}',
    '@keyframes hop{50%{transform:translateY(-22px) scale(.96,1.05)}}',
    '.m-poke .sb-body{animation:squish .35s ease-out}',
    '@keyframes squish{30%{transform:scale(1.12,.86)}70%{transform:scale(.95,1.06)}}',
    '.m-worried .sb-body{animation:shiver .08s linear 6 alternate}',
    '@keyframes shiver{to{transform:translateX(3px)}}',
    '.m-sleep .sb-body{animation:breathe 3s ease-in-out infinite}',
    '@keyframes breathe{50%{transform:scale(1.03,.97)}}',
    '.sb-zzz{animation:float 2.4s ease-in-out infinite}',
    '@keyframes float{50%{transform:translateY(-6px)}}',
    '.bubble{position:absolute;bottom:calc(100% + 10px);right:0;max-width:240px;width:max-content;background:#fff;border:2.5px solid ' + INK + ';border-radius:16px 16px 4px 16px;padding:9px 13px;box-shadow:3px 4px 0 ' + INK + ';opacity:0;transform:translateY(6px) scale(.96);transform-origin:bottom right;transition:opacity .18s,transform .22s cubic-bezier(.3,1.4,.5,1);pointer-events:none}',
    ':host([data-pos="bottom-left"]) .bubble{right:auto;left:0;border-radius:16px 16px 16px 4px;transform-origin:bottom left}',
    ':host([data-pos="inline"]) .bubble{right:50%;transform:translate(50%,6px) scale(.96);border-radius:16px}',
    '.bubble.show{opacity:1;transform:none;pointer-events:auto}',
    ':host([data-pos="inline"]) .bubble.show{transform:translate(50%,0)}',
    '.bubble a{color:#3a5cff;font-weight:700}',
    '.close{all:unset;position:absolute;top:-4px;right:-4px;width:22px;height:22px;border-radius:50%;background:#fff;border:2px solid ' + INK + ';font:700 13px/18px system-ui;text-align:center;cursor:pointer;opacity:0;transition:opacity .15s}',
    ':host([data-pos="bottom-left"]) .close{right:auto;left:-4px}',
    '.wrap:hover .close,.close:focus-visible{opacity:1}',
    '.close:focus-visible{outline:3px solid #4d7cff}',
    '.confetti{position:absolute;left:50%;top:40%;width:8px;height:12px;border-radius:2px;pointer-events:none;animation:pop .9s cubic-bezier(.2,.7,.4,1) forwards}',
    '@keyframes pop{to{transform:translate(var(--x),var(--y)) rotate(var(--r));opacity:0}}',
    '@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.m-wave .sb-arm{transform:rotate(-50deg)}}'
  ].join('');

  /* ------------------------------------------------------------ the buddy */

  var instances = [];

  function Buddy(options) {
    this.o = Object.assign({}, DEFAULTS, options || {});
    this.mood = 'idle';
    this.cool = false;
    this._timers = {};
    this._off = [];
    this._tipIndex = 0;
    this._build();
    if (this.o.events) this._listen();
    else this._trackCursor();
    this._blinkLoop();
    instances.push(this);
  }

  Buddy.prototype._build = function () {
    var o = this.o, self = this;
    if (o.dismissible && o.position !== 'inline') {
      try { if (sessionStorage.getItem('sitebuddy:hidden') === '1') { this.hidden = true; } } catch (e) {}
    }
    var host = document.createElement('site-buddy');
    host.setAttribute('data-pos', o.position);
    var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    root.innerHTML = '<style>' + CSS + '</style>' +
      '<div class="wrap" style="width:' + (+o.size || 120) + 'px">' +
      '<div class="bubble" role="status" aria-live="polite"></div>' +
      '<button class="poke" type="button"></button>' +
      (o.dismissible && o.position !== 'inline' ? '<button class="close" type="button" aria-label="Hide ' + escapeHTML(o.name) + '">×</button>' : '') +
      '</div>';
    this.host = host;
    this.root = root;
    this.wrap = root.querySelector('.wrap');
    this.btn = root.querySelector('.poke');
    this.bubble = root.querySelector('.bubble');
    this.btn.setAttribute('aria-label', 'Poke ' + o.name);
    this.btn.addEventListener('click', function () { self.poke(); });
    var close = root.querySelector('.close');
    if (close) close.addEventListener('click', function () { self.hide(); });

    var parent = document.body;
    if (o.position === 'inline' && o.target) {
      parent = typeof o.target === 'string' ? document.querySelector(o.target) : o.target;
    }
    (parent || document.body).appendChild(host);
    if (this.hidden) host.style.display = 'none';
    this._render();
  };

  Buddy.prototype._render = function () {
    this.btn.className = 'poke m-' + this.mood;
    if (this.o.sprite) {
      if (!this.sprite || this._spriteSrc !== this.o.sprite || !this.sprite.isConnected) {
        this.btn.innerHTML = '<div class="sb-body sb-sprite"></div>';
        this.sprite = this.btn.firstChild;
        this.sprite.style.backgroundImage = 'url("' + String(this.o.sprite).replace(/["\\\n]/g, '') + '")';
        this._spriteSrc = this.o.sprite;
      }
      this.pupils = null;
      this._frame();
      return;
    }
    this.sprite = null;
    this.btn.innerHTML = mascotSVG(this.o, this.mood, this.cool);
    this.pupils = this.btn.querySelector('.sb-pupils');
    if (this._look) this._applyLook(this._look);
  };

  // Show the right frame of a face sheet for the current mood, gaze and blink.
  Buddy.prototype._frame = function () {
    if (!this.sprite) return;
    var name = this.mood === 'idle' ? (this._blinking ? 'sleep' : (this._dir || 'center')) : (MOOD_FRAME[this.mood] || 'center');
    var i = Math.max(0, FRAMES.indexOf(name));
    this.sprite.style.backgroundPosition = (i % 4) / 3 * 100 + '% ' + Math.floor(i / 4) / 2 * 100 + '%';
  };

  /* ---- public API ---- */

  Buddy.prototype.set = function (opts) {
    Object.assign(this.o, opts || {});
    if (opts && opts.size) this.wrap.style.width = (+opts.size || 120) + 'px';
    if (opts && opts.name) this.btn.setAttribute('aria-label', 'Poke ' + this.o.name);
    this._render();
    return this;
  };

  // react('happy' | 'worried' | 'sleep' | 'wave' | 'confused' | 'poke' | 'sad' | 'idle', ms)
  Buddy.prototype.react = function (mood, ms) {
    var self = this;
    clearTimeout(this._timers.mood);
    this.mood = mood;
    this._render();
    if (mood === 'happy') this._confetti();
    if (mood !== 'idle' && mood !== 'sleep' && ms !== 0) {
      this._timers.mood = setTimeout(function () { self.react('idle'); }, ms || 2200);
    }
    return this;
  };

  Buddy.prototype.say = function (text, ms, link) {
    var self = this, b = this.bubble;
    b.textContent = text;
    if (link && link.href) {
      var a = document.createElement('a');
      a.href = link.href;
      a.textContent = link.text || link.href;
      b.appendChild(document.createTextNode(' '));
      b.appendChild(a);
    }
    b.classList.add('show');
    clearTimeout(this._timers.say);
    this._timers.say = setTimeout(function () { b.classList.remove('show'); }, ms || 3800);
    return this;
  };

  Buddy.prototype.pointAt = function (target, text) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) return this;
    var r = el.getBoundingClientRect();
    this.lookAt(r.left + r.width / 2, r.top + r.height / 2, 4000);
    var prev = el.style.outline, prevOff = el.style.outlineOffset;
    el.style.outline = '3px dashed #4d7cff';
    el.style.outlineOffset = '4px';
    setTimeout(function () { el.style.outline = prev; el.style.outlineOffset = prevOff; }, 3000);
    if (text) this.say(text, 4000);
    return this;
  };

  Buddy.prototype.lookAt = function (x, y, holdMs) {
    var self = this;
    this._look = { x: x, y: y };
    this._applyLook(this._look);
    this._holdLook = Date.now() + (holdMs || 0);
    if (holdMs) setTimeout(function () { if (Date.now() >= self._holdLook) self._look = null; }, holdMs);
    return this;
  };

  Buddy.prototype.poke = function () {
    var tips = this.o.tips || [];
    if (this.mood === 'sleep') { this.react('poke', 900); this.say('Oh! I was just resting my eyes.'); return this; }
    this.react('poke', 700);
    if (tips.length) { this.say(tips[this._tipIndex % tips.length]); this._tipIndex++; }
    return this;
  };

  Buddy.prototype.hide = function () {
    this.host.style.display = 'none';
    try { sessionStorage.setItem('sitebuddy:hidden', '1'); } catch (e) {}
    return this;
  };

  Buddy.prototype.show = function () {
    this.host.style.display = '';
    try { sessionStorage.removeItem('sitebuddy:hidden'); } catch (e) {}
    return this;
  };

  Buddy.prototype.destroy = function () {
    this._off.forEach(function (f) { f(); });
    for (var k in this._timers) clearTimeout(this._timers[k]);
    clearTimeout(this._blinkT);
    if (this.host.parentNode) this.host.parentNode.removeChild(this.host);
    instances.splice(instances.indexOf(this), 1);
  };

  /* ---- internals ---- */

  Buddy.prototype._on = function (target, type, fn, opts) {
    target.addEventListener(type, fn, opts);
    this._off.push(function () { target.removeEventListener(type, fn, opts); });
  };

  Buddy.prototype._applyLook = function (p) {
    if (!this.pupils && !this.sprite) return;
    var r = this.btn.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height * 0.54;
    var dx = p.x - cx, dy = p.y - cy;
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (this.sprite) {
      var dir = d < r.width * 0.6 ? 'center' :
        Math.abs(dx) > Math.abs(dy) * 1.2 ? (dx < 0 ? 'left' : 'right') : (dy < 0 ? 'up' : 'down');
      if (dir !== this._dir) { this._dir = dir; this._frame(); }
      return;
    }
    var max = this.o.eyes === 'dot' ? 5 : 7;
    var k = Math.min(1, d / 160) * max;
    this.pupils.style.transform = 'translate(' + (dx / d * k).toFixed(2) + 'px,' + (dy / d * k).toFixed(2) + 'px)';
  };

  Buddy.prototype._trackCursor = function () {
    if (!finePointer) return;
    var self = this, raf = 0, last;
    this._on(document, 'pointermove', function (e) {
      last = e;
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        if (Date.now() < (self._holdLook || 0)) return;
        self._look = { x: last.clientX, y: last.clientY };
        self._applyLook(self._look);
      });
    }, { passive: true });
  };

  Buddy.prototype._blinkLoop = function () {
    var self = this;
    var next = function () {
      self._blinkT = setTimeout(function () {
        if (self.sprite) {
          if (self.mood === 'idle') {
            self._blinking = true; self._frame();
            setTimeout(function () { self._blinking = false; self._frame(); }, 140);
          }
        } else if (self.mood === 'idle' || self.mood === 'worried' || self.mood === 'confused') {
          self.btn.classList.add('blink');
          setTimeout(function () { self.btn.classList.remove('blink'); }, 170);
        }
        next();
      }, 2200 + Math.random() * 3500);
    };
    next();
  };

  Buddy.prototype._confetti = function () {
    if (reduceMotion) return;
    var colors = ['#ff6b6b', '#ffd43b', '#4d7cff', '#38d39f', '#b07bff', '#ff8fb1'];
    for (var i = 0; i < 18; i++) {
      var c = document.createElement('i');
      c.className = 'confetti';
      var ang = Math.random() * Math.PI * 2, dist = 50 + Math.random() * 70;
      c.style.background = colors[i % colors.length];
      c.style.setProperty('--x', Math.cos(ang) * dist + 'px');
      c.style.setProperty('--y', Math.sin(ang) * dist - 40 + 'px');
      c.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg');
      this.wrap.appendChild(c);
      setTimeout(function (n) { return function () { n.remove(); }; }(c), 1000);
    }
  };

  Buddy.prototype._listen = function () {
    var self = this, o = this.o;
    this._trackCursor();

    // Form mistakes → worried. "invalid" does not bubble, so listen in the capture phase.
    var lastInvalid = 0;
    this._on(document, 'invalid', function () {
      if (Date.now() - lastInvalid < 1500) return;
      lastInvalid = Date.now();
      self.react('worried', 2600).say('Hmm, something in that form needs a fix.');
    }, true);

    // Successful submit → celebrate.
    this._on(document, 'submit', function () {
      self.react('happy', 2400).say('Sent! Nice one.');
    }, true);

    // Add to cart / anything marked data-buddy="celebrate".
    this._on(document, 'click', function (e) {
      var t = e.target && e.target.closest && e.target.closest(o.celebrateOn);
      if (t) self.react('happy', 2400).say(t.getAttribute('data-buddy-say') || 'Great pick!');
    }, true);

    // Custom events: window.dispatchEvent(new CustomEvent('sitebuddy', { detail: { mood, say } }))
    this._on(global, 'sitebuddy', function (e) {
      var d = e.detail || {};
      if (d.mood) self.react(d.mood, d.ms);
      if (d.say) self.say(d.say, d.ms);
    });

    // Idle → sleep. Any activity wakes it up.
    if (o.idle > 0) {
      var wake = function () {
        clearTimeout(self._timers.idle);
        if (self.mood === 'sleep') self.react('poke', 600);
        self._timers.idle = setTimeout(function () { self.react('sleep'); }, o.idle);
      };
      ['pointermove', 'keydown', 'scroll', 'touchstart'].forEach(function (t) {
        self._on(global, t, wake, { passive: true });
      });
      wake();
    }

    // Scrolled to the very bottom → wave.
    var waved = false;
    this._on(global, 'scroll', function () {
      var bottom = global.innerHeight + global.scrollY >= document.documentElement.scrollHeight - 40;
      if (bottom && !waved) { waved = true; self.react('wave', 1800).say('You made it to the end!'); }
      if (!bottom && global.scrollY < document.documentElement.scrollHeight - global.innerHeight - 400) waved = false;
    }, { passive: true });

    // Back from another tab → welcome back.
    var leftAt = 0;
    this._on(document, 'visibilitychange', function () {
      if (document.hidden) { leftAt = Date.now(); return; }
      if (leftAt && Date.now() - leftAt > 8000) self.react('happy', 1600).say('Welcome back!');
    });

    // Cursor heads for the tab bar → one gentle exit message per visit.
    if (o.exitMessage && finePointer) {
      var shown = false;
      this._on(document, 'mouseout', function (e) {
        if (shown || e.relatedTarget || e.clientY > 10) return;
        shown = true;
        self.react('sad', 2600).say(o.exitMessage, 5000);
      });
    }

    // Dark page → sunglasses.
    if (o.darkMode === 'on') { this.cool = true; this._render(); }
    else if (o.darkMode === 'auto') {
      var mq = global.matchMedia && global.matchMedia('(prefers-color-scheme: dark)');
      var check = function () {
        var h = document.documentElement, b = document.body;
        var cls = /(^|\s)(dark|dark-mode|theme-dark)(\s|$)/;
        var theme = h.getAttribute('data-theme');
        var dark = theme === 'dark' || cls.test(h.className) || cls.test(b.className) ||
          (theme == null && pageLooksDark());
        if (dark !== self.cool) { self.cool = dark; self._render(); }
      };
      if (mq && mq.addEventListener) mq.addEventListener('change', check);
      var mo = new MutationObserver(check);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
      mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
      this._off.push(function () { mo.disconnect(); });
      check();
    }

    // 404 page → confused, with a way home.
    var is404 = o.notFound === true || (o.notFound === 'auto' && /\b404\b|not found/i.test(document.title));
    if (is404) {
      setTimeout(function () {
        self.react('confused', 0).say('This page went missing.', 9000, { href: o.homeUrl, text: 'Back to the home page' });
      }, 600);
    } else if (o.greeting) {
      setTimeout(function () { self.react('wave', 1600).say(o.greeting); }, 900);
    }
  };

  function pageLooksDark() {
    var bg = getComputedStyle(document.body).backgroundColor;
    var m = bg && bg.match(/\d+(\.\d+)?/g);
    if (!m || (m[3] !== undefined && +m[3] === 0)) return false;
    return (0.299 * m[0] + 0.587 * m[1] + 0.114 * m[2]) < 110;
  }

  function escapeHTML(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* -------------------------------------------------------------- export */

  var SiteBuddy = {
    version: '0.1.0',
    defaults: DEFAULTS,
    create: function (opts) { return new Buddy(opts); },
    render: function (opts, mood) { return mascotSVG(Object.assign({}, DEFAULTS, opts), mood || 'idle', false); },
    instances: instances
  };
  global.SiteBuddy = SiteBuddy;

  // Auto-start from the script tag: <script src="sitebuddy.js" data-shape="cat" data-color="#ffc93c"></script>
  var script = document.currentScript;
  function auto() {
    if (!script || script.hasAttribute('data-manual')) return;
    var d = script.dataset, opts = {};
    if (d.config) { try { opts = JSON.parse(d.config); } catch (e) {} }
    Object.keys(d).forEach(function (k) {
      if (k === 'config' || k === 'manual') return;
      var v = d[k];
      if (v === 'true') v = true; else if (v === 'false') v = false;
      else if (/^\d+$/.test(v)) v = +v;
      else if (k === 'tips') v = v.split('|');
      opts[k] = v;
    });
    if (global.SiteBuddyConfig) opts = Object.assign({}, global.SiteBuddyConfig, opts);
    SiteBuddy.main = new Buddy(opts);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
})(window);
