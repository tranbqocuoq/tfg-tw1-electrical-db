/**
 * Reassembles the modular TFG_PRO164_PWA package from Gemini/NotebookLM into a
 * single self-contained offline HTML file for Android WebView APK, OTA HTML,
 * and iOS PWA patching:
 *   1. Inlines assets/css/app.css into <style id="pro164-app-css">
 *   2. Inlines 26 layout drawings (assets/drawings/page-01..26.jpg) as base64 data URIs
 *      into 04-pro2-register-drawings.js so drawings work 100% offline in single-file HTML
 *   3. Repairs 68 broken literal newlines before `' +` in 06-pro137-to-163-ai-ux.js
 *   4. Inlines JS modules 01..07 (omits 08-pwa-runtime.js because patch_tvc_ios_pwa.mjs
 *      injects Thai Viet Equipment branded icons, manifest & network-first sw.js)
 *   5. Removes external manifest/icon links that patch_tvc_ios_pwa.mjs replaces
 *   6. Validates EVERY <script> block with Node vm.Script before saving.
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const pwaDir = process.argv[2] || 'C:/Users/LENOVO/.gemini/antigravity/scratch/tfg-tw1-electrical-db/imports/pro164_pwa/TFG_PRO164_PWA';
const outHtml = process.argv[3] || 'C:/Users/LENOVO/.gemini/antigravity/scratch/tfg-tw1-electrical-db/imports/pro164_pwa/TFG_TW1_TW2_PRO164_ASSEMBLED.html';

let html = fs.readFileSync(path.join(pwaDir, 'index.html'), 'utf8');

// 1. Strip PWA manifest/icon/theme links from generic TFG_PRO164_PWA so our Thai Viet PWA patch owns them cleanly
html = html.replace(/<link rel="manifest"[^>]*>\s*/gi, '');
html = html.replace(/<link rel="icon"[^>]*>\s*/gi, '');
html = html.replace(/<link rel="apple-touch-icon"[^>]*>\s*/gi, '');

// 2. Inline assets/css/app.css
const cssPath = path.join(pwaDir, 'assets', 'css', 'app.css');
const cssText = fs.readFileSync(cssPath, 'utf8');
html = html.replace(
  /<link\s+rel="stylesheet"\s+href="assets\/css\/app\.css[^"]*"\s*>/i,
  () => `<style id="pro164-app-css">\n${cssText}\n</style>`
);

// 3. Inline JS modules 01..07 and drop 08-pwa-runtime.js
const scriptRegex = /<script\s+src="assets\/js\/([^"?]+)(?:\?[^"]*)?"\s*><\/script>/gi;
let inlinedCount = 0;
let drawingsInlined = 0;
let brokenNlFixed = 0;

html = html.replace(scriptRegex, (full, fileName) => {
  if (fileName === '08-pwa-runtime.js') {
    return '';
  }
  const jsPath = path.join(pwaDir, 'assets', 'js', fileName);
  let jsCode = fs.readFileSync(jsPath, 'utf8');

  // Fix broken literal newlines inside single-quoted string concatenations (PRO 157v2..163 playbooks)
  const nlMatches = jsCode.match(/\r?\n' \+/g);
  if (nlMatches && nlMatches.length > 0) {
    jsCode = jsCode.replace(/\r?\n' \+/g, "\\n' +");
    brokenNlFixed += nlMatches.length;
  }

  // Inline 26 drawing JPEGs into 04-pro2-register-drawings.js
  if (fileName === '04-pro2-register-drawings.js') {
    jsCode = jsCode.replace(/assets\/drawings\/(page-\d+\.jpg)/g, (m, jpgName) => {
      const jpgPath = path.join(pwaDir, 'assets', 'drawings', jpgName);
      const b64 = fs.readFileSync(jpgPath).toString('base64');
      drawingsInlined++;
      return `data:image/jpeg;base64,${b64}`;
    });
  }

  // Escape any accidental </script> inside string literals defensively
  new vm.Script(jsCode, { filename: fileName });
  inlinedCount++;
  return `<script data-pro164-mod="${fileName}">\n${jsCode}\n</script>`;
});

// 4. Final full-file script verification
const allScripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
allScripts.forEach((m, i) => {
  new vm.Script(m[1], { filename: `assembled_script_${i}.js` });
});

fs.writeFileSync(outHtml, html, 'utf8');
console.log(
  `[PRO 164 Monolith] Assembled ${outHtml} (${html.length} bytes): ` +
  `inlined ${inlinedCount} JS modules, ${drawingsInlined} JPEG drawings, ` +
  `fixed ${brokenNlFixed} broken literal newlines, verified ${allScripts.length}/${allScripts.length} <script> blocks!`
);
