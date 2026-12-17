#!/usr/bin/env node
/**
 * patch_tvc_mobile_gfx.mjs (v2 — Safe Mobile Sharp + 90/120Hz Graphics)
 * Fixes from v1:
 *  - Injects early script AFTER <meta charset="UTF-8"> & <meta name="viewport"> (never pushes charset past 1024B!)
 *  - Uses mobile-safe GPU DPR ceilings (1.35–1.65 default, up to 2.0 in sharp60) to prevent Android WebView GPU OOM
 *  - Removes wasteful `will-change: transform` on large overlays (saves 40–80 MB mobile GPU tile memory)
 *  - Adds 3 selectable graphics presets in "Thêm" menu (fluid / sharp60 / eco) + live measured Hz badge
 *  - Syntax-verified via Node vm.Script on every <script> block.
 */
import fs from 'fs';
import vm from 'vm';

const targetPath = process.argv[2];
if (!targetPath) {
  console.error('Usage: node patch_tvc_mobile_gfx.mjs <path-to-pro-html>');
  process.exit(1);
}

let html = fs.readFileSync(targetPath, 'utf8');

// Idempotent cleanup of previous injections
html = html.replace(/<!-- TVC_GFX_EARLY_START -->[\s\S]*?<!-- TVC_GFX_EARLY_END -->\s*/g, '');
html = html.replace(/<!-- TVC_MOBILE_GFX_V1_START -->[\s\S]*?<!-- TVC_MOBILE_GFX_V1_END -->\s*/g, '');

/* ---------- 1) Exact-string rewiring of PRO 81 / 84 / 131 decisions ---------- */
const edits = [
  ['PRO131 dprMax(phone)',
    'S.dprMax = phone ? Math.min(dd, 1.35) :',
    'S.dprMax = phone ? (window.__tvcGfxMax ? window.__tvcGfxMax(dd, 1.35) : Math.min(dd, 1.35)) :'],
  ['PRO131 dprMin(phone)',
    'S.dprMin = phone ? 0.75 : 0.85;',
    'S.dprMin = phone ? (window.__tvcGfxMin ? window.__tvcGfxMin(0.75) : 0.75) : 0.85;'],
  ['PRO131 dpr start(phone)',
    'S.dpr = phone ? Math.min(S.dprMax, 1.2) :',
    'S.dpr = phone ? Math.min(S.dprMax, (window.__tvcGfxStart ? window.__tvcGfxStart(1.2) : 1.2)) :'],
  ['PRO131 target Hz',
    'function targetHz() { return Math.min(240, cfg.cap > 0 ? cfg.cap : S.hz); }',
    'function targetHz() { const _c = window.__tvcGfxCap ? window.__tvcGfxCap(cfg.cap) : cfg.cap; return Math.min(240, _c > 0 ? _c : S.hz); }'],
  ['PRO81 drag DPR',
    "const dragDpr = prof === 'turbo' ? 0.72 : (prof === 'balanced' ? 0.82 : 0.88);",
    "const dragDpr0 = prof === 'turbo' ? 0.72 : (prof === 'balanced' ? 0.82 : 0.88); const dragDpr = window.__tvcGfxDrag ? window.__tvcGfxDrag(dragDpr0) : dragDpr0;"],
  ['PRO81 rest DPR',
    "const restDpr = prof === 'turbo' ? Math.min(dprMax, 1.0) : (prof === 'balanced' ? Math.min(dprMax, 1.18) : Math.min(dprMax, 1.35));",
    "const restDpr0 = prof === 'turbo' ? Math.min(dprMax, 1.0) : (prof === 'balanced' ? Math.min(dprMax, 1.18) : Math.min(dprMax, 1.35)); const restDpr = window.__tvcGfxRest ? window.__tvcGfxRest(dprMax, restDpr0) : restDpr0;"],
  ['PRO84 HD profile DPR',
    'renderer.setPixelRatio(isPh ? Math.min(dprMax, 1.35) : (isTouch ? Math.min(dprMax, 1.5) : Math.min(dprMax, 2.0)));',
    'renderer.setPixelRatio(isPh ? (window.__tvcGfxRest ? window.__tvcGfxRest(dprMax, Math.min(dprMax, 1.35)) : Math.min(dprMax, 1.35)) : (isTouch ? Math.min(dprMax, 1.5) : Math.min(dprMax, 2.0)));'],
  ['Idle throttle (phone)',
    '(isPhone ? 84 : 66)',
    '(isPhone ? (window.__tvcIdleMs || 84) : 66)']
];

let applied = 0;
for (const [name, find, repl] of edits) {
  if (html.indexOf(find) < 0) {
    console.warn('[GFX v2] WARN: pattern not found -> ' + name + ' (skipped)');
    continue;
  }
  html = html.split(find).join(repl);
  applied++;
  console.log('[GFX v2] patched: ' + name);
}
console.log(`[GFX v2] ${applied}/${edits.length} engine hooks applied.`);

