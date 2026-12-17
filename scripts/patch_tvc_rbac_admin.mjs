#!/usr/bin/env node
/**
 * patch_tvc_rbac_admin.mjs (v2 — Hidden Vault + Server Admin Auth + Per-User 12 Pages & 10 Actions)
 * Upgrades Thai Viet Equipment (PRO 146+) with a complete Mobile-First Multi-User RBAC system:
 *  - Admin has 100% control directly on the phone: Add / Edit / Lock / Delete individual Users
 *  - Per-user 12 Page Visibility switches (3D, Lookup, Downtime, Elec Eng, Cabinets, 2D, P&ID/Boiler, Network, Spare, Register, Audit, AI)
 *  - Per-user 10 Action Permission switches (DT Add/Edit/Del, Spare, MDB/E-STOP Ops, Machine/3D Edit, Audit, AI, Sheets Config, Admin)
 *  - Syncs exclusively with the HIDDEN Apps Script ScriptProperties Vault (zero visible Users tab in Google Sheets, zero user data in GitHub)
 *  - Server-side Admin authentication on every user/permission mutation
 *  - Bilingual VI / EN UI + syntax-verified via Node vm.Script on every <script> block
 */

import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');

const targetPath = process.argv[2];
if (!targetPath) {
  console.error('Usage: node patch_tvc_rbac_admin.mjs <path-to-pro-html>');
  process.exit(1);
}

// Embed Smart Feed Mill Login hero backdrop & official Thai Viet logo as data URIs (100% offline-ready on Android & iOS)
const bgPath = path.join(repoRoot, 'assets', 'login_bg.jpg');
const logoPath = path.join(repoRoot, 'app', 'apple-touch-icon.png');
const loginBgDataUri = fs.existsSync(bgPath)
  ? 'data:image/jpeg;base64,' + fs.readFileSync(bgPath).toString('base64')
  : '';
const loginLogoDataUri = fs.existsSync(logoPath)
  ? 'data:image/png;base64,' + fs.readFileSync(logoPath).toString('base64')
  : '';

let html = fs.readFileSync(targetPath, 'utf8');

// 1. Remove any previous injection of this patch (idempotent)
html = html.replace(/<!-- TVC_RBAC_ADMIN_V1_START -->[\s\S]*?<!-- TVC_RBAC_ADMIN_V1_END -->\s*/g, '');

// 2. Cleanly neutralize PRO 143's rigid blanket CSS `.p143-role-user` so granular per-permission body classes control visibility
const oldCssMarker = '/* 3. Phân quyền User: ẩn/khóa mọi thao tác chỉnh sửa ngoài trang Downtime */';
const oldCssEnd = '#p70-chip { display: none !important; }';
if (html.includes(oldCssMarker) && html.includes(oldCssEnd)) {
  const sIdx = html.indexOf(oldCssMarker);
  const eIdx = html.indexOf(oldCssEnd, sIdx) + oldCssEnd.length;
  const replacementCss = `/* 3. TVC RBAC Granular Per-User Permissions (Upgraded from PRO 143/146) */
body.tvc-no-ops #btn-estop,
body.tvc-no-ops [id^="sw-mdb"],
body.tvc-no-ops #pro-btn-sim,
body.tvc-no-ops .pro-lines,
body.tvc-no-ops #p84-grp-ops,
body.tvc-no-ops #p84-m-ops { display: none !important; }

body.tvc-no-machine button[onclick*="p8EditToggle"],
body.tvc-no-machine .p18a,
body.tvc-no-machine #p18add,
body.tvc-no-machine button[onclick*="p18Import"],
body.tvc-no-machine button[onclick*="p18Reset"] { display: none !important; }

body.tvc-no-spare button[onclick*="p48ResetSpareStock"],
body.tvc-no-spare #view-spare button[onclick*="p130PushNow"] { display: none !important; }
body.tvc-no-spare #spare-body input,
body.tvc-no-spare #spare-body select { pointer-events: none !important; opacity: 0.65 !important; }

body.tvc-no-audit #audit-body input[type="checkbox"],
body.tvc-no-audit #audit-body input[type="text"],
body.tvc-no-audit #audit-body textarea { pointer-events: none !important; opacity: 0.65 !important; }

body.tvc-no-sheets button[data-p130-badge],
body.tvc-no-sheets button[onclick*="downloadSelfHTML"] { display: none !important; }

body.tvc-no-dt-add #p48-dt-add-btn,
body.tvc-no-dt-add button[onclick*="p48AddDowntime"] { display: none !important; }
body.tvc-no-dt-del button[onclick*="p48DelDt"] { display: none !important; }
body.tvc-no-dt-edit button[onclick*="p48ToggleDtStatus"] { display: none !important; }

body.tvc-no-ai #tvc-ai-fab,
body.tvc-no-ai #p143-ai-btn-top,
body.tvc-no-ai #tvc-ai-drawer,
body.tvc-no-ai #p143-ai-drawer,
body.tvc-no-ai #p84-mob-dock button[data-mact="ai"],
body.tvc-no-ai #p84-tablet-rail button[data-ract="ai"] { display: none !important; }

/* Strict Guest (Chưa đăng nhập): CHỈ THAM KHẢO 3D — khóa & ẩn toàn bộ chức năng khác */
body.tvc-guest #tvc-ai-fab,
body.tvc-guest #p143-ai-btn-top,
body.tvc-guest #tvc-ai-drawer,
body.tvc-guest #p143-ai-drawer,
body.tvc-guest #p93-main-nav .tab-btn:not([data-pillar="3d"]),
body.tvc-guest #p93-subbar,
body.tvc-guest #p84-tablet-rail button[data-rtab]:not([data-rtab="3d"]),
body.tvc-guest #p84-tablet-rail button[data-ract="ai"],
body.tvc-guest #p84-mob-dock button[data-mtab]:not([data-mtab="3d"]),
body.tvc-guest #p84-mob-dock button[data-mact="ai"],
body.tvc-guest #p84-mob-dock button[data-mact="search"],
body.tvc-guest #p84-more-sheet .p84-more-grid,
body.tvc-guest #p84-more-sheet button[data-mtab]:not([data-mtab="3d"]),
body.tvc-guest .search-box,
body.tvc-guest #global-search,
body.tvc-guest #p18-fab-s,
body.tvc-guest #p18-fab-l,
body.tvc-guest #p18-fab-r,
body.tvc-guest #left-panel,
body.tvc-guest #right-panel,
body.tvc-guest #btn-tog-left,
body.tvc-guest #btn-tog-right,
body.tvc-guest .edge-toggle,
body.tvc-guest #p18-quickbar,
body.tvc-guest #btn-estop,
body.tvc-guest [id^="sw-mdb"],
body.tvc-guest #pro-btn-sim,
body.tvc-guest .pro-lines,
body.tvc-guest #p84-grp-ops,
body.tvc-guest #p84-m-ops,
body.tvc-guest button[onclick*="takeScreenshot"],
body.tvc-guest button[onclick*="downloadSelfHTML"],
body.tvc-guest button[onclick*="p130"],
body.tvc-guest button[data-p130-badge],
body.tvc-guest button[onclick*="p8EditToggle"] { display: none !important; }

body.tvc-guest.vm-phone #p84-mob-dock {
  grid-template-columns: 1fr 1fr !important;
}
#tvc-guest-banner {
  display: none; position: fixed; left: 50%; transform: translateX(-50%);
  top: calc(env(safe-area-inset-top, 0px) + 58px); z-index: 65;
  background: rgba(27, 58, 107, 0.92); color: #fff;
  padding: 5px 12px; border-radius: 999px; font-size: 11.5px; font-weight: 700;
  box-shadow: 0 4px 14px rgba(0,0,0,0.22); cursor: pointer; white-space: nowrap;
  max-width: 92vw; overflow: hidden; text-overflow: ellipsis;
}
body.tvc-guest #tvc-guest-banner { display: none !important; }

/* Mandatory Full-Screen Smart Feed Mill Login Gate */
body.tvc-must-login { overflow: hidden !important; }
#tvc-login-gate, #tvc-login-gate * { box-sizing: border-box !important; }
#tvc-login-gate {
  position: fixed !important; top: 0 !important; left: 0 !important; right: 0 !important; bottom: 0 !important; z-index: 250000 !important;
  display: none; flex-direction: column; justify-content: space-between;
  width: auto !important; max-width: 100% !important; overflow-x: hidden !important; overflow-y: auto !important;
  background-color: #164982 !important;
  background-image: linear-gradient(180deg, rgba(16, 56, 108, 0.28) 0%, rgba(12, 38, 76, 0.52) 100%), url("${loginBgDataUri}") !important;
  background-size: cover !important;
  background-position: 50% 45% !important;
  background-repeat: no-repeat !important;
  font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif !important;
  padding: env(safe-area-inset-top, 0px) 0 env(safe-area-inset-bottom, 0px) 0 !important;
  -webkit-overflow-scrolling: touch;
}
body.tvc-must-login #tvc-login-gate { display: flex !important; }

#tvc-login-gate .tvc-gate-top {
  display: flex !important; align-items: center !important; justify-content: space-between !important;
  padding: 12px 14px 0 !important; gap: 8px !important; width: 100% !important; position: relative; z-index: 2;
}
#tvc-login-gate .tvc-gate-brand-mini {
  display: inline-flex !important; align-items: center !important; gap: 7px !important;
  background: rgba(255,255,255,0.94) !important; padding: 4px 12px 4px 6px !important;
  border-radius: 999px !important; box-shadow: 0 4px 14px rgba(15, 42, 82, 0.18) !important;
}
#tvc-login-gate .tvc-gate-brand-mini img { width: 26px !important; height: 26px !important; border-radius: 50% !important; object-fit: contain !important; }
#tvc-login-gate .tvc-gate-brand-mini span { font-size: 12px !important; font-weight: 800 !important; color: #102A54 !important; }
#tvc-login-gate .tvc-gate-lang {
  display: inline-flex !important; background: rgba(255,255,255,0.94) !important;
  border-radius: 999px !important; padding: 3px !important; gap: 2px !important;
  box-shadow: 0 4px 14px rgba(15, 42, 82, 0.18) !important;
}
#tvc-login-gate .tvc-gate-lang button {
  border: none !important; background: transparent !important; color: #475569 !important;
  font-size: 11.5px !important; font-weight: 800 !important; padding: 5px 11px !important;
  min-height: 28px !important; border-radius: 999px !important; cursor: pointer !important;
}
#tvc-login-gate .tvc-gate-lang button.on { background: #165B9E !important; color: #FFFFFF !important; }

#tvc-login-gate .tvc-gate-main {
  flex: 1 !important; display: flex !important; align-items: center !important; justify-content: center !important;
  padding: 16px 14px !important; width: 100% !important; position: relative; z-index: 2;
}
#tvc-login-gate .tvc-gate-card {
  width: 100% !important;
  max-width: 356px !important;
  margin: 0 auto !important;
  background: rgba(255, 255, 255, 0.96) !important;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(255, 255, 255, 0.9) !important;
  border-radius: 20px !important;
  padding: 22px 18px 18px !important;
  box-shadow: 0 20px 50px rgba(10, 34, 68, 0.34) !important;
  display: flex !important; flex-direction: column !important; gap: 12px !important;
  color: #1E293B !important;
}
#tvc-login-gate .tvc-gate-logo {
  display: flex !important; flex-direction: column !important; align-items: center !important; text-align: center !important; gap: 4px !important;
}
#tvc-login-gate .tvc-gate-logo img {
  width: 74px !important; height: 74px !important; object-fit: contain !important; border-radius: 14px !important;
}
#tvc-login-gate .tvc-gate-logo h1 {
  margin: 4px 0 0 !important; font-size: 19px !important; font-weight: 800 !important; color: #102A54 !important; line-height: 1.25 !important;
}
#tvc-login-gate .tvc-gate-logo p {
  margin: 0 !important; font-size: 12.5px !important; color: #52657D !important; font-weight: 500 !important;
}

#tvc-login-gate .tvc-gate-field {
  position: relative !important; display: flex !important; align-items: center !important; width: 100% !important;
}
#tvc-login-gate .tvc-gate-field .ic {
  position: absolute !important; left: 13px !important; font-size: 16px !important; color: #64748B !important; pointer-events: none !important; z-index: 2;
}
#tvc-login-gate .tvc-gate-field input {
  width: 100% !important; height: 48px !important; min-height: 48px !important;
  padding: 0 44px 0 42px !important; border-radius: 11px !important;
  border: 1.5px solid #CBD5E1 !important; background: #FFFFFF !important;
  color: #0F172A !important; font-size: 15.5px !important; font-weight: 500 !important; outline: none !important;
}
#tvc-login-gate .tvc-gate-field input:focus {
  border-color: #165B9E !important; box-shadow: 0 0 0 3px rgba(22, 91, 158, 0.16) !important;
}
#tvc-login-gate .tvc-gate-eye {
  position: absolute !important; right: 6px !important; width: 36px !important; height: 36px !important; min-height: 36px !important;
  border: none !important; background: transparent !important; color: #64748B !important; padding: 0 !important;
  font-size: 17px !important; cursor: pointer !important; display: grid !important; place-items: center !important; border-radius: 8px !important;
}
#tvc-login-gate .tvc-gate-opts {
  display: flex !important; align-items: center !important; justify-content: space-between !important; gap: 8px !important;
  font-size: 12.5px !important; color: #334155 !important; width: 100% !important;
}
#tvc-login-gate .tvc-gate-rem {
  display: inline-flex !important; align-items: center !important; gap: 6px !important; cursor: pointer !important; font-weight: 600 !important;
}
#tvc-login-gate .tvc-gate-rem input { width: 17px !important; height: 17px !important; accent-color: #165B9E !important; margin: 0 !important; }
#tvc-login-gate .tvc-gate-forgot {
  background: transparent !important; border: none !important; padding: 0 !important; min-height: auto !important;
  color: #165B9E !important; font-size: 12.5px !important; font-weight: 700 !important; cursor: pointer !important;
}
#tvc-login-gate .tvc-gate-err {
  min-height: 16px !important; font-size: 12.5px !important; font-weight: 700 !important; color: #DC2626 !important; text-align: center !important;
}
#tvc-login-gate .tvc-gate-btn {
  height: 48px !important; min-height: 48px !important; width: 100% !important;
  border: none !important; border-radius: 11px !important;
  background: linear-gradient(135deg, #1761A8 0%, #103A6E 100%) !important;
  color: #FFFFFF !important; font-size: 15.5px !important; font-weight: 800 !important; cursor: pointer !important;
  display: inline-flex !important; align-items: center !important; justify-content: center !important; gap: 8px !important;
  box-shadow: 0 8px 20px rgba(16, 58, 110, 0.32) !important;
}
#tvc-login-gate .tvc-gate-btn:active { transform: scale(0.985); }
#tvc-login-gate .tvc-gate-btn:disabled { opacity: 0.7 !important; cursor: wait !important; }
#tvc-login-gate .tvc-gate-motto {
  text-align: center !important; font-size: 11px !important; color: #64748B !important; font-weight: 600 !important;
  border-top: 1px solid #E2E8F0 !important; padding-top: 10px !important; margin-top: 2px !important;
}
#tvc-login-gate .tvc-gate-ribbon {
  background: linear-gradient(90deg, #0D3566 0%, #15518E 55%, #0B2A52 100%) !important;
  color: #E2EEFA !important; padding: 10px 12px !important; width: 100% !important;
  display: flex !important; align-items: center !important; justify-content: center !important; flex-wrap: wrap !important; gap: 12px !important;
  font-size: 11.5px !important; font-weight: 700 !important; position: relative; z-index: 2;
}
#tvc-login-gate .tvc-gate-ribbon span { display: inline-flex !important; align-items: center !important; gap: 4px !important; color: #E2EEFA !important; }

/* Desktop / Landscape Tablet: align frosted card seamlessly on the right matching the Smart Feed Mill hero artwork */
@media (min-width: 860px) {
  #tvc-login-gate {
    background-image: linear-gradient(90deg, rgba(255,255,255,0.03) 0%, rgba(16,46,88,0.12) 100%), url("${loginBgDataUri}") !important;
    background-position: center center !important;
  }
  #tvc-login-gate .tvc-gate-brand-mini { display: none !important; }
  #tvc-login-gate .tvc-gate-top { justify-content: flex-end !important; }
  #tvc-login-gate .tvc-gate-main { justify-content: flex-end !important; padding-right: clamp(28px, 4.8vw, 76px) !important; }
  #tvc-login-gate .tvc-gate-card { width: min(375px, 34vw) !important; min-width: 320px !important; margin: 0 !important; }
}

#p70-chip { display: none !important; }`;
  html = html.slice(0, sIdx) + replacementCss + html.slice(eIdx);
  console.log('[RBAC] Upgraded PRO 143 blanket CSS to granular per-permission classes.');
}

