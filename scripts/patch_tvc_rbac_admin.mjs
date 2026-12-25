#!/usr/bin/env node
/**
 * patch_tvc_rbac_admin.mjs (v5 — Enterprise Standard Token Auth, OWASP Login/Logout & Admin Audit)
 * Upgrades Thai Viet Equipment (PRO 155 v3+) with industry-standard authentication & RBAC:
 *  - Server-verified Login (`auth_login` -> Salted SHA-256 + opaque session token + 5-fail lockout)
 *  - Server-revoked Logout (`auth_logout` + full client session & AI history wipe + confirmation)
 *  - Automatic Session Validation (`auth_me` on boot & foreground resume + offline factory resilience)
 *  - 30-min Inactivity Auto-Lock (for non-remembered shift sessions)
 *  - Standard 3-field Change Password (Current + New + Confirm -> revokes other devices)
 *  - Mandatory Smart Feed Mill Login Gate (Android & iOS pixel-perfect, VI/EN, Show/Hide password)
 *  - Admin Console: Add/Edit/Lock/Delete Users, 12 Pages + 10 Actions per user, Force-Logout devices, Auth Audit Log
 *  - Zero password hashes stored on client or exposed via doGet!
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

const bgPath = path.join(repoRoot, 'assets', 'login_bg.jpg');
const logoPath = path.join(repoRoot, 'app', 'apple-touch-icon.png');
const loginBgDataUri = fs.existsSync(bgPath)
  ? 'data:image/jpeg;base64,' + fs.readFileSync(bgPath).toString('base64')
  : '';
const loginLogoDataUri = fs.existsSync(logoPath)
  ? 'data:image/png;base64,' + fs.readFileSync(logoPath).toString('base64')
  : '';

let html = fs.readFileSync(targetPath, 'utf8');

// 1. Idempotent cleanup
html = html.replace(/<!-- TVC_RBAC_ADMIN_V1_START -->[\s\S]*?<!-- TVC_RBAC_ADMIN_V1_END -->\s*/g, '');

// 2. Replace PRO 143 blanket CSS with granular per-permission classes + Login Gate CSS
const oldCssMarker = '/* 3. Phân quyền User: ẩn/khóa mọi thao tác chỉnh sửa ngoài trang Downtime */';
const oldCssEnd = '#p70-chip { display: none !important; }';
if (html.includes(oldCssMarker) && html.includes(oldCssEnd)) {
  const sIdx = html.indexOf(oldCssMarker);
  const eIdx = html.indexOf(oldCssEnd, sIdx) + oldCssEnd.length;
  const replacementCss = `/* 3. TVC Enterprise RBAC (v6 Strict Mobile+Desktop) & Mandatory Login Gate */
body.light-mode .p146-hidden,
#p84-mob-dock .p146-hidden,
#p84-more-sheet .p146-hidden,
#p84-tablet-rail .p146-hidden { display: none !important; }

body.tvc-no-ops #btn-estop,
body.tvc-no-ops [id^="sw-mdb"],
body.tvc-no-ops #pro-btn-sim,
body.tvc-no-ops .pro-lines,
body.tvc-no-ops #p84-grp-ops,
body.tvc-no-ops #p84-m-ops,
body.tvc-no-ops #p184-dock-antaco,
body.tvc-no-ops #p84-ctx-pop button[onclick*="'ops'"],
body.tvc-no-ops button[onclick*="p148Toggle"],
body.tvc-no-ops button[onclick*="p148Trigger"],
body.tvc-no-ops button[onclick*="p148Reset"],
body.tvc-no-ops button[onclick*="p148SetMode"],
body.tvc-no-ops button[onclick*="p146SetValveMode"],
body.tvc-no-ops button[onclick*="p149Ack"],
body.tvc-no-ops button[onclick*="p149Clear"] { display: none !important; }
body.tvc-no-ops input[oninput*="p148SetSlider"],
body.tvc-no-ops input[onchange*="p148SetSlider"] { pointer-events: none !important; opacity: 0.5 !important; }

body.tvc-no-machine button[onclick*="p8EditToggle"],
body.tvc-no-machine .p18a,
body.tvc-no-machine #p18add,
body.tvc-no-machine button[onclick*="p18Import"],
body.tvc-no-machine button[onclick*="p18Reset"],
body.tvc-no-machine button[onclick*="p151ToggleDragMode"],
body.tvc-no-machine button[onclick*="p150ApplyBoilerAutoLayout"] { display: none !important; }

body.tvc-no-spare button[onclick*="p48ResetSpareStock"],
body.tvc-no-spare button[onclick*="p48SaveSpare"],
body.tvc-no-spare button[onclick*="p48DelSpare"],
body.tvc-no-spare #view-spare button[onclick*="p130PushNow"] { display: none !important; }
body.tvc-no-spare #spare-body input,
body.tvc-no-spare #spare-body select { pointer-events: none !important; opacity: 0.65 !important; }

body.tvc-no-audit #audit-body input[type="checkbox"],
body.tvc-no-audit #audit-body input[type="text"],
body.tvc-no-audit #audit-body textarea { pointer-events: none !important; opacity: 0.65 !important; }

body.tvc-no-sheets button[data-p130-badge],
body.tvc-no-sheets button[onclick*="downloadSelfHTML"],
body.tvc-no-sheets button[onclick*="takeScreenshot"],
body.tvc-no-sheets button[onclick*="p149Export"],
body.tvc-no-sheets button[onclick*="p150Export"],
body.tvc-no-sheets button[onclick*="p151DownloadLayout"],
body.tvc-no-sheets #view-downtime button[onclick*="p130PullNow"] { display: none !important; }

body.tvc-no-dt-push #view-downtime button[onclick*="p130PushNow"] { display: none !important; }

body.tvc-no-dt-add #p48-dt-add-btn,
body.tvc-no-dt-add button[onclick*="p48AddDowntime"],
body.tvc-no-dt-add #view-downtime .tvc-dt-form { display: none !important; }
body.tvc-no-dt-del button[onclick*="p48DelDt"] { display: none !important; }
body.tvc-no-dt-edit button[onclick*="p48ToggleDtStatus"] { display: none !important; }

body.tvc-no-ai #tvc-ai-fab,
body.tvc-no-ai #p143-ai-btn-top,
body.tvc-no-ai #tvc-ai-drawer,
body.tvc-no-ai #p143-ai-drawer,
body.tvc-no-ai #p143-ai-backdrop,
body.tvc-no-ai #p84-mob-dock button[data-mact="ai"],
body.tvc-no-ai #p84-tablet-rail button[data-ract="ai"] { display: none !important; }

body.vm-phone.p143-role-user #p18-views button[data-m="desk"],
body.vm-phone.p143-role-user #p18-views button[data-m="tablet"] { display: none !important; }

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
  width: 100% !important; max-width: 356px !important; margin: 0 auto !important;
  background: rgba(255, 255, 255, 0.96) !important;
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(255, 255, 255, 0.9) !important;
  border-radius: 20px !important; padding: 22px 18px 18px !important;
  box-shadow: 0 20px 50px rgba(10, 34, 68, 0.34) !important;
  display: flex !important; flex-direction: column !important; gap: 12px !important;
  color: #1E293B !important;
}
#tvc-login-gate .tvc-gate-logo {
  display: flex !important; flex-direction: column !important; align-items: center !important; text-align: center !important; gap: 4px !important;
}
#tvc-login-gate .tvc-gate-logo img { width: 74px !important; height: 74px !important; object-fit: contain !important; border-radius: 14px !important; }
#tvc-login-gate .tvc-gate-logo h1 { margin: 4px 0 0 !important; font-size: 19px !important; font-weight: 800 !important; color: #102A54 !important; line-height: 1.25 !important; }
#tvc-login-gate .tvc-gate-logo p { margin: 0 !important; font-size: 12.5px !important; color: #52657D !important; font-weight: 500 !important; }
#tvc-login-gate .tvc-gate-field { position: relative !important; display: flex !important; align-items: center !important; width: 100% !important; }
#tvc-login-gate .tvc-gate-field .ic { position: absolute !important; left: 13px !important; font-size: 16px !important; color: #64748B !important; pointer-events: none !important; z-index: 2; }
#tvc-login-gate .tvc-gate-field input {
  width: 100% !important; height: 48px !important; min-height: 48px !important;
  padding: 0 44px 0 42px !important; border-radius: 11px !important;
  border: 1.5px solid #CBD5E1 !important; background: #FFFFFF !important;
  color: #0F172A !important; font-size: 15.5px !important; font-weight: 500 !important; outline: none !important;
}
#tvc-login-gate .tvc-gate-field input:focus { border-color: #165B9E !important; box-shadow: 0 0 0 3px rgba(22, 91, 158, 0.16) !important; }
#tvc-login-gate .tvc-gate-eye {
  position: absolute !important; right: 6px !important; width: 36px !important; height: 36px !important; min-height: 36px !important;
  border: none !important; background: transparent !important; color: #64748B !important; padding: 0 !important;
  font-size: 17px !important; cursor: pointer !important; display: grid !important; place-items: center !important; border-radius: 8px !important;
}
#tvc-login-gate .tvc-gate-opts { display: flex !important; align-items: center !important; justify-content: space-between !important; gap: 8px !important; font-size: 12.5px !important; color: #334155 !important; width: 100% !important; }
#tvc-login-gate .tvc-gate-rem { display: inline-flex !important; align-items: center !important; gap: 6px !important; cursor: pointer !important; font-weight: 600 !important; }
#tvc-login-gate .tvc-gate-rem input { width: 17px !important; height: 17px !important; accent-color: #165B9E !important; margin: 0 !important; }
#tvc-login-gate .tvc-gate-forgot { background: transparent !important; border: none !important; padding: 0 !important; min-height: auto !important; color: #165B9E !important; font-size: 12.5px !important; font-weight: 700 !important; cursor: pointer !important; }
#tvc-login-gate .tvc-gate-err { min-height: 16px !important; font-size: 12.5px !important; font-weight: 700 !important; color: #DC2626 !important; text-align: center !important; }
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
#tvc-login-gate .tvc-gate-motto { text-align: center !important; font-size: 11px !important; color: #64748B !important; font-weight: 600 !important; border-top: 1px solid #E2E8F0 !important; padding-top: 10px !important; margin-top: 2px !important; }
#tvc-login-gate .tvc-gate-ribbon {
  background: linear-gradient(90deg, #0D3566 0%, #15518E 55%, #0B2A52 100%) !important;
  color: #E2EEFA !important; padding: 10px 12px !important; width: 100% !important;
  display: flex !important; align-items: center !important; justify-content: center !important; flex-wrap: wrap !important; gap: 12px !important;
  font-size: 11.5px !important; font-weight: 700 !important; position: relative; z-index: 2;
}
#tvc-login-gate .tvc-gate-ribbon span { display: inline-flex !important; align-items: center !important; gap: 4px !important; color: #E2EEFA !important; }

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

#p70-chip, #p162-auth-bar, #p163-idle-pill { display: none !important; }`;
  html = html.slice(0, sIdx) + replacementCss + html.slice(eIdx);
  console.log('[RBAC v5] Upgraded PRO 143 CSS to Enterprise Login Gate + Granular RBAC.');
}

// 3. Hook PRO 143 + PRO 146 internal RBAC helpers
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
  ],
  [
    "function tickIdleWatchdog() {",
    "function tickIdleWatchdog() { if (window.tvcRbac) return;"
  ],
  [
    "if (window.__PRO183_RBAC_LOADED) return;",
    "if (window.__PRO183_RBAC_LOADED) return; return; /* Disabled: TVC Enterprise Server Token RBAC v14 owns auth & p183Rbac shim */"
  ],
  [
    "  var P153_GROUPS = [\n    { id: 'A', short: 'A. Camera',    title: 'A. Góc nhìn & Camera' },",
    "  var P153_GROUPS = [\n    { id: 'ACC', short: '👤 Tài khoản', title: 'Tài khoản, Thiết bị & Phân quyền' },\n    { id: 'A', short: 'A. Camera',    title: 'A. Góc nhìn & Camera' },"
  ],
  [
    "    built: false,\n    open: false,\n    group: 'A',",
    "    built: false,\n    open: false,\n    group: 'ACC',"
  ],
  [
    "    return items;\n  }\n\n  function p153EnsureSheetDOM() {",
    "    if (window.tvcRbac && typeof window.tvcRbac.filterP153Items === 'function') {\n      items = window.tvcRbac.filterP153Items(items, p153Close);\n    }\n    return items;\n  }\n\n  function p153EnsureSheetDOM() {"
  ],
  [
    "      var showClip = (gr.id === 'A') && (!q || p153Norm('cat mat phang clip truc x cao do y').indexOf(q) !== -1);\n      if (!matched.length && !showClip) return;",
    "      var isAcc = (gr.id === 'ACC') && (!q || p153Norm('tai khoan account phan quyen rbac user admin thiet bi dang nhap device logout mat khau').indexOf(q) !== -1);\n      var showClip = (gr.id === 'A') && (!q || p153Norm('cat mat phang clip truc x cao do y').indexOf(q) !== -1);\n      if (!matched.length && !showClip && !isAcc) return;"
  ],
  [
    "      if (showClip) {",
    "      if (isAcc && window.tvcRbac && typeof window.tvcRbac.renderSettingsAccountSection === 'function') {\n        count++;\n        var accHost = document.createElement('div');\n        accHost.className = 'tvc-p153-acc-wrap';\n        sec.appendChild(accHost);\n        window.tvcRbac.renderSettingsAccountSection(accHost, p153Close);\n      }\n      if (showClip) {"
  ]
];

