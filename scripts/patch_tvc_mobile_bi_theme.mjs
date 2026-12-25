#!/usr/bin/env node
/**
 * patch_tvc_mobile_bi_theme.mjs
 * Transforms Thai Viet Equipment (PRO 146/147+) into a Mobile-First Executive BI Light Theme:
 *  - Exact Corporate Power BI palette matching user's reference:
 *      Canvas #F4F6F9 | Cards #FFFFFF | Borders #DCE3EC
 *      Deep Navy #1B3A6B | Royal Blue #2F66B0 | Sky Azure #5A9BD5 | Slate #64748B
 *      Status: Green #3EA52E | Amber #D99B00 | Vermilion Red #E84C1E
 *  - Mobile-first ergonomics (44px+ touch targets, spacious bottom dock with crisp icons,
 *    stacked 1-column mobile forms, smooth scrollable tables, frosted light 3D HUD)
 *  - Harmonizes ALL custom TVC overlays (#tvc-rbac-modal, #tvc-ai-drawer, #p84-more-sheet)
 *  - Includes 1-tap Light BI (default) / Dark theme toggle
 *  - Syntax-verified via Node vm.Script on every <script> block
 */

import fs from 'fs';
import vm from 'vm';

const targetPath = process.argv[2];
if (!targetPath) {
  console.error('Usage: node patch_tvc_mobile_bi_theme.mjs <path-to-pro-html>');
  process.exit(1);
}

let html = fs.readFileSync(targetPath, 'utf8');

// Idempotent cleanup
html = html.replace(/<!-- TVC_MOBILE_BI_THEME_V1_START -->[\s\S]*?<!-- TVC_MOBILE_BI_THEME_V1_END -->\s*/g, '');

// Repair misplaced PRO 216 <style id="pro216-inspection-suite-css"> trapped inside proPrintCard() template string
{
  const headCloseIdx = html.indexOf('</head>');
  const p216StyleRe = /\r?\n?<style id="pro216-inspection-suite-css">[\s\S]*?<\/style>/;
  const m216 = html.match(p216StyleRe);
  if (m216 && headCloseIdx > 0 && m216.index > headCloseIdx) {
    const extracted = m216[0].trim();
    html = html.slice(0, m216.index) + html.slice(m216.index + m216[0].length);
    const hc = html.indexOf('</head>');
    html = html.slice(0, hc) + '\n' + extracted + '\n' + html.slice(hc);
    console.log('[Mobile BI Theme] Relocated misplaced <style id="pro216-inspection-suite-css"> from proPrintCard() into <head>!');
  }
}

