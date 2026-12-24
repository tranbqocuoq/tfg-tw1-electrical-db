#!/usr/bin/env node
/**
 * patch_tvc_ios_pwa.mjs
 * Enhances a Thai Viet Equipment HTML build for full native-like iOS (iPhone / iPad) PWA support:
 *  - Viewport with viewport-fit=cover (Dynamic Island / Notch / Home Indicator safe-area)
 *  - Apple Web App standalone full-screen meta tags + opaque 180x180 apple-touch-icon.png + manifest.webmanifest
 *  - iOS Safari optimizations: prevents input focus auto-zoom (16px), safe WebGL DPR cap on Safari iOS (prevents WebGL OOM)
 *  - Client-only `#setup=<base64url>` 1-tap auto-config for Google Sheets URL & Key (never commits secrets into repo!)
 *  - Clean dismissible iOS Safari "Thêm vào Màn hình chính" guide banner (hidden once installed on Home Screen)
 *  - Registers network-first Service Worker (`./sw.js`) for instant loading & offline resilience
 *  - Verifies <meta charset="UTF-8"> stays in first 100 bytes and all <script> blocks compile cleanly.
 */
import fs from 'fs';
import vm from 'vm';

const targetPath = process.argv[2];
if (!targetPath) {
  console.error('Usage: node patch_tvc_ios_pwa.mjs <path-to-app-index.html>');
  process.exit(1);
}

let html = fs.readFileSync(targetPath, 'utf8');

// Idempotent cleanup
html = html.replace(/<!-- TVC_IOS_PWA_HEAD_START -->[\s\S]*?<!-- TVC_IOS_PWA_HEAD_END -->\s*/g, '');
html = html.replace(/<!-- TVC_IOS_PWA_BODY_START -->[\s\S]*?<!-- TVC_IOS_PWA_BODY_END -->\s*/g, '');

