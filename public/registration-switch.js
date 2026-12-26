/* ============================================================================
   PYC REGISTRATION SWITCH. Edit THIS file to open registration.

   open: false  -> prices show as TBA, the registration pages show "Registration
                   opens soon", and the server refuses new registrations.
   open: true   -> the price numbers show again and people can register.
   Before opening, set the prices, dates and payment accounts in
   netlify/functions/registration-settings.js.

   lodgingOpen works the same way for the accommodation and tenting pages. Those
   still hold 2026 rooms, prices and closing dates, so update them before opening.

   The pages and the server functions both read this one file.
   ========================================================================== */
var PYC_REGISTRATION = {
    open: false,
    lodgingOpen: false
};

/* ---- No need to edit below this line ---- */
if (typeof module !== 'undefined' && module.exports) {
    module.exports = PYC_REGISTRATION;
} else {
    // A page marked <html data-hold="registration"> or "lodging" shows a notice while its switch is off.
    (function () {
        var root = document.documentElement;
        var kind = root.getAttribute('data-hold');
        if (!kind) return;
        var lodging = kind === 'lodging';
        if (lodging ? PYC_REGISTRATION.lodgingOpen : PYC_REGISTRATION.open) return;

        root.className += ' pyc-held';
        var css = document.createElement('style');
        css.textContent =
            'html.pyc-held body > *:not(#pycHold) { display: none !important; }' +
            'html.pyc-held body { background: #000 !important; }' +
            '#pycHold { min-height: 100vh; min-height: 100svh; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 48px 24px; text-align: center; color: #f5f5f7; font-family: Inter, -apple-system, "Segoe UI", Arial, sans-serif; }' +
            '#pycHold img { width: 170px; height: auto; margin-bottom: 36px; }' +
            '#pycHold h1 { margin: 0; font: 700 clamp(2rem, 7vw, 3.4rem)/1.08 Inter, -apple-system, "Segoe UI", Arial, sans-serif; letter-spacing: -0.035em; color: #f5f5f7; text-transform: none; }' +
            '#pycHold p { margin: 18px 0 0; max-width: 34em; font-size: 1.1rem; line-height: 1.55; color: #a1a1a6; }' +
            '#pycHold .hold-links { margin-top: 34px; display: flex; flex-wrap: wrap; gap: 14px; justify-content: center; }' +
            '#pycHold a { display: inline-block; padding: 13px 26px; border-radius: 999px; font-weight: 600; text-decoration: none; background: #d4a556; color: #000; }' +
            '#pycHold .hold-break { flex-basis: 100%; height: 0; }' +
            '#pycHold a.quiet { background: transparent; color: #f5f5f7; box-shadow: inset 0 0 0 1px rgba(255,255,255,0.35); }';
        document.head.appendChild(css);

        function show() {
            if (document.getElementById('pycHold')) return;
            var box = document.createElement('div');
            box.id = 'pycHold';
            box.innerHTML =
                '<img src="/img/pyc-logo.png" alt="PYC logo">' +
                '<h1>' + (lodging ? 'Lodging details coming soon' : 'Registration opens soon') + '</h1>' +
                '<p>' + (lodging
                    ? 'PYC 2027 will be held in Davao, Mindanao. We will share lodging options and prices once the exact venue is announced.'
                    : 'Join us June 2&ndash;6, 2027 in Davao, Mindanao. The exact venue and prices will be announced soon.') + '</p>' +
                '<p>Follow us on Facebook and Instagram for updates.</p>' +
                '<div class="hold-links"><a href="/">Back to the home page</a><span class="hold-break"></span>' +
                '<a class="quiet" href="https://www.facebook.com/share/1D9PJw6wkq/?mibextid=wwXIfr" target="_blank" rel="noopener">Facebook</a>' +
                '<a class="quiet" href="https://www.instagram.com/philippineyouthforchrist?igsh=c2Q0MjAwbWh1cXZ2" target="_blank" rel="noopener">Instagram</a></div>';
            document.body.appendChild(box);
        }
        // register-v2.html calls release() after the server confirms a staff tester. It only
        // changes what this browser shows: the server checks the login on every submission.
        var released = false;
        window.PYC_HOLD = { release: function () {
            released = true;
            root.classList.remove('pyc-held');
            var box = document.getElementById('pycHold');
            if (box) box.parentNode.removeChild(box);
        } };
        function start() { if (!released) show(); }
        if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    })();
}