// 3. Hook PRO 143 + PRO 146 internal RBAC helpers so they delegate cleanly to window.tvcRbac
const p143Replacements = [
  [
    "function isAdmin() { return currentRole === 'admin'; }",
    "function isAdmin() { return window.tvcRbac ? window.tvcRbac.isAdmin() : (currentRole === 'admin'); }"
  ],
  [
    "function guardAdminOnly(fnName, label) {\n    const orig = window[fnName];\n    if (typeof orig !== 'function' || orig.__p143Guarded) return;\n    const wrapped = function () {\n      if (!isAdmin()) { denyUser(label); return; }\n      return orig.apply(this, arguments);\n    };\n    wrapped.__p143Guarded = true;\n    window[fnName] = wrapped;\n  }",
    "function guardAdminOnly(fnName, label) {\n    const orig = window[fnName];\n    if (typeof orig !== 'function' || orig.__p143Guarded) return;\n    const wrapped = function () {\n      if (window.tvcRbac) { if (!window.tvcRbac.checkFn(fnName, label)) return; }\n      else if (!isAdmin()) { denyUser(label); return; }\n      return orig.apply(this, arguments);\n    };\n    wrapped.__p143Guarded = true;\n    window[fnName] = wrapped;\n  }"
  ],
  [
    "if (!isAdmin() && scope !== 'downtime') {",
    "if (window.tvcRbac ? !window.tvcRbac.canPush(scope) : (!isAdmin() && scope !== 'downtime')) {"
  ],
  [
    "function openAuthModal() {",
    "function openAuthModal() { if (window.tvcRbac) { window.tvcRbac.openModal(); return; }"
  ],
  [
    "function renderRoleChip() {",
    "function renderRoleChip() { if (window.tvcRbac && document.getElementById('p143-role-chip')) { window.tvcRbac.applyUi(); return; }"
  ],
  [
    "function syncRoleChipP146() {",
    "function syncRoleChipP146() { if (window.tvcRbac && document.getElementById('p143-role-chip')) { window.tvcRbac.applyUi(); return; }"
  ],
  [
    "function openAdminRbacModal() {",
    "function openAdminRbacModal() { if (window.tvcRbac) { window.tvcRbac.openModal(); return; }"
  ]
];

let hookCount = 0;
for (const [findStr, replStr] of p143Replacements) {
  if (html.includes(findStr)) {
    html = html.replace(findStr, replStr);
    hookCount++;
  }
}
console.log(`[RBAC] Hooked ${hookCount}/${p143Replacements.length} PRO 143/146 internal guards.`);