// 1. Upgrade viewport tag for iOS notch / Dynamic Island safe-area support
html = html.replace(
  /<meta\s+name=["']viewport["'][^>]*>/i,
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">'
);

// 2. Inject Apple iOS PWA head tags RIGHT AFTER <meta name="viewport"> (keeps <meta charset="UTF-8"> at byte 40!)
const headMeta = `<!-- TVC_IOS_PWA_HEAD_START -->
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Thai Viet Equipment">
<meta name="theme-color" content="#FFFFFF">
<link rel="apple-touch-icon" sizes="180x180" href="apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="icon-192.png">
<link rel="manifest" href="manifest.webmanifest">
<!-- TVC_IOS_PWA_HEAD_END -->`;

const vpMatch = html.match(/<meta\s+name=["']viewport["'][^>]*>/i);
if (!vpMatch) {
  console.error('Missing <meta name="viewport"> tag!');
  process.exit(1);
}
const vpEnd = html.indexOf(vpMatch[0]) + vpMatch[0].length;
html = html.slice(0, vpEnd) + '\n' + headMeta + '\n' + html.slice(vpEnd);

// 3. Inject iOS Safari polish, 1-tap #setup= handler, and Add-to-Home-Screen helper before </body>
const bodyBlock = `<!-- TVC_IOS_PWA_BODY_START -->
<style id="tvc-ios-pwa-style">
/* iOS Safari input auto-zoom prevention, overscroll lock & notch/home-indicator safe padding */
html, body {
  overscroll-behavior: none;
  -webkit-tap-highlight-color: transparent;
}
@supports (-webkit-touch-callout: none) {
  input:not([type="checkbox"]):not([type="radio"]),
  select,
  textarea {
    font-size: 16px !important;
  }
  body.vm-phone #topbar {
    padding-top: max(6px, env(safe-area-inset-top, 0px)) !important;
  }
  body.vm-phone #p84-mob-dock {
    padding-bottom: max(8px, env(safe-area-inset-bottom, 0px)) !important;
  }
  body.vm-phone #p153-sheet {
    padding-bottom: max(12px, env(safe-area-inset-bottom, 0px)) !important;
  }
}
#tvc-ios-install-tip {
  display: none;
  position: fixed;
  left: 12px; right: 12px;
  bottom: calc(74px + env(safe-area-inset-bottom, 0px));
  z-index: 100180;
  background: #FFFFFF;
  color: #1F2937;
  border: 1.5px solid #2F66B0;
  border-radius: 14px;
  padding: 12px 14px;
  box-shadow: 0 10px 30px rgba(27, 58, 107, 0.22);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
#tvc-ios-install-tip.on { display: flex; align-items: flex-start; gap: 10px; }
#tvc-ios-install-tip img { width: 42px; height: 42px; border-radius: 10px; border: 1px solid #DCE3EC; flex-shrink: 0; }
#tvc-ios-install-tip .tip-txt { flex: 1; font-size: 12.5px; line-height: 1.45; }
#tvc-ios-install-tip .tip-txt b { color: #1B3A6B; display: block; font-size: 13.5px; margin-bottom: 2px; }
#tvc-ios-install-tip .tip-x {
  background: #F4F6F9; border: 1px solid #DCE3EC; color: #64748B;
  width: 28px; height: 28px; border-radius: 8px; font-size: 14px; cursor: pointer; flex-shrink: 0;
}
</style>
<script id="tvc-ios-pwa-script">
(function () {
  'use strict';
  if (window.__tvcIosPwaLoaded) return;
  window.__tvcIosPwaLoaded = true;

  var LS_SHEETS = 'tfg_tw1_pro130_gsheets_v1';
  var LS_TIP_DISMISSED = 'tvc_ios_tip_dismissed_v1';

  var ua = navigator.userAgent || '';
  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isStandalone = (window.navigator.standalone === true) || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);

  // 1) Process 1-tap client-side #setup=<base64> link (never sent to server or committed to GitHub!)
  try {
    var hash = window.location.hash || '';
    var m = hash.match(/setup=([A-Za-z0-9\\-_+=]+)/);
    if (m && m[1]) {
      var b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      var cfg = JSON.parse(atob(b64));
      if (cfg && cfg.url && cfg.key) {
        var existing = {};
        try { existing = JSON.parse(localStorage.getItem(LS_SHEETS) || '{}'); } catch (e) {}
        existing.url = String(cfg.url).trim();
        existing.key = String(cfg.key).trim();
        existing.autoPush = true;
        existing.autoPull = true;
        localStorage.setItem(LS_SHEETS, JSON.stringify(existing));
        // On iOS Safari browser (before Add-to-Home-Screen), keep #setup= in URL so adding to Home Screen inherits auto-setup!
        // Once installed as standalone iOS App (or non-iOS), clean hash immediately from address bar.
        if ((!isIOS || isStandalone) && window.history && window.history.replaceState) {
          window.history.replaceState(null, '', window.location.pathname + window.location.search);
        }
        setTimeout(function () {
          try { if (window.tvcRbac && window.tvcRbac.validateSession) window.tvcRbac.validateSession(true); } catch (e) {}
          try { if (window.tvcRbac && window.tvcRbac.applyUi) window.tvcRbac.applyUi(); } catch (e) {}
          try { if (typeof window.showToast === 'function') window.showToast('✅ Đã tự động kết nối máy chủ Thai Viet trên iPhone/iPad!'); } catch (e) {}
        }, 900);
      }
    }
  } catch (e) {}

  // 2) Keep WebGL DPR safe on iOS Safari + auto-recover WebGL context after background app switch
  if (isIOS) {
    var origMax = window.__tvcGfxMax;
    window.__tvcGfxMax = function (d, orig) {
      var v = origMax ? origMax(d, orig) : Math.min(d, 1.35);
      return Math.min(v, 1.5);
    };
    window.addEventListener('load', function () {
      setTimeout(function () {
        var cv = document.querySelector('#view-3d canvas, canvas');
        if (cv && !cv.__tvcIosCtxHook) {
          cv.__tvcIosCtxHook = true;
          cv.addEventListener('webglcontextlost', function (ev) {
            ev.preventDefault();
            if (typeof window.showToast === 'function') window.showToast('🔄 Đang khôi phục đồ họa 3D trên iOS...');
          }, false);
          cv.addEventListener('webglcontextrestored', function () {
            if (typeof window.p181ForceRender3D === 'function') window.p181ForceRender3D();
            else if (typeof window.resize3D === 'function') window.resize3D();
          }, false);
        }
      }, 1500);
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        setTimeout(function () {
          try { if (typeof window.p181ForceRender3D === 'function') window.p181ForceRender3D(); } catch (e) {}
        }, 250);
      }
    });
  }

  // 3) Register Network-First Service Worker (HTTPS only)
  if ('serviceWorker' in navigator && window.location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
    });
  }

  // 4) Show helpful 1-time "Thêm vào Màn hình chính" banner when opened in iOS Safari browser (not standalone)
  function showIosTipIfNeeded() {
    if (!isIOS) return;
    var isStandalone = (window.navigator.standalone === true) || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    if (isStandalone) return;
    try { if (localStorage.getItem(LS_TIP_DISMISSED) === '1') return; } catch (e) {}

    var tip = document.getElementById('tvc-ios-install-tip');
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'tvc-ios-install-tip';
      tip.innerHTML =
        '<img src="apple-touch-icon.png" alt="Thai Viet">' +
        '<div class="tip-txt">' +
          '<b>Cài Thai Viet Equipment lên màn hình iPhone</b>' +
          'Bấm nút <b>Chia sẻ (⬆️)</b> ở thanh dưới Safari → chọn <b>Thêm vào Màn hình chính</b> để mở toàn màn hình như App gốc.' +
        '</div>' +
        '<button type="button" class="tip-x" aria-label="Đóng">✕</button>';
      document.body.appendChild(tip);
      tip.querySelector('.tip-x').onclick = function () {
        tip.classList.remove('on');
        try { localStorage.setItem(LS_TIP_DISMISSED, '1'); } catch (e) {}
      };
    }
    setTimeout(function () { tip.classList.add('on'); }, 1800);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', showIosTipIfNeeded);
  else showIosTipIfNeeded();
})();
</script>
<!-- TVC_IOS_PWA_BODY_END -->`;

const bodyEnd = html.lastIndexOf('</body>');
if (bodyEnd < 0) { console.error('Missing </body> tag!'); process.exit(1); }
html = html.slice(0, bodyEnd) + '\n' + bodyBlock + '\n' + html.slice(bodyEnd);

// 4. Verify <meta charset="UTF-8"> is still in first 100 bytes & all scripts compile cleanly
const charsetPos = html.search(/<meta\s+charset=/i);
if (charsetPos < 0 || charsetPos > 120) {
  console.error('ERROR: <meta charset> pos=' + charsetPos);
  process.exit(1);
}
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
let checked = 0;
for (let i = 0; i < scripts.length; i++) {
  const code = scripts[i][1].trim();
  if (!code) continue;
  try { new vm.Script(code); checked++; }
  catch (err) { console.error(`Syntax error in <script> #${i}:`, err.message); process.exit(1); }
}

fs.writeFileSync(targetPath, html, 'utf8');
console.log(`[iOS PWA] Patched ${targetPath} OK. charsetPos=${charsetPos}B, verified ${checked}/${scripts.length} <script> blocks.`);
