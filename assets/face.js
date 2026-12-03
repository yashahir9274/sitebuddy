/*
 * Face studio for the builder: turns a person's face into a 4 x 3 face sheet
 * that sitebuddy.js plays as a mascot.
 *   - Selfie: the webcam takes 12 photos. Nothing leaves the browser.
 *   - AI from one photo: the visitor's own OpenAI key draws all 12 frames.
 *     The key is sent only to api.openai.com, never to our site.
 */
(function () {
  'use strict';

  var CELL = 256, COLS = 4, ROWS = 3;
  var FRAMES = [
    { id: 'center',   label: 'Straight',  selfie: 'Look straight at the camera.',             ai: 'looking straight at the viewer with a calm, friendly face' },
    { id: 'left',     label: 'Left',      selfie: 'Look at the left edge of your screen.',     ai: 'head and eyes turned toward the LEFT side of the image' },
    { id: 'right',    label: 'Right',     selfie: 'Look at the right edge of your screen.',    ai: 'head and eyes turned toward the RIGHT side of the image' },
    { id: 'up',       label: 'Up',        selfie: 'Look up at the top of your screen.',        ai: 'head tilted up, eyes looking up' },
    { id: 'down',     label: 'Down',      selfie: 'Look down at your keyboard.',               ai: 'head tilted down, eyes looking down' },
    { id: 'happy',    label: 'Happy',     selfie: 'Give a big smile.',                         ai: 'very happy, big open smile, eyes squeezed with joy' },
    { id: 'worried',  label: 'Worried',   selfie: 'Look worried.',                             ai: 'worried, eyebrows raised in the middle, small wobbly mouth' },
    { id: 'sleep',    label: 'Asleep',    selfie: 'Close your eyes. It waits 3 seconds.',      ai: 'eyes fully closed, asleep, relaxed mouth' },
    { id: 'poke',     label: 'Surprised', selfie: 'Look surprised.',                           ai: 'surprised, eyes wide open, small round open mouth' },
    { id: 'confused', label: 'Confused',  selfie: 'Look confused.',                            ai: 'confused, one eyebrow raised, mouth pulled to one side' },
    { id: 'sad',      label: 'Sad',       selfie: 'Look a little sad.',                        ai: 'a little sad, slight frown, eyebrows tilted' },
    { id: 'wave',     label: 'Wave',      selfie: 'Smile and wave next to your face.',         ai: 'happy smile with one hand raised next to the face, waving' }
  ];
  // How each style is drawn. "photo" keeps the real photo and only changes the expression.
  var STYLES = {
    photo: 'the real photograph itself: photorealistic, the same camera look, lighting, skin texture and colours as the photo, not a drawing',
    cartoon: 'a clean cartoon portrait that is a faithful likeness: real proportions, the same face, drawn with smooth colours and a dark outline',
    chibi: 'a cute chibi cartoon sticker with a slightly bigger head and a thick dark outline, still clearly the same person',
    clay: 'a soft 3D clay figure with gentle studio lighting, still clearly the same person',
    pixel: 'crisp pixel art in a 64 by 64 pixel style with a dark outline, still clearly the same person',
    flat: 'a flat vector illustration with bold shapes and no gradients, still clearly the same person'
  };

  // Said in every request so the face never drifts away from the person in the photo.
  var IDENTITY = 'It must be the exact same person as in the photo, instantly recognisable to their friends. ' +
    'Copy their exact face: face shape, jawline, eye shape and colour, eyebrows, nose, lips, ears, skin tone, ' +
    'moles and marks, age, hairline, hair style and colour, beard or moustache, glasses and jewellery, and the clothes visible at the shoulders. ' +
    'Do not beautify, slim, de-age, change ethnicity or swap any feature. ';

  var $ = function (id) { return document.getElementById(id); };
  var frames = new Array(FRAMES.length).fill(null); // canvases, CELL x CELL
  var ctx;      // { onSheet(dataUrl|null), buddy }
  var ref = null; // alignment reference from the first AI frame
  var working = {}; // frames being drawn right now

  /* ------------------------------------------------------------ sheet */

  function buildSheet() {
    var done = frames.filter(Boolean).length;
    renderThumbs();
    $('faceDownload').disabled = done < FRAMES.length;
    $('faceCount').textContent = done + ' of ' + FRAMES.length + ' faces ready';
    if (!frames[0]) { ctx.onSheet(null); return; }
    var c = document.createElement('canvas');
    c.width = CELL * COLS; c.height = CELL * ROWS;
    var g = c.getContext('2d');
    FRAMES.forEach(function (f, i) {
      // Missing frames borrow the straight face so the preview never shows a hole.
      var src = frames[i] || frames[0];
      g.drawImage(src, (i % COLS) * CELL, Math.floor(i / COLS) * CELL);
    });
    ctx.onSheet(c.toDataURL('image/png'));
  }

  function renderThumbs() {
    var box = $('faceFrames');
    box.innerHTML = '';
    FRAMES.forEach(function (f, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'face-cell' + (frames[i] ? ' done' : '') + (i === selfieStep && mode === 'selfie' ? ' current' : '') + (working[i] ? ' working' : '');
      b.setAttribute('aria-label', (frames[i] ? 'Redo ' : 'Make ') + f.label);
      if (frames[i]) { var im = new Image(); im.src = frames[i].toDataURL(); im.alt = ''; b.appendChild(im); }
      var s = document.createElement('span'); s.textContent = f.label; b.appendChild(s);
      b.addEventListener('click', function () { redo(i); });
      box.appendChild(b);
    });
  }

  function redo(i) {
    if (mode === 'selfie') { selfieStep = i; showStep(); renderThumbs(); }
    else if (frames[0] || i === 0) generateOne(i);
  }

  /* ------------------------------------------------------------ selfie */

  var stream = null, selfieStep = 0, mode = 'selfie', counting = false;

  function showStep() {
    var f = FRAMES[selfieStep];
    $('camSay').textContent = f ? f.selfie : 'All 12 done. Click any face below to retake it.';
    $('camShoot').disabled = !stream || !f;
  }

  function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setStatus('selfieStatus', 'This browser cannot use a camera. Try Chrome, Edge, Safari or Firefox.', true); return;
    }
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 } }, audio: false })
      .then(function (s) {
        stream = s;
        $('camVideo').srcObject = s;
        $('camBox').classList.add('on');
        $('camStart').hidden = true;
        setStatus('selfieStatus', '');
        showStep();
        $('camShoot').focus();
      })
      .catch(function (e) {
        setStatus('selfieStatus', e && e.name === 'NotAllowedError'
          ? 'Camera access was blocked. Allow the camera in your browser\'s address bar, then click Start camera again.'
          : 'No camera found. Plug one in, or use "AI from one photo" instead.', true);
      });
  }

  function stopCamera() {
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null;
    $('camBox').classList.remove('on');
    $('camStart').hidden = false;
    showStep();
  }

  function shoot() {
    if (!stream || counting || selfieStep >= FRAMES.length) return;
    counting = true;
    var n = 3, cd = $('camCount');
    var tick = function () {
      if (n === 0) {
        cd.textContent = '';
        frames[selfieStep] = captureFrame($('camVideo'));
        $('camBox').classList.add('flash');
        setTimeout(function () { $('camBox').classList.remove('flash'); }, 180);
        var next = frames.findIndex(function (f, i) { return !f && i > selfieStep; });
        if (next < 0) next = frames.findIndex(function (f) { return !f; });
        selfieStep = next < 0 ? FRAMES.length : next;
        counting = false;
        showStep();
        buildSheet();
        return;
      }
      cd.textContent = n--;
      setTimeout(tick, 700);
    };
    tick();
  }

  // Square crop from the middle of the video, mirrored like the preview,
  // cut into a round sticker with a white ring and a dark outline.
  function captureFrame(video) {
    var vw = video.videoWidth, vh = video.videoHeight, side = Math.min(vw, vh) * 0.8;
    var sx = (vw - side) / 2, sy = (vh - side) / 2 - side * 0.04;
    var c = document.createElement('canvas'); c.width = c.height = CELL;
    var g = c.getContext('2d'), r = CELL / 2 - 10;
    g.save();
    g.beginPath(); g.arc(CELL / 2, CELL / 2, r, 0, Math.PI * 2); g.clip();
    g.translate(CELL, 0); g.scale(-1, 1);
    g.drawImage(video, sx, Math.max(0, sy), side, side, 0, 0, CELL, CELL);
    g.restore();
    g.lineWidth = 8; g.strokeStyle = '#fff';
    g.beginPath(); g.arc(CELL / 2, CELL / 2, r, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 4; g.strokeStyle = '#1d2420';
    g.beginPath(); g.arc(CELL / 2, CELL / 2, r + 5, 0, Math.PI * 2); g.stroke();
    return c;
  }

  /* ------------------------------------------------------------ AI from one photo */

  var photoBlob = null, baseBlob = null, busy = 0;

  function loadPhoto(file) {
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      setStatus('aiStatus', 'Use a JPG, PNG or WebP photo.', true); return;
    }
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      // Square, 1024 px PNG: what the image API expects.
      var side = Math.min(img.width, img.height), c = document.createElement('canvas');
      c.width = c.height = 1024;
      c.getContext('2d').drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 1024, 1024);
      c.toBlob(function (b) { photoBlob = b; updateGenerate(); }, 'image/png');
      $('aiPhotoPreview').src = c.toDataURL('image/jpeg', .8);
      $('aiPhotoPreview').hidden = false;
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }

  function key() { return $('aiKey').value.trim(); }

  // Ask OpenAI which image models this key can use, newest first, and fill the dropdown.
  var modelsFor = '', modelTimer = 0;
  function loadModels() {
    var k = key();
    if (!/^sk-/.test(k) || k === modelsFor) return;
    modelsFor = k;
    var note = $('aiModelNote');
    note.textContent = 'Checking which image models your key can use...';
    fetch('https://api.openai.com/v1/models', { headers: { Authorization: 'Bearer ' + k } })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) throw new Error((j.error && j.error.message) || ('error ' + r.status));
          return (j.data || []).map(function (m) { return m.id; });
        });
      })
      .then(function (ids) {
        // Image models that can edit a photo and keep a transparent background.
        var image = ids.filter(function (id) { return /^gpt-image/i.test(id); });
        image.sort(function (a, b) {
          var mini = /mini/.test(a) - /mini/.test(b);
          return mini || b.localeCompare(a, undefined, { numeric: true });
        });
        if (!image.length) {
          note.textContent = 'Your key has no image models yet. OpenAI may need you to verify your organization (Settings, Organization) before image models appear.';
          note.classList.add('error-text');
          return;
        }
        var sel = $('aiModel');
        sel.innerHTML = '';
        image.forEach(function (id) {
          var o = document.createElement('option');
          o.value = o.textContent = id;
          sel.appendChild(o);
        });
        note.classList.remove('error-text');
        note.textContent = image.length + ' image model' + (image.length > 1 ? 's' : '') + ' found. The newest is picked.';
      })
      .catch(function (e) {
        modelsFor = '';
        note.classList.add('error-text');
        note.textContent = /incorrect api key|invalid/i.test(e.message)
          ? 'OpenAI did not accept this key. Copy it again from your API keys page.'
          : 'Could not load models: ' + e.message;
      });
  }

  function updateGenerate() {
    $('aiGo').disabled = busy > 0 || !photoBlob || !/^sk-/.test(key());
  }

  function styleKey() { return document.querySelector('input[name="aiStyle"]:checked').value; }

  function extra() {
    var t = $('aiExtra').value.trim();
    return t ? ' Extra instructions from the person: ' + t.slice(0, 600) : '';
  }

  function promptFor(i) {
    var style = STYLES[styleKey()];
    if (i === 0) {
      return 'Image 1 is a photo of a real person. Make a head-and-shoulders portrait of this person as ' + style + '. ' +
        IDENTITY +
        'Centred, facing the viewer, ' + FRAMES[0].ai + '. Remove the background: transparent background. No text, no frame, no shadow.' +
        extra();
    }
    return 'Image 1 is a photo of a real person. Image 2 is the finished portrait of that same person. ' +
      'Make a new version of image 2: the same person, the same style, colours, clothes, size and position in the frame as image 2. ' +
      IDENTITY +
      'Change only the facial expression and head pose to: ' + FRAMES[i].ai + '. Everything else stays identical. ' +
      'Transparent background. No text, no frame, no shadow.' +
      extra();
  }

  // input_fidelity "high" tells the model to keep faces from the input images. Some models do not
  // accept it; if one refuses, we remember that and send the request again without it.
  var noFidelity = {};

  function callOpenAI(inputs, prompt) {
    var model = $('aiModel').value.trim() || 'gpt-image-1';
    var fd = new FormData();
    fd.append('model', model);
    inputs.forEach(function (b, n) { fd.append(inputs.length > 1 ? 'image[]' : 'image', b, 'image' + (n + 1) + '.png'); });
    fd.append('prompt', prompt);
    fd.append('size', '1024x1024');
    fd.append('background', 'transparent');
    fd.append('quality', $('aiQuality').value);
    if (!noFidelity[model]) fd.append('input_fidelity', 'high');
    fd.append('n', '1');
    return fetch('https://api.openai.com/v1/images/edits', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + key() },
      body: fd
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) {
          var msg = (j.error && j.error.message) || ('OpenAI answered with error ' + r.status + '.');
          if (!noFidelity[model] && /input_fidelity/i.test(msg)) {
            noFidelity[model] = true;
            return callOpenAI(inputs, prompt);
          }
          if (/model/i.test(msg) && /(does not exist|not found|not supported|invalid)/i.test(msg)) msg += ' Pick another model from the Image model list.';
          if (/verif/i.test(msg)) msg += ' Verify your organization in OpenAI Settings, Organization, then try again.';
          throw new Error(msg);
        }
        var b64 = j.data && j.data[0] && j.data[0].b64_json;
        if (!b64) throw new Error('OpenAI sent back no image. Check the model name.');
        return 'data:image/png;base64,' + b64;
      });
    });
  }

  function loadImg(src) {
    return new Promise(function (res, rej) { var i = new Image(); i.onload = function () { res(i); }; i.onerror = rej; i.src = src; });
  }

  // Find the drawing inside the transparent image: its box, and the middle of its lower part (neck and shoulders).
  function measure(img) {
    var c = document.createElement('canvas'); c.width = c.height = CELL;
    var g = c.getContext('2d'); g.drawImage(img, 0, 0, CELL, CELL);
    var d = g.getImageData(0, 0, CELL, CELL).data;
    var x0 = CELL, y0 = CELL, x1 = -1, y1 = -1, x, y;
    for (y = 0; y < CELL; y++) for (x = 0; x < CELL; x++) {
      if (d[(y * CELL + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) return { x0: 0, y0: 0, x1: CELL - 1, y1: CELL - 1, cx: CELL / 2 };
    var band = y1 - (y1 - y0) * 0.25, sum = 0, n = 0;
    for (y = Math.floor(band); y <= y1; y++) for (x = x0; x <= x1; x++) {
      if (d[(y * CELL + x) * 4 + 3] > 24) { sum += x; n++; }
    }
    return { x0: x0, y0: y0, x1: x1, y1: y1, cx: n ? sum / n : (x0 + x1) / 2 };
  }

  // Put every frame at the same scale and anchor as the first, so the head never jumps between faces.
  function placeFrame(img, i) {
    var m = measure(img);
    if (i === 0 || !ref) {
      var size = Math.max(m.x1 - m.x0, m.y1 - m.y0) || CELL;
      ref = { s: Math.min(1.25, (CELL - 16) / size) };
    }
    var c = document.createElement('canvas'); c.width = c.height = CELL;
    var g = c.getContext('2d');
    g.translate(CELL / 2, CELL - 6);
    g.scale(ref.s, ref.s);
    g.translate(-m.cx, -m.y1);
    g.drawImage(img, 0, 0, CELL, CELL);
    return c;
  }

  function generateOne(i) {
    if (!/^sk-/.test(key())) { setStatus('aiStatus', 'Paste your OpenAI key first.', true); return Promise.resolve(); }
    if (!photoBlob) { setStatus('aiStatus', 'Choose a photo first.', true); return Promise.resolve(); }
    if (i > 0 && !baseBlob) { setStatus('aiStatus', 'Make the straight face first.', true); return Promise.resolve(); }
    // Every face gets the original photo, so the likeness comes from you, not from an earlier drawing.
    var inputs = i === 0 ? [photoBlob] : [photoBlob, baseBlob];
    busy++; updateGenerate();
    markCell(i, 'working');
    return callOpenAI(inputs, promptFor(i))
      .then(loadImg)
      .then(function (img) {
        frames[i] = placeFrame(img, i);
        delete working[i];
        if (i === 0) {
          return new Promise(function (res) {
            var c = document.createElement('canvas'); c.width = c.height = 1024;
            c.getContext('2d').drawImage(img, 0, 0, 1024, 1024);
            c.toBlob(function (b) { baseBlob = b; res(); }, 'image/png');
          });
        }
      })
      .then(function () { buildSheet(); })
      .catch(function (e) {
        markCell(i, '');
        setStatus('aiStatus', FRAMES[i].label + ': ' + e.message, true);
        throw e;
      })
      .finally(function () { busy--; updateGenerate(); });
  }

  function markCell(i, cls) {
    if (cls === 'working') working[i] = true; else delete working[i];
    var cell = $('faceFrames').children[i];
    if (cell) cell.classList.toggle('working', cls === 'working');
  }

  function generateAll() {
    if ($('aiRemember').checked) { try { localStorage.setItem('sitebuddy:openaiKey', key()); } catch (e) {} }
    frames = new Array(FRAMES.length).fill(null); ref = null; baseBlob = null;
    buildSheet();
    setStatus('aiStatus', 'Drawing the straight face first. This can take up to a minute.');
    generateOne(0).then(function () {
      setStatus('aiStatus', 'Now drawing the other 11 faces, three at a time.');
      var queue = FRAMES.map(function (f, i) { return i; }).slice(1), failed = 0;
      var worker = function () {
        var i = queue.shift();
        if (i === undefined) return Promise.resolve();
        return generateOne(i).catch(function () { failed++; }).then(worker);
      };
      return Promise.all([worker(), worker(), worker()]).then(function () {
        setStatus('aiStatus', failed
          ? failed + ' faces failed. Click a missing face to try it again.'
          : 'Done. Click any face to draw it again, or download the image.', !!failed);
      });
    }).catch(function () {});
  }

  /* ------------------------------------------------------------ shared */

  function setStatus(id, text, isError) {
    var el = $(id);
    el.textContent = text;
    el.classList.toggle('error', !!isError);
  }

  function setMode(m) {
    mode = m;
    $('selfiePane').hidden = m !== 'selfie';
    $('aiPane').hidden = m !== 'ai';
    if (m !== 'selfie') stopCamera();
    renderThumbs();
  }

  function download() {
    var c = document.createElement('canvas');
    c.width = CELL * COLS; c.height = CELL * ROWS;
    var g = c.getContext('2d');
    frames.forEach(function (f, i) { if (f) g.drawImage(f, (i % COLS) * CELL, Math.floor(i / COLS) * CELL); });
    c.toBlob(function (b) {
      var a = document.createElement('a');
      a.href = URL.createObjectURL(b);
      a.download = 'sitebuddy-face.png';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    }, 'image/png');
  }

  window.FaceStudio = {
    init: function (context) {
      ctx = context;
      document.querySelectorAll('input[name="faceMode"]').forEach(function (r) {
        r.addEventListener('change', function () { setMode(r.value); });
      });
      $('camStart').addEventListener('click', startCamera);
      $('camShoot').addEventListener('click', shoot);
      $('camVideo').addEventListener('keydown', function (e) { if (e.key === ' ') { e.preventDefault(); shoot(); } });
      document.addEventListener('keydown', function (e) {
        if (e.key === ' ' && stream && mode === 'selfie' && e.target === document.body) { e.preventDefault(); shoot(); }
      });
      $('aiPhoto').addEventListener('change', function () { loadPhoto(this.files[0]); });
      $('aiModelRefresh').addEventListener('click', function () { modelsFor = ''; loadModels(); });
      $('aiKey').addEventListener('input', function () {
        updateGenerate();
        clearTimeout(modelTimer);
        modelTimer = setTimeout(loadModels, 600);
      });
      $('aiGo').addEventListener('click', generateAll);
      $('faceDownload').addEventListener('click', download);
      $('faceClear').addEventListener('click', function () {
        frames = new Array(FRAMES.length).fill(null); ref = null; baseBlob = null; selfieStep = 0;
        showStep(); buildSheet();
      });
      try {
        var saved = localStorage.getItem('sitebuddy:openaiKey');
        if (saved) { $('aiKey').value = saved; $('aiRemember').checked = true; loadModels(); }
      } catch (e) {}
      $('aiRemember').addEventListener('change', function () {
        if (!this.checked) { try { localStorage.removeItem('sitebuddy:openaiKey'); } catch (e) {} }
      });
      showStep();
      buildSheet();
    },
    stop: stopCamera
  };
})();