// 4. Build the TVC Multi-User RBAC v2 module (12 per-user pages + 10 per-user actions + hidden vault sync)
const rbacBlock = `<!-- TVC_RBAC_ADMIN_V1_START -->
<style id="tvc-rbac-style">
#tvc-rbac-modal {
  position: fixed; inset: 0; z-index: 100250;
  display: none; align-items: flex-end; justify-content: center;
  background: rgba(7, 17, 29, 0.75); backdrop-filter: blur(4px);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
}
#tvc-rbac-modal.on { display: flex; }
@media (min-width: 680px) {
  #tvc-rbac-modal { align-items: center; padding: 16px; }
}
.tvc-rbac-sheet {
  width: min(580px, 100%); max-height: 92vh;
  background: #0f1b2d; color: #e2e8f0;
  border: 1px solid #233856; border-radius: 18px 18px 0 0;
  display: flex; flex-direction: column; overflow: hidden;
  box-shadow: 0 -8px 40px rgba(0,0,0,0.55);
}
@media (min-width: 680px) {
  .tvc-rbac-sheet { border-radius: 16px; max-height: 90vh; }
}
.tvc-rbac-hdr {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 13px 16px; background: linear-gradient(135deg, #102542 0%, #1b365d 100%);
  border-bottom: 1px solid #27446d;
}
.tvc-rbac-hdr-title { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.tvc-rbac-hdr-title b { font-size: 15px; color: #fff; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tvc-rbac-hdr-title small { font-size: 11px; color: #93c5fd; }
.tvc-rbac-x {
  background: rgba(255,255,255,0.12); color: #fff; border: none;
  width: 34px; height: 34px; border-radius: 10px; font-size: 17px;
  cursor: pointer; flex-shrink: 0; display: grid; place-items: center;
}
.tvc-rbac-tabs {
  display: flex; gap: 6px; padding: 10px 14px 0; background: #0c1626;
  border-bottom: 1px solid #1e314d;
}
.tvc-rbac-tab {
  flex: 1; padding: 10px 8px; border: none; border-bottom: 2.5px solid transparent;
  background: transparent; color: #94a3b8; font-size: 13px; font-weight: 700;
  cursor: pointer; transition: all .15s; border-radius: 8px 8px 0 0;
}
.tvc-rbac-tab.on { color: #38bdf8; border-bottom-color: #38bdf8; background: rgba(56,189,248,0.08); }
.tvc-rbac-body {
  padding: 14px; overflow-y: auto; -webkit-overflow-scrolling: touch;
  display: flex; flex-direction: column; gap: 12px; flex: 1;
}
.tvc-rbac-card {
  background: #142338; border: 1px solid #223857; border-radius: 12px;
  padding: 12px 14px; display: flex; flex-direction: column; gap: 8px;
}
.tvc-rbac-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.tvc-rbac-badge {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 3px 9px; border-radius: 999px; font-size: 11px; font-weight: 700;
}
.tvc-b-admin { background: rgba(245,158,11,0.18); color: #fbbf24; border: 1px solid rgba(245,158,11,0.45); }
.tvc-b-engineer { background: rgba(59,130,246,0.18); color: #60a5fa; border: 1px solid rgba(59,130,246,0.45); }
.tvc-b-operator { background: rgba(34,197,94,0.18); color: #4ade80; border: 1px solid rgba(34,197,94,0.45); }
.tvc-b-viewer { background: rgba(148,163,184,0.18); color: #cbd5e1; border: 1px solid rgba(148,163,184,0.4); }
.tvc-b-locked { background: rgba(239,68,68,0.18); color: #f87171; border: 1px solid rgba(239,68,68,0.45); }
.tvc-b-vault { background: rgba(16,185,129,0.14); color: #34d399; border: 1px solid rgba(16,185,129,0.35); font-size: 11px; padding: 5px 10px; border-radius: 8px; }

.tvc-rbac-input, .tvc-rbac-select {
  width: 100%; box-sizing: border-box; min-height: 42px;
  background: #0a1423; color: #f8fafc; border: 1px solid #2c466b;
  border-radius: 10px; padding: 9px 12px; font-size: 14px; outline: none;
}
.tvc-rbac-input:focus, .tvc-rbac-select:focus { border-color: #38bdf8; box-shadow: 0 0 0 2px rgba(56,189,248,0.2); }
.tvc-rbac-lbl { display: flex; flex-direction: column; gap: 5px; font-size: 12px; color: #94a3b8; font-weight: 600; }

.tvc-rbac-btn {
  min-height: 40px; padding: 8px 14px; border-radius: 10px; border: 1px solid #2c466b;
  background: #1a2d47; color: #e2e8f0; font-size: 13px; font-weight: 700;
  cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px;
}
.tvc-rbac-btn.pri { background: linear-gradient(135deg, #0284c7, #2563eb); border-color: #38bdf8; color: #fff; }
.tvc-rbac-btn.ok { background: linear-gradient(135deg, #16a34a, #15803d); border-color: #4ade80; color: #fff; }
.tvc-rbac-btn.warn { background: rgba(245,158,11,0.15); border-color: #f59e0b; color: #fbbf24; }
.tvc-rbac-btn.del { background: rgba(239,68,68,0.15); border-color: #ef4444; color: #f87171; }
.tvc-rbac-btn.sm { min-height: 32px; padding: 5px 10px; font-size: 12px; border-radius: 8px; }
.tvc-rbac-btn:disabled { opacity: 0.5; cursor: not-allowed; }

.tvc-perm-grid { display: grid; grid-template-columns: 1fr; gap: 7px; }
.tvc-perm-item {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 9px 12px; background: #0d192b; border: 1px solid #203452; border-radius: 10px;
  cursor: pointer; user-select: none;
}
.tvc-perm-item span { font-size: 12.8px; color: #e2e8f0; line-height: 1.3; }
.tvc-perm-item small { display: block; font-size: 11px; color: #94a3b8; font-weight: 400; }

.tvc-sw { position: relative; width: 46px; height: 26px; flex-shrink: 0; }
.tvc-sw input { opacity: 0; width: 0; height: 0; position: absolute; }
.tvc-sw i {
  position: absolute; inset: 0; border-radius: 999px;
  background: #334155; transition: .18s; border: 1px solid #475569;
}
.tvc-sw i::after {
  content: ''; position: absolute; top: 2px; left: 2px;
  width: 20px; height: 20px; border-radius: 50%; background: #fff;
  transition: .18s; box-shadow: 0 1px 3px rgba(0,0,0,0.4);
}
.tvc-sw input:checked + i { background: #16a34a; border-color: #4ade80; }
.tvc-sw input:checked + i::after { transform: translateX(20px); }
.tvc-sw.blue input:checked + i { background: #0284c7; border-color: #38bdf8; }

.tvc-presets { display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px; }
@media (min-width: 520px) { .tvc-presets { grid-template-columns: repeat(4, 1fr); } }
.tvc-preset-btn {
  padding: 8px 6px; border-radius: 9px; border: 1px solid #2b4466;
  background: #0d192b; color: #cbd5e1; font-size: 12px; font-weight: 700;
  cursor: pointer; text-align: center;
}
.tvc-preset-btn.on { background: rgba(56,189,248,0.18); border-color: #38bdf8; color: #fff; }

.tvc-perm-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.tvc-perm-chip { font-size: 11px; padding: 3px 8px; border-radius: 6px; font-weight: 600; }
.tvc-perm-chip.yes { background: rgba(34,197,94,0.15); color: #86efac; border: 1px solid rgba(34,197,94,0.35); }
.tvc-perm-chip.pg { background: rgba(56,189,248,0.14); color: #7dd3fc; border: 1px solid rgba(56,189,248,0.35); }
.tvc-perm-chip.no { background: rgba(100,116,139,0.14); color: #64748b; border: 1px solid rgba(100,116,139,0.25); text-decoration: line-through; }

.tvc-rbac-err { color: #f87171; font-size: 12px; font-weight: 600; min-height: 16px; }
.tvc-rbac-foot {
  padding: 12px 14px; background: #0c1626; border-top: 1px solid #1e314d;
  display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap;
}
.tvc-user-card {
  background: #132237; border: 1px solid #22395a; border-radius: 12px;
  padding: 12px; display: flex; flex-direction: column; gap: 8px;
}
.tvc-user-card.is-me { border-color: #38bdf8; box-shadow: 0 0 0 1px rgba(56,189,248,0.3); }
.tvc-user-card.is-locked { opacity: 0.72; border-color: #7f1d1d; }
.tvc-quick-users { display: flex; flex-wrap: wrap; gap: 6px; }
.tvc-qu-chip {
  padding: 6px 11px; border-radius: 999px; border: 1px solid #2d486e;
  background: #0d1a2e; color: #e2e8f0; font-size: 12px; font-weight: 600; cursor: pointer;
}
.tvc-qu-chip.on { background: #0284c7; border-color: #38bdf8; color: #fff; }
#p143-role-chip.is-engineer i { background: rgba(59,130,246,0.18); color: #3b82f6; border: 1px solid #3b82f6; }
#p143-role-chip.is-operator i { background: rgba(34,197,94,0.18); color: #16a34a; border: 1px solid #16a34a; }
#p143-role-chip.is-viewer i { background: rgba(148,163,184,0.2); color: #64748b; border: 1px solid #64748b; }
</style>

<script id="tvc-rbac-script">
(function () {
  'use strict';
  if (window.__tvcRbacLoaded) return;
  window.__tvcRbacLoaded = true;

  const LS_USERS = 'tvc_rbac_users_v2';
  const LS_USERS_LEGACY = 'tvc_rbac_users_v1';
  const LS_SESSION = 'tvc_rbac_session_v2';
  const SS_SESSION = 'tvc_rbac_session_temp_v2';
  const LS_LAST_USER = 'tvc_rbac_last_uname_v1';
  const LS_SHEETS = 'tfg_tw1_pro130_gsheets_v1';
  const LS_ADMIN_HASH = 'tfg_p143_admin_pin_v1';
  const LOGIN_LOGO_URI = ${JSON.stringify(loginLogoDataUri)};

  const PAGE_DEFS = [
    { key: '3d',        icon: '🏭', vi: '3D Nhà Máy & Lò hơi CN7',              en: '3D Plant & CN7 Boiler' },
    { key: 'elookup',   icon: '🔎', vi: 'Tra cứu Thiết bị Điện (3.133 mục)',    en: 'Electrical Lookup (3,133)' },
    { key: 'downtime',  icon: '📋', vi: 'Nhật ký Downtime (17 cột TVC)',        en: 'Downtime Log (17-col TVC)' },
    { key: 'elec_eng',  icon: '⚡', vi: 'Tổng quan KSĐ • Mặt bằng • MSB • BOM', en: 'Elec Overview • Layouts • BOM' },
    { key: 'cabinets',  icon: '🔌', vi: 'Tủ điện MDB & SLD 24 lộ',              en: 'MDB Panels & 24-Feeder SLD' },
    { key: '2d',        icon: '📐', vi: 'Sơ đồ Điều khiển 2D (SVG)',            en: '2D Control Diagrams (SVG)' },
    { key: 'flowchart', icon: '🔥', vi: 'SCADA Flowsheet & P&ID Lò hơi 20T',    en: 'SCADA Flowsheet & Boiler P&ID' },
    { key: 'network',   icon: '🌐', vi: 'Kiến trúc Mạng & RS485 BMS',           en: 'Network & RS485 BMS' },
    { key: 'spare',     icon: '📦', vi: 'Kho Vật tư Dự phòng 24/7 (76 SKU)',    en: 'Spare Parts 24/7 (76 SKU)' },
    { key: 'register',  icon: '📘', vi: 'Sổ Máy TW1 + TW2 (2.818 dòng)',        en: 'Machine Registry (2,818)' },
    { key: 'audit',     icon: '✅', vi: 'Kiểm tra Audit • QA • Tin cậy',        en: 'Audit • QA • Reliability' },
    { key: 'ai',        icon: '🤖', vi: 'Trợ lý AI Kỹ sư Điện',                 en: 'Electrical AI Copilot' }
  ];

  const PERM_DEFS = [
    { key: 'perm_dt_add',   icon: '📝', vi: 'Ghi nhận sự cố Downtime',       en: 'Log new Downtime',          descVi: 'Thêm báo cáo sự cố mới (17 cột TVC)',    descEn: 'Create new 17-col incident logs' },
    { key: 'perm_dt_edit',  icon: '✏️', vi: 'Sửa / Chốt trạng thái Downtime', en: 'Edit / Resolve Downtime',   descVi: 'Cập nhật giờ chạy lại, bàn giao ca',    descEn: 'Update restart time & status' },
    { key: 'perm_dt_del',   icon: '🗑',  vi: 'Xóa bản ghi Downtime',          en: 'Delete Downtime logs',      descVi: 'Xóa dòng sự cố khỏi app & Sheets',      descEn: 'Delete incident entries' },
    { key: 'perm_spare',    icon: '📦', vi: 'Chỉnh sửa Kho Phụ tùng (Spare)', en: 'Edit Spare Parts Stock',    descVi: 'Nhập/xuất tồn kho 76 SKU vật tư',       descEn: 'Modify spare stock & status' },
    { key: 'perm_ops',      icon: '⚡', vi: 'Đóng/cắt MDB, E-STOP & Mô phỏng', en: 'MDB / E-STOP & 3D Sim',    descVi: 'Thao tác ACB MDB, dừng khẩn, chạy 3D',  descEn: 'Operate breakers, E-STOP, sim' },
    { key: 'perm_machine',  icon: '🏭', vi: 'Sửa Sổ máy & Tọa độ 3D',        en: 'Edit Machine Registry/3D',  descVi: 'Thêm/sửa/nhập Sổ máy & kéo 3D',         descEn: 'Edit P18 registry & 3D layout' },
    { key: 'perm_audit',    icon: '✅', vi: 'Đánh dấu & Ghi chú Audit',      en: 'Edit Audit Checklist',      descVi: 'Tick kiểm tra & ghi chú Audit',         descEn: 'Check & annotate Audit items' },
    { key: 'perm_ai',       icon: '🤖', vi: 'Sử dụng Trợ lý AI Điện',        en: 'Use Electrical AI Copilot', descVi: 'Hỏi đáp kỹ thuật & nhập Downtime AI',   descEn: 'Ask AI Copilot & parse logs' },
    { key: 'perm_sheets',   icon: '☁️', vi: 'Đồng bộ toàn bộ (Google Sheets)', en: 'Full Sync (Google Sheets)', descVi: 'Tải & đẩy đồng bộ dữ liệu toàn hệ thống', descEn: 'Pull & push full plant data sync' },
    { key: 'perm_admin',    icon: '🛡️', vi: 'Quản trị User & Toàn quyền',    en: 'Manage Users (Admin)',      descVi: 'Thêm/sửa/khóa User, cài quyền & URL',   descEn: 'Full Admin user, page & URL control' }
  ];

  const ALL_PAGES = { '3d':true, 'elookup':true, 'downtime':true, 'elec_eng':true, 'cabinets':true, '2d':true, 'flowchart':true, 'network':true, 'spare':true, 'register':true, 'audit':true, 'ai':true };

  const ROLE_PRESETS = {
    admin: {
      vi: 'Quản trị (Admin)', en: 'Admin', badge: 'tvc-b-admin', icon: '🛡️',
      perms: { perm_dt_add:true, perm_dt_edit:true, perm_dt_del:true, perm_spare:true, perm_ops:true, perm_machine:true, perm_audit:true, perm_ai:true, perm_sheets:true, perm_admin:true },
      pages: Object.assign({}, ALL_PAGES)
    },
    engineer: {
      vi: 'Kỹ sư Điện', en: 'Engineer', badge: 'tvc-b-engineer', icon: '👷',
      perms: { perm_dt_add:true, perm_dt_edit:true, perm_dt_del:false, perm_spare:true, perm_ops:true, perm_machine:true, perm_audit:true, perm_ai:true, perm_sheets:true, perm_admin:false },
      pages: Object.assign({}, ALL_PAGES)
    },
    operator: {
      vi: 'Vận hành Ca', en: 'Operator', badge: 'tvc-b-operator', icon: '⚙️',
      perms: { perm_dt_add:true, perm_dt_edit:true, perm_dt_del:false, perm_spare:false, perm_ops:false, perm_machine:false, perm_audit:false, perm_ai:true, perm_sheets:true, perm_admin:false },
      pages: { '3d':true, 'elookup':true, 'downtime':true, 'elec_eng':false, 'cabinets':false, '2d':false, 'flowchart':true, 'network':false, 'spare':false, 'register':false, 'audit':false, 'ai':true }
    },
    viewer: {
      vi: 'Chỉ xem (3D)', en: 'Viewer (3D)', badge: 'tvc-b-viewer', icon: '👁️',
      perms: { perm_dt_add:false, perm_dt_edit:false, perm_dt_del:false, perm_spare:false, perm_ops:false, perm_machine:false, perm_audit:false, perm_ai:false, perm_sheets:false, perm_admin:false },
      pages: { '3d':true, 'elookup':false, 'downtime':false, 'elec_eng':false, 'cabinets':false, '2d':false, 'flowchart':false, 'network':false, 'spare':false, 'register':false, 'audit':false, 'ai':false }
    }
  };

  const FN_TO_PERM = {
    toggleMDB: 'perm_ops',
    toggleEstop: 'perm_ops',
    proToggleSim: 'perm_ops',
    proToggleLine: 'perm_ops',
    p84SafetyExecute: 'perm_ops',
    p8EditToggle: 'perm_machine',
    p18Edit: 'perm_machine',
    p18SaveRow: 'perm_machine',
    p18Del: 'perm_machine',
    p18Import: 'perm_machine',
    p18Reset: 'perm_machine',
    p48SetSpareStock: 'perm_spare',
    p48SetSpareStatus: 'perm_spare',
    p48ResetSpareStock: 'perm_spare',
    toggleAuditCheck: 'perm_audit',
    setAuditNote: 'perm_audit',
    p130OpenConfig: 'perm_admin',
    p130SaveConfig: 'perm_admin',
    downloadSelfHTML: 'perm_sheets',
    takeScreenshot: 'perm_sheets',
    p48AddDowntime: 'perm_dt_add',
    p48ToggleDtStatus: 'perm_dt_edit',
    p48DelDt: 'perm_dt_del',
    tvcAiToggle: 'perm_ai'
  };

  function isEn() {
    try {
      if (window.p144I18n && typeof window.p144I18n.getLang === 'function') return window.p144I18n.getLang() === 'en';
      return localStorage.getItem('tvc_app_lang_v1') === 'en';
    } catch (e) { return false; }
  }
  function t(vi, en) { return isEn() ? en : vi; }

  function hashPin(pin) {
    let h = 2166136261;
    const s = 'TFG_P143_' + String(pin || '');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return 'h1:' + (h >>> 0).toString(16);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
    });
  }

  function toast(msg) {
    try { if (typeof window.showToast === 'function') window.showToast(msg); } catch (e) {}
  }

  function getSheetsCfg() {
    try {
      const o = JSON.parse(localStorage.getItem(LS_SHEETS) || '{}');
      return { url: String(o.url || '').trim(), key: String(o.key || 'TFG_TW1_SYNC_2026').trim() };
    } catch (e) { return { url: '', key: 'TFG_TW1_SYNC_2026' }; }
  }

  function defaultUsers() {
    const legacyAdminHash = localStorage.getItem(LS_ADMIN_HASH) || hashPin('8888');
    return [
      {
        username: 'admin',
        fullName: 'Quản trị viên (Admin)',
        role: 'admin',
        pinHash: legacyAdminHash,
        active: true,
        perms: Object.assign({}, ROLE_PRESETS.admin.perms),
        pages: Object.assign({}, ROLE_PRESETS.admin.pages),
        updatedAt: ''
      },
      {
        username: 'operator',
        fullName: 'Vận hành Ca trực',
        role: 'operator',
        pinHash: hashPin('1234'),
        active: true,
        perms: Object.assign({}, ROLE_PRESETS.operator.perms),
        pages: Object.assign({}, ROLE_PRESETS.operator.pages),
        updatedAt: ''
      }
    ];
  }

  function normalizeUser(u) {
    if (!u || !u.username) return null;
    const uname = String(u.username).trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
    if (!uname || uname === 'guest') return null;
    const role = ROLE_PRESETS[u.role] ? u.role : 'operator';
    const basePerms = ROLE_PRESETS[role].perms;
    const inPerms = u.perms || {};
    const perms = {};
    PERM_DEFS.forEach(function (d) {
      perms[d.key] = (typeof inPerms[d.key] === 'boolean') ? inPerms[d.key] : !!basePerms[d.key];
    });
    const isAdm = (uname === 'admin') || (role === 'admin') || !!perms.perm_admin;
    if (isAdm) {
      PERM_DEFS.forEach(function (d) { perms[d.key] = true; });
    }

    const basePages = ROLE_PRESETS[role].pages;
    const inPages = u.pages || {};
    const pages = {};
    PAGE_DEFS.forEach(function (p) {
      pages[p.key] = isAdm ? true : ((typeof inPages[p.key] === 'boolean') ? inPages[p.key] : !!basePages[p.key]);
    });
    if (!PAGE_DEFS.some(function (p) { return p.key !== 'ai' && pages[p.key]; })) {
      pages['3d'] = true;
    }

    return {
      username: uname,
      fullName: String(u.fullName || uname).trim(),
      role: uname === 'admin' ? 'admin' : role,
      pinHash: String(u.pinHash || '').trim() || hashPin('1234'),
      active: uname === 'admin' ? true : (u.active !== false),
      perms: perms,
      pages: pages,
      updatedAt: String(u.updatedAt || '')
    };
  }

  function loadUsers() {
    try {
      const raw = JSON.parse(localStorage.getItem(LS_USERS) || localStorage.getItem(LS_USERS_LEGACY) || 'null');
      if (Array.isArray(raw) && raw.length > 0) {
        const list = raw.map(normalizeUser).filter(Boolean);
        if (!list.some(function (u) { return u.username === 'admin'; })) {
          list.unshift(defaultUsers()[0]);
        }
        return list;
      }
    } catch (e) {}
    const defs = defaultUsers();
    try { localStorage.setItem(LS_USERS, JSON.stringify(defs)); } catch (e) {}
    return defs;
  }

  function saveUsersLocal(list) {
    users = list.map(normalizeUser).filter(Boolean);
    if (!users.some(function (u) { return u.username === 'admin'; })) {
      users.unshift(defaultUsers()[0]);
    }
    try { localStorage.setItem(LS_USERS, JSON.stringify(users)); } catch (e) {}
    const adm = users.find(function (u) { return u.username === 'admin'; });
    if (adm && adm.pinHash && adm.pinHash.indexOf('h1:') === 0) {
      try { localStorage.setItem(LS_ADMIN_HASH, adm.pinHash); } catch (e) {}
    }
  }

  let users = loadUsers();
  let lastSyncStatus = '';
  let modalTab = 'account';
  let editingUser = null;
  let adminSearch = '';

  function getGuestUser() {
    return {
      username: 'guest',
      fullName: t('Người xem (Chưa đăng nhập)', 'Guest Viewer'),
      role: 'viewer',
      pinHash: '',
      active: true,
      isGuest: true,
      perms: Object.assign({}, ROLE_PRESETS.viewer.perms),
      pages: Object.assign({}, ROLE_PRESETS.viewer.pages)
    };
  }

  function readStoredSession() {
    try {
      const s1 = JSON.parse(localStorage.getItem(LS_SESSION) || 'null');
      if (s1 && s1.username) return { data: s1, store: 'local' };
    } catch (e) {}
    try {
      const s2 = JSON.parse(sessionStorage.getItem(SS_SESSION) || 'null');
      if (s2 && s2.username) return { data: s2, store: 'session' };
    } catch (e) {}
    return null;
  }

  function clearStoredSession() {
    try { localStorage.removeItem(LS_SESSION); } catch (e) {}
    try { sessionStorage.removeItem(SS_SESSION); } catch (e) {}
  }

  function saveStoredSession(userObj, remember) {
    const payload = JSON.stringify({ username: userObj.username, pinHash: userObj.pinHash, at: Date.now() });
    clearStoredSession();
    if (remember === false) {
      try { sessionStorage.setItem(SS_SESSION, payload); } catch (e) {}
    } else {
      try { localStorage.setItem(LS_SESSION, payload); } catch (e) {}
    }
  }

  function getCurrentUser() {
    const rec = readStoredSession();
    if (rec && rec.data && rec.data.username) {
      const found = users.find(function (u) { return u.username === rec.data.username; });
      if (found && found.active && (!rec.data.pinHash || found.pinHash === rec.data.pinHash)) {
        return found;
      }
      clearStoredSession();
    }
    return getGuestUser();
  }

  function can(permKey) {
    const u = getCurrentUser();
    if (!u || !u.active) return false;
    if (u.role === 'admin' || (u.perms && u.perms.perm_admin)) return true;
    return !!(u.perms && u.perms[permKey]);
  }

  function canPage(pageKey) {
    const u = getCurrentUser();
    if (!u || !u.active) return false;
    if (u.role === 'admin' || (u.perms && u.perms.perm_admin)) return true;
    return !!(u.pages && u.pages[pageKey]);
  }

  function isAdmin() {
    return can('perm_admin');
  }

  function deny(label, permKey) {
    const u = getCurrentUser();
    const def = PERM_DEFS.find(function (d) { return d.key === permKey; });
    const pName = def ? t(def.vi, def.en) : (label || permKey);
    toast(t(
      '🔒 Tài khoản "' + u.fullName + '" chưa được cấp quyền: ' + pName + '. Liên hệ Admin để mở quyền!',
      '🔒 Account "' + u.fullName + '" lacks permission: ' + pName + '. Contact Admin!'
    ));
  }

  function checkFn(fnName, label) {
    const perm = FN_TO_PERM[fnName] || 'perm_admin';
    if (!can(perm)) {
      deny(label || fnName, perm);
      return false;
    }
    return true;
  }

  function canPush(scope) {
    const u = getCurrentUser();
    if (!u || u.isGuest || !u.active) return false;
    if (can('perm_sheets') || can('perm_admin')) return true;
    if (scope === 'downtime') return can('perm_dt_add') || can('perm_dt_edit') || can('perm_dt_del');
    if (scope === 'spare') return can('perm_spare');
    return false;
  }

  function isGuest() {
    const u = getCurrentUser();
    return !u || !!u.isGuest;
  }

  let syncingP146 = false;
  function syncToPro146Pages(u) {
    if (syncingP146 || !window.p146Rbac || typeof window.p146Rbac.setPerms !== 'function') return;
    syncingP146 = true;
    try {
      const adm = isAdmin();
      const guest = !u || !!u.isGuest;
      const p = guest ? ROLE_PRESETS.viewer.pages : (u.pages || ROLE_PRESETS.viewer.pages);
      const mapped = {
        '3d': true,
        'elookup': guest ? false : (adm ? true : !!p['elookup']),
        'downtime': guest ? false : (adm ? true : !!p['downtime']),
        'downtimeEdit': guest ? false : (adm ? true : (!!p['downtime'] && (can('perm_dt_add') || can('perm_dt_edit')))),
        'elec_eng': guest ? false : (adm ? true : !!p['elec_eng']),
        'cabinets': guest ? false : (adm ? true : !!p['cabinets']),
        '2d': guest ? false : (adm ? true : !!p['2d']),
        'flowchart': guest ? false : (adm ? true : !!p['flowchart']),
        'network': guest ? false : (adm ? true : !!p['network']),
        'spare': guest ? false : (adm ? true : !!p['spare']),
        'register': guest ? false : (adm ? true : !!p['register']),
        'audit': guest ? false : (adm ? true : !!p['audit']),
        'ai': guest ? false : (adm ? true : (!!p['ai'] && can('perm_ai')))
      };
      window.p146Rbac.setPerms(mapped);
    } catch (e) {}
    syncingP146 = false;
  }

  function ensureLoginGate() {
    let gate = document.getElementById('tvc-login-gate');
    if (!gate && document.body) {
      gate = document.createElement('div');
      gate.id = 'tvc-login-gate';
      gate.setAttribute('role', 'dialog');
      gate.setAttribute('aria-modal', 'true');
      document.body.appendChild(gate);
    }
    return gate;
  }

  function renderLoginGate() {
    const gate = ensureLoginGate();
    if (!gate) return;
    let savedUname = '';
    try { savedUname = localStorage.getItem(LS_LAST_USER) || ''; } catch (e) {}
    const prevUser = (gate.querySelector('#tvc-gate-user') && gate.querySelector('#tvc-gate-user').value) || savedUname;
    const prevRem = gate.querySelector('#tvc-gate-rem') ? gate.querySelector('#tvc-gate-rem').checked : false;
    const en = isEn();
    const logoImg = LOGIN_LOGO_URI ? '<img src="' + LOGIN_LOGO_URI + '" alt="Thai Viet Corporation">' : '';

    gate.innerHTML =
      '<div class="tvc-gate-top">' +
        '<div class="tvc-gate-brand-mini">' + logoImg + '<span>Smart Feed Mill</span></div>' +
        '<div class="tvc-gate-lang" role="group">' +
          '<button type="button" data-glang="vi" class="' + (!en ? 'on' : '') + '">VI</button>' +
          '<button type="button" data-glang="en" class="' + (en ? 'on' : '') + '">EN</button>' +
        '</div>' +
      '</div>' +
      '<div class="tvc-gate-main">' +
        '<form class="tvc-gate-card" id="tvc-gate-form" autocomplete="on">' +
          '<div class="tvc-gate-logo">' +
            logoImg +
            '<h1>' + t('Đăng nhập Smart Feed Mill', 'Login to Smart Feed Mill') + '</h1>' +
            '<p>' + t('Hệ thống Quản lý Thiết bị Thai Viet Corporation', 'Manage your equipment smarter') + '</p>' +
          '</div>' +
          '<div class="tvc-gate-field">' +
            '<span class="ic">👤</span>' +
            '<input id="tvc-gate-user" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + esc(prevUser) + '" placeholder="' + t('Tên đăng nhập (Username)', 'Username') + '" required>' +
          '</div>' +
          '<div class="tvc-gate-field">' +
            '<span class="ic">🔒</span>' +
            '<input id="tvc-gate-pin" type="password" inputmode="numeric" autocomplete="current-password" placeholder="' + t('Mật khẩu / Mã PIN', 'Password / PIN') + '" required>' +
            '<button type="button" class="tvc-gate-eye" id="tvc-gate-eye" aria-label="Toggle password">👁️</button>' +
          '</div>' +
          '<div class="tvc-gate-opts">' +
            '<label class="tvc-gate-rem"><input type="checkbox" id="tvc-gate-rem"' + (prevRem ? ' checked' : '') + '> ' + t('Ghi nhớ đăng nhập', 'Remember me') + '</label>' +
            '<button type="button" class="tvc-gate-forgot" id="tvc-gate-forgot">' + t('Quên mật khẩu?', 'Forgot password?') + '</button>' +
          '</div>' +
          '<div class="tvc-gate-err" id="tvc-gate-err"></div>' +
          '<button type="submit" class="tvc-gate-btn" id="tvc-gate-submit">➡️ ' + t('Đăng nhập', 'Login') + '</button>' +
          '<div class="tvc-gate-motto">Together for a Smarter Feed Mill • Thai Viet Corporation</div>' +
        '</form>' +
      '</div>' +
      '<div class="tvc-gate-ribbon">' +
        '<span>🏭 Feed Mill</span>' +
        '<span>🛡️ Reliable Operation</span>' +
        '<span>🌱 Green Future</span>' +
      '</div>';

    gate.querySelectorAll('[data-glang]').forEach(function (b) {
      b.onclick = function () {
        const lang = b.getAttribute('data-glang');
        try {
          if (window.p144I18n && typeof window.p144I18n.setLang === 'function') window.p144I18n.setLang(lang, true);
          else localStorage.setItem('tvc_app_lang_v1', lang);
        } catch (e) {}
        renderLoginGate();
      };
    });

    const eyeBtn = gate.querySelector('#tvc-gate-eye');
    const pinEl = gate.querySelector('#tvc-gate-pin');
    if (eyeBtn && pinEl) {
      eyeBtn.onclick = function () {
        const isPwd = pinEl.type === 'password';
        pinEl.type = isPwd ? 'text' : 'password';
        eyeBtn.textContent = isPwd ? '🙈' : '👁️';
      };
    }

    const forgotBtn = gate.querySelector('#tvc-gate-forgot');
    if (forgotBtn) {
      forgotBtn.onclick = function () {
        const err = gate.querySelector('#tvc-gate-err');
        if (err) {
          err.style.color = '#165B9E';
          err.textContent = t('Vui lòng liên hệ Admin để cấp tài khoản hoặc đặt lại mã PIN.', 'Please contact Admin to create an account or reset your PIN.');
        }
      };
    }

    const form = gate.querySelector('#tvc-gate-form');
    if (form) {
      form.onsubmit = async function (ev) {
        ev.preventDefault();
        const uEl = gate.querySelector('#tvc-gate-user');
        const pEl = gate.querySelector('#tvc-gate-pin');
        const rEl = gate.querySelector('#tvc-gate-rem');
        const errEl = gate.querySelector('#tvc-gate-err');
        const btnEl = gate.querySelector('#tvc-gate-submit');
        const uname = (uEl && uEl.value || '').trim();
        const pin = (pEl && pEl.value || '').trim();
        const remember = rEl ? !!rEl.checked : true;

        if (errEl) { errEl.style.color = '#DC2626'; errEl.textContent = ''; }
        if (!uname || !pin) {
          if (errEl) errEl.textContent = t('Vui lòng nhập đầy đủ Tên đăng nhập và Mã PIN.', 'Please enter both Username and Password/PIN.');
          return;
        }

        if (btnEl) {
          btnEl.disabled = true;
          btnEl.textContent = '⏳ ' + t('Đang kiểm tra tài khoản...', 'Signing in...');
        }

        // First try local cache; if not matched, silently pull latest Hidden Vault from server and retry!
        let res = loginWith(uname, pin, remember);
        if (!res.ok) {
          await pullUsers(true);
          res = loginWith(uname, pin, remember);
        }

        if (!res.ok) {
          if (errEl) errEl.textContent = res.err;
          if (btnEl) {
            btnEl.disabled = false;
            btnEl.textContent = '➡️ ' + t('Đăng nhập', 'Login');
          }
          if (pEl) { pEl.value = ''; pEl.focus(); }
          return;
        }

        toast('✅ ' + t('Xin chào ', 'Welcome ') + res.user.fullName + '!');
      };
    }
  }

  function applyUi() {
    const u = getCurrentUser();
    const adm = isAdmin();
    const guest = !!u.isGuest;
    document.body.classList.toggle('tvc-must-login', guest);
    document.body.classList.toggle('tvc-guest', guest);
    document.body.classList.toggle('p143-role-admin', adm);
    document.body.classList.toggle('p143-role-user', !adm);

    document.body.classList.toggle('tvc-no-ops', guest || !can('perm_ops'));
    document.body.classList.toggle('tvc-no-machine', guest || !can('perm_machine'));
    document.body.classList.toggle('tvc-no-spare', guest || !can('perm_spare'));
    document.body.classList.toggle('tvc-no-audit', guest || !can('perm_audit'));
    document.body.classList.toggle('tvc-no-sheets', guest || !can('perm_sheets'));
    document.body.classList.toggle('tvc-no-dt-add', guest || !can('perm_dt_add'));
    document.body.classList.toggle('tvc-no-dt-edit', guest || !can('perm_dt_edit'));
    document.body.classList.toggle('tvc-no-dt-del', guest || !can('perm_dt_del'));
    document.body.classList.toggle('tvc-no-ai', guest || !(can('perm_ai') && canPage('ai')));

    syncToPro146Pages(u);

    if (guest) {
      const gate = ensureLoginGate();
      if (gate && !gate.innerHTML) renderLoginGate();
      try {
        document.body.classList.remove('p143-ai-open');
        const aiDr = document.getElementById('tvc-ai-drawer');
        if (aiDr) aiDr.classList.remove('open', 'on');
        closeModal();
      } catch (e) {}
    } else {
      const gate = document.getElementById('tvc-login-gate');
      if (gate) {
        const btn = gate.querySelector('#tvc-gate-submit');
        if (btn) { btn.disabled = false; btn.textContent = '➡️ ' + t('Đăng nhập', 'Login'); }
      }
    }

    const chip = document.getElementById('p143-role-chip');
    if (chip) {
      const preset = ROLE_PRESETS[u.role] || ROLE_PRESETS.viewer;
      chip.className = 'is-' + (adm ? 'admin' : u.role);
      const shortName = u.isGuest ? t('Đăng nhập', 'Sign In') : (u.fullName.length > 14 ? u.username : u.fullName);
      chip.innerHTML = '<span>' + preset.icon + '</span><i>' + esc(shortName) + '</i>';
      chip.title = u.fullName + ' (' + t(preset.vi, preset.en) + ') — ' + t('Bấm để đổi tài khoản / phân quyền', 'Tap to switch account / permissions');
      chip.onclick = function (e) { if (e) e.stopPropagation(); openModal(); };
    }

    const moreAct = document.querySelector('#p84-more-sheet .p84-more-act');
    if (moreAct) {
      let mb = document.getElementById('tvc-more-rbac-btn');
      if (!mb) {
        mb = document.createElement('button');
        mb.type = 'button';
        mb.id = 'tvc-more-rbac-btn';
        mb.onclick = function () {
          try { if (typeof window.p18CloseAllDrawers === 'function') window.p18CloseAllDrawers(); } catch (e) {}
          openModal(isAdmin() ? 'admin' : 'account');
        };
        moreAct.insertBefore(mb, moreAct.firstChild);
      }
      mb.textContent = isAdmin()
        ? t('🛡️ Quản trị User & Phân quyền (Admin)', '🛡️ User & Permission Manager (Admin)')
        : t('👤 Tài khoản: ' + u.fullName + ' (Đăng nhập)', '👤 Account: ' + u.fullName + ' (Sign In)');
    }

    if (!u.isGuest) {
      ['dt-by', 'p48-dt-by', 'tvc-dt-by'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el && !el.value) el.value = u.fullName;
      });
    }
  }

  function installExtraGuards() {
    // Hard-block non-3D tab switching when Guest (not logged in)
    if (typeof window.switchTab === 'function' && !window.switchTab.__tvcGuestGuarded) {
      const origSw = window.switchTab;
      const wSw = function (tab) {
        if (isGuest() && tab && tab !== '3d') {
          toast(t('🔒 Chế độ chưa đăng nhập chỉ tham khảo 3D. Hãy đăng nhập tài khoản để mở trang này!', '🔒 Not signed in: 3D view only. Please sign in to open this page!'));
          return origSw.call(this, '3d');
        }
        return origSw.apply(this, arguments);
      };
      wSw.__tvcGuestGuarded = true;
      window.switchTab = wSw;
    }
    if (typeof window.p93OpenPillar === 'function' && !window.p93OpenPillar.__tvcGuestGuarded) {
      const origPil = window.p93OpenPillar;
      const wPil = function (pillar) {
        if (isGuest() && pillar && pillar !== '3d') {
          toast(t('🔒 Chưa đăng nhập: chỉ được tham khảo mô hình 3D.', '🔒 Guest mode: 3D view only.'));
          return;
        }
        return origPil.apply(this, arguments);
      };
      wPil.__tvcGuestGuarded = true;
      window.p93OpenPillar = wPil;
    }
    [
      ['p48AddDowntime', 'perm_dt_add', 'Ghi nhận sự cố Downtime'],
      ['p48ToggleDtStatus', 'perm_dt_edit', 'Sửa / Đổi trạng thái Downtime'],
      ['p48DelDt', 'perm_dt_del', 'Xóa bản ghi Downtime'],
      ['takeScreenshot', 'perm_sheets', 'Chụp ảnh màn hình 3D'],
      ['tvcAiToggle', 'perm_ai', 'Sử dụng Trợ lý AI']
    ].forEach(function (row) {
      const fnName = row[0], perm = row[1], lbl = row[2];
      const orig = window[fnName];
      if (typeof orig === 'function' && !orig.__tvcRbacGuarded) {
        const w = function () {
          if (isGuest() || !can(perm)) { deny(lbl, perm); return; }
          return orig.apply(this, arguments);
        };
        w.__tvcRbacGuarded = true;
        window[fnName] = w;
      }
    });
  }

  async function pullUsers(silent) {
    const cfg = getSheetsCfg();
    if (!cfg.url) return false;
    try {
      const sep = cfg.url.indexOf('?') >= 0 ? '&' : '?';
      const resp = await fetch(cfg.url + sep + 'key=' + encodeURIComponent(cfg.key), { method: 'GET' });
      const data = await resp.json();
      if (data && data.ok && Array.isArray(data.users) && data.users.length > 0) {
        const prevUser = getCurrentUser();
        saveUsersLocal(data.users);
        const nowUser = getCurrentUser();
        lastSyncStatus = t('Kho ẩn bảo mật: ' + users.length + ' tài khoản', 'Hidden Vault: ' + users.length + ' accounts');
        applyUi();
        if (!prevUser.isGuest && nowUser.isGuest) {
          toast(t('🔒 Phiên đăng nhập đã kết thúc do Admin cập nhật quyền/PIN.', '🔒 Session ended because Admin updated your permissions/PIN.'));
        } else if (!silent) {
          toast('🔒 ' + lastSyncStatus);
        }
        renderModalIfOpen();
        return true;
      }
    } catch (e) {
      if (!silent) toast(t('Không tải được kho User: ', 'Failed to load User Vault: ') + e.message);
    }
    return false;
  }

  async function pushUsers(deletedUsernames, authOverride) {
    const cfg = getSheetsCfg();
    if (!cfg.url) {
      toast(t('Đã lưu cục bộ trên máy (chưa cấu hình URL máy chủ).', 'Saved locally (server URL not configured).'));
      return false;
    }
    const cur = getCurrentUser();
    const authPayload = authOverride || { username: cur.username, pinHash: cur.pinHash };
    try {
      const resp = await fetch(cfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          key: cfg.key,
          auth: authPayload,
          users: users,
          deletedUsers: Array.isArray(deletedUsernames) ? deletedUsernames : []
        })
      });
      const data = await resp.json();
      if (data && data.ok) {
        lastSyncStatus = t('Đã lưu vào Kho ẩn bảo mật (' + users.length + ' User)', 'Saved to Hidden Vault (' + users.length + ' users)');
        toast('🔒 ' + lastSyncStatus);
        return true;
      }
      toast('⚠️ ' + (data && data.error || t('Máy chủ từ chối cập nhật.', 'Server rejected update.')));
    } catch (e) {
      toast(t('Đã lưu trên máy, lỗi mạng khi đồng bộ: ', 'Saved locally; network error: ') + e.message);
    }
    return false;
  }

  async function pushSelfPinChange(oldAuth, newPinHash) {
    const cfg = getSheetsCfg();
    if (!cfg.url) return true;
    try {
      const resp = await fetch(cfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          key: cfg.key,
          action: 'self_change_pin',
          auth: oldAuth,
          newPinHash: newPinHash
        })
      });
      const data = await resp.json();
      if (data && data.ok) return true;
      toast('⚠️ ' + (data && data.error || 'Error'));
      return false;
    } catch (e) {
      toast(t('Lỗi mạng khi đồng bộ PIN mới: ', 'Network error syncing new PIN: ') + e.message);
      return false;
    }
  }

  function verifyPin(userObj, inputPin) {
    const raw = String(inputPin || '').trim();
    if (!raw) return false;
    return userObj.pinHash === hashPin(raw) || userObj.pinHash === raw;
  }

  function loginWith(username, pin, remember) {
    const uname = String(username || '').trim().toLowerCase();
    const found = users.find(function (u) { return u.username === uname; });
    if (!found) return { ok: false, err: t('Không tìm thấy tài khoản "' + uname + '".', 'Account "' + uname + '" not found.') };
    if (!found.active) return { ok: false, err: t('Tài khoản này đang bị Admin khóa.', 'This account is locked by Admin.') };
    if (!verifyPin(found, pin)) return { ok: false, err: t('Mật khẩu / Mã PIN không chính xác.', 'Incorrect Password / PIN.') };
    try { localStorage.setItem(LS_LAST_USER, found.username); } catch (e) {}
    saveStoredSession(found, remember === true);
    applyUi();
    // Immediately pull full plant data from Google Sheets for logged-in authorized user
    setTimeout(function () {
      try {
        if (typeof window.p130PullNow === 'function') window.p130PullNow(true);
      } catch (e) {}
    }, 300);
    return { ok: true, user: found };
  }

  function logout() {
    clearStoredSession();
    editingUser = null;
    modalTab = 'account';
    closeModal();
    renderLoginGate();
    applyUi();
    toast(t('Đã đăng xuất. Vui lòng đăng nhập lại để tiếp tục.', 'Signed out. Please sign in to continue.'));
  }

  function ensureModal() {
    let m = document.getElementById('tvc-rbac-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'tvc-rbac-modal';
      m.onclick = function (e) { if (e.target === m) closeModal(); };
      document.body.appendChild(m);
    }
    return m;
  }

  function openModal(tab) {
    if (tab === 'admin' && isAdmin()) modalTab = 'admin';
    else if (tab === 'account') modalTab = 'account';
    else modalTab = isAdmin() ? 'admin' : 'account';
    editingUser = null;
    ensureModal().classList.add('on');
    renderModal();
    pullUsers(true);
  }

  function closeModal() {
    const m = document.getElementById('tvc-rbac-modal');
    if (m) m.classList.remove('on');
    editingUser = null;
  }

  function renderModalIfOpen() {
    const m = document.getElementById('tvc-rbac-modal');
    if (m && m.classList.contains('on') && !editingUser) renderModal();
  }

  function renderModal() {
    const m = ensureModal();
    const cur = getCurrentUser();
    const adm = isAdmin();
    const preset = ROLE_PRESETS[cur.role] || ROLE_PRESETS.viewer;

    let bodyHtml = '';
    let footHtml = '';

    if (modalTab === 'admin' && adm) {
      if (editingUser) {
        bodyHtml = renderUserEditor(editingUser);
        footHtml =
          '<button type="button" class="tvc-rbac-btn" id="tvc-ed-back">← ' + t('Quay lại', 'Back') + '</button>' +
          '<button type="button" class="tvc-rbac-btn ok" id="tvc-ed-save">💾 ' + t('Lưu & Đồng bộ Kho ẩn', 'Save & Sync Vault') + '</button>';
      } else {
        bodyHtml = renderAdminList(cur);
        footHtml =
          '<button type="button" class="tvc-rbac-btn" id="tvc-sync-pull">🔄 ' + t('Tải lại Kho ẩn', 'Reload Vault') + '</button>' +
          '<button type="button" class="tvc-rbac-btn" id="tvc-rbac-close">' + t('Đóng', 'Close') + '</button>';
      }
    } else {
      bodyHtml = renderAccountTab(cur, preset);
      footHtml = '<button type="button" class="tvc-rbac-btn" id="tvc-rbac-close">' + t('Đóng', 'Close') + '</button>';
    }

    m.innerHTML =
      '<div class="tvc-rbac-sheet">' +
        '<div class="tvc-rbac-hdr">' +
          '<div class="tvc-rbac-hdr-title">' +
            '<b>🛡️ ' + t('Phân Quyền & Tài Khoản TVC', 'TVC Account & RBAC Control') + '</b>' +
            '<small>' + esc(cur.fullName) + ' • ' + esc(t(preset.vi, preset.en)) + ' • 🔒 Hidden Vault</small>' +
          '</div>' +
          '<button type="button" class="tvc-rbac-x" id="tvc-rbac-x" aria-label="Close">✕</button>' +
        '</div>' +
        '<div class="tvc-rbac-tabs">' +
          '<button type="button" class="tvc-rbac-tab ' + (modalTab === 'account' ? 'on' : '') + '" data-tab="account">👤 ' + t('Tài khoản & Đăng nhập', 'Account & Login') + '</button>' +
          (adm ? '<button type="button" class="tvc-rbac-tab ' + (modalTab === 'admin' ? 'on' : '') + '" data-tab="admin">🛡️ ' + t('Quản trị User (' + users.length + ')', 'Manage Users (' + users.length + ')') + '</button>' : '') +
        '</div>' +
        '<div class="tvc-rbac-body">' + bodyHtml + '</div>' +
        '<div class="tvc-rbac-foot">' + footHtml + '</div>' +
      '</div>';

    bindModalEvents(m);
  }

  function renderAccountTab(cur, preset) {
    const pageChips = PAGE_DEFS.map(function (p) {
      const ok = canPage(p.key);
      return '<span class="tvc-perm-chip ' + (ok ? 'pg' : 'no') + '">' + (ok ? p.icon + ' ' : '🔒 ') + esc(t(p.vi, p.en).split(' (')[0]) + '</span>';
    }).join('');

    const permChips = PERM_DEFS.map(function (d) {
      const ok = can(d.key);
      return '<span class="tvc-perm-chip ' + (ok ? 'yes' : 'no') + '">' + (ok ? '✓ ' : '🔒 ') + esc(t(d.vi, d.en)) + '</span>';
    }).join('');

    const activeUsers = users.filter(function (u) { return u.active; });
    const quickChips = activeUsers.map(function (u) {
      const pr = ROLE_PRESETS[u.role] || ROLE_PRESETS.viewer;
      return '<button type="button" class="tvc-qu-chip" data-pick-user="' + esc(u.username) + '">' + pr.icon + ' ' + esc(u.fullName) + ' (@' + esc(u.username) + ')</button>';
    }).join('');

    let out = '';
    out +=
      '<div class="tvc-rbac-card">' +
        '<div class="tvc-rbac-row">' +
          '<div><div style="font-size:15px;font-weight:800;color:#fff;">' + preset.icon + ' ' + esc(cur.fullName) + '</div>' +
          '<div style="font-size:12px;color:#94a3b8;">@' + esc(cur.username) + (cur.isGuest ? (' • ' + t('Chỉ xem 3D mặc định', 'Default 3D-only guest')) : '') + '</div></div>' +
          '<span class="tvc-rbac-badge ' + preset.badge + '">' + esc(t(preset.vi, preset.en)) + '</span>' +
        '</div>' +
        '<div style="font-size:11.5px;color:#7dd3fc;font-weight:700;margin-top:2px;">📱 ' + t('Trang được mở:', 'Allowed Pages:') + '</div>' +
        '<div class="tvc-perm-chips">' + pageChips + '</div>' +
        '<div style="font-size:11.5px;color:#86efac;font-weight:700;margin-top:4px;">🔧 ' + t('Quyền thao tác:', 'Action Permissions:') + '</div>' +
        '<div class="tvc-perm-chips">' + permChips + '</div>' +
        (!cur.isGuest
          ? '<div class="tvc-rbac-row" style="margin-top:6px;">' +
              '<button type="button" class="tvc-rbac-btn sm warn" id="tvc-my-pin-toggle">🔑 ' + t('Đổi mã PIN', 'Change PIN') + '</button>' +
              '<button type="button" class="tvc-rbac-btn sm del" id="tvc-logout-btn">🚪 ' + t('Đăng xuất', 'Sign Out') + '</button>' +
            '</div>' +
            '<div id="tvc-my-pin-box" style="display:none;margin-top:6px;padding-top:8px;border-top:1px solid #223857;">' +
              '<div class="tvc-rbac-row">' +
                '<input id="tvc-my-new-pin" class="tvc-rbac-input" type="password" inputmode="numeric" placeholder="' + t('Nhập PIN mới (tối thiểu 4 số)...', 'New PIN (min 4 digits)...') + '" style="flex:1;">' +
                '<button type="button" class="tvc-rbac-btn sm ok" id="tvc-my-pin-save">' + t('Lưu PIN', 'Save PIN') + '</button>' +
              '</div>' +
            '</div>'
          : '') +
      '</div>';

    out +=
      '<div class="tvc-rbac-card">' +
        '<div style="font-size:14px;font-weight:800;color:#fff;">🔑 ' + t('Đăng nhập / Đổi tài khoản', 'Sign In / Switch Account') + '</div>' +
        '<div style="font-size:12px;color:#94a3b8;">' + t('Chọn nhanh tài khoản bên dưới hoặc nhập Username & PIN. Admin mặc định: <b>admin</b> / PIN <b>8888</b>.', 'Pick an account below or enter Username & PIN. Default Admin: <b>admin</b> / PIN <b>8888</b>.') + '</div>' +
        '<div class="tvc-quick-users">' + quickChips + '</div>' +
        '<label class="tvc-rbac-lbl">' + t('Tài khoản (Username)', 'Username') +
          '<input id="tvc-login-user" class="tvc-rbac-input" type="text" autocomplete="username" autocapitalize="none" value="' + esc(cur.isGuest ? 'admin' : '') + '" placeholder="admin, quoc, ca1...">' +
        '</label>' +
        '<label class="tvc-rbac-lbl">' + t('Mã PIN', 'PIN Code') +
          '<input id="tvc-login-pin" class="tvc-rbac-input" type="password" inputmode="numeric" autocomplete="off" placeholder="••••">' +
        '</label>' +
        '<div class="tvc-rbac-err" id="tvc-login-err"></div>' +
        '<button type="button" class="tvc-rbac-btn pri" id="tvc-login-submit">🔓 ' + t('Đăng nhập ngay', 'Sign In Now') + '</button>' +
      '</div>';

    return out;
  }

  function renderAdminList(cur) {
    const q = adminSearch.trim().toLowerCase();
    const filtered = users.filter(function (u) {
      if (!q) return true;
      return u.username.indexOf(q) >= 0 || u.fullName.toLowerCase().indexOf(q) >= 0 || u.role.indexOf(q) >= 0;
    });

    let out =
      '<div class="tvc-b-vault">🔒 ' + t('Kho User lưu ẩn hoàn toàn trong máy chủ bảo mật (không hiện tab Users trên Google Sheets, không lộ lên GitHub). Chỉ Admin mới có quyền chỉnh sửa.', 'Users are stored in the hidden Apps Script Vault (invisible in Sheets & GitHub). Server-verified Admin only.') + '</div>' +
      '<div class="tvc-rbac-row">' +
        '<button type="button" class="tvc-rbac-btn ok" id="tvc-add-user-btn" style="flex:1;">➕ ' + t('Thêm User mới', 'Add New User') + '</button>' +
        '<button type="button" class="tvc-rbac-btn pri" id="tvc-push-all-btn">☁️ ' + t('Đồng bộ ngay', 'Sync Vault') + '</button>' +
      '</div>' +
      '<input id="tvc-adm-search" class="tvc-rbac-input" type="search" value="' + esc(adminSearch) + '" placeholder="🔍 ' + t('Tìm theo tên, @username, vai trò...', 'Search name, @username, role...') + '">';

    filtered.forEach(function (u) {
      const pr = ROLE_PRESETS[u.role] || ROLE_PRESETS.viewer;
      const pageCount = PAGE_DEFS.filter(function (p) { return u.role === 'admin' || (u.pages && u.pages[p.key]); }).length;
      const permCount = PERM_DEFS.filter(function (d) { return u.role === 'admin' || (u.perms && u.perms[d.key]); }).length;
      const isMe = u.username === cur.username;
      const isRootAdmin = u.username === 'admin';

      const miniPages = PAGE_DEFS.filter(function (p) { return u.role === 'admin' || (u.pages && u.pages[p.key]); })
        .slice(0, 6)
        .map(function (p) { return '<span class="tvc-perm-chip pg">' + p.icon + ' ' + esc(t(p.vi, p.en).split(' ')[0]) + '</span>'; })
        .join('') + (pageCount > 6 ? '<span class="tvc-perm-chip pg">+' + (pageCount - 6) + '</span>' : '');

      out +=
        '<div class="tvc-user-card ' + (isMe ? 'is-me ' : '') + (!u.active ? 'is-locked' : '') + '">' +
          '<div class="tvc-rbac-row">' +
            '<div style="min-width:0;">' +
              '<div style="font-size:14px;font-weight:800;color:#fff;">' + pr.icon + ' ' + esc(u.fullName) + (isMe ? ' <span style="font-size:11px;color:#38bdf8;">(' + t('Bạn', 'You') + ')</span>' : '') + '</div>' +
              '<div style="font-size:12px;color:#94a3b8;">@' + esc(u.username) + ' • ' + pageCount + '/' + PAGE_DEFS.length + ' ' + t('trang', 'pages') + ' • ' + permCount + '/' + PERM_DEFS.length + ' ' + t('quyền', 'actions') + '</div>' +
            '</div>' +
            '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
              '<span class="tvc-rbac-badge ' + pr.badge + '">' + esc(t(pr.vi, pr.en)) + '</span>' +
              (!u.active ? '<span class="tvc-rbac-badge tvc-b-locked">🔒 ' + t('Đã khóa', 'Locked') + '</span>' : '') +
            '</div>' +
          '</div>' +
          '<div class="tvc-perm-chips">' + miniPages + '</div>' +
          '<div class="tvc-rbac-row" style="margin-top:2px;">' +
            '<button type="button" class="tvc-rbac-btn sm pri" data-edit-user="' + esc(u.username) + '" style="flex:1;">⚙️ ' + t('Cài Trang & Quyền', 'Pages & Permissions') + '</button>' +
            (!isRootAdmin ? '<button type="button" class="tvc-rbac-btn sm warn" data-toggle-lock="' + esc(u.username) + '">' + (u.active ? ('🔒 ' + t('Khóa', 'Lock')) : ('🔓 ' + t('Mở', 'Unlock'))) + '</button>' : '') +
            (!isRootAdmin ? '<button type="button" class="tvc-rbac-btn sm del" data-del-user="' + esc(u.username) + '">🗑</button>' : '') +
          '</div>' +
        '</div>';
    });

    if (!filtered.length) {
      out += '<div class="tvc-rbac-card" style="text-align:center;color:#94a3b8;">' + t('Không tìm thấy tài khoản phù hợp.', 'No matching users found.') + '</div>';
    }
    return out;
  }

  function renderUserEditor(ed) {
    const d = ed.data;
    const isRoot = !ed.isNew && d.username === 'admin';

    const presetBtns = Object.keys(ROLE_PRESETS).map(function (rk) {
      const p = ROLE_PRESETS[rk];
      return '<button type="button" class="tvc-preset-btn ' + (d.role === rk ? 'on' : '') + '" data-preset="' + rk + '">' + p.icon + ' ' + esc(t(p.vi, p.en)) + '</button>';
    }).join('');

    const pageRows = PAGE_DEFS.map(function (p) {
      const checked = !!(d.pages && d.pages[p.key]);
      const disabledAttr = isRoot ? ' disabled' : '';
      return '<label class="tvc-perm-item">' +
        '<span>' + p.icon + ' <b>' + esc(t(p.vi, p.en)) + '</b></span>' +
        '<span class="tvc-sw blue"><input type="checkbox" data-page="' + p.key + '"' + (checked ? ' checked' : '') + disabledAttr + '><i></i></span>' +
      '</label>';
    }).join('');

    const permRows = PERM_DEFS.map(function (p) {
      const checked = !!(d.perms && d.perms[p.key]);
      const disabledAttr = (isRoot && p.key === 'perm_admin') ? ' disabled' : '';
      return '<label class="tvc-perm-item">' +
        '<span>' + p.icon + ' <b>' + esc(t(p.vi, p.en)) + '</b><small>' + esc(t(p.descVi, p.descEn)) + '</small></span>' +
        '<span class="tvc-sw"><input type="checkbox" data-perm="' + p.key + '"' + (checked ? ' checked' : '') + disabledAttr + '><i></i></span>' +
      '</label>';
    }).join('');

    return (
      '<div class="tvc-rbac-card">' +
        '<div style="font-size:14px;font-weight:800;color:#38bdf8;">' + (ed.isNew ? ('➕ ' + t('Thêm tài khoản User mới', 'Add New User Account')) : ('⚙️ ' + t('Cài quyền & Sửa: @' + d.username, 'Edit User: @' + d.username))) + '</div>' +
        '<label class="tvc-rbac-lbl">' + t('Tên đăng nhập (không dấu, viết liền)', 'Username (lowercase, no spaces)') +
          '<input id="tvc-ed-uname" class="tvc-rbac-input" type="text" autocapitalize="none" value="' + esc(d.username) + '"' + (ed.isNew ? '' : ' readonly style="opacity:0.65;"') + ' placeholder="vd: quoc, thuc, ca2...">' +
        '</label>' +
        '<label class="tvc-rbac-lbl">' + t('Họ và tên hiển thị', 'Full Name') +
          '<input id="tvc-ed-name" class="tvc-rbac-input" type="text" value="' + esc(d.fullName) + '" placeholder="' + t('vd: Nguyễn Văn Quốc - Ca 1', 'e.g. Nguyen Van Quoc - Shift 1') + '">' +
        '</label>' +
        '<label class="tvc-rbac-lbl">' + (ed.isNew ? t('Mã PIN đăng nhập (tối thiểu 4 số)', 'Login PIN (min 4 digits)') : t('Đặt lại mã PIN mới (để trống nếu giữ PIN cũ)', 'Reset PIN (leave blank to keep current)')) +
          '<input id="tvc-ed-pin" class="tvc-rbac-input" type="password" inputmode="numeric" value="' + esc(ed.newPin || '') + '" placeholder="' + (ed.isNew ? 'vd: 1234' : t('Giữ nguyên PIN hiện tại', 'Keep existing PIN')) + '">' +
        '</label>' +
        (!isRoot
          ? '<label class="tvc-perm-item" style="margin-top:2px;">' +
              '<span>🟢 <b>' + t('Trạng thái hoạt động', 'Account Active') + '</b><small>' + t('Tắt để khóa tài khoản này ngay trên mọi điện thoại', 'Turn off to immediately lock this account on all phones') + '</small></span>' +
              '<span class="tvc-sw"><input type="checkbox" id="tvc-ed-active"' + (d.active ? ' checked' : '') + '><i></i></span>' +
            '</label>'
          : '') +
      '</div>' +
      '<div class="tvc-rbac-card">' +
        '<div style="font-size:13px;font-weight:800;color:#fff;">⚡ ' + t('Chọn nhanh mẫu vai trò (rồi bật/tắt chi tiết bên dưới)', 'Quick Role Preset (customize switches below)') + '</div>' +
        '<div class="tvc-presets">' + presetBtns + '</div>' +
      '</div>' +
      '<div class="tvc-rbac-card">' +
        '<div class="tvc-rbac-row">' +
          '<div style="font-size:13px;font-weight:800;color:#7dd3fc;">📱 ' + t('1. Trang được phép xem (12 trang)', '1. Allowed Pages (12 pages)') + '</div>' +
          (!isRoot ? '<div style="display:flex;gap:5px;"><button type="button" class="tvc-rbac-btn sm" id="tvc-pg-all">' + t('Mở hết', 'All') + '</button><button type="button" class="tvc-rbac-btn sm" id="tvc-pg-3d">' + t('Chỉ 3D', '3D Only') + '</button></div>' : '') +
        '</div>' +
        '<div class="tvc-perm-grid">' + pageRows + '</div>' +
      '</div>' +
      '<div class="tvc-rbac-card">' +
        '<div style="font-size:13px;font-weight:800;color:#86efac;">🔧 ' + t('2. Quyền thao tác & Chỉnh sửa (10 quyền)', '2. Action & Edit Permissions (10 actions)') + '</div>' +
        '<div class="tvc-perm-grid">' + permRows + '</div>' +
        '<div class="tvc-rbac-err" id="tvc-ed-err"></div>' +
      '</div>'
    );
  }

  function bindModalEvents(m) {
    const xBtn = m.querySelector('#tvc-rbac-x');
    if (xBtn) xBtn.onclick = closeModal;
    const cBtn = m.querySelector('#tvc-rbac-close');
    if (cBtn) cBtn.onclick = closeModal;

    m.querySelectorAll('.tvc-rbac-tab').forEach(function (b) {
      b.onclick = function () {
        modalTab = b.getAttribute('data-tab');
        editingUser = null;
        renderModal();
      };
    });

    m.querySelectorAll('[data-pick-user]').forEach(function (b) {
      b.onclick = function () {
        const uInp = m.querySelector('#tvc-login-user');
        const pInp = m.querySelector('#tvc-login-pin');
        if (uInp) uInp.value = b.getAttribute('data-pick-user');
        m.querySelectorAll('[data-pick-user]').forEach(function (x) { x.classList.toggle('on', x === b); });
        if (pInp) { pInp.value = ''; pInp.focus(); }
      };
    });

    const loginBtn = m.querySelector('#tvc-login-submit');
    const pinInp = m.querySelector('#tvc-login-pin');
    const doLogin = function () {
      const uname = (m.querySelector('#tvc-login-user').value || '').trim();
      const pin = (m.querySelector('#tvc-login-pin').value || '').trim();
      const errEl = m.querySelector('#tvc-login-err');
      const res = loginWith(uname, pin);
      if (!res.ok) {
        if (errEl) errEl.textContent = res.err;
        return;
      }
      toast('✅ ' + t('Xin chào ', 'Welcome ') + res.user.fullName + '!');
      if (isAdmin()) { modalTab = 'admin'; renderModal(); }
      else closeModal();
    };
    if (loginBtn) loginBtn.onclick = doLogin;
    if (pinInp) pinInp.onkeydown = function (e) { if (e.key === 'Enter') doLogin(); };

    const logoutBtn = m.querySelector('#tvc-logout-btn');
    if (logoutBtn) logoutBtn.onclick = function () { logout(); };

    const myPinToggle = m.querySelector('#tvc-my-pin-toggle');
    if (myPinToggle) {
      myPinToggle.onclick = function () {
        const box = m.querySelector('#tvc-my-pin-box');
        if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
      };
    }
    const myPinSave = m.querySelector('#tvc-my-pin-save');
    if (myPinSave) {
      myPinSave.onclick = async function () {
        const val = (m.querySelector('#tvc-my-new-pin').value || '').trim();
        if (val.length < 4) { toast(t('Mã PIN mới cần tối thiểu 4 ký tự.', 'New PIN must be at least 4 chars.')); return; }
        const cur = getCurrentUser();
        const oldAuth = { username: cur.username, pinHash: cur.pinHash };
        const newHash = hashPin(val);
        myPinSave.disabled = true;
        const ok = await pushSelfPinChange(oldAuth, newHash);
        if (ok) {
          const idx = users.findIndex(function (u) { return u.username === cur.username; });
          if (idx >= 0) {
            users[idx].pinHash = newHash;
            saveUsersLocal(users);
            try { localStorage.setItem(LS_SESSION, JSON.stringify({ username: users[idx].username, pinHash: newHash, at: Date.now() })); } catch (e) {}
          }
          toast('🔑 ' + t('Đã đổi mã PIN thành công & đồng bộ Kho ẩn!', 'PIN updated & synced to Hidden Vault!'));
        }
        renderModal();
      };
    }

    const searchEl = m.querySelector('#tvc-adm-search');
    if (searchEl) {
      searchEl.oninput = function () {
        adminSearch = searchEl.value;
        const pos = searchEl.selectionStart;
        renderModal();
        const nextEl = m.querySelector('#tvc-adm-search');
        if (nextEl) { nextEl.focus(); try { nextEl.setSelectionRange(pos, pos); } catch (e) {} }
      };
    }

    const addBtn = m.querySelector('#tvc-add-user-btn');
    if (addBtn) {
      addBtn.onclick = function () {
        editingUser = {
          isNew: true,
          newPin: '',
          data: {
            username: '',
            fullName: '',
            role: 'operator',
            active: true,
            perms: Object.assign({}, ROLE_PRESETS.operator.perms),
            pages: Object.assign({}, ROLE_PRESETS.operator.pages)
          }
        };
        renderModal();
      };
    }

    const pushAllBtn = m.querySelector('#tvc-push-all-btn');
    if (pushAllBtn) {
      pushAllBtn.onclick = async function () {
        pushAllBtn.disabled = true;
        await pushUsers([]);
        renderModal();
      };
    }

    const pullBtn = m.querySelector('#tvc-sync-pull');
    if (pullBtn) {
      pullBtn.onclick = async function () {
        pullBtn.disabled = true;
        await pullUsers(false);
        renderModal();
      };
    }

    m.querySelectorAll('[data-edit-user]').forEach(function (b) {
      b.onclick = function () {
        const uname = b.getAttribute('data-edit-user');
        const found = users.find(function (u) { return u.username === uname; });
        if (!found) return;
        editingUser = {
          isNew: false,
          newPin: '',
          data: JSON.parse(JSON.stringify(found))
        };
        renderModal();
      };
    });

    m.querySelectorAll('[data-toggle-lock]').forEach(function (b) {
      b.onclick = async function () {
        const uname = b.getAttribute('data-toggle-lock');
        const idx = users.findIndex(function (u) { return u.username === uname; });
        if (idx < 0 || uname === 'admin') return;
        users[idx].active = !users[idx].active;
        saveUsersLocal(users);
        renderModal();
        await pushUsers([]);
      };
    });

    m.querySelectorAll('[data-del-user]').forEach(function (b) {
      b.onclick = async function () {
        const uname = b.getAttribute('data-del-user');
        if (!uname || uname === 'admin') return;
        if (!window.confirm(t('Xóa tài khoản @' + uname + ' khỏi toàn hệ thống?', 'Delete account @' + uname + ' from the system?'))) return;
        users = users.filter(function (u) { return u.username !== uname; });
        saveUsersLocal(users);
        renderModal();
        await pushUsers([uname]);
      };
    });

    const backBtn = m.querySelector('#tvc-ed-back');
    if (backBtn) backBtn.onclick = function () { editingUser = null; renderModal(); };

    const syncEditorDraft = function () {
      if (!editingUser) return;
      const uEl = m.querySelector('#tvc-ed-uname');
      const nEl = m.querySelector('#tvc-ed-name');
      const pEl = m.querySelector('#tvc-ed-pin');
      const aEl = m.querySelector('#tvc-ed-active');
      if (uEl && editingUser.isNew) editingUser.data.username = uEl.value;
      if (nEl) editingUser.data.fullName = nEl.value;
      if (pEl) editingUser.newPin = pEl.value;
      if (aEl) editingUser.data.active = !!aEl.checked;
      m.querySelectorAll('[data-page]').forEach(function (cb) {
        editingUser.data.pages[cb.getAttribute('data-page')] = !!cb.checked;
      });
      m.querySelectorAll('[data-perm]').forEach(function (cb) {
        editingUser.data.perms[cb.getAttribute('data-perm')] = !!cb.checked;
      });
    };

    const pgAllBtn = m.querySelector('#tvc-pg-all');
    if (pgAllBtn) {
      pgAllBtn.onclick = function () {
        syncEditorDraft();
        editingUser.data.pages = Object.assign({}, ALL_PAGES);
        renderModal();
      };
    }
    const pg3dBtn = m.querySelector('#tvc-pg-3d');
    if (pg3dBtn) {
      pg3dBtn.onclick = function () {
        syncEditorDraft();
        editingUser.data.pages = Object.assign({}, ROLE_PRESETS.viewer.pages);
        renderModal();
      };
    }

    m.querySelectorAll('[data-preset]').forEach(function (b) {
      b.onclick = function () {
        syncEditorDraft();
        const rk = b.getAttribute('data-preset');
        if (!ROLE_PRESETS[rk]) return;
        editingUser.data.role = rk;
        editingUser.data.perms = Object.assign({}, ROLE_PRESETS[rk].perms);
        editingUser.data.pages = Object.assign({}, ROLE_PRESETS[rk].pages);
        if (!editingUser.isNew && editingUser.data.username === 'admin') {
          editingUser.data.role = 'admin';
          editingUser.data.perms = Object.assign({}, ROLE_PRESETS.admin.perms);
          editingUser.data.pages = Object.assign({}, ROLE_PRESETS.admin.pages);
        }
        renderModal();
      };
    });

    const saveBtn = m.querySelector('#tvc-ed-save');
    if (saveBtn) {
      saveBtn.onclick = async function () {
        syncEditorDraft();
        const errEl = m.querySelector('#tvc-ed-err');
        const uname = String(editingUser.data.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
        const fullName = String(editingUser.data.fullName || '').trim() || uname;
        const rawPin = String(editingUser.newPin || '').trim();

        if (!uname || uname.length < 2) {
          if (errEl) errEl.textContent = t('Tên đăng nhập cần tối thiểu 2 ký tự (a-z, 0-9).', 'Username must be at least 2 characters (a-z, 0-9).');
          return;
        }
        if (uname === 'guest') {
          if (errEl) errEl.textContent = t('Không thể dùng tên "guest".', 'Cannot use reserved username "guest".');
          return;
        }
        if (editingUser.isNew) {
          if (users.some(function (u) { return u.username === uname; })) {
            if (errEl) errEl.textContent = t('Tài khoản @' + uname + ' đã tồn tại!', 'Username @' + uname + ' already exists!');
            return;
          }
          if (rawPin.length < 4) {
            if (errEl) errEl.textContent = t('Vui lòng đặt mã PIN ít nhất 4 ký tự cho User mới.', 'Please set a PIN of at least 4 characters for the new user.');
            return;
          }
        } else if (rawPin && rawPin.length < 4) {
          if (errEl) errEl.textContent = t('Mã PIN mới cần ít nhất 4 ký tự (hoặc để trống).', 'New PIN must be at least 4 characters (or leave blank).');
          return;
        }

        // Capture current Admin auth BEFORE updating admin's own PIN so server verifies old PIN first!
        const curBefore = getCurrentUser();
        const adminAuthBefore = { username: curBefore.username, pinHash: curBefore.pinHash };

        const existing = users.find(function (u) { return u.username === uname; });
        const pinHash = rawPin ? hashPin(rawPin) : (existing ? existing.pinHash : hashPin('1234'));
        const finalObj = normalizeUser({
          username: uname,
          fullName: fullName,
          role: editingUser.data.role,
          pinHash: pinHash,
          active: uname === 'admin' ? true : editingUser.data.active,
          perms: editingUser.data.perms,
          pages: editingUser.data.pages
        });

        const idx = users.findIndex(function (u) { return u.username === uname; });
        if (idx >= 0) users[idx] = finalObj;
        else users.push(finalObj);

        saveUsersLocal(users);

        saveBtn.disabled = true;
        const ok = await pushUsers([], adminAuthBefore);
        if (ok && curBefore && curBefore.username === finalObj.username) {
          try { localStorage.setItem(LS_SESSION, JSON.stringify({ username: finalObj.username, pinHash: finalObj.pinHash, at: Date.now() })); } catch (e) {}
        }
        editingUser = null;
        applyUi();
        renderModal();
      };
    }
  }

  window.tvcRbac = {
    can: can,
    canPage: canPage,
    isAdmin: isAdmin,
    checkFn: checkFn,
    canPush: canPush,
    getUser: getCurrentUser,
    getUsers: function () { return users.slice(); },
    openModal: openModal,
    closeModal: closeModal,
    applyUi: applyUi,
    pullUsers: pullUsers,
    pushUsers: pushUsers,
    logout: logout
  };

  function boot() {
    installExtraGuards();
    applyUi();
    setTimeout(function () { installExtraGuards(); applyUi(); }, 500);
    setTimeout(function () { installExtraGuards(); applyUi(); pullUsers(true); }, 1800);
    window.addEventListener('tfg:langchange', function () { applyUi(); renderModalIfOpen(); });
    // Auto-refresh permissions from Hidden Vault whenever user returns to the app
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) {
        pullUsers(true);
        if (!isGuest() && typeof window.p130PullNow === 'function') {
          try { window.p130PullNow(true); } catch (e) {}
        }
      }
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
</script>
<!-- TVC_RBAC_ADMIN_V1_END -->`;

// 5. Inject right before </body>
const bodyEndIdx = html.lastIndexOf('</body>');
if (bodyEndIdx === -1) {
  console.error('Could not find </body> tag!');
  process.exit(1);
}
html = html.slice(0, bodyEndIdx) + '\n' + rbacBlock + '\n' + html.slice(bodyEndIdx);

// 6. Verify ALL <script> blocks compile cleanly with vm.Script!
const scriptMatches = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
let checked = 0;
for (let i = 0; i < scriptMatches.length; i++) {
  const code = scriptMatches[i][1].trim();
  if (!code) continue;
  try {
    new vm.Script(code);
    checked++;
  } catch (err) {
    console.error(`Syntax error in <script> #${i}:`, err.message);
    process.exit(1);
  }
}

fs.writeFileSync(targetPath, html, 'utf8');
console.log(`[RBAC v2] Patched ${targetPath} successfully! Verified ${checked}/${scriptMatches.length} <script> blocks cleanly.`);