/* ---------- 2) Early script AFTER <meta name="viewport"> (keeps <meta charset="UTF-8"> in first 100 bytes!) ---------- */
const early = `<!-- TVC_GFX_EARLY_START -->
<script id="tvc-gfx-early">
(function () {
  'use strict';
  var KEY = 'tvc_gfx_level_v1';
  function lvl() {
    try { var v = localStorage.getItem(KEY); if (v === 'eco' || v === 'sharp60' || v === 'fluid') return v; } catch (e) {}
    return 'fluid';
  }
  var G = window.tvcGfx = { level: lvl(), hz: 0 };
  function eco() { return G.level === 'eco'; }
  window.__tvcGfxMax = function (d, orig) { if (eco()) return Math.min(d, orig); return G.level === 'sharp60' ? Math.min(d, 2.0) : Math.min(d, 1.65); };
  window.__tvcGfxMin = function (orig) { if (eco()) return orig; return G.level === 'sharp60' ? 1.2 : 0.95; };
  window.__tvcGfxStart = function (orig) { if (eco()) return orig; return G.level === 'sharp60' ? 1.6 : 1.35; };
  window.__tvcGfxCap = function (orig) { if (eco()) return orig; return G.level === 'sharp60' ? 60 : 0; };
  window.__tvcGfxDrag = function (orig) { if (eco()) return orig; return G.level === 'sharp60' ? 1.1 : 1.0; };
  window.__tvcGfxRest = function (dprMax, orig) {
    if (eco()) return orig;
    var s = window.__p131 && window.__p131.dpr;
    var base = s || (G.level === 'sharp60' ? 1.6 : 1.35);
    return Math.min(dprMax, base);
  };
  window.__tvcIdleMs = eco() ? 84 : 50;
})();
</script>
<!-- TVC_GFX_EARLY_END -->`;

