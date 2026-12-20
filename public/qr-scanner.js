/*
 * PYC camera QR scanner (check-in and meal pages).
 *
 *   PYCScanner.open({
 *     title: 'Scan name tag',
 *     onCode: function (pycCode) { ... },   // e.g. "PYC-0487"
 *     keepOpen: false                        // true = keep scanning after each code
 *   });
 *
 * Uses the browser's BarcodeDetector where it exists, and jsQR (loaded on first
 * use from jsDelivr) everywhere else, including iPad Safari.
 * The camera needs https (the live site and deploy previews are https).
 */
(function () {
  var JSQR_URL = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js';
  var PYC_RE = /PYC-?\s*(\d{1,5})/i;
  var state = null;

  function loadJsQR() {
    if (window.jsQR) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = JSQR_URL;
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('Could not load the QR reader. Check the internet connection.')); };
      document.head.appendChild(s);
    });
  }

  function normalize(text) {
    var m = PYC_RE.exec(String(text || ''));
    if (!m) return null;
    return 'PYC-' + String(parseInt(m[1], 10)).padStart(4, '0');
  }

  function buildOverlay(title) {
    var o = document.createElement('div');
    o.id = 'pycScanOverlay';
    o.setAttribute('role', 'dialog');
    o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,0.92);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:16px;';
    o.innerHTML =
      '<div style="color:#c9b897;font-weight:700;font-size:1.1rem;margin-bottom:12px;text-align:center;"></div>' +
      '<div style="position:relative;width:100%;max-width:480px;aspect-ratio:1/1;border-radius:14px;overflow:hidden;background:#000;">' +
        '<video playsinline muted style="width:100%;height:100%;object-fit:cover;"></video>' +
        '<div style="position:absolute;inset:15%;border:3px solid rgba(201,184,151,0.9);border-radius:12px;pointer-events:none;"></div>' +
      '</div>' +
      '<div data-msg style="white-space:pre-line;color:#f5f5f5;margin-top:12px;min-height:1.4em;text-align:center;font-size:0.95rem;">Starting camera…</div>' +
      '<button type="button" data-close style="margin-top:14px;min-height:50px;padding:12px 28px;border-radius:10px;border:1px solid rgba(201,184,151,0.5);background:rgba(201,184,151,0.15);color:#c9b897;font-weight:700;font-size:1rem;cursor:pointer;">Close</button>';
    o.firstChild.textContent = title || 'Scan QR code';
    document.body.appendChild(o);
    return o;
  }

  function setMsg(text, color) {
    if (!state) return;
    var el = state.overlay.querySelector('[data-msg]');
    el.textContent = text;
    el.style.color = color || '#f5f5f5';
  }

  function close() {
    if (!state) return;
    state.stopped = true;
    if (state.stream) state.stream.getTracks().forEach(function (t) { t.stop(); });
    if (state.overlay && state.overlay.parentNode) state.overlay.parentNode.removeChild(state.overlay);
    state = null;
  }

  function open(opts) {
    opts = opts || {};
    close();
    var overlay = buildOverlay(opts.title);
    var video = overlay.querySelector('video');
    var canvas = document.createElement('canvas');
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    state = { overlay: overlay, stream: null, stopped: false, lastCode: null, lastAt: 0 };
    var my = state;
    overlay.querySelector('[data-close]').onclick = close;

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMsg('This browser can\'t use the camera here. Type the number instead.', '#e74c3c');
      return;
    }

    var detector = null;
    if ('BarcodeDetector' in window) {
      try { detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = null; }
    }

    Promise.all([
      navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }),
      detector ? Promise.resolve() : loadJsQR()
    ]).then(function (res) {
      if (my.stopped) { res[0].getTracks().forEach(function (t) { t.stop(); }); return; }
      my.stream = res[0];
      video.srcObject = my.stream;
      return video.play().then(function () {
        setMsg('Point the camera at the QR code.');
        tick();
      });
    }).catch(function (err) {
      var denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
      setMsg(denied ? 'Camera permission was blocked. Allow the camera in the browser settings, or type the number.' : (err && err.message) || 'Could not start the camera.', '#e74c3c');
    });

    function handle(text) {
      var code = normalize(text);
      var now = Date.now();
      if (!code) { setMsg('That QR is not a PYC code.', '#f1c40f'); return false; }
      if (code === my.lastCode && now - my.lastAt < 3000) return false; // same tag still in view
      my.lastCode = code; my.lastAt = now;
      if (navigator.vibrate) { try { navigator.vibrate(80); } catch (e) {} }
      if (!opts.keepOpen) close();
      else setMsg('Scanned ' + code, '#27ae60');
      try { opts.onCode && opts.onCode(code); } catch (e) { console.error(e); }
      return !opts.keepOpen;
    }

    function tick() {
      if (my.stopped || state !== my) return;
      if (video.readyState >= 2 && video.videoWidth) {
        if (detector) {
          detector.detect(video).then(function (codes) {
            if (codes && codes.length && handle(codes[0].rawValue)) return;
            setTimeout(tick, 150);
          }).catch(function () { setTimeout(tick, 250); });
          return;
        }
        var w = Math.min(640, video.videoWidth);
        var h = Math.round(video.videoHeight * (w / video.videoWidth));
        canvas.width = w; canvas.height = h;
        ctx.drawImage(video, 0, 0, w, h);
        var img = ctx.getImageData(0, 0, w, h);
        var found = window.jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
        if (found && found.data && handle(found.data)) return;
      }
      setTimeout(tick, 150);
    }
  }

  /** Show a line under the camera, e.g. the result of the last scan. */
  function message(text, color, big) {
    if (!state) return;
    setMsg(text, color);
    var el = state.overlay.querySelector('[data-msg]');
    el.style.fontSize = big ? '1.35rem' : '0.95rem';
    el.style.fontWeight = big ? '800' : '400';
  }

  window.PYCScanner = { open: open, close: close, normalize: normalize, message: message, isOpen: function () { return !!state; } };
})();