let hookCount = 0;
for (const [findStr, replStr] of p143Replacements) {
  if (html.includes(findStr)) {
    html = html.replace(findStr, replStr);
    hookCount++;
  }
}
console.log(`[RBAC v5] Hooked ${hookCount}/${p143Replacements.length} PRO 143/146 internal guards.`);

// 4. Inject Enterprise Token Auth + RBAC + Audit Modal module
const rbacBlock = `<!-- TVC_RBAC_ADMIN_V1_START -->
<style id="tvc-rbac-style">
#tvc-rbac-modal {
  position: fixed; inset: 0; z-index: 100250;
  display: none; align-items: flex-end; justify-content: center;
  background: rgba(7, 17, 29, 0.72); backdrop-filter: blur(4px);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
}
#tvc-rbac-modal.on { display: flex; }
@media (min-width: 680px) { #tvc-rbac-modal { align-items: center; padding: 16px; } }
.tvc-rbac-sheet {
  width: min(580px, 100%); max-height: 92vh;
  background: #0f1b2d; color: #e2e8f0;
  border: 1px solid #233856; border-radius: 18px 18px 0 0;
  display: flex; flex-direction: column; overflow: hidden;
  box-shadow: 0 -8px 40px rgba(0,0,0,0.55);
}
@media (min-width: 680px) { .tvc-rbac-sheet { border-radius: 16px; max-height: 90vh; } }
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
  display: flex; gap: 4px; padding: 8px 12px 0; background: #0c1626;
  border-bottom: 1px solid #1e314d;
}
.tvc-rbac-tab {
  flex: 1; padding: 9px 6px; border: none; border-bottom: 2.5px solid transparent;
  background: transparent; color: #94a3b8; font-size: 12.5px; font-weight: 700;
  cursor: pointer; transition: all .15s; border-radius: 8px 8px 0 0; white-space: nowrap;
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
.tvc-b-vault { background: rgba(16,185,129,0.14); color: #34d399; border: 1px solid rgba(16,185,129,0.35); font-size: 11.5px; padding: 7px 10px; border-radius: 8px; line-height: 1.4; }
.tvc-rbac-input, .tvc-rbac-select {
  width: 100%; box-sizing: border-box; min-height: 42px;
  background: #0a1423; color: #f8fafc; border: 1px solid #2c466b;
  border-radius: 10px; padding: 9px 12px; font-size: 14px; outline: none;
}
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
.tvc-sw i { position: absolute; inset: 0; border-radius: 999px; background: #334155; transition: .18s; border: 1px solid #475569; }
.tvc-sw i::after { content: ''; position: absolute; top: 2px; left: 2px; width: 20px; height: 20px; border-radius: 50%; background: #fff; transition: .18s; }
.tvc-sw input:checked + i { background: #16a34a; border-color: #4ade80; }
.tvc-sw input:checked + i::after { transform: translateX(20px); }
.tvc-sw.blue input:checked + i { background: #0284c7; border-color: #38bdf8; }
.tvc-presets { display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px; }
@media (min-width: 520px) { .tvc-presets { grid-template-columns: repeat(4, 1fr); } }
.tvc-preset-btn { padding: 8px 6px; border-radius: 9px; border: 1px solid #2b4466; background: #0d192b; color: #cbd5e1; font-size: 12px; font-weight: 700; cursor: pointer; text-align: center; }
.tvc-preset-btn.on { background: rgba(56,189,248,0.18); border-color: #38bdf8; color: #fff; }
.tvc-perm-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.tvc-perm-chip { font-size: 11px; padding: 3px 8px; border-radius: 6px; font-weight: 600; }
.tvc-perm-chip.yes { background: rgba(34,197,94,0.15); color: #86efac; border: 1px solid rgba(34,197,94,0.35); }
.tvc-perm-chip.pg { background: rgba(56,189,248,0.14); color: #7dd3fc; border: 1px solid rgba(56,189,248,0.35); }
.tvc-perm-chip.no { background: rgba(100,116,139,0.14); color: #64748b; border: 1px solid rgba(100,116,139,0.25); text-decoration: line-through; }
.tvc-rbac-err { color: #f87171; font-size: 12px; font-weight: 600; min-height: 16px; }
.tvc-rbac-foot { padding: 12px 14px; background: #0c1626; border-top: 1px solid #1e314d; display: flex; gap: 8px; justify-content: flex-end; flex-wrap: wrap; }
.tvc-user-card { background: #132237; border: 1px solid #22395a; border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.tvc-user-card.is-me { border-color: #38bdf8; box-shadow: 0 0 0 1px rgba(56,189,248,0.3); }
.tvc-user-card.is-locked { opacity: 0.72; border-color: #7f1d1d; }
.tvc-audit-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 8px; padding: 8px 10px; border-bottom: 1px solid rgba(148,163,184,0.18); font-size: 12px; }
.tvc-audit-row:last-child { border-bottom: none; }
.tvc-dev-card {
  background: #132237; border: 1px solid #22395a; border-radius: 12px;
  padding: 11px 12px; display: flex; flex-direction: column; gap: 6px;
}
.tvc-dev-card.is-cur { border-color: #22c55e; box-shadow: 0 0 0 1px rgba(34,197,94,0.3); }
.tvc-dev-cur-pill {
  display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border-radius: 999px;
  font-size: 10.5px; font-weight: 800; background: rgba(34,197,94,0.16); color: #4ade80; border: 1px solid rgba(34,197,94,0.45);
}
.tvc-p153-acc-wrap { display: flex; flex-direction: column; gap: 10px; padding: 2px 0 6px; }
.tvc-p153-card {
  background: rgba(15, 27, 45, 0.92); color: #e2e8f0; border: 1px solid #253d60;
  border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 8px;
}
body.light-mode .tvc-p153-card {
  background: #FFFFFF !important; color: #1E293B !important; border: 1px solid #D5DFEC !important;
  box-shadow: 0 2px 10px rgba(27, 58, 107, 0.06) !important;
}
body.light-mode .tvc-p153-card .tvc-dev-card {
  background: #F8FAFC !important; border-color: #DCE3EC !important; color: #1E293B !important;
}
body.light-mode .tvc-p153-card .tvc-dev-card.is-cur {
  background: #F0FDF4 !important; border-color: #22C55E !important;
}
body.light-mode .tvc-p153-card .tvc-dev-cur-pill {
  background: #DCFCE7 !important; color: #15803D !important; border-color: #86EFAC !important;
}
body.light-mode .tvc-p153-card .tvc-perm-chip.yes { background: #DCFCE7 !important; color: #15803D !important; border-color: #86EFAC !important; }
body.light-mode .tvc-p153-card .tvc-perm-chip.pg { background: #E0F2FE !important; color: #0369A1 !important; border-color: #7DD3FC !important; }
body.light-mode .tvc-p153-card .tvc-perm-chip.no { background: #F1F5F9 !important; color: #94A3B8 !important; border-color: #E2E8F0 !important; }
#p143-role-chip.is-engineer i { background: rgba(59,130,246,0.18); color: #3b82f6; border: 1px solid #3b82f6; }
#p143-role-chip.is-operator i { background: rgba(34,197,94,0.18); color: #16a34a; border: 1px solid #16a34a; }
#p143-role-chip.is-viewer i { background: rgba(148,163,184,0.2); color: #64748b; border: 1px solid #64748b; }
</style>

<script id="tvc-rbac-script">
(function () {
  'use strict';
  if (window.__tvcRbacLoaded) return;
  window.__tvcRbacLoaded = true;

  const LS_SESSION = 'tvc_auth_session_v3';
  const SS_SESSION = 'tvc_auth_session_v3';
  const LS_LAST_USER = 'tvc_rbac_last_uname_v1';
  const LS_SHEETS = 'tfg_tw1_pro130_gsheets_v1';
  const IDLE_LOCK_MS = 30 * 60 * 1000; // 30 min SCADA inactivity lock for non-remembered shift sessions
  const LOGIN_LOGO_URI = ${JSON.stringify(loginLogoDataUri)};

  // Security hygiene: purge any legacy v1/v2 client-side user/hash caches on upgrade
  ['tvc_rbac_users_v1', 'tvc_rbac_users_v2', 'tvc_rbac_session_v1', 'tvc_rbac_session_v2'].forEach(function (k) {
    try { localStorage.removeItem(k); } catch (e) {}
    try { sessionStorage.removeItem(k); } catch (e) {}
  });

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
    { key: 'perm_dt_add',   icon: '📝', vi: 'Ghi nhận sự cố Downtime',         en: 'Log new Downtime',          descVi: 'Thêm báo cáo sự cố mới (17 cột TVC)',    descEn: 'Create new 17-col incident logs' },
    { key: 'perm_dt_edit',  icon: '✏️', vi: 'Sửa / Chốt trạng thái Downtime',  en: 'Edit / Resolve Downtime',   descVi: 'Cập nhật giờ chạy lại, bàn giao ca',    descEn: 'Update restart time & status' },
    { key: 'perm_dt_del',   icon: '🗑',  vi: 'Xóa bản ghi Downtime',            en: 'Delete Downtime logs',      descVi: 'Xóa dòng sự cố khỏi app & Sheets',      descEn: 'Delete incident entries' },
    { key: 'perm_spare',    icon: '📦', vi: 'Chỉnh sửa Kho Phụ tùng (Spare)',  en: 'Edit Spare Parts Stock',    descVi: 'Nhập/xuất tồn kho 76 SKU vật tư',       descEn: 'Modify spare stock & status' },
    { key: 'perm_ops',      icon: '⚡', vi: 'Đóng/cắt MDB, E-STOP & Mô phỏng', en: 'MDB / E-STOP & 3D Sim',     descVi: 'Thao tác ACB MDB, dừng khẩn, chạy 3D',  descEn: 'Operate breakers, E-STOP, sim' },
    { key: 'perm_machine',  icon: '🏭', vi: 'Sửa Sổ máy & Tọa độ 3D',          en: 'Edit Machine Registry/3D',  descVi: 'Thêm/sửa/nhập Sổ máy & kéo 3D',         descEn: 'Edit P18 registry & 3D layout' },
    { key: 'perm_audit',    icon: '✅', vi: 'Đánh dấu & Ghi chú Audit',        en: 'Edit Audit Checklist',      descVi: 'Tick kiểm tra & ghi chú Audit',         descEn: 'Check & annotate Audit items' },
    { key: 'perm_ai',       icon: '🤖', vi: 'Sử dụng Trợ lý AI Điện',          en: 'Use Electrical AI Copilot', descVi: 'Hỏi đáp kỹ thuật & nhập Downtime AI',   descEn: 'Ask AI Copilot & parse logs' },
    { key: 'perm_sheets',   icon: '☁️', vi: 'Đồng bộ toàn bộ (Google Sheets)', en: 'Full Sync (Google Sheets)', descVi: 'Tải & đẩy đồng bộ dữ liệu toàn hệ thống', descEn: 'Pull & push full plant data sync' },
    { key: 'perm_admin',    icon: '🛡️', vi: 'Quản trị User & Toàn quyền',      en: 'Manage Users (Admin)',      descVi: 'Thêm/sửa/khóa User, thu hồi phiên & Log', descEn: 'Full Admin user, session & audit control' }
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
    toggleMDB: 'perm_ops', toggleEstop: 'perm_ops', proToggleSim: 'perm_ops', proToggleLine: 'perm_ops', p173ToggleLineTW2: 'perm_ops', p84SafetyExecute: 'perm_ops',
    p182Act: 'perm_ops', p182ToggleMsb: 'perm_ops', p182Set: 'perm_ops', p182ToggleSimPanel: 'perm_ops',
    p146SetValveMode: 'perm_ops', p148ToggleRun: 'perm_ops', p148ToggleAuto: 'perm_ops', p148SetMode: 'perm_ops',
    p148SetSlider: 'perm_ops', p148ToggleValve: 'perm_ops', p148ToggleFault: 'perm_ops', p148TriggerBlowdown: 'perm_ops',
    p148ResetNormal: 'perm_ops', p149AckOne: 'perm_ops', p149AckAll: 'perm_ops', p149ClearAlarms: 'perm_ops',
    p8EditToggle: 'perm_machine', p18Edit: 'perm_machine', p18SaveRow: 'perm_machine', p18Del: 'perm_machine', p18Import: 'perm_machine', p18Reset: 'perm_machine',
    p151ToggleDragMode: 'perm_machine', p150ApplyBoilerAutoLayout: 'perm_machine',
    p48SetSpareStock: 'perm_spare', p48SetSpareStatus: 'perm_spare', p48ResetSpareStock: 'perm_spare', p48SaveSpare: 'perm_spare', p48DelSpare: 'perm_spare',
    toggleAuditCheck: 'perm_audit', setAuditNote: 'perm_audit',
    p167ToggleChk: 'perm_audit', p168ToggleChk: 'perm_audit', p169ToggleChk: 'perm_audit', p170ToggleChk: 'perm_audit',
    p130OpenConfig: 'perm_admin', p130SaveConfig: 'perm_admin',
    downloadSelfHTML: 'perm_sheets', takeScreenshot: 'perm_sheets', p165ExportCSV: 'perm_sheets',
    p149ExportTrendCSV: 'perm_sheets', p149ExportAlarmCSV: 'perm_sheets', p150ExportLayoutCSV: 'perm_sheets', p151DownloadLayoutSvg: 'perm_sheets',
    p48AddDowntime: 'perm_dt_add', p48ToggleDtStatus: 'perm_dt_edit', p48DelDt: 'perm_dt_del',
    tvcAiToggle: 'perm_ai'
  };

  function tabToPageKey(tab) {
    const k = String(tab || '').trim().toLowerCase();
    if (!k || k === '3d') return '3d';
    if (k === 'qa' || k === 'overview' || k === 'audit') return 'audit';
    if (k.indexOf('ee_') === 0 || k === 'elec_eng' || k === 'summary') return 'elec_eng';
    if (k === 'lookup') return 'elookup';
    if (k === 'scada') return 'flowchart';
    return k;
  }

  function firstAllowedPage() {
    const order = ['3d', 'elookup', 'downtime', 'elec_eng', 'cabinets', '2d', 'flowchart', 'network', 'spare', 'register', 'audit'];
    for (let i = 0; i < order.length; i++) {
      if (canPage(order[i])) return order[i];
    }
    return '3d';
  }

  function isEn() {
    try {
      if (window.p144I18n && typeof window.p144I18n.getLang === 'function') return window.p144I18n.getLang() === 'en';
      return localStorage.getItem('tvc_app_lang_v1') === 'en';
    } catch (e) { return false; }
  }
  function t(vi, en) { return isEn() ? en : vi; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (m) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m];
    });
  }
  function toast(msg) { try { if (typeof window.showToast === 'function') window.showToast(msg); } catch (e) {} }

  function getSheetsCfg() {
    try {
      const o = JSON.parse(localStorage.getItem(LS_SHEETS) || '{}');
      return { url: String(o.url || '').trim(), key: String(o.key || 'TFG_TW1_SYNC_2026').trim() };
    } catch (e) { return { url: '', key: 'TFG_TW1_SYNC_2026' }; }
  }

  function detectDeviceLabel() {
    const ua = navigator.userAgent || '';
    const isStandalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || !!window.navigator.standalone;
    const isAndroidApp = typeof window.ThaiVietNative !== 'undefined' || /; wv\\)/i.test(ua);
    const dims = (window.innerWidth && window.innerHeight) ? (' • ' + window.innerWidth + 'x' + window.innerHeight) : '';
    if (/iPhone/i.test(ua)) return (isStandalone ? 'iPhone (iOS PWA)' : 'iPhone (Safari)') + dims;
    if (/iPad/i.test(ua)) return (isStandalone ? 'iPad (iOS PWA)' : 'iPad (Safari)') + dims;
    if (/Android/i.test(ua)) {
      const m = ua.match(/Android\\s[\\d.]+;\\s([^;)]+)/i);
      const model = m && m[1] ? m[1].replace(/\\s*Build\\/.*$/i, '').trim().slice(0, 22) : 'Android';
      return (isAndroidApp ? 'Android App' : 'Android Web') + ' (' + model + ')' + dims;
    }
    const br = /Edg\\//i.test(ua) ? 'Edge' : (/Chrome\\//i.test(ua) ? 'Chrome' : (/Firefox\\//i.test(ua) ? 'Firefox' : 'Desktop'));
    return 'PC ' + br + dims;
  }

  async function apiPost(payload) {
    const cfg = getSheetsCfg();
    if (!cfg.url) {
      return { ok: false, offline: true, error: t('Chưa cấu hình URL máy chủ đồng bộ.', 'Server URL is not configured.') };
    }
    try {
      const resp = await fetch(cfg.url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(Object.assign({ key: cfg.key }, payload))
      });
      return await resp.json();
    } catch (e) {
      return { ok: false, offline: true, error: t('Không có kết nối mạng tới máy chủ xác thực.', 'Cannot reach authentication server (offline).') };
    }
  }

  // Session Storage (localStorage if remember=true, sessionStorage if shift-only)
  function readSession() {
    try {
      const s1 = JSON.parse(localStorage.getItem(LS_SESSION) || 'null');
      if (s1 && s1.token && s1.user && s1.expiresAt > Date.now()) return s1;
      if (s1 && s1.expiresAt <= Date.now()) localStorage.removeItem(LS_SESSION);
    } catch (e) {}
    try {
      const s2 = JSON.parse(sessionStorage.getItem(SS_SESSION) || 'null');
      if (s2 && s2.token && s2.user && s2.expiresAt > Date.now()) return s2;
      if (s2 && s2.expiresAt <= Date.now()) sessionStorage.removeItem(SS_SESSION);
    } catch (e) {}
    return null;
  }

  function clearSession() {
    try { localStorage.removeItem(LS_SESSION); } catch (e) {}
    try { sessionStorage.removeItem(SS_SESSION); } catch (e) {}
    try { sessionStorage.removeItem('tfg_p143_ai_hist_v1'); } catch (e) {}
  }

  function saveSession(token, expiresAt, remember, userObj) {
    clearSession();
    const rec = { token: token, expiresAt: expiresAt, remember: !!remember, user: userObj, savedAt: Date.now() };
    const raw = JSON.stringify(rec);
    if (remember) {
      try { localStorage.setItem(LS_SESSION, raw); } catch (e) {}
    } else {
      try { sessionStorage.setItem(SS_SESSION, raw); } catch (e) {}
    }
  }

  function getGuestUser() {
    return {
      username: 'guest', fullName: t('Chưa đăng nhập', 'Not Signed In'), role: 'viewer',
      active: false, isGuest: true,
      perms: Object.assign({}, ROLE_PRESETS.viewer.perms),
      pages: Object.assign({}, ROLE_PRESETS.viewer.pages)
    };
  }

  function getCurrentUser() {
    const s = readSession();
    if (s && s.user && s.user.username && s.user.active !== false) return s.user;
    return getGuestUser();
  }

  function isGuest() { const u = getCurrentUser(); return !u || !!u.isGuest; }
  function can(permKey) {
    const u = getCurrentUser();
    if (!u || u.isGuest || u.active === false) return false;
    if (u.role === 'admin' || (u.perms && u.perms.perm_admin)) return true;
    return !!(u.perms && u.perms[permKey]);
  }
  function canPage(pageKey) {
    const u = getCurrentUser();
    if (!u || u.isGuest || u.active === false) return false;
    if (u.role === 'admin' || (u.perms && u.perms.perm_admin)) return true;
    return !!(u.pages && u.pages[pageKey]);
  }
  function isAdmin() { return can('perm_admin'); }

  function deny(label, permKey) {
    const u = getCurrentUser();
    const def = PERM_DEFS.find(function (d) { return d.key === permKey; });
    const pName = def ? t(def.vi, def.en) : (label || permKey);
    toast(t('🔒 Tài khoản "' + u.fullName + '" chưa được cấp quyền: ' + pName + '.', '🔒 Account "' + u.fullName + '" lacks permission: ' + pName + '.'));
  }
  function checkFn(fnName, label) {
    const perm = FN_TO_PERM[fnName] || 'perm_admin';
    if (!can(perm)) { deny(label || fnName, perm); return false; }
    return true;
  }
  function canPush(scope) {
    if (isGuest()) return false;
    if (can('perm_sheets') || can('perm_admin')) return true;
    if (scope === 'downtime') return can('perm_dt_add') || can('perm_dt_edit') || can('perm_dt_del');
    if (scope === 'spare') return can('perm_spare');
    return false;
  }

  // Admin & active device session state (fetched strictly via verified session token)
  let adminUsers = [];
  let adminAudit = [];
  let adminLoading = false;
  let mySessions = [];
  let allSessions = [];
  let devicesLoading = false;
  let modalTab = 'account'; // 'account' | 'devices' | 'admin' | 'audit'
  let editingUser = null;
  let adminSearch = '';
  let lastActivityAt = Date.now();
  let lastP153AccHost = null;
  let lastP153CloseFn = null;

  let syncingP146 = false;
  function syncToPro146Pages(u) {
    if (syncingP146 || !window.p146Rbac || typeof window.p146Rbac.setPerms !== 'function') return;
    syncingP146 = true;
    try {
      const adm = isAdmin();
      const guest = !u || !!u.isGuest;
      const p = guest ? ROLE_PRESETS.viewer.pages : (u.pages || ROLE_PRESETS.viewer.pages);
      window.p146Rbac.setPerms({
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
      });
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

  function renderLoginGate(noticeMsg) {
    const gate = ensureLoginGate();
    if (!gate) return;
    let savedUname = '';
    try { savedUname = localStorage.getItem(LS_LAST_USER) || ''; } catch (e) {}
    const prevUser = (gate.querySelector('#tvc-gate-user') && gate.querySelector('#tvc-gate-user').value) || savedUname;
    const prevRem = gate.querySelector('#tvc-gate-rem') ? gate.querySelector('#tvc-gate-rem').checked : false;
    const en = isEn();
    const logoImg = LOGIN_LOGO_URI ? '<img src="' + LOGIN_LOGO_URI + '" alt="Thai Viet Corporation">' : '';
    const hasServer = !!(getSheetsCfg().url);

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
          (!hasServer
            ? '<div style="background:#EFF6FF;border:1px solid #93C5FD;border-radius:10px;padding:9px 10px;display:flex;flex-direction:column;gap:6px;">' +
                '<div style="font-size:11.5px;font-weight:700;color:#1E40AF;">🔗 ' + t('Thiết bị iOS/Web mới: Dán link kết nối (#setup=...) hoặc URL máy chủ', 'New iOS/Web device: Paste #setup= link or Server URL') + '</div>' +
                '<input id="tvc-gate-srv" type="text" placeholder="https://.../app/#setup=... hoặc Apps Script URL" style="width:100%;height:38px;min-height:38px;padding:0 10px;border:1px solid #93C5FD;border-radius:8px;font-size:13px;background:#fff;color:#0f172a;">' +
                '<button type="button" id="tvc-gate-srv-save" style="height:36px;border:none;border-radius:8px;background:#1D4ED8;color:#fff;font-weight:700;font-size:12.5px;cursor:pointer;">✅ ' + t('Lưu kết nối máy chủ', 'Save Server Connection') + '</button>' +
              '</div>'
            : '') +
          '<div class="tvc-gate-field">' +
            '<span class="ic">👤</span>' +
            '<input id="tvc-gate-user" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" value="' + esc(prevUser) + '" placeholder="' + t('Tên đăng nhập (Username)', 'Username') + '" required>' +
          '</div>' +
          '<div class="tvc-gate-field">' +
            '<span class="ic">🔒</span>' +
            '<input id="tvc-gate-pin" type="password" autocomplete="current-password" placeholder="' + t('Mật khẩu / Mã PIN', 'Password / PIN') + '" required>' +
            '<button type="button" class="tvc-gate-eye" id="tvc-gate-eye" aria-label="Toggle password">👁️</button>' +
          '</div>' +
          '<div class="tvc-gate-opts">' +
            '<label class="tvc-gate-rem"><input type="checkbox" id="tvc-gate-rem"' + (prevRem ? ' checked' : '') + '> ' + t('Ghi nhớ 7 ngày', 'Remember 7d') + '</label>' +
            '<button type="button" class="tvc-gate-forgot" id="tvc-gate-forgot">' + t('Quên mật khẩu?', 'Forgot password?') + '</button>' +
          '</div>' +
          '<div class="tvc-gate-err" id="tvc-gate-err">' + esc(noticeMsg || '') + '</div>' +
          '<button type="submit" class="tvc-gate-btn" id="tvc-gate-submit">➡️ ' + t('Đăng nhập', 'Login') + '</button>' +
          '<div class="tvc-gate-motto">🔒 Token Session • SHA-256 • Thai Viet Corporation</div>' +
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

    const srvSaveBtn = gate.querySelector('#tvc-gate-srv-save');
    if (srvSaveBtn) {
      srvSaveBtn.onclick = function () {
        const raw = ((gate.querySelector('#tvc-gate-srv') || {}).value || '').trim();
        const err = gate.querySelector('#tvc-gate-err');
        if (!raw) { if (err) err.textContent = t('Vui lòng dán link kết nối từ Admin.', 'Please paste the setup link from Admin.'); return; }
        try {
          const m = raw.match(/setup=([A-Za-z0-9\\-_+=]+)/);
          let urlVal = '', keyVal = 'TFG_TW1_SYNC_2026';
          if (m && m[1]) {
            let b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
            while (b64.length % 4) b64 += '=';
            const cfg = JSON.parse(atob(b64));
            urlVal = String(cfg.url || '').trim();
            keyVal = String(cfg.key || keyVal).trim();
          } else if (/^https:\\/\\/script\\.google\\.com\\//i.test(raw)) {
            urlVal = raw;
          }
          if (!urlVal) { if (err) err.textContent = t('Link kết nối không đúng định dạng.', 'Invalid setup link or Apps Script URL.'); return; }
          let ex = {};
          try { ex = JSON.parse(localStorage.getItem(LS_SHEETS) || '{}'); } catch (e) {}
          ex.url = urlVal; ex.key = keyVal; ex.autoPush = true; ex.autoPull = true;
          localStorage.setItem(LS_SHEETS, JSON.stringify(ex));
          toast('✅ ' + t('Đã kết nối máy chủ Thai Viet thành công!', 'Connected to Thai Viet server!'));
          renderLoginGate();
        } catch (e) {
          if (err) err.textContent = t('Không đọc được mã kết nối.', 'Could not parse setup link.');
        }
      };
    }

    const forgotBtn = gate.querySelector('#tvc-gate-forgot');
    if (forgotBtn) {
      forgotBtn.onclick = function () {
        const err = gate.querySelector('#tvc-gate-err');
        if (err) {
          err.style.color = '#165B9E';
          err.textContent = t('Liên hệ Admin để mở khóa hoặc đặt lại mật khẩu / PIN.', 'Contact Admin to unlock your account or reset your password/PIN.');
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
        const uname = (uEl && uEl.value || '').trim().toLowerCase();
        const pwd = (pEl && pEl.value || '').trim();
        const remember = !!(rEl && rEl.checked);

        if (errEl) { errEl.style.color = '#DC2626'; errEl.textContent = ''; }
        if (!uname || !pwd) {
          if (errEl) errEl.textContent = t('Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu.', 'Please enter Username and Password.');
          return;
        }
        if (btnEl) { btnEl.disabled = true; btnEl.textContent = '⏳ ' + t('Đang xác thực bảo mật...', 'Authenticating...'); }

        const res = await apiPost({
          action: 'auth_login',
          username: uname,
          password: pwd,
          remember: remember,
          device: detectDeviceLabel()
        });

        if (!res || !res.ok || !res.token || !res.user) {
          if (errEl) errEl.textContent = (res && res.error) || t('Đăng nhập thất bại.', 'Login failed.');
          if (btnEl) { btnEl.disabled = false; btnEl.textContent = '➡️ ' + t('Đăng nhập', 'Login'); }
          if (pEl) { pEl.value = ''; pEl.focus(); }
          return;
        }

        try { localStorage.setItem(LS_LAST_USER, res.user.username); } catch (e) {}
        saveSession(res.token, res.expiresAt, remember, res.user);
        lastActivityAt = Date.now();
        applyUi();
        toast('✅ ' + t('Xin chào ', 'Welcome ') + res.user.fullName + '!');

        // Immediately sync full plant data from Google Sheets for logged-in user
        setTimeout(function () {
          try { if (typeof window.p130PullNow === 'function') window.p130PullNow(true); } catch (e) {}
        }, 300);
      };
    }
  }

  async function validateSessionRemote(silent) {
    const s = readSession();
    if (!s || !s.token) { applyUi(); return false; }
    const res = await apiPost({ action: 'auth_me', token: s.token });
    if (res && res.ok && res.user) {
      saveSession(s.token, res.expiresAt || s.expiresAt, s.remember, res.user);
      applyUi();
      return true;
    }
    if (res && res.expired) {
      clearSession();
      adminUsers = [];
      adminAudit = [];
      closeModal();
      renderLoginGate(t('Phiên đăng nhập đã hết hạn hoặc bị Admin thu hồi.', 'Session expired or revoked by Admin.'));
      applyUi();
      if (!silent) toast('🔒 ' + t('Phiên đăng nhập đã hết hạn.', 'Session expired.'));
      return false;
    }
    // Offline resilience: keep valid non-expired token until network returns
    return true;
  }

  async function logout(skipConfirm, reasonMsg) {
    const u = getCurrentUser();
    if (!skipConfirm && !u.isGuest) {
      if (!window.confirm(t('Đăng xuất tài khoản @' + u.username + ' khỏi thiết bị này?', 'Sign out @' + u.username + ' from this device?'))) return;
    }
    const s = readSession();
    // Revoke token on server immediately (best-effort even if offline)
    if (s && s.token) {
      apiPost({ action: 'auth_logout', token: s.token }).catch(function () {});
    }
    clearSession();
    adminUsers = [];
    adminAudit = [];
    mySessions = [];
    allSessions = [];
    editingUser = null;
    modalTab = 'account';
    closeModal();
    try { if (typeof window.switchTab === 'function') window.switchTab('3d'); } catch (e) {}
    renderLoginGate(reasonMsg || '');
    applyUi();
    if (!reasonMsg) toast('🚪 ' + t('Đã đăng xuất an toàn & thu hồi phiên làm việc.', 'Signed out securely & session revoked.'));
  }

  async function loadAdminData(silent) {
    const s = readSession();
    if (!s || !s.token || !isAdmin()) return false;
    adminLoading = true;
    renderModalIfOpen();
    const res = await apiPost({ action: 'admin_list_users', token: s.token });
    adminLoading = false;
    if (res && res.ok) {
      adminUsers = Array.isArray(res.users) ? res.users : [];
      adminAudit = Array.isArray(res.audit) ? res.audit : [];
      if (Array.isArray(res.sessions)) allSessions = res.sessions;
      renderModalIfOpen();
      if (lastP153AccHost && document.body.contains(lastP153AccHost)) renderSettingsAccountSection(lastP153AccHost, lastP153CloseFn, true);
      return true;
    }
    if (res && res.expired) {
      await logout(true, t('Phiên Admin đã hết hạn.', 'Admin session expired.'));
    } else if (!silent) {
      toast('⚠️ ' + ((res && res.error) || t('Không tải được danh sách User.', 'Failed to load users.')));
    }
    renderModalIfOpen();
    return false;
  }

  async function loadSessions(silent) {
    const s = readSession();
    if (!s || !s.token) return false;
    devicesLoading = true;
    renderModalIfOpen();
    const res = await apiPost({ action: 'auth_sessions', token: s.token });
    devicesLoading = false;
    if (res && res.ok) {
      mySessions = Array.isArray(res.mySessions) ? res.mySessions : [];
      allSessions = Array.isArray(res.allSessions) ? res.allSessions : [];
      renderModalIfOpen();
      if (lastP153AccHost && document.body.contains(lastP153AccHost)) renderSettingsAccountSection(lastP153AccHost, lastP153CloseFn, true);
      return true;
    }
    if (res && res.expired) {
      await logout(true, t('Phiên đăng nhập đã hết hạn hoặc bị thu hồi.', 'Session expired or revoked.'));
    } else if (!silent) {
      toast('⚠️ ' + ((res && res.error) || t('Không tải được danh sách thiết bị.', 'Failed to load active devices.')));
    }
    renderModalIfOpen();
    if (lastP153AccHost && document.body.contains(lastP153AccHost)) renderSettingsAccountSection(lastP153AccHost, lastP153CloseFn, true);
    return false;
  }

  async function revokeDevice(sid, label, isSelf) {
    if (!sid) return;
    if (isSelf) { await logout(false); return; }
    if (!window.confirm(t('Đăng xuất thiết bị "' + label + '" ngay lập tức?', 'Sign out device "' + label + '" immediately?'))) return;
    const s = readSession();
    if (!s || !s.token) return;
    const res = await apiPost({ action: 'auth_revoke_session', token: s.token, sid: sid });
    if (res && res.ok) {
      toast('🔌 ' + t('Đã đăng xuất thiết bị: ' + (res.device || label), 'Signed out device: ' + (res.device || label)));
      await loadSessions(true);
      if (isAdmin()) loadAdminData(true);
    } else {
      toast('⚠️ ' + ((res && res.error) || t('Không thể đăng xuất thiết bị.', 'Failed to revoke device.')));
    }
  }

  function applyUi() {
    const u = getCurrentUser();
    const adm = isAdmin();
    const guest = !!u.isGuest;
    document.body.classList.toggle('tvc-must-login', guest);
    document.body.classList.toggle('tvc-guest', guest);
    document.body.classList.toggle('p183-guest-only3d', guest);
    document.body.classList.toggle('p183-no-search', guest || !(adm || canPage('elookup') || canPage('elec_eng') || canPage('register')));
    document.body.classList.toggle('p143-role-admin', adm);
    document.body.classList.toggle('p143-role-user', !adm);

    document.body.classList.toggle('tvc-no-ops', guest || !can('perm_ops'));
    document.body.classList.toggle('tvc-no-machine', guest || !can('perm_machine'));
    document.body.classList.toggle('tvc-no-spare', guest || !can('perm_spare'));
    document.body.classList.toggle('tvc-no-audit', guest || !can('perm_audit'));
    document.body.classList.toggle('tvc-no-sheets', guest || !can('perm_sheets'));
    document.body.classList.toggle('tvc-no-dt-push', guest || !canPush('downtime'));
    document.body.classList.toggle('tvc-no-dt-add', guest || !can('perm_dt_add'));
    document.body.classList.toggle('tvc-no-dt-edit', guest || !can('perm_dt_edit'));
    document.body.classList.toggle('tvc-no-dt-del', guest || !can('perm_dt_del'));
    document.body.classList.toggle('tvc-no-ai', guest || !(can('perm_ai') && canPage('ai')));

    syncToPro146Pages(u);

    // Direct DOM sync on Mobile Dock, More Sheet & Tablet Rail (in case PRO 146 has not booted yet)
    try {
      const md = document.getElementById('p84-mob-dock');
      if (md) {
        md.querySelectorAll('button[data-mtab]').forEach(function (b) {
          b.classList.toggle('p146-hidden', !canPage(tabToPageKey(b.getAttribute('data-mtab'))));
        });
      }
      const ms = document.getElementById('p84-more-sheet');
      if (ms) {
        ms.querySelectorAll('button[data-moretab]').forEach(function (b) {
          b.classList.toggle('p146-hidden', !canPage(tabToPageKey(b.getAttribute('data-moretab'))));
        });
      }
      if (!adm && !can('perm_ops')) {
        const pop = document.getElementById('p84-ctx-pop');
        if (pop && pop.classList.contains('open') && pop.querySelector('button[onclick*="toggleEstop"], button[onclick*="toggleMDB"]')) {
          if (typeof window.p84CloseCtxPop === 'function') window.p84CloseCtxPop();
        }
      }
      if (window.p153Settings && typeof window.p153Settings.refresh === 'function') {
        try { window.p153Settings.refresh(); } catch (e) {}
      }
      if (window.PRO214_MOB && typeof window.PRO214_MOB.sync === 'function') {
        try { window.PRO214_MOB.sync(); } catch (e) {}
      }
    } catch (e) {}

    if (guest) {
      const gate = ensureLoginGate();
      if (gate && !gate.innerHTML) renderLoginGate();
      try {
        document.body.classList.remove('p143-ai-open');
        const aiDr = document.getElementById('tvc-ai-drawer');
        if (aiDr) aiDr.classList.remove('open', 'on');
        closeModal();
      } catch (e) {}
    }

    const chip = document.getElementById('p143-role-chip');
    if (chip) {
      const preset = ROLE_PRESETS[u.role] || ROLE_PRESETS.viewer;
      chip.className = 'is-' + (adm ? 'admin' : u.role);
      const shortName = u.isGuest ? t('Đăng nhập', 'Sign In') : (u.fullName.length > 14 ? u.username : u.fullName);
      chip.innerHTML = '<span>' + preset.icon + '</span><i>' + esc(shortName) + '</i>';
      chip.title = u.fullName + ' (' + t(preset.vi, preset.en) + ')';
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
        ? t('🛡️ Phân quyền User & Nhật ký (Admin)', '🛡️ User Permissions & Audit (Admin)')
        : t('👤 Tài khoản: ' + u.fullName + ' (Đổi MK)', '👤 Account: ' + u.fullName);

      // Direct Active Devices button in Mobile "More" sheet
      let db = document.getElementById('tvc-more-dev-btn');
      if (!db) {
        db = document.createElement('button');
        db.type = 'button';
        db.id = 'tvc-more-dev-btn';
        db.onclick = function () {
          try { if (typeof window.p18CloseAllDrawers === 'function') window.p18CloseAllDrawers(); } catch (e) {}
          openModal('devices');
        };
        moreAct.insertBefore(db, mb.nextSibling);
      }
      db.style.display = guest ? 'none' : '';
      db.textContent = '📱 ' + t('Thiết bị đang đăng nhập', 'Logged-in Devices');

      // Direct 2-tap Shift Handover Logout button in Mobile "More" sheet
      let lb = document.getElementById('tvc-more-logout-btn');
      if (!lb) {
        lb = document.createElement('button');
        lb.type = 'button';
        lb.id = 'tvc-more-logout-btn';
        lb.style.color = '#DC2626';
        lb.onclick = function () {
          try { if (typeof window.p18CloseAllDrawers === 'function') window.p18CloseAllDrawers(); } catch (e) {}
          logout(false);
        };
        moreAct.appendChild(lb);
      }
      lb.style.display = guest ? 'none' : '';
      lb.textContent = '🚪 ' + t('Đăng xuất (@' + u.username + ')', 'Sign Out (@' + u.username + ')');
    }

    if (!guest) {
      ['dt-by', 'p48-dt-by', 'tvc-dt-by'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el && !el.value) el.value = u.fullName;
      });
    }
  }

  function filterP153Items(items, closeFn) {
    const adm = isAdmin();
    const u = getCurrentUser();
    const out = (items || []).map(function (it) {
      const next = Object.assign({}, it);
      const id = String(it.id || '');
      if (id === 'ops-estop' || id.indexOf('ops-mdb') === 0 || id === 'ops-sim' || /^ops-l\\d$/.test(id)) {
        next.disabled = !can('perm_ops');
      } else if (id === 'sys-push' || id === 'sys-pull' || id === 'sys-html' || id === 'cam-png') {
        next.disabled = !can('perm_sheets');
      } else if (id === 'sys-scfg') {
        next.disabled = !adm;
      } else if (id === 'sys-dt') {
        next.disabled = !canPage('downtime');
      } else if (id === 'sys-flt' || id === 'sys-cmp') {
        next.disabled = !canPage('elookup');
      } else if (id === 'sys-ai') {
        next.disabled = !(can('perm_ai') && canPage('ai'));
        next.badge = next.disabled ? t('Đã khóa', 'Locked') : t('Mở AI', 'Open AI');
      } else if (id === 'ui-desk' || id === 'ui-tab') {
        next.disabled = !adm;
      }
      return next;
    });
    // Also expose direct quick-launch tiles inside F. Hệ thống
    out.unshift(
      {
        g: 'F', id: 'sys-rbac-acc', name: t('Tài khoản & Đổi MK', 'Account & Password'),
        kw: 'tai khoan account ho so doi mat khau pin dang xuat',
        badge: '@' + (u.username || 'user'), state: 'on', close: true,
        run: function () { if (typeof closeFn === 'function') closeFn(); openModal('account'); }
      },
      {
        g: 'F', id: 'sys-rbac-dev', name: t('Thiết bị đăng nhập', 'Logged-in Devices'),
        kw: 'thiet bi dang nhap device session phien quan ly',
        badge: mySessions.length ? (mySessions.length + ' ' + t('máy', 'dev')) : t('Xem', 'View'), state: 'on', close: true,
        run: function () { if (typeof closeFn === 'function') closeFn(); openModal('devices'); }
      },
      {
        g: 'F', id: 'sys-rbac-perm', name: t('Phân quyền User', 'User Permissions'),
        kw: 'phan quyen rbac admin user quyen han quan tri',
        badge: adm ? 'Admin' : t('Chỉ Admin', 'Admin Only'), state: adm ? 'on' : 'off', disabled: !adm, close: true,
        run: function () { if (typeof closeFn === 'function') closeFn(); openModal('admin'); }
      }
    );
    return out;
  }

  function renderDeviceCardsHtml(list, showOwner) {
    if (devicesLoading && !list.length) {
      return '<div style="font-size:12px;color:#94a3b8;text-align:center;padding:12px;">⏳ ' + t('Đang tải danh sách thiết bị từ máy chủ...', 'Loading active devices...') + '</div>';
    }
    if (!list.length) {
      return '<div style="font-size:12px;color:#94a3b8;text-align:center;padding:10px;">' + t('Chưa có phiên thiết bị nào.', 'No active device sessions.') + '</div>';
    }
    return list.map(function (d) {
      const pr = ROLE_PRESETS[d.role] || ROLE_PRESETS.viewer;
      return (
        '<div class="tvc-dev-card ' + (d.isCurrent ? 'is-cur' : '') + '">' +
          '<div class="tvc-rbac-row">' +
            '<div style="min-width:0;">' +
              '<div style="font-size:13px;font-weight:800;">📱 ' + esc(d.device || 'Mobile') + (d.isCurrent ? ' <span class="tvc-dev-cur-pill">🟢 ' + t('Thiết bị này', 'This device') + '</span>' : '') + '</div>' +
              (showOwner ? '<div style="font-size:11.5px;opacity:0.85;">' + pr.icon + ' <b>' + esc(d.fullName) + '</b> (@' + esc(d.username) + ') • ' + esc(t(pr.vi, pr.en)) + '</div>' : '') +
              '<div style="font-size:11px;opacity:0.72;">🕒 ' + t('Đăng nhập: ', 'Login: ') + esc(d.createdText || '—') + ' • ' + t('Hoạt động: ', 'Active: ') + esc(d.lastSeenText || '—') + '</div>' +
              '<div style="font-size:11px;opacity:0.72;">⏳ ' + (d.remember ? t('Ghi nhớ 7 ngày', 'Remember 7d') : t('Phiên ca 12h', 'Shift 12h')) + (d.expiresText ? (' • ' + t('Hết hạn: ', 'Exp: ') + esc(d.expiresText)) : '') + '</div>' +
            '</div>' +
            '<button type="button" class="tvc-rbac-btn sm ' + (d.isCurrent ? 'del' : 'warn') + '" data-revoke-sid="' + esc(d.sid) + '" data-revoke-lbl="' + esc(d.device + ' (@' + d.username + ')') + '" data-revoke-self="' + (d.isCurrent ? '1' : '0') + '">🔌 ' + (d.isCurrent ? t('Đăng xuất', 'Sign Out') : t('Đá máy', 'Revoke')) + '</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');
  }

  function renderSettingsAccountSection(hostEl, closeFn, skipFetch) {
    if (!hostEl) return;
    lastP153AccHost = hostEl;
    lastP153CloseFn = closeFn || lastP153CloseFn;
    const cur = getCurrentUser();
    const adm = isAdmin();
    const preset = ROLE_PRESETS[cur.role] || ROLE_PRESETS.viewer;
    const s = readSession();
    const pageChips = PAGE_DEFS.map(function (p) {
      const ok = canPage(p.key);
      return '<span class="tvc-perm-chip ' + (ok ? 'pg' : 'no') + '">' + (ok ? p.icon + ' ' : '🔒 ') + esc(t(p.vi, p.en).split(' (')[0]) + '</span>';
    }).join('');
    const permChips = PERM_DEFS.map(function (d) {
      const ok = can(d.key);
      return '<span class="tvc-perm-chip ' + (ok ? 'yes' : 'no') + '">' + (ok ? '✓ ' : '🔒 ') + esc(t(d.vi, d.en)) + '</span>';
    }).join('');
    const devList = adm ? (allSessions.length ? allSessions : mySessions) : mySessions;

    hostEl.innerHTML =
      '<div class="tvc-p153-card">' +
        '<div class="tvc-rbac-row">' +
          '<div style="min-width:0;">' +
            '<div style="font-size:15px;font-weight:800;">' + preset.icon + ' ' + esc(cur.fullName) + '</div>' +
            '<div style="font-size:12px;opacity:0.75;">@' + esc(cur.username) + ' • ' + t('Phiên còn: ', 'Left: ') + '<b>' + esc(fmtExpiryRemaining()) + '</b>' + (s && !s.remember ? (' • ' + t('Tự khóa 30p', '30m idle')) : '') + '</div>' +
          '</div>' +
          '<span class="tvc-rbac-badge ' + preset.badge + '">' + esc(t(preset.vi, preset.en)) + '</span>' +
        '</div>' +
        '<div class="tvc-rbac-row" style="margin-top:2px;">' +
          '<button type="button" class="tvc-rbac-btn sm ok" id="tvc-p153-sync-all" style="flex:1;">🔄 ' + t('Đồng bộ toàn bộ', 'Sync All') + '</button>' +
          '<button type="button" class="tvc-rbac-btn sm pri" id="tvc-p153-open-acc" style="flex:1;">🔑 ' + t('Đổi mật khẩu', 'Password') + '</button>' +
          '<button type="button" class="tvc-rbac-btn sm del" id="tvc-p153-logout" style="flex:1;">🚪 ' + t('Đăng xuất', 'Sign Out') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="tvc-p153-card">' +
        '<div class="tvc-rbac-row">' +
          '<b style="font-size:13.5px;">🛡️ ' + t('Phân quyền hệ thống', 'System Permissions (RBAC)') + '</b>' +
        '</div>' +
        (adm
          ? '<div style="font-size:12px;opacity:0.8;">' + t('Quản trị toàn bộ tài khoản User, phân quyền từng trang (12 trang) & thao tác (10 quyền), khóa tài khoản và xem Nhật ký đăng nhập.', 'Manage all accounts, 12 page permissions, 10 action permissions, account lock and Audit Log.') + '</div>' +
            '<div class="tvc-rbac-row">' +
              '<button type="button" class="tvc-rbac-btn sm ok" id="tvc-p153-open-admin" style="flex:1;">🛡️ ' + t('Phân quyền User', 'Manage RBAC') + '</button>' +
              '<button type="button" class="tvc-rbac-btn sm pri" id="tvc-p153-open-audit" style="flex:1;">📜 ' + t('Nhật ký Audit', 'Audit Log') + '</button>' +
            '</div>'
          : '<div style="font-size:11.5px;font-weight:700;opacity:0.85;">📱 ' + t('Trang được phép mở:', 'Allowed Pages:') + '</div>' +
            '<div class="tvc-perm-chips">' + pageChips + '</div>' +
            '<div style="font-size:11.5px;font-weight:700;opacity:0.85;margin-top:2px;">🔧 ' + t('Quyền thao tác:', 'Allowed Actions:') + '</div>' +
            '<div class="tvc-perm-chips">' + permChips + '</div>'
        ) +
      '</div>' +
      '<div class="tvc-p153-card">' +
        '<div class="tvc-rbac-row">' +
          '<b style="font-size:13.5px;">📱 ' + (adm ? t('Thiết bị đang đăng nhập (Toàn hệ thống: ' + devList.length + ')', 'Active Devices (All Users: ' + devList.length + ')') : t('Thiết bị đang đăng nhập (' + devList.length + ')', 'My Active Devices (' + devList.length + ')')) + '</b>' +
          '<button type="button" class="tvc-rbac-btn sm" id="tvc-p153-dev-ref">🔄</button>' +
        '</div>' +
        renderDeviceCardsHtml(devList, adm) +
      '</div>';

    const syncAllBtn = hostEl.querySelector('#tvc-p153-sync-all');
    if (syncAllBtn) syncAllBtn.onclick = function () { syncAllFeatures(false); };
    const accBtn = hostEl.querySelector('#tvc-p153-open-acc');
    if (accBtn) accBtn.onclick = function () { if (typeof closeFn === 'function') closeFn(); openModal('account'); };
    const loBtn = hostEl.querySelector('#tvc-p153-logout');
    if (loBtn) loBtn.onclick = function () { if (typeof closeFn === 'function') closeFn(); logout(false); };
    const admBtn = hostEl.querySelector('#tvc-p153-open-admin');
    if (admBtn) admBtn.onclick = function () { if (typeof closeFn === 'function') closeFn(); openModal('admin'); };
    const audBtn = hostEl.querySelector('#tvc-p153-open-audit');
    if (audBtn) audBtn.onclick = function () { if (typeof closeFn === 'function') closeFn(); openModal('audit'); };
    const refBtn = hostEl.querySelector('#tvc-p153-dev-ref');
    if (refBtn) refBtn.onclick = function () { loadSessions(false); };
    hostEl.querySelectorAll('[data-revoke-sid]').forEach(function (b) {
      b.onclick = function () {
        revokeDevice(b.getAttribute('data-revoke-sid'), b.getAttribute('data-revoke-lbl'), b.getAttribute('data-revoke-self') === '1');
      };
    });

    if (!skipFetch && !devicesLoading) loadSessions(true);
  }

  function installExtraGuards() {
    // 1. Guard ALL operational, editing, boiler, valve, export & AI functions
    Object.keys(FN_TO_PERM).forEach(function (fnName) {
      const perm = FN_TO_PERM[fnName];
      const orig = window[fnName];
      if (typeof orig === 'function' && !orig.__tvcRbacGuarded) {
        const w = function () {
          if (isGuest() || !can(perm)) { deny(fnName, perm); return; }
          return orig.apply(this, arguments);
        };
        w.__tvcRbacGuarded = true;
        window[fnName] = w;
      }
    });

    // 2. Guard manual Google Sheets Pull (silent background pulls on login still work)
    if (typeof window.p130PullNow === 'function' && !window.p130PullNow.__tvcRbacPull) {
      const origPull = window.p130PullNow;
      const wPull = function (silent) {
        if (isGuest()) return;
        if (!silent && !can('perm_sheets')) { deny('Kéo dữ liệu Google Sheets', 'perm_sheets'); return; }
        return origPull.apply(this, arguments);
      };
      wPull.__tvcRbacPull = true;
      window.p130PullNow = wPull;
    }

    // 3. Guard Mobile Context Popover ('ops' group strictly requires perm_ops!)
    ['p84ToggleCtxGroup', 'p84MobCtxGroup'].forEach(function (fn) {
      const orig = window[fn];
      if (typeof orig === 'function' && !orig.__tvcRbacOps) {
        const w = function (grp) {
          if (grp === 'ops' && (isGuest() || !can('perm_ops'))) {
            deny('Vận hành MDB / E-STOP / Mô phỏng', 'perm_ops');
            return;
          }
          return orig.apply(this, arguments);
        };
        w.__tvcRbacOps = true;
        window[fn] = w;
      }
    });

    // 4. Guard ALL Tab / Page navigation entrypoints on Mobile & Desktop
    ['switchTab', 'p84JumpTab'].forEach(function (fn) {
      const orig = window[fn];
      if (typeof orig === 'function' && !orig.__tvcRbacTab) {
        const w = function (tab) {
          const pk = tabToPageKey(tab);
          if (!isGuest() && !canPage(pk)) {
            toast('🔒 ' + t('Tài khoản của bạn chưa được cấp quyền mở trang này.', 'Your account does not have permission to open this page.'));
            const fb = firstAllowedPage();
            if (fb !== pk) return orig.call(this, fb);
            return;
          }
          return orig.apply(this, arguments);
        };
        w.__tvcRbacTab = true;
        window[fn] = w;
      }
    });

    if (typeof window.p48OpenDowntimeFor === 'function' && !window.p48OpenDowntimeFor.__tvcRbacTab) {
      const origDt = window.p48OpenDowntimeFor;
      const wDt = function () {
        if (isGuest() || !canPage('downtime')) {
          toast('🔒 ' + t('Tài khoản chưa được cấp quyền xem trang Downtime.', 'No permission for Downtime page.'));
          return;
        }
        return origDt.apply(this, arguments);
      };
      wDt.__tvcRbacTab = true;
      window.p48OpenDowntimeFor = wDt;
    }

    // 5. Guard PRO 143/159 AI Drawer open/ask
    if (window.p143AI && typeof window.p143AI.open === 'function' && !window.p143AI.open.__tvcRbacAi) {
      const oOpen = window.p143AI.open;
      window.p143AI.open = function () {
        if (isGuest() || !(can('perm_ai') && canPage('ai'))) { deny('Trợ lý AI Điện', 'perm_ai'); return; }
        return oOpen.apply(this, arguments);
      };
      window.p143AI.open.__tvcRbacAi = true;
    }

    // 6. Unify legacy PRO 162 local PIN auth wrapper to Enterprise Token Auth
    if (window.p162Auth && !window.p162Auth.__tvcUnified) {
      window.p162Auth = {
        open: function () { openModal(isAdmin() ? 'admin' : 'account'); },
        logout: function () { logout(false); },
        isAdmin: isAdmin,
        __tvcUnified: true
      };
    }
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
    if (isGuest()) { renderLoginGate(); applyUi(); return; }
    if (tab === 'admin' && isAdmin()) modalTab = 'admin';
    else if (tab === 'audit' && isAdmin()) modalTab = 'audit';
    else if (tab === 'devices') modalTab = 'devices';
    else if (tab === 'account') modalTab = 'account';
    else modalTab = isAdmin() ? 'admin' : 'account';
    editingUser = null;
    ensureModal().classList.add('on');
    renderModal();
    if (modalTab === 'devices') loadSessions(true);
    if (isAdmin()) loadAdminData(true);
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

  function fmtExpiryRemaining() {
    const s = readSession();
    if (!s || !s.expiresAt) return '';
    const diffMin = Math.max(1, Math.round((s.expiresAt - Date.now()) / 60000));
    if (diffMin >= 1440) return Math.round(diffMin / 1440) + ' ' + t('ngày', 'days');
    if (diffMin >= 60) return Math.round(diffMin / 60) + ' ' + t('giờ', 'hrs');
    return diffMin + ' ' + t('phút', 'min');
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
          '<button type="button" class="tvc-rbac-btn ok" id="tvc-ed-save">💾 ' + t('Lưu vào Kho ẩn', 'Save to Vault') + '</button>';
      } else {
        bodyHtml = renderAdminList(cur);
        footHtml =
          '<button type="button" class="tvc-rbac-btn" id="tvc-sync-pull">🔄 ' + t('Tải lại', 'Reload') + '</button>' +
          '<button type="button" class="tvc-rbac-btn" id="tvc-rbac-close">' + t('Đóng', 'Close') + '</button>';
      }
    } else if (modalTab === 'devices') {
      bodyHtml = renderDevicesTab(cur, adm);
      footHtml =
        '<button type="button" class="tvc-rbac-btn" id="tvc-dev-pull">🔄 ' + t('Làm mới thiết bị', 'Refresh Devices') + '</button>' +
        '<button type="button" class="tvc-rbac-btn" id="tvc-rbac-close">' + t('Đóng', 'Close') + '</button>';
    } else if (modalTab === 'audit' && adm) {
      bodyHtml = renderAuditTab();
      footHtml =
        '<button type="button" class="tvc-rbac-btn" id="tvc-sync-pull">🔄 ' + t('Làm mới', 'Refresh') + '</button>' +
        '<button type="button" class="tvc-rbac-btn" id="tvc-rbac-close">' + t('Đóng', 'Close') + '</button>';
    } else {
      bodyHtml = renderAccountTab(cur, preset);
      footHtml =
        '<button type="button" class="tvc-rbac-btn del" id="tvc-logout-btn">🚪 ' + t('Đăng xuất', 'Sign Out') + '</button>' +
        '<button type="button" class="tvc-rbac-btn" id="tvc-rbac-close">' + t('Đóng', 'Close') + '</button>';
    }

    m.innerHTML =
      '<div class="tvc-rbac-sheet">' +
        '<div class="tvc-rbac-hdr">' +
          '<div class="tvc-rbac-hdr-title">' +
            '<b>🛡️ ' + t('Tài Khoản, Thiết Bị & Phân Quyền TVC', 'TVC Account, Devices & RBAC') + '</b>' +
            '<small>' + esc(cur.fullName) + ' • ' + esc(t(preset.vi, preset.en)) + ' • 🔒 Token v12</small>' +
          '</div>' +
          '<button type="button" class="tvc-rbac-x" id="tvc-rbac-x" aria-label="Close">✕</button>' +
        '</div>' +
        '<div class="tvc-rbac-tabs">' +
          '<button type="button" class="tvc-rbac-tab ' + (modalTab === 'account' ? 'on' : '') + '" data-tab="account">👤 ' + t('Tài khoản', 'Account') + '</button>' +
          '<button type="button" class="tvc-rbac-tab ' + (modalTab === 'devices' ? 'on' : '') + '" data-tab="devices">📱 ' + t('Thiết bị', 'Devices') + '</button>' +
          (adm ? '<button type="button" class="tvc-rbac-tab ' + (modalTab === 'admin' ? 'on' : '') + '" data-tab="admin">🛡️ ' + t('Phân quyền (' + adminUsers.length + ')', 'RBAC (' + adminUsers.length + ')') + '</button>' : '') +
          (adm ? '<button type="button" class="tvc-rbac-tab ' + (modalTab === 'audit' ? 'on' : '') + '" data-tab="audit">📜 ' + t('Nhật ký', 'Audit') + '</button>' : '') +
        '</div>' +
        '<div class="tvc-rbac-body">' + bodyHtml + '</div>' +
        '<div class="tvc-rbac-foot">' + footHtml + '</div>' +
      '</div>';

    bindModalEvents(m);
  }

  function renderDevicesTab(cur, adm) {
    let html =
      '<div class="tvc-b-vault">📱 ' + t('Danh sách thiết bị đang giữ phiên đăng nhập hợp lệ trên máy chủ. Bạn có thể đăng xuất từ xa bất kỳ thiết bị nào chỉ với 1 chạm.', 'Active device sessions stored on server. You can remotely revoke any device with 1 tap.') + '</div>' +
      '<div class="tvc-rbac-card">' +
        '<div style="font-size:13.5px;font-weight:800;color:#7dd3fc;">👤 ' + t('Thiết bị của tài khoản @' + cur.username + ' (' + mySessions.length + ')', 'My Active Devices (' + mySessions.length + ')') + '</div>' +
        renderDeviceCardsHtml(mySessions, false) +
      '</div>';
    if (adm) {
      html +=
        '<div class="tvc-rbac-card">' +
          '<div style="font-size:13.5px;font-weight:800;color:#fbbf24;">🛡️ ' + t('Tất cả thiết bị đang đăng nhập toàn hệ thống (' + allSessions.length + ')', 'All Company Active Devices (' + allSessions.length + ')') + '</div>' +
          renderDeviceCardsHtml(allSessions, true) +
        '</div>';
    }
    return html;
  }

  function renderAccountTab(cur, preset) {
    const s = readSession();
    const pageChips = PAGE_DEFS.map(function (p) {
      const ok = canPage(p.key);
      return '<span class="tvc-perm-chip ' + (ok ? 'pg' : 'no') + '">' + (ok ? p.icon + ' ' : '🔒 ') + esc(t(p.vi, p.en).split(' (')[0]) + '</span>';
    }).join('');
    const permChips = PERM_DEFS.map(function (d) {
      const ok = can(d.key);
      return '<span class="tvc-perm-chip ' + (ok ? 'yes' : 'no') + '">' + (ok ? '✓ ' : '🔒 ') + esc(t(d.vi, d.en)) + '</span>';
    }).join('');

    return (
      '<div class="tvc-rbac-card">' +
        '<div class="tvc-rbac-row">' +
          '<div><div style="font-size:15px;font-weight:800;color:#fff;">' + preset.icon + ' ' + esc(cur.fullName) + '</div>' +
          '<div style="font-size:12px;color:#94a3b8;">@' + esc(cur.username) + ' • ' + t('Phiên còn: ', 'Session left: ') + '<b>' + esc(fmtExpiryRemaining()) + '</b>' + (s && !s.remember ? (' • ' + t('Tự khóa sau 30p nghỉ', '30m idle lock')) : '') + '</div></div>' +
          '<span class="tvc-rbac-badge ' + preset.badge + '">' + esc(t(preset.vi, preset.en)) + '</span>' +
        '</div>' +
        '<div style="font-size:11.5px;color:#7dd3fc;font-weight:700;">📱 ' + t('Trang được mở:', 'Allowed Pages:') + '</div>' +
        '<div class="tvc-perm-chips">' + pageChips + '</div>' +
        '<div style="font-size:11.5px;color:#86efac;font-weight:700;margin-top:4px;">🔧 ' + t('Quyền thao tác:', 'Action Permissions:') + '</div>' +
        '<div class="tvc-perm-chips">' + permChips + '</div>' +
      '</div>' +
      '<div class="tvc-rbac-card">' +
        '<div style="font-size:13.5px;font-weight:800;color:#fff;">🔑 ' + t('Đổi mật khẩu / Mã PIN (Chuẩn bảo mật)', 'Change Password / PIN') + '</div>' +
        '<input id="tvc-pwd-cur" class="tvc-rbac-input" type="password" autocomplete="current-password" placeholder="' + t('Mật khẩu / PIN hiện tại', 'Current password / PIN') + '">' +
        '<input id="tvc-pwd-new" class="tvc-rbac-input" type="password" autocomplete="new-password" placeholder="' + t('Mật khẩu mới (tối thiểu 4 ký tự)', 'New password (min 4 chars)') + '">' +
        '<input id="tvc-pwd-cfm" class="tvc-rbac-input" type="password" autocomplete="new-password" placeholder="' + t('Nhập lại mật khẩu mới', 'Confirm new password') + '">' +
        '<div class="tvc-rbac-err" id="tvc-pwd-err"></div>' +
        '<button type="button" class="tvc-rbac-btn ok" id="tvc-pwd-save">🔒 ' + t('Cập nhật mật khẩu & Thu hồi thiết bị khác', 'Update Password & Revoke Other Devices') + '</button>' +
      '</div>'
    );
  }

  function renderAdminList(cur) {
    if (adminLoading && !adminUsers.length) {
      return '<div class="tvc-rbac-card" style="text-align:center;padding:24px;">⏳ ' + t('Đang tải danh sách tài khoản từ Kho ẩn bảo mật...', 'Loading accounts from Hidden Vault...') + '</div>';
    }
    const q = adminSearch.trim().toLowerCase();
    const filtered = adminUsers.filter(function (u) {
      if (!q) return true;
      return u.username.indexOf(q) >= 0 || u.fullName.toLowerCase().indexOf(q) >= 0 || u.role.indexOf(q) >= 0;
    });

    let out =
      '<div class="tvc-b-vault">🔒 ' + t('Chuẩn Token v11: Mật khẩu băm Salted SHA-256 trong Kho ẩn ScriptProperties, không trả về máy khách, khóa 5 phút nếu nhập sai 5 lần.', 'Enterprise Token v11: Salted SHA-256 in Hidden Vault, zero client hash exposure, 5-attempt brute-force lockout.') + '</div>' +
      '<div class="tvc-rbac-row">' +
        '<button type="button" class="tvc-rbac-btn ok" id="tvc-add-user-btn" style="flex:1;">➕ ' + t('Thêm User mới', 'Add New User') + '</button>' +
      '</div>' +
      '<input id="tvc-adm-search" class="tvc-rbac-input" type="search" value="' + esc(adminSearch) + '" placeholder="🔍 ' + t('Tìm theo tên, @username, vai trò...', 'Search name, @username, role...') + '">';

    filtered.forEach(function (u) {
      const pr = ROLE_PRESETS[u.role] || ROLE_PRESETS.viewer;
      const pageCount = PAGE_DEFS.filter(function (p) { return u.role === 'admin' || (u.pages && u.pages[p.key]); }).length;
      const permCount = PERM_DEFS.filter(function (d) { return u.role === 'admin' || (u.perms && u.perms[d.key]); }).length;
      const isMe = u.username === cur.username;
      const isRootAdmin = u.username === 'admin';

      out +=
        '<div class="tvc-user-card ' + (isMe ? 'is-me ' : '') + (!u.active ? 'is-locked' : '') + '">' +
          '<div class="tvc-rbac-row">' +
            '<div style="min-width:0;">' +
              '<div style="font-size:14px;font-weight:800;color:#fff;">' + pr.icon + ' ' + esc(u.fullName) + (isMe ? ' <span style="font-size:11px;color:#38bdf8;">(' + t('Bạn', 'You') + ')</span>' : '') + '</div>' +
              '<div style="font-size:11.5px;color:#94a3b8;">@' + esc(u.username) + ' • ' + pageCount + '/12 ' + t('trang', 'pages') + ' • ' + permCount + '/10 ' + t('quyền', 'perms') + (u.activeSessions > 0 ? (' • 🟢 ' + u.activeSessions + ' ' + t('thiết bị', 'active')) : '') + '</div>' +
              (u.lastLoginAt ? '<div style="font-size:11px;color:#64748b;">🕒 ' + t('Đăng nhập gần nhất: ', 'Last login: ') + esc(u.lastLoginAt) + '</div>' : '') +
            '</div>' +
            '<div style="display:flex;gap:5px;flex-wrap:wrap;">' +
              '<span class="tvc-rbac-badge ' + pr.badge + '">' + esc(t(pr.vi, pr.en)) + '</span>' +
              (!u.active ? '<span class="tvc-rbac-badge tvc-b-locked">🔒 ' + t('Đã khóa', 'Locked') + '</span>' : '') +
            '</div>' +
          '</div>' +
          '<div class="tvc-rbac-row" style="margin-top:2px;">' +
            '<button type="button" class="tvc-rbac-btn sm pri" data-edit-user="' + esc(u.username) + '" style="flex:1;">⚙️ ' + t('Cài Trang & Quyền', 'Pages & Perms') + '</button>' +
            (u.activeSessions > 0 ? '<button type="button" class="tvc-rbac-btn sm warn" data-force-logout="' + esc(u.username) + '" title="' + t('Thu hồi mọi phiên đăng nhập', 'Force logout all devices') + '">🔌 ' + t('Đá phiên', 'Revoke') + '</button>' : '') +
            (!isRootAdmin ? '<button type="button" class="tvc-rbac-btn sm warn" data-toggle-lock="' + esc(u.username) + '">' + (u.active ? '🔒' : '🔓') + '</button>' : '') +
            (!isRootAdmin ? '<button type="button" class="tvc-rbac-btn sm del" data-del-user="' + esc(u.username) + '">🗑</button>' : '') +
          '</div>' +
        '</div>';
    });
    return out;
  }

  function renderAuditTab() {
    if (!adminAudit.length) {
      return '<div class="tvc-rbac-card" style="text-align:center;color:#94a3b8;">' + t('Chưa có nhật ký đăng nhập.', 'No auth audit logs yet.') + '</div>';
    }
    const rows = adminAudit.map(function (a) {
      const bad = /FAIL|LOCK|BLOCK|DELETE/i.test(a.event);
      const ok = /LOGIN_OK/i.test(a.event);
      const clr = bad ? '#DC2626' : (ok ? '#16A34A' : '#2563EB');
      return '<div class="tvc-audit-row">' +
        '<div><b style="color:' + clr + ';">' + esc(a.event) + '</b> • <b>@' + esc(a.username) + '</b>' +
        '<div style="color:#64748b;font-size:11.5px;">' + esc(a.detail) + (a.actor && a.actor !== a.username ? (' (bởi @' + esc(a.actor) + ')') : '') + '</div></div>' +
        '<div style="font-size:11px;color:#94a3b8;white-space:nowrap;">' + esc(a.at) + '</div>' +
      '</div>';
    }).join('');
    return '<div class="tvc-rbac-card" style="padding:6px 10px;">' + rows + '</div>';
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
      return '<label class="tvc-perm-item"><span>' + p.icon + ' <b>' + esc(t(p.vi, p.en)) + '</b></span><span class="tvc-sw blue"><input type="checkbox" data-page="' + p.key + '"' + (checked ? ' checked' : '') + (isRoot ? ' disabled' : '') + '><i></i></span></label>';
    }).join('');
    const permRows = PERM_DEFS.map(function (p) {
      const checked = !!(d.perms && d.perms[p.key]);
      return '<label class="tvc-perm-item"><span>' + p.icon + ' <b>' + esc(t(p.vi, p.en)) + '</b><small>' + esc(t(p.descVi, p.descEn)) + '</small></span><span class="tvc-sw"><input type="checkbox" data-perm="' + p.key + '"' + (checked ? ' checked' : '') + ((isRoot && p.key === 'perm_admin') ? ' disabled' : '') + '><i></i></span></label>';
    }).join('');

    return (
      '<div class="tvc-rbac-card">' +
        '<div style="font-size:14px;font-weight:800;color:#38bdf8;">' + (ed.isNew ? ('➕ ' + t('Thêm tài khoản User mới', 'Add New User')) : ('⚙️ ' + t('Sửa & Cài quyền: @' + d.username, 'Edit: @' + d.username))) + '</div>' +
        '<label class="tvc-rbac-lbl">' + t('Tên đăng nhập (không dấu, viết liền)', 'Username') +
          '<input id="tvc-ed-uname" class="tvc-rbac-input" type="text" autocapitalize="none" value="' + esc(d.username) + '"' + (ed.isNew ? '' : ' readonly style="opacity:0.65;"') + ' placeholder="vd: quoc, thuc, ca2...">' +
        '</label>' +
        '<label class="tvc-rbac-lbl">' + t('Họ và tên hiển thị', 'Full Name') +
          '<input id="tvc-ed-name" class="tvc-rbac-input" type="text" value="' + esc(d.fullName) + '" placeholder="Nguyễn Văn Quốc - Ca 1">' +
        '</label>' +
        '<label class="tvc-rbac-lbl">' + (ed.isNew ? t('Mật khẩu / Mã PIN (tối thiểu 4 ký tự)', 'Password / PIN (min 4 chars)') : t('Đặt lại mật khẩu mới (để trống nếu giữ cũ)', 'Reset password (blank = keep current)')) +
          '<input id="tvc-ed-pin" class="tvc-rbac-input" type="password" value="' + esc(ed.newPin || '') + '" placeholder="' + (ed.isNew ? 'vd: 1234' : t('Giữ nguyên mật khẩu hiện tại', 'Keep current')) + '">' +
        '</label>' +
        (!isRoot ? '<label class="tvc-perm-item"><span>🟢 <b>' + t('Trạng thái hoạt động', 'Active') + '</b><small>' + t('Tắt để khóa tài khoản & thu hồi toàn bộ phiên ngay', 'Turn off to lock & revoke all sessions') + '</small></span><span class="tvc-sw"><input type="checkbox" id="tvc-ed-active"' + (d.active ? ' checked' : '') + '><i></i></span></label>' : '') +
      '</div>' +
      '<div class="tvc-rbac-card">' +
        '<div style="font-size:13px;font-weight:800;color:#fff;">⚡ ' + t('Chọn nhanh mẫu vai trò', 'Quick Role Preset') + '</div>' +
        '<div class="tvc-presets">' + presetBtns + '</div>' +
      '</div>' +
      '<div class="tvc-rbac-card">' +
        '<div class="tvc-rbac-row"><div style="font-size:13px;font-weight:800;color:#7dd3fc;">📱 ' + t('1. Trang được phép xem (12 trang)', '1. Allowed Pages (12)') + '</div>' +
        (!isRoot ? '<div style="display:flex;gap:5px;"><button type="button" class="tvc-rbac-btn sm" id="tvc-pg-all">' + t('Mở hết', 'All') + '</button><button type="button" class="tvc-rbac-btn sm" id="tvc-pg-3d">' + t('Chỉ 3D', '3D Only') + '</button></div>' : '') + '</div>' +
        '<div class="tvc-perm-grid">' + pageRows + '</div>' +
      '</div>' +
      '<div class="tvc-rbac-card">' +
        '<div style="font-size:13px;font-weight:800;color:#86efac;">🔧 ' + t('2. Quyền thao tác (10 quyền)', '2. Action Permissions (10)') + '</div>' +
        '<div class="tvc-perm-grid">' + permRows + '</div>' +
        '<div class="tvc-rbac-err" id="tvc-ed-err"></div>' +
      '</div>'
    );
  }

  function bindModalEvents(m) {
    const xBtn = m.querySelector('#tvc-rbac-x'); if (xBtn) xBtn.onclick = closeModal;
    const cBtn = m.querySelector('#tvc-rbac-close'); if (cBtn) cBtn.onclick = closeModal;
    const loBtn = m.querySelector('#tvc-logout-btn'); if (loBtn) loBtn.onclick = function () { logout(false); };
    const pullBtn = m.querySelector('#tvc-sync-pull'); if (pullBtn) pullBtn.onclick = function () { loadAdminData(false); };
    const devPull = m.querySelector('#tvc-dev-pull'); if (devPull) devPull.onclick = function () { loadSessions(false); };

    m.querySelectorAll('[data-revoke-sid]').forEach(function (b) {
      b.onclick = function () {
        revokeDevice(b.getAttribute('data-revoke-sid'), b.getAttribute('data-revoke-lbl'), b.getAttribute('data-revoke-self') === '1');
      };
    });

    m.querySelectorAll('.tvc-rbac-tab').forEach(function (b) {
      b.onclick = function () {
        modalTab = b.getAttribute('data-tab');
        editingUser = null;
        renderModal();
        if (modalTab === 'devices') loadSessions(true);
        if ((modalTab === 'admin' || modalTab === 'audit') && !adminUsers.length) loadAdminData(true);
      };
    });

    // 3-field Change Password
    const pwdSave = m.querySelector('#tvc-pwd-save');
    if (pwdSave) {
      pwdSave.onclick = async function () {
        const curP = (m.querySelector('#tvc-pwd-cur').value || '').trim();
        const newP = (m.querySelector('#tvc-pwd-new').value || '').trim();
        const cfmP = (m.querySelector('#tvc-pwd-cfm').value || '').trim();
        const errEl = m.querySelector('#tvc-pwd-err');
        if (errEl) errEl.textContent = '';
        if (!curP || newP.length < 4) { if (errEl) errEl.textContent = t('Nhập mật khẩu hiện tại và mật khẩu mới (≥ 4 ký tự).', 'Enter current and new password (min 4 chars).'); return; }
        if (newP !== cfmP) { if (errEl) errEl.textContent = t('Mật khẩu xác nhận không khớp.', 'Confirmation password does not match.'); return; }
        const s = readSession();
        if (!s || !s.token) return;
        pwdSave.disabled = true;
        const res = await apiPost({ action: 'auth_change_password', token: s.token, currentPassword: curP, newPassword: newP });
        pwdSave.disabled = false;
        if (res && res.ok) {
          toast('🔑 ' + t('Đã đổi mật khẩu & thu hồi các phiên thiết bị khác!', 'Password updated & other devices revoked!'));
          m.querySelector('#tvc-pwd-cur').value = '';
          m.querySelector('#tvc-pwd-new').value = '';
          m.querySelector('#tvc-pwd-cfm').value = '';
        } else if (errEl) {
          errEl.textContent = (res && res.error) || t('Đổi mật khẩu thất bại.', 'Failed to update password.');
        }
      };
    }

    // Admin list handlers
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
          isNew: true, newPin: '',
          data: { username: '', fullName: '', role: 'operator', active: true, perms: Object.assign({}, ROLE_PRESETS.operator.perms), pages: Object.assign({}, ROLE_PRESETS.operator.pages) }
        };
        renderModal();
      };
    }
    m.querySelectorAll('[data-edit-user]').forEach(function (b) {
      b.onclick = function () {
        const found = adminUsers.find(function (u) { return u.username === b.getAttribute('data-edit-user'); });
        if (!found) return;
        editingUser = { isNew: false, newPin: '', data: JSON.parse(JSON.stringify(found)) };
        renderModal();
      };
    });
    m.querySelectorAll('[data-force-logout]').forEach(function (b) {
      b.onclick = async function () {
        const uname = b.getAttribute('data-force-logout');
        if (!window.confirm(t('Buộc đăng xuất toàn bộ thiết bị của @' + uname + '?', 'Force logout all devices of @' + uname + '?'))) return;
        const s = readSession(); if (!s) return;
        const res = await apiPost({ action: 'admin_force_logout', token: s.token, username: uname });
        if (res && res.ok) { toast('🔌 ' + t('Đã thu hồi ' + res.revokedCount + ' phiên của @' + uname, 'Revoked ' + res.revokedCount + ' session(s) for @' + uname)); loadAdminData(true); }
      };
    });
    m.querySelectorAll('[data-toggle-lock]').forEach(function (b) {
      b.onclick = async function () {
        const uname = b.getAttribute('data-toggle-lock');
        const found = adminUsers.find(function (u) { return u.username === uname; });
        if (!found || uname === 'admin') return;
        const s = readSession(); if (!s) return;
        const nextU = Object.assign({}, found, { active: !found.active });
        const res = await apiPost({ action: 'admin_save_user', token: s.token, user: nextU });
        if (res && res.ok) { toast(nextU.active ? ('🔓 Đã mở khóa @' + uname) : ('🔒 Đã khóa & thu hồi phiên @' + uname)); loadAdminData(true); }
      };
    });
    m.querySelectorAll('[data-del-user]').forEach(function (b) {
      b.onclick = async function () {
        const uname = b.getAttribute('data-del-user');
        if (!uname || uname === 'admin') return;
        if (!window.confirm(t('Xóa vĩnh viễn tài khoản @' + uname + '?', 'Delete account @' + uname + '?'))) return;
        const s = readSession(); if (!s) return;
        const res = await apiPost({ action: 'admin_delete_user', token: s.token, username: uname });
        if (res && res.ok) { toast('🗑 ' + t('Đã xóa @' + uname, 'Deleted @' + uname)); loadAdminData(true); }
      };
    });

    // Editor handlers
    const backBtn = m.querySelector('#tvc-ed-back');
    if (backBtn) backBtn.onclick = function () { editingUser = null; renderModal(); };
    const syncDraft = function () {
      if (!editingUser) return;
      const uEl = m.querySelector('#tvc-ed-uname'), nEl = m.querySelector('#tvc-ed-name'), pEl = m.querySelector('#tvc-ed-pin'), aEl = m.querySelector('#tvc-ed-active');
      if (uEl && editingUser.isNew) editingUser.data.username = uEl.value;
      if (nEl) editingUser.data.fullName = nEl.value;
      if (pEl) editingUser.newPin = pEl.value;
      if (aEl) editingUser.data.active = !!aEl.checked;
      m.querySelectorAll('[data-page]').forEach(function (cb) { editingUser.data.pages[cb.getAttribute('data-page')] = !!cb.checked; });
      m.querySelectorAll('[data-perm]').forEach(function (cb) { editingUser.data.perms[cb.getAttribute('data-perm')] = !!cb.checked; });
    };
    const pgAll = m.querySelector('#tvc-pg-all'); if (pgAll) pgAll.onclick = function () { syncDraft(); editingUser.data.pages = Object.assign({}, ALL_PAGES); renderModal(); };
    const pg3d = m.querySelector('#tvc-pg-3d'); if (pg3d) pg3d.onclick = function () { syncDraft(); editingUser.data.pages = Object.assign({}, ROLE_PRESETS.viewer.pages); renderModal(); };
    m.querySelectorAll('[data-preset]').forEach(function (b) {
      b.onclick = function () {
        syncDraft();
        const rk = b.getAttribute('data-preset');
        if (!ROLE_PRESETS[rk]) return;
        editingUser.data.role = rk;
        editingUser.data.perms = Object.assign({}, ROLE_PRESETS[rk].perms);
        editingUser.data.pages = Object.assign({}, ROLE_PRESETS[rk].pages);
        renderModal();
      };
    });

    const saveBtn = m.querySelector('#tvc-ed-save');
    if (saveBtn) {
      saveBtn.onclick = async function () {
        syncDraft();
        const errEl = m.querySelector('#tvc-ed-err');
        const uname = String(editingUser.data.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
        const rawPass = String(editingUser.newPin || '').trim();
        if (!uname || uname.length < 2 || uname === 'guest') { if (errEl) errEl.textContent = t('Tên đăng nhập tối thiểu 2 ký tự (a-z, 0-9).', 'Username must be at least 2 chars.'); return; }
        if (editingUser.isNew && rawPass.length < 4) { if (errEl) errEl.textContent = t('User mới cần mật khẩu / PIN tối thiểu 4 ký tự.', 'New user requires password/PIN >= 4 chars.'); return; }
        if (rawPass && rawPass.length < 4) { if (errEl) errEl.textContent = t('Mật khẩu mới tối thiểu 4 ký tự.', 'New password must be >= 4 chars.'); return; }
        const s = readSession(); if (!s) return;
        saveBtn.disabled = true;
        const res = await apiPost({
          action: 'admin_save_user',
          token: s.token,
          user: {
            username: uname,
            fullName: String(editingUser.data.fullName || uname).trim(),
            role: editingUser.data.role,
            password: rawPass || undefined,
            active: uname === 'admin' ? true : editingUser.data.active,
            perms: editingUser.data.perms,
            pages: editingUser.data.pages
          }
        });
        saveBtn.disabled = false;
        if (res && res.ok) {
          toast('✅ ' + t('Đã lưu tài khoản @' + uname + ' vào Kho ẩn!', 'Saved @' + uname + ' to Hidden Vault!'));
          editingUser = null;
          await loadAdminData(true);
          renderModal();
        } else if (errEl) {
          errEl.textContent = (res && res.error) || t('Lỗi lưu tài khoản.', 'Failed to save user.');
        }
      };
    }
  }

  // Activity tracking for SCADA 30-min inactivity auto-lock (shift sessions only)
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    window.addEventListener(ev, function () { lastActivityAt = Date.now(); }, { passive: true });
  });
  setInterval(function () {
    const s = readSession();
    if (!s || s.remember) return;
    if (Date.now() - lastActivityAt > IDLE_LOCK_MS) {
      logout(true, t('Đã tự động khóa sau 30 phút không thao tác (an toàn ca trực).', 'Auto-locked after 30 minutes of inactivity.'));
    }
  }, 60000);

  async function syncAllFeatures(silent) {
    if (isGuest()) return false;
    if (!silent) toast('🔄 ' + t('Đang đồng bộ Phiên đăng nhập, Thiết bị, Downtime & Kho phụ tùng...', 'Syncing session, devices, Downtime & Spares...'));
    const ok = await validateSessionRemote(true);
    if (!ok) return false;
    try { if (typeof window.p130PullNow === 'function') await window.p130PullNow(true); } catch (e) {}
    try {
      const hasPending = JSON.parse(localStorage.getItem(LS_SHEETS) || '{}').pending;
      if (hasPending && canPush('downtime') && typeof window.p130PushNow === 'function') {
        await window.p130PushNow('all', 'Auto sync queue');
      }
    } catch (e) {}
    await loadSessions(true);
    if (isAdmin()) await loadAdminData(true);
    applyUi();
    if (!silent) toast('✅ ' + t('Đã đồng bộ toàn bộ dữ liệu dự án mới nhất!', 'All project features synced cleanly!'));
    return true;
  }

  window.tvcSyncAll = syncAllFeatures;

  window.tvcRbac = {
    can: can, canPage: canPage, isAdmin: isAdmin, checkFn: checkFn, canPush: canPush,
    getUser: getCurrentUser, getToken: function () { const s = readSession(); return (s && s.token) ? String(s.token) : ''; },
    openModal: openModal, closeModal: closeModal, applyUi: applyUi,
    logout: logout, validateSession: validateSessionRemote,
    loadSessions: loadSessions, syncAll: syncAllFeatures, filterP153Items: filterP153Items,
    renderSettingsAccountSection: renderSettingsAccountSection
  };

  // Unified PRO 183/184 RBAC Shim backed 100% by TVC Enterprise Token Auth v14
  window.p183Rbac = {
    isAdmin: isAdmin,
    isGuest: isGuest,
    isUser: function () { return !isGuest() && !isAdmin(); },
    getRole: function () { return isGuest() ? 'guest' : (isAdmin() ? 'admin' : 'user'); },
    isTabAllowed: function (tab) { return canPage(tabToPageKey(tab)); },
    canSearch: function () { return !isGuest() && (isAdmin() || canPage('elookup') || canPage('elec_eng') || canPage('register')); },
    apply: applyUi,
    setRole: function () {},
    open: function () { openModal(isAdmin() ? 'admin' : 'account'); },
    logout: function () { logout(false); },
    filterP153Item: null
  };

  window.addEventListener('online', function () {
    if (!isGuest()) {
      setTimeout(function () { syncAllFeatures(true); }, 1200);
    }
  });

  // Automatically attach verified session token to ALL Apps Script POST calls (Server-side RBAC v14)
  if (typeof window.fetch === 'function' && !window.fetch.__tvcTokenAuto) {
    const _origFetch = window.fetch.bind(window);
    const _wrappedFetch = function (input, init) {
      try {
        const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
        const method = String((init && init.method) || 'GET').toUpperCase();
        if (method === 'POST' && /script\\.google\\.com\\/macros\\/s\\//i.test(url) && init && typeof init.body === 'string') {
          const parsed = JSON.parse(init.body);
          if (parsed && typeof parsed === 'object' && !parsed.token && parsed.action !== 'auth_login') {
            const s = readSession();
            if (s && s.token) {
              parsed.token = s.token;
              init = Object.assign({}, init, { body: JSON.stringify(parsed) });
            }
          }
        }
      } catch (e) {}
      return _origFetch(input, init);
    };
    _wrappedFetch.__tvcTokenAuto = true;
    window.fetch = _wrappedFetch;
  }

  function boot() {
    installExtraGuards();
    applyUi();
    setTimeout(function () { installExtraGuards(); applyUi(); }, 350);
    setTimeout(function () { installExtraGuards(); applyUi(); }, 1000);
    setTimeout(function () { installExtraGuards(); applyUi(); }, 2200);
    setTimeout(function () { validateSessionRemote(true); }, 1500);
    window.addEventListener('tfg:langchange', function () {
      applyUi();
      if (isGuest()) renderLoginGate();
      renderModalIfOpen();
    });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !isGuest()) {
        validateSessionRemote(true).then(function (ok) {
          if (ok && typeof window.p130PullNow === 'function') {
            try { window.p130PullNow(true); } catch (e) {}
          }
        });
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
if (bodyEndIdx === -1) { console.error('Could not find </body> tag!'); process.exit(1); }
html = html.slice(0, bodyEndIdx) + '\n' + rbacBlock + '\n' + html.slice(bodyEndIdx);

// 6. Syntax-verify ALL <script> blocks
const scriptMatches = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
let checked = 0;
for (let i = 0; i < scriptMatches.length; i++) {
  const code = scriptMatches[i][1].trim();
  if (!code) continue;
  try { new vm.Script(code); checked++; }
  catch (err) { console.error(`Syntax error in <script> #${i}:`, err.message); process.exit(1); }
}

fs.writeFileSync(targetPath, html, 'utf8');
console.log(`[RBAC v5 Enterprise] Patched ${targetPath} OK! Verified ${checked}/${scriptMatches.length} <script> blocks.`);