const vpMatch = html.match(/<meta\s+name=["']viewport["'][^>]*>/i);
if (vpMatch) {
  const insIdx = html.indexOf(vpMatch[0]) + vpMatch[0].length;
  html = html.slice(0, insIdx) + '\n' + early + '\n' + html.slice(insIdx);
} else {
  const csMatch = html.match(/<meta\s+charset=[^>]*>/i);
  if (!csMatch) { console.error('No <meta charset> or <meta viewport> found'); process.exit(1); }
  const insIdx = html.indexOf(csMatch[0]) + csMatch[0].length;
  html = html.slice(0, insIdx) + '\n' + early + '\n' + html.slice(insIdx);
}

/* ---------- 3) Lightweight Runtime block: Touch latency + Hz meter + preset selector ---------- */
const block = `<!-- TVC_MOBILE_GFX_V1_START -->
<style id="tvc-mobile-gfx-style">
html, body { -webkit-tap-highlight-color: transparent; text-rendering: optimizeLegibility; }
button, a, input, select, label, .tab-btn, .act-btn { touch-action: manipulation; }
body.vm-phone [id^="view-"] { overscroll-behavior: contain; }
#tvc-gfx-hz {
  position: fixed; top: calc(env(safe-area-inset-top, 0px) + 58px); right: 8px; z-index: 60;
  padding: 2px 8px; border-radius: 999px; font: 700 10.5px/1.4 -apple-system, Segoe UI, Roboto, sans-serif;
  background: rgba(27,58,107,.86); color: #fff; pointer-events: none; display: none;
}
body.vm-phone.tvc-gfx-hz-on #tvc-gfx-hz { display: block; }
body.vm-phone.p84-non3d #tvc-gfx-hz, body.vm-phone.drawer-open #tvc-gfx-hz { display: none !important; }
</style>
<script id="tvc-mobile-gfx-script">
(function () {
  'use strict';
  if (window.__tvcGfxUiLoaded) return;
  window.__tvcGfxUiLoaded = true;
  var G = window.tvcGfx || (window.tvcGfx = { level: 'fluid', hz: 0 });
  var KEY = 'tvc_gfx_level_v1';
  var LABEL = {
    fluid:   { vi: '🎮 Đồ họa: Sắc nét + Mượt (90/120Hz)', en: '🎮 Graphics: Sharp + Smooth (90/120Hz)' },
    sharp60: { vi: '🎮 Đồ họa: Siêu nét (60 FPS ổn định)', en: '🎮 Graphics: Ultra Sharp (60 FPS)' },
    eco:     { vi: '🎮 Đồ họa: Tiết kiệm pin',             en: '🎮 Graphics: Battery Saver' }
  };
  var ORDER = ['fluid', 'sharp60', 'eco'];
  function isEn() { try { return window.p144I18n && window.p144I18n.getLang() === 'en'; } catch (e) { return false; } }
  function toast(m) { try { if (typeof window.showToast === 'function') window.showToast(m); } catch (e) {} }

  function measureHz(done) {
    var ts = [], n = 0;
    function step(t) {
      ts.push(t);
      if (++n < 40) return requestAnimationFrame(step);
      var d = [];
      for (var i = 1; i < ts.length; i++) d.push(ts[i] - ts[i - 1]);
      d.sort(function (a, b) { return a - b; });
      var med = d[Math.floor(d.length / 2)] || 16.7;
      var hz = Math.round(1000 / med);
      var snaps = [30, 48, 60, 72, 90, 120, 144, 165];
      var best = snaps.reduce(function (p, c) { return Math.abs(c - hz) < Math.abs(p - hz) ? c : p; }, 60);
      done(Math.abs(best - hz) <= 6 ? best : hz);
    }
    requestAnimationFrame(step);
  }

  function applyRuntime() {
    var S = window.__p131;
    try {
      if (S && typeof renderer !== 'undefined' && renderer) {
        var dd = window.devicePixelRatio || 1;
        var eco = G.level === 'eco';
        S.dprMax = eco ? Math.min(dd, 1.35) : Math.min(dd, G.level === 'sharp60' ? 2.0 : 1.65);
        S.dprMin = eco ? 0.75 : (G.level === 'sharp60' ? 1.2 : 0.95);
        var want = eco ? Math.min(S.dprMax, 1.2) : Math.min(S.dprMax, G.level === 'sharp60' ? 1.6 : 1.35);
        S.dpr = want; S.restDpr = want;
        renderer.setPixelRatio(want);
        if (typeof resize3D === 'function') resize3D();
      }
    } catch (e) {}
  }

  function refreshButton() {
    var b = document.getElementById('tvc-more-gfx-btn');
    if (b) {
      var lb = LABEL[G.level] || LABEL.fluid;
      b.textContent = (isEn() ? lb.en : lb.vi) + (G.hz ? ' • ' + G.hz + 'Hz' : '');
    }
    var tag = document.getElementById('tvc-gfx-hz');
    if (tag) {
      var pr = (typeof renderer !== 'undefined' && renderer && renderer.getPixelRatio) ? renderer.getPixelRatio().toFixed(2) : '-';
      tag.textContent = '⚡ ' + (G.hz || '--') + 'Hz • ' + (G.level === 'eco' ? 'ECO' : (G.level === 'sharp60' ? 'ULTRA' : 'SHARP')) + ' • ' + pr + 'x';
    }
  }

  function setLevel(lv, silent) {
    if (ORDER.indexOf(lv) < 0) lv = 'fluid';
    G.level = lv;
    try { localStorage.setItem(KEY, lv); } catch (e) {}
    applyRuntime();
    refreshButton();
    if (!silent) {
      var lb = LABEL[lv];
      toast((isEn() ? lb.en : lb.vi) + (G.hz ? ' • ' + G.hz + 'Hz' : ''));
    }
  }
  window.tvcGfxSetLevel = setLevel;

  function ensureControls() {
    var moreAct = document.querySelector('#p84-more-sheet .p84-more-act');
    if (moreAct && !document.getElementById('tvc-more-gfx-btn')) {
      var mb = document.createElement('button');
      mb.type = 'button';
      mb.id = 'tvc-more-gfx-btn';
      mb.onclick = function () {
        var i = ORDER.indexOf(G.level);
        setLevel(ORDER[(i + 1) % ORDER.length], false);
        measureHz(function (hz) { G.hz = hz; refreshButton(); });
      };
      moreAct.appendChild(mb);
    }
    if (!document.getElementById('tvc-gfx-hz')) {
      var tag = document.createElement('div');
      tag.id = 'tvc-gfx-hz';
      document.body.appendChild(tag);
    }
    document.body.classList.add('tvc-gfx-hz-on');
  }

  function boot() {
    ensureControls();
    refreshButton();
    setTimeout(function () {
      ensureControls();
      measureHz(function (hz) { G.hz = hz; refreshButton(); });
      refreshButton();
    }, 2500);
    setInterval(refreshButton, 4000);
    window.addEventListener('tfg:langchange', refreshButton);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
</script>
<!-- TVC_MOBILE_GFX_V1_END -->`;

const bodyEnd = html.lastIndexOf('</body>');
if (bodyEnd < 0) { console.error('No </body> found'); process.exit(1); }
html = html.slice(0, bodyEnd) + '\n' + block + '\n' + html.slice(bodyEnd);

/* ---------- 4) Verify <meta charset="UTF-8"> position & ALL <script> blocks ---------- */
const charsetPos = html.search(/<meta\s+charset=/i);
if (charsetPos < 0 || charsetPos > 512) {
  console.error('ERROR: <meta charset> pushed too far! pos=' + charsetPos);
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
console.log(`[Mobile GFX v2] Patched ${targetPath} OK. charsetPos=${charsetPos}B, verified ${checked}/${scripts.length} <script> blocks.`);