const themeBlock = `<!-- TVC_MOBILE_BI_THEME_V1_START -->
<style id="tvc-mobile-bi-theme">
/* ============================================================================
   THAI VIET EQUIPMENT — EXECUTIVE BI LIGHT THEME & MOBILE-FIRST ERGONOMICS
   Palette: Canvas #F4F6F9 | Surface #FFFFFF | Border #DCE3EC
            Deep Navy #1B3A6B | Royal Blue #2F66B0 | Sky Azure #5A9BD5
            Slate #64748B | Green #3EA52E | Amber #D99B00 | Red #E84C1E
   ============================================================================ */
:root {
  --bi-bg: #F4F6F9;
  --bi-surface: #FFFFFF;
  --bi-surface-soft: #F8FAFC;
  --bi-border: #DCE3EC;
  --bi-border-strong: #C3CFE0;
  --bi-navy: #1B3A6B;
  --bi-blue: #2F66B0;
  --bi-sky: #5A9BD5;
  --bi-sky-soft: #EAF3FC;
  --bi-ink: #1F2937;
  --bi-muted: #64748B;
  --bi-green: #3EA52E;
  --bi-green-soft: #ECF8EA;
  --bi-amber: #D99B00;
  --bi-amber-soft: #FEF8E6;
  --bi-red: #E84C1E;
  --bi-red-soft: #FDECE8;
  --bi-shadow: 0 2px 8px rgba(27, 58, 107, 0.06);
  --bi-shadow-lg: 0 10px 30px rgba(27, 58, 107, 0.14);
}

/* Override European & legacy variables in Light Mode to match Corporate BI Dashboard */
body.light-mode,
body.tvc-bi-light {
  --eu-bg: #F4F6F9 !important;
  --eu-surface: #FFFFFF !important;
  --eu-surface-alt: #F8FAFC !important;
  --eu-surface-hover: #EDF3FA !important;
  --eu-border: #DCE3EC !important;
  --eu-border-strong: #C3CFE0 !important;
  --eu-text: #1F2937 !important;
  --eu-muted: #64748B !important;
  --eu-accent: #2F66B0 !important;
  --eu-accent-hover: #1B3A6B !important;
  --eu-accent-soft: #EAF3FC !important;
  --eu-on-accent: #FFFFFF !important;
  --eu-ok: #3EA52E !important;
  --eu-ok-text: #2B7E1F !important;
  --eu-ok-soft: #ECF8EA !important;
  --eu-warn: #D99B00 !important;
  --eu-warn-text: #9A6B00 !important;
  --eu-warn-soft: #FEF8E6 !important;
  --eu-err: #E84C1E !important;
  --eu-err-text: #C43710 !important;
  --eu-err-soft: #FDECE8 !important;
  --eu-radius: 10px !important;

  --bg: #F4F6F9 !important;
  --bg2: #FFFFFF !important;
  --panel: #FFFFFF !important;
  --border: #DCE3EC !important;
  --text: #1F2937 !important;
  --muted: #64748B !important;
  --cyan: #2F66B0 !important;
  --green: #3EA52E !important;
  --amber: #D99B00 !important;
  --red: #E84C1E !important;
  --purple: #5A9BD5 !important;
  --yellow: #E0B800 !important;

  background: #F4F6F9 !important;
  color: #1F2937 !important;
  font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, 'Helvetica Neue', Arial, sans-serif !important;
  -webkit-font-smoothing: antialiased;
}

/* Crisp BI Header Bar */
body.light-mode #topbar {
  background: #FFFFFF !important;
  border-bottom: 1px solid #DCE3EC !important;
  box-shadow: 0 2px 8px rgba(27, 58, 107, 0.05) !important;
  color: #1F2937 !important;
}
body.light-mode #topbar .brand-title,
body.light-mode .brand-title {
  color: #1B3A6B !important;
  font-weight: 800 !important;
}
body.light-mode #global-search {
  background: #F4F6F9 !important;
  border: 1px solid #CFD9E6 !important;
  color: #1F2937 !important;
  border-radius: 10px !important;
}
body.light-mode #global-search:focus {
  background: #FFFFFF !important;
  border-color: #2F66B0 !important;
  box-shadow: 0 0 0 3px rgba(47, 102, 176, 0.14) !important;
}

/* Primary Buttons & Tabs in Corporate BI Blue */
body.light-mode .tab-btn,
body.light-mode .act-btn {
  border-radius: 8px !important;
  border: 1px solid #DCE3EC !important;
  background: #FFFFFF !important;
  color: #334155 !important;
  font-weight: 600 !important;
  transition: background .15s, border-color .15s, color .15s;
}
body.light-mode .tab-btn.active,
body.light-mode .act-btn.primary,
body.light-mode button.primary {
  background: #2F66B0 !important;
  border-color: #2F66B0 !important;
  color: #FFFFFF !important;
  box-shadow: 0 2px 6px rgba(47, 102, 176, 0.24) !important;
}

/* Executive White Cards & Data Tables */
body.light-mode .view-page,
body.light-mode [id^="view-"] {
  background: #F4F6F9 !important;
  color: #1F2937 !important;
}
body.light-mode .card,
body.light-mode .kpi-card,
body.light-mode .p48-card,
body.light-mode .p61-card,
body.light-mode .p146-card,
body.light-mode .panel-box,
body.light-mode .stat-card,
body.light-mode #p146-boiler-panel {
  background: #FFFFFF !important;
  border: 1px solid #DCE3EC !important;
  border-radius: 10px !important;
  box-shadow: 0 2px 8px rgba(27, 58, 107, 0.05) !important;
  color: #1F2937 !important;
}
body.light-mode table {
  background: #FFFFFF !important;
  border-collapse: separate !important;
  border-spacing: 0 !important;
  border: 1px solid #DCE3EC !important;
  border-radius: 10px !important;
  overflow: hidden;
}
body.light-mode table thead th {
  background: #1B3A6B !important;
  color: #FFFFFF !important;
  font-weight: 700 !important;
  border-bottom: 1px solid #2F66B0 !important;
  padding: 10px 10px !important;
}
body.light-mode table tbody tr:nth-child(even) {
  background: #F8FAFC !important;
}
body.light-mode table tbody tr:hover {
  background: #EAF3FC !important;
}
body.light-mode table tbody td {
  border-bottom: 1px solid #E8EDF4 !important;
  color: #1F2937 !important;
  padding: 9px 10px !important;
}

/* Role chip & Language switcher crisp BI pills */
body.light-mode #p143-role-chip {
  background: #F8FAFC !important;
  border: 1px solid #CFD9E6 !important;
  border-radius: 999px !important;
  padding: 5px 10px !important;
  color: #1B3A6B !important;
  min-height: 36px !important;
}
body.light-mode #p143-role-chip.is-admin {
  background: #FEF8E6 !important;
  border-color: #E0B800 !important;
}
body.light-mode #p143-role-chip.is-admin i {
  background: #1B3A6B !important;
  color: #FFFFFF !important;
  border-color: #1B3A6B !important;
}
body.light-mode #p143-role-chip i {
  border-radius: 999px !important;
  padding: 2px 8px !important;
}
body.light-mode #p144-lang-sw {
  background: #F4F6F9 !important;
  border: 1px solid #CFD9E6 !important;
  border-radius: 999px !important;
  padding: 2px !important;
}
body.light-mode #p144-lang-sw button {
  border-radius: 999px !important;
  color: #475569 !important;
  font-weight: 700 !important;
}
body.light-mode #p144-lang-sw button.on {
  background: #2F66B0 !important;
  color: #FFFFFF !important;
}

/* ============================================================================
   MOBILE-FIRST TOUCH ERGONOMICS (PHONES <= 768px & body.vm-phone)
   ============================================================================ */
body.vm-phone #topbar {
  height: calc(54px + env(safe-area-inset-top, 0px)) !important;
  padding: env(safe-area-inset-top, 0px) 8px 0 8px !important;
  gap: 6px !important;
}
body.vm-phone #workspace {
  height: calc(100dvh - 54px - 64px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px)) !important;
}
body.vm-phone #global-search {
  min-height: 40px !important;
  font-size: 15px !important;
  padding: 8px 12px 8px 34px !important;
}

/* Spacious, Bright Corporate BI Bottom Navigation Dock */
body.light-mode.vm-phone #p84-mob-dock {
  background: rgba(255, 255, 255, 0.97) !important;
  border-top: 1px solid #DCE3EC !important;
  box-shadow: 0 -4px 18px rgba(27, 58, 107, 0.09) !important;
  height: calc(64px + env(safe-area-inset-bottom, 0px)) !important;
  padding: 5px 6px calc(6px + env(safe-area-inset-bottom, 0px)) 6px !important;
  gap: 4px !important;
}
body.light-mode #p84-mob-dock button {
  color: #64748B !important;
  border-radius: 12px !important;
  min-height: 52px !important;
  font-size: 11px !important;
  font-weight: 700 !important;
  gap: 3px !important;
  position: relative;
  transition: background .15s, color .15s, transform .1s;
}
body.light-mode #p84-mob-dock button:active {
  transform: scale(0.95);
}
body.light-mode #p84-mob-dock button span {
  font-size: 20px !important;
  line-height: 1 !important;
}
body.light-mode #p84-mob-dock button.active {
  background: #EAF3FC !important;
  border: 1px solid #B7D4F2 !important;
  color: #1B3A6B !important;
}
body.light-mode #p84-mob-dock button.active::before {
  content: '';
  position: absolute;
  top: 0; left: 22%; right: 22%; height: 3px;
  border-radius: 0 0 4px 4px;
  background: #2F66B0;
}

/* Frosted Light 3D Floating Thumb Controls */
body.light-mode #p84-mob-thumb {
  bottom: calc(76px + env(safe-area-inset-bottom, 0px)) !important;
  right: 12px !important;
  gap: 10px !important;
}
body.light-mode #p84-mob-thumb button {
  width: 48px !important;
  height: 48px !important;
  background: rgba(255, 255, 255, 0.94) !important;
  color: #1B3A6B !important;
  border: 1.5px solid #C3CFE0 !important;
  box-shadow: 0 4px 14px rgba(27, 58, 107, 0.18) !important;
}
body.light-mode #p84-mob-thumb button.on {
  background: #2F66B0 !important;
  color: #FFFFFF !important;
  border-color: #1B3A6B !important;
}

/* Light Executive Bottom Sheet ("Thêm / More" Menu) */
body.light-mode #p84-more-sheet {
  background: #FFFFFF !important;
  color: #1F2937 !important;
  border-top: 1px solid #DCE3EC !important;
  border-radius: 22px 22px 0 0 !important;
  box-shadow: 0 -10px 36px rgba(27, 58, 107, 0.18) !important;
}
body.light-mode #p84-more-sheet button {
  min-height: 46px !important;
  border-radius: 10px !important;
  background: #F4F6F9 !important;
  border: 1px solid #DCE3EC !important;
  color: #1B3A6B !important;
  font-weight: 700 !important;
  font-size: 13px !important;
}
body.light-mode #p84-more-sheet button.active,
body.light-mode #p84-more-sheet button:active {
  background: #EAF3FC !important;
  border-color: #2F66B0 !important;
  color: #1B3A6B !important;
}

/* Touch-Friendly Mobile Form Controls & Stacked Layouts */
@media (max-width: 768px) {
  body.light-mode input:not([type="checkbox"]):not([type="radio"]):not([id^="tvc-gate-"]),
  body.light-mode select,
  body.light-mode textarea {
    min-height: 44px !important;
    font-size: 15px !important;
    border-radius: 9px !important;
    background: #FFFFFF !important;
    border: 1px solid #C8D4E3 !important;
    color: #1F2937 !important;
    padding: 8px 12px !important;
  }
  body.light-mode input:focus,
  body.light-mode select:focus,
  body.light-mode textarea:focus {
    border-color: #2F66B0 !important;
    box-shadow: 0 0 0 3px rgba(47, 102, 176, 0.14) !important;
    outline: none !important;
  }
  /* Generous bottom padding so last items never hide behind 64px mobile dock */
  body.vm-phone [id^="view-"] {
    padding-bottom: 92px !important;
    -webkit-overflow-scrolling: touch !important;
  }
  /* Smooth touch table scrolling */
  body.vm-phone .table-wrap,
  body.vm-phone .p48-tbl-wrap,
  body.vm-phone .p61-tbl-wrap {
    overflow-x: auto !important;
    -webkit-overflow-scrolling: touch !important;
    border-radius: 10px !important;
  }
  /* Stack multi-column Downtime form cleanly on narrow phones */
  body.vm-phone #tvc17-form-grid,
  body.vm-phone .tvc17-grid {
    grid-template-columns: 1fr !important;
    gap: 10px !important;
  }
}

/* ============================================================================
   HARMONIZE TVC RBAC MODAL & SMART AI COPILOT WITH CORPORATE BI LIGHT THEME
   ============================================================================ */
body.light-mode #tvc-rbac-modal {
  background: rgba(27, 58, 107, 0.42) !important;
}
body.light-mode .tvc-rbac-sheet {
  background: #F4F6F9 !important;
  color: #1F2937 !important;
  border: 1px solid #DCE3EC !important;
  box-shadow: 0 -8px 36px rgba(27, 58, 107, 0.22) !important;
}
body.light-mode .tvc-rbac-hdr {
  background: linear-gradient(135deg, #1B3A6B 0%, #2F66B0 100%) !important;
  border-bottom: 1px solid #1B3A6B !important;
}
body.light-mode .tvc-rbac-hdr-title small { color: #D6E8FA !important; }
body.light-mode .tvc-rbac-tabs {
  background: #FFFFFF !important;
  border-bottom: 1px solid #DCE3EC !important;
}
body.light-mode .tvc-rbac-tab { color: #64748B !important; }
body.light-mode .tvc-rbac-tab.on {
  color: #1B3A6B !important;
  border-bottom-color: #2F66B0 !important;
  background: #EAF3FC !important;
}
body.light-mode .tvc-rbac-card,
body.light-mode .tvc-user-card {
  background: #FFFFFF !important;
  border: 1px solid #DCE3EC !important;
  box-shadow: 0 2px 6px rgba(27, 58, 107, 0.05) !important;
  color: #1F2937 !important;
}
body.light-mode .tvc-user-card.is-me {
  border-color: #2F66B0 !important;
  box-shadow: 0 0 0 2px rgba(47, 102, 176, 0.16) !important;
}
body.light-mode .tvc-rbac-card div[style*="color:#fff"],
body.light-mode .tvc-user-card div[style*="color:#fff"] {
  color: #1B3A6B !important;
}
body.light-mode .tvc-rbac-lbl { color: #475569 !important; }
body.light-mode .tvc-rbac-input,
body.light-mode .tvc-rbac-select {
  background: #F8FAFC !important;
  color: #1F2937 !important;
  border: 1px solid #C8D4E3 !important;
}
body.light-mode .tvc-perm-item {
  background: #F8FAFC !important;
  border: 1px solid #E2E8F0 !important;
}
body.light-mode .tvc-perm-item span { color: #1F2937 !important; }
body.light-mode .tvc-perm-item small { color: #64748B !important; }
body.light-mode .tvc-sw i {
  background: #CBD5E1 !important;
  border-color: #94A3B8 !important;
}
body.light-mode .tvc-sw input:checked + i {
  background: #3EA52E !important;
  border-color: #3EA52E !important;
}
body.light-mode .tvc-sw.blue input:checked + i {
  background: #2F66B0 !important;
  border-color: #2F66B0 !important;
}
body.light-mode .tvc-preset-btn,
body.light-mode .tvc-qu-chip {
  background: #F4F6F9 !important;
  border: 1px solid #CFD9E6 !important;
  color: #1B3A6B !important;
}
body.light-mode .tvc-preset-btn.on,
body.light-mode .tvc-qu-chip.on {
  background: #2F66B0 !important;
  border-color: #2F66B0 !important;
  color: #FFFFFF !important;
}
body.light-mode .tvc-rbac-btn {
  background: #FFFFFF !important;
  border: 1px solid #C8D4E3 !important;
  color: #1B3A6B !important;
}
body.light-mode .tvc-rbac-btn.pri {
  background: #2F66B0 !important;
  border-color: #2F66B0 !important;
  color: #FFFFFF !important;
}
body.light-mode .tvc-rbac-btn.ok {
  background: #3EA52E !important;
  border-color: #3EA52E !important;
  color: #FFFFFF !important;
}
body.light-mode .tvc-rbac-btn.warn {
  background: #FEF8E6 !important;
  border-color: #E0B800 !important;
  color: #9A6B00 !important;
}
body.light-mode .tvc-rbac-btn.del {
  background: #FDECE8 !important;
  border-color: #E84C1E !important;
  color: #C43710 !important;
}
body.light-mode .tvc-rbac-foot {
  background: #FFFFFF !important;
  border-top: 1px solid #DCE3EC !important;
}
body.light-mode .tvc-b-vault {
  background: #ECF8EA !important;
  color: #236B18 !important;
  border: 1px solid #B7E4B0 !important;
}
body.light-mode .tvc-perm-chip.yes {
  background: #ECF8EA !important;
  color: #236B18 !important;
  border-color: #B7E4B0 !important;
}
body.light-mode .tvc-perm-chip.pg {
  background: #EAF3FC !important;
  color: #1B3A6B !important;
  border-color: #B7D4F2 !important;
}
body.light-mode .tvc-perm-chip.no {
  background: #F1F5F9 !important;
  color: #94A3B8 !important;
  border-color: #E2E8F0 !important;
}

/* Harmonize Smart AI Copilot v2 Drawer & FAB with Corporate BI Light Theme */
body.light-mode #tvc-ai-fab {
  background: linear-gradient(135deg, #1B3A6B 0%, #2F66B0 100%) !important;
  color: #FFFFFF !important;
  border: 2px solid #FFFFFF !important;
  box-shadow: 0 6px 20px rgba(27, 58, 107, 0.30) !important;
}
body.vm-phone #tvc-ai-fab {
  bottom: calc(74px + env(safe-area-inset-bottom, 0px)) !important;
  left: 12px !important;
  right: auto !important;
}
/* PRO 210/214/215 GTA 3D & Mobile Unified Nav — prevent FAB overlap & harmonize Light BI palette */
body.p210-op-on #tvc-ai-fab,
body.p214-sheet-open #tvc-ai-fab {
  display: none !important;
}
body.vm-phone.p214-mob-on #tvc-ai-fab {
  bottom: calc(68px + env(safe-area-inset-bottom, 0px)) !important;
}
body.light-mode.vm-phone.p214-mob-on #p214-bottom-bar {
  background: rgba(255, 255, 255, 0.97) !important;
  border-top: 1px solid #DCE3EC !important;
  box-shadow: 0 -4px 16px rgba(27, 58, 107, 0.08) !important;
}
body.light-mode.vm-phone.p214-mob-on #p214-bottom-bar button {
  color: #64748B !important;
}
body.light-mode.vm-phone.p214-mob-on #p214-bottom-bar button.active {
  background: #EAF3FC !important;
  border-color: #2F66B0 !important;
  color: #1B3A6B !important;
}
body.light-mode.vm-phone.p214-mob-on #p214-sheet {
  background: #F4F6F9 !important;
  color: #1F2937 !important;
  border-top: 2px solid #1B3A6B !important;
}
body.light-mode.vm-phone.p214-mob-on .p214-row-card,
body.light-mode.vm-phone.p214-mob-on .p214-sel-card {
  background: #FFFFFF !important;
  border-color: #DCE3EC !important;
  color: #1F2937 !important;
}
body.light-mode.vm-phone.p214-mob-on .p214-sh-tabs button.on,
body.light-mode.vm-phone.p214-mob-on .p214-seg button.on {
  background: #1B3A6B !important;
  border-color: #1B3A6B !important;
  color: #FFFFFF !important;
}
body.light-mode.vm-phone.p214-mob-on #p214-back-btn,
body.light-mode.vm-phone.p214-mob-on #p214-top-menu-btn {
  background: #EAF3FC !important;
  border-color: #2F66B0 !important;
  color: #1B3A6B !important;
}
body.light-mode.vm-phone.p214-mob-on #p214-top-menu-btn.active {
  background: #1B3A6B !important;
  border-color: #1B3A6B !important;
  color: #FFFFFF !important;
}
body.light-mode.vm-phone.p214-mob-on #p214-dim-pill {
  background: #FFFBEB !important;
  border-color: #D99B00 !important;
  color: #92400E !important;
  box-shadow: 0 4px 12px rgba(27, 58, 107, 0.14) !important;
}
body.light-mode #p216-radar-card {
  background: rgba(255, 255, 255, 0.96) !important;
  color: #1F2937 !important;
  border: 1px solid #B7D4F2 !important;
  border-left: 3.5px solid #1B3A6B !important;
  box-shadow: 0 8px 24px rgba(27, 58, 107, 0.16) !important;
}
body.light-mode #p216-radar-card .p216-r-tag {
  color: #1B3A6B !important;
}
body.light-mode #p216-radar-card .p216-r-acts button.primary {
  background: #1B3A6B !important;
  border-color: #1B3A6B !important;
  color: #FFFFFF !important;
}
body.light-mode #p210-entry-pill {
  background: linear-gradient(135deg, #1B3A6B 0%, #2F66B0 100%) !important;
  color: #FFFFFF !important;
  border: 1.5px solid #FFFFFF !important;
  box-shadow: 0 4px 14px rgba(27, 58, 107, 0.28) !important;
}
body.light-mode #p210-hud {
  background: rgba(255, 255, 255, 0.96) !important;
  color: #1F2937 !important;
  border: 1.5px solid #2F66B0 !important;
  box-shadow: 0 8px 24px rgba(27, 58, 107, 0.18) !important;
}
body.light-mode #p210-mob-pad button {
  background: rgba(255, 255, 255, 0.94) !important;
  color: #1B3A6B !important;
  border: 1px solid #B7D4F2 !important;
  box-shadow: 0 4px 12px rgba(27, 58, 107, 0.14) !important;
}
body.light-mode #p210-mob-pad button.on {
  background: #1B3A6B !important;
  color: #FFFFFF !important;
  border-color: #1B3A6B !important;
}
body.light-mode #tvc-ai-drawer,
body.light-mode #p143-ai-drawer {
  background: #F4F6F9 !important;
  color: #1F2937 !important;
  border-left: 1px solid #DCE3EC !important;
  box-shadow: -8px 0 32px rgba(27, 58, 107, 0.16) !important;
}
body.light-mode #tvc-ai-drawer .tvc-ai-hdr,
body.light-mode #p143-ai-drawer .p143-ai-hdr {
  background: linear-gradient(135deg, #1B3A6B 0%, #2F66B0 100%) !important;
  color: #FFFFFF !important;
}
body.light-mode #tvc-ai-drawer .tvc-ai-msg.bot,
body.light-mode #tvc-ai-drawer .tvc-ai-bubble-bot {
  background: #FFFFFF !important;
  color: #1F2937 !important;
  border: 1px solid #DCE3EC !important;
  box-shadow: 0 2px 6px rgba(27, 58, 107, 0.05) !important;
}
body.light-mode #tvc-ai-drawer .tvc-ai-msg.user,
body.light-mode #tvc-ai-drawer .tvc-ai-bubble-user {
  background: #2F66B0 !important;
  color: #FFFFFF !important;
}
body.light-mode #tvc-ai-drawer .tvc-ai-quick button,
body.light-mode #tvc-ai-drawer .tvc-ai-chip {
  background: #EAF3FC !important;
  color: #1B3A6B !important;
  border: 1px solid #B7D4F2 !important;
}
body.light-mode #tvc-ai-drawer .tvc-ai-inputbar,
body.light-mode #p143-ai-drawer .p143-ai-inputbar {
  background: #FFFFFF !important;
  border-top: 1px solid #DCE3EC !important;
}
body.light-mode #tvc-ai-drawer textarea,
body.light-mode #tvc-ai-drawer input,
body.light-mode #tvc-ai-drawer select {
  background: #F8FAFC !important;
  color: #1F2937 !important;
  border: 1px solid #C8D4E3 !important;
}
/* Clean light-mode toggle chip */
#tvc-theme-btn {
  display: inline-flex; align-items: center; justify-content: center;
  min-width: 34px; height: 34px; padding: 0 8px;
  border-radius: 999px; border: 1px solid #CFD9E6;
  background: #F4F6F9; color: #1B3A6B;
  font-size: 14px; cursor: pointer; font-weight: 700;
}
body:not(.light-mode) #tvc-theme-btn {
  background: #1E293B; border-color: #334155; color: #F8FAFC;
}
</style>

<script id="tvc-mobile-bi-script">
(function () {
  'use strict';
  if (window.__tvcMobileBiLoaded) return;
  window.__tvcMobileBiLoaded = true;

  const LS_THEME = 'tvc_bi_theme_v1'; // 'light' (default) | 'dark'

  function applyTheme(mode) {
    const isLight = mode !== 'dark';
    document.body.classList.toggle('light-mode', isLight);
    document.body.classList.toggle('tvc-bi-light', isLight);
    try { localStorage.setItem(LS_THEME, isLight ? 'light' : 'dark'); } catch (e) {}
    const btn = document.getElementById('tvc-theme-btn');
    if (btn) {
      btn.textContent = isLight ? '☀️' : '🌙';
      btn.title = isLight ? 'Giao diện Sáng BI (Bấm để chuyển Tối)' : 'Giao diện Tối (Bấm để chuyển Sáng BI)';
    }
    const mb = document.getElementById('tvc-more-theme-btn');
    if (mb) {
      mb.textContent = isLight ? '☀️ Giao diện: Sáng Chuẩn BI (Đổi sang Tối)' : '🌙 Giao diện: Tối (Đổi sang Sáng BI)';
    }
  }

  function enhanceMobileDockIcons() {
    const dock = document.getElementById('p84-mob-dock');
    if (!dock) return;
    const iconMap = {
      '3d': '🏭',
      'elookup': '🔎',
      'downtime': '📋',
      'cabinets': '🔌',
      'spare': '📦',
      'flowchart': '🔥'
    };
    dock.querySelectorAll('button').forEach(function (b) {
      const sp = b.querySelector('span');
      if (!sp) return;
      if (sp.textContent && sp.textContent.trim().length > 0) return;
      const mtab = b.getAttribute('data-mtab');
      const mact = b.getAttribute('data-mact');
      if (mtab && iconMap[mtab]) sp.textContent = iconMap[mtab];
      else if (mact === 'ai') sp.textContent = '🤖';
      else if (mact === 'more') sp.textContent = '☰';
      else if (mact === 'search') sp.textContent = '🔎';
    });
  }

  function ensureThemeControls() {
    const topActs = document.querySelector('#topbar .top-actions');
    if (topActs && !document.getElementById('tvc-theme-btn')) {
      const b = document.createElement('button');
      b.type = 'button';
      b.id = 'tvc-theme-btn';
      b.onclick = function () {
        const cur = document.body.classList.contains('light-mode') ? 'light' : 'dark';
        applyTheme(cur === 'light' ? 'dark' : 'light');
      };
      topActs.appendChild(b);
    }

    const moreAct = document.querySelector('#p84-more-sheet .p84-more-act');
    if (moreAct && !document.getElementById('tvc-more-theme-btn')) {
      const mb = document.createElement('button');
      mb.type = 'button';
      mb.id = 'tvc-more-theme-btn';
      mb.onclick = function () {
        const cur = document.body.classList.contains('light-mode') ? 'light' : 'dark';
        applyTheme(cur === 'light' ? 'dark' : 'light');
      };
      moreAct.appendChild(mb);
    }
  }

  function boot() {
    let saved = 'light';
    try { saved = localStorage.getItem(LS_THEME) || 'light'; } catch (e) {}
    ensureThemeControls();
    applyTheme(saved);
    enhanceMobileDockIcons();
    setTimeout(function () {
      ensureThemeControls();
      applyTheme(saved);
      enhanceMobileDockIcons();
    }, 600);
    setTimeout(enhanceMobileDockIcons, 1600);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
</script>
<!-- TVC_MOBILE_BI_THEME_V1_END -->`;

const bodyEndIdx = html.lastIndexOf('</body>');
if (bodyEndIdx === -1) {
  console.error('Could not find </body> tag!');
  process.exit(1);
}
html = html.slice(0, bodyEndIdx) + '\n' + themeBlock + '\n' + html.slice(bodyEndIdx);

// Syntax-verify ALL <script> blocks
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
console.log(`[Mobile BI Theme] Patched ${targetPath} successfully! Verified ${checked}/${scriptMatches.length} <script> blocks cleanly.`);
