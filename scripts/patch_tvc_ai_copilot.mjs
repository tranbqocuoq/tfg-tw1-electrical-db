/**
 * Injects:
 *   1. Bilingual 🇻🇳 VI / 🇬🇧 EN Switcher (persisted in localStorage, translates main SCADA tabs,
 *      Downtime module, and AI Copilot UI + Gemini reply language).
 *   2. Smart Thai Viet Electrical AI Copilot v2:
 *      - Weighted Deep Plant RAG across ALL 6 real data sources (PRO62_FEEDER_DB, P2_DEV, P2_REG,
 *        PRO48_SKUS, 59+ real Downtime logs, and live plant-wide KPI/analytics summary)
 *      - Multi-turn conversation memory (last 6 turns)
 *      - Smart Model Switcher (⚡ Fast: gemini-4-hydrogen | 🧠 Deep: gemini-4-neon)
 *      - Dual API routing: Direct Gemini Interactions API v1 when local key is entered (instant!)
 *        OR secure Apps Script v8 AI Proxy (no key in APK!), plus Deep Local Engineering Lookup when offline
 *      - 10-minute response cache + Markdown formatting + 3D Fly-To, Log Downtime & Copy buttons.
 * Validates all <script> blocks with Node's vm.Script before saving.
 */
import fs from 'node:fs';
import vm from 'node:vm';

const htmlPath = process.argv[2];
if (!htmlPath || !fs.existsSync(htmlPath)) {
  console.error('Usage: node patch_tvc_ai_copilot.mjs <path/to/pro.html>');
  process.exit(1);
}

let html = fs.readFileSync(htmlPath, 'utf8');

// Strip any earlier v1 copilot block cleanly before injecting v2
const oldStart = html.indexOf('<!-- ===== THAI VIET ELECTRICAL AI COPILOT');
if (oldStart >= 0) {
  const bodyEnd = html.lastIndexOf('</body>');
  if (bodyEnd > oldStart) {
    html = html.slice(0, oldStart) + html.slice(bodyEnd);
  }
}

const copilotBlock = `
<!-- ===== THAI VIET ELECTRICAL AI COPILOT v2 + BILINGUAL VI/EN SWITCHER ===== -->
<style>
  #tvc-floating-bar {
    position: fixed;
    right: 14px;
    bottom: 16px;
    z-index: 99990;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  #tvc-lang-fab {
    background: rgba(11, 35, 71, 0.94);
    color: #e6f0fa;
    border: 1.5px solid rgba(56, 189, 248, 0.55);
    border-radius: 999px;
    padding: 9px 12px;
    font-size: 12px;
    font-weight: 800;
    box-shadow: 0 5px 16px rgba(0, 0, 0, 0.45);
    cursor: pointer;
    letter-spacing: 0.3px;
  }
  #tvc-ai-fab {
    background: linear-gradient(135deg, #0b5cab 0%, #00b4d8 100%);
    color: #fff;
    border: 1.5px solid rgba(255,255,255,0.4);
    border-radius: 999px;
    padding: 10px 16px;
    font-size: 13px;
    font-weight: 800;
    box-shadow: 0 6px 22px rgba(0, 180, 216, 0.45);
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
  }
  #tvc-ai-fab:active, #tvc-lang-fab:active { transform: scale(0.96); }
  #tvc-ai-drawer {
    position: fixed;
    right: 12px;
    bottom: 66px;
    width: min(440px, calc(100vw - 24px));
    height: min(600px, calc(100vh - 88px));
    z-index: 99991;
    background: rgba(9, 20, 36, 0.98);
    border: 1px solid rgba(56, 189, 248, 0.5);
    border-radius: 14px;
    box-shadow: 0 16px 46px rgba(0, 0, 0, 0.72);
    display: none;
    flex-direction: column;
    overflow: hidden;
    backdrop-filter: blur(10px);
    color: #e6f0fa;
    font-family: 'Segoe UI', system-ui, sans-serif;
  }
  #tvc-ai-drawer.open { display: flex; }
  .tvc-ai-head {
    background: linear-gradient(135deg, #0b2347 0%, #123666 100%);
    padding: 10px 12px;
    border-bottom: 1px solid rgba(56, 189, 248, 0.28);
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 6px;
  }
  .tvc-ai-head strong { font-size: 13px; color: #fff; }
  .tvc-ai-head small { display: block; font-size: 10.5px; color: #7dd3fc; }
  .tvc-ai-bar {
    display: flex;
    gap: 6px;
    padding: 7px 10px;
    background: rgba(15, 29, 50, 0.92);
    border-bottom: 1px solid rgba(56, 189, 248, 0.18);
    align-items: center;
    flex-wrap: wrap;
  }
  .tvc-ai-mbtn {
    flex: 1;
    border: 1px solid rgba(56, 189, 248, 0.25);
    background: rgba(11, 22, 38, 0.85);
    color: #93a7c4;
    border-radius: 8px;
    padding: 6px 8px;
    font-size: 11.5px;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
  }
  .tvc-ai-mbtn.active {
    background: #38bdf8;
    color: #061222;
    border-color: #38bdf8;
  }
  .tvc-ai-model-sel {
    background: #0b1628;
    color: #7dd3fc;
    border: 1px solid rgba(56, 189, 248, 0.35);
    border-radius: 7px;
    padding: 5px 7px;
    font-size: 11px;
    font-weight: 700;
  }
  .tvc-ai-msgs {
    flex: 1;
    overflow-y: auto;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 9px;
    font-size: 12.5px;
    line-height: 1.5;
  }
  .tvc-msg {
    padding: 9px 11px;
    border-radius: 10px;
    max-width: 95%;
    word-break: break-word;
  }
  .tvc-msg.user {
    align-self: flex-end;
    background: #0b5cab;
    color: #ffffff;
    white-space: pre-wrap;
  }
  .tvc-msg.bot {
    align-self: flex-start;
    background: #13243d;
    border: 1px solid rgba(56, 189, 248, 0.24);
    color: #e6f0fa;
  }
  .tvc-msg.bot code {
    background: rgba(56, 189, 248, 0.16);
    color: #7dd3fc;
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 11.5px;
    font-family: Consolas, monospace;
  }
  .tvc-ai-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 7px;
    padding-top: 6px;
    border-top: 1px solid rgba(56, 189, 248, 0.14);
  }
  .tvc-ai-chip {
    background: rgba(56, 189, 248, 0.15);
    border: 1px solid rgba(56, 189, 248, 0.45);
    color: #7dd3fc;
    border-radius: 999px;
    padding: 3px 9px;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
  }
  .tvc-ai-chip.dt {
    background: rgba(245, 158, 11, 0.16);
    border-color: rgba(245, 158, 11, 0.5);
    color: #fcd34d;
  }
  .tvc-ai-chip.cp {
    background: rgba(34, 197, 94, 0.14);
    border-color: rgba(34, 197, 94, 0.45);
    color: #86efac;
  }
  .tvc-ai-quick {
    display: flex;
    gap: 5px;
    padding: 6px 10px 0;
    overflow-x: auto;
  }
  .tvc-ai-quick button {
    white-space: nowrap;
    background: #13243d;
    border: 1px solid rgba(56, 189, 248, 0.25);
    color: #bae6fd;
    border-radius: 999px;
    padding: 4px 9px;
    font-size: 11px;
    cursor: pointer;
  }
  .tvc-ai-foot {
    padding: 8px 10px;
    border-top: 1px solid rgba(56, 189, 248, 0.22);
    display: flex;
    gap: 6px;
    background: #0b1628;
  }
  .tvc-ai-foot input {
    flex: 1;
    background: #13243d;
    border: 1px solid rgba(56, 189, 248, 0.35);
    border-radius: 8px;
    color: #fff;
    padding: 8px 10px;
    font-size: 12.5px;
  }
  .tvc-ai-foot button {
    background: #38bdf8;
    color: #061222;
    border: none;
    border-radius: 8px;
    padding: 0 14px;
    font-weight: 800;
    font-size: 12.5px;
    cursor: pointer;
  }
  #tvc-ai-cfg {
    display: none;
    padding: 10px;
    background: #0e1d34;
    border-bottom: 1px solid rgba(56, 189, 248, 0.25);
    font-size: 11.5px;
  }
  #tvc-ai-cfg.open { display: block; }
  #tvc-ai-cfg input {
    width: 100%;
    margin: 5px 0;
    padding: 6px 8px;
    border-radius: 6px;
    border: 1px solid rgba(56, 189, 248, 0.35);
    background: #081222;
    color: #fff;
    font-size: 12px;
  }
</style>

<div id="tvc-floating-bar">
  <button id="tvc-lang-fab" type="button" onclick="tvcToggleLang()" title="Đổi ngôn ngữ / Switch Language">🇻🇳 VI</button>
  <button id="tvc-ai-fab" type="button" onclick="tvcAiToggle()">🤖 AI Điện</button>
</div>

<div id="tvc-ai-drawer" aria-label="Thai Viet Electrical AI Copilot">
  <div class="tvc-ai-head">
    <div>
      <strong id="tvc-ai-title">🤖 Trợ lý AI Kỹ thuật Điện Thái Việt</strong>
      <small id="tvc-ai-sub">RAG 6 nguồn dữ liệu thật • Nhớ hội thoại • VI/EN</small>
    </div>
    <div style="display:flex;gap:4px;">
      <button type="button" onclick="tvcAiClear()" title="Xóa hội thoại / Clear" style="background:#193152;color:#93c5fd;border:1px solid rgba(56,189,248,0.35);border-radius:6px;padding:4px 7px;font-size:11px;cursor:pointer;">🗑</button>
      <button type="button" onclick="tvcAiToggleCfg()" style="background:#193152;color:#fff;border:1px solid #38bdf8;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer;">⚙ Key</button>
      <button type="button" onclick="tvcAiToggle()" style="background:#193152;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-size:12px;cursor:pointer;">✕</button>
    </div>
  </div>

  <div id="tvc-ai-cfg">
    <div id="tvc-cfg-title" style="color:#7dd3fc;font-weight:700;margin-bottom:4px;">Cấu hình Gemini API Key (Thông minh: gọi trực tiếp hoặc qua Proxy)</div>
    <div id="tvc-cfg-desc" style="color:#93a7c4;font-size:11px;">Dán Gemini API Key (aistudio.google.com/apikey) để gọi trực tiếp Gemini 4 siêu nhanh — hoặc để trống để dùng Apps Script Proxy bảo mật. Key chỉ lưu cục bộ trên máy này.</div>
    <input id="tvc-ai-key-in" type="password" placeholder="AIza... (optional direct Gemini API key)">
    <div style="display:flex;gap:6px;margin-top:4px;">
      <button type="button" id="tvc-cfg-save" onclick="tvcAiSaveKey()" style="background:#22c55e;color:#05140a;border:none;border-radius:6px;padding:5px 10px;font-weight:700;cursor:pointer;">💾 Lưu Key</button>
      <button type="button" id="tvc-cfg-close" onclick="tvcAiToggleCfg()" style="background:#334155;color:#fff;border:none;border-radius:6px;padding:5px 10px;cursor:pointer;">Đóng</button>
    </div>
  </div>

  <div class="tvc-ai-bar">
    <button id="tvc-m-ask" class="tvc-ai-mbtn active" type="button" onclick="tvcAiSetMode('ask')">💬 Tra cứu sâu &amp; 3D</button>
    <button id="tvc-m-dt" class="tvc-ai-mbtn" type="button" onclick="tvcAiSetMode('dt')">✨ Điền Downtime</button>
    <select id="tvc-ai-model" class="tvc-ai-model-sel" title="Chọn tốc độ / độ sâu AI">
      <option value="gemini-4-hydrogen">⚡ Nhanh (Hydrogen)</option>
      <option value="gemini-4-neon">🧠 Chuyên sâu (Neon)</option>
    </select>
  </div>

  <div class="tvc-ai-msgs" id="tvc-ai-msgs"></div>
  <div class="tvc-ai-quick" id="tvc-ai-quick"></div>

  <div class="tvc-ai-foot">
    <input id="tvc-ai-input" type="text" onkeydown="if(event.key==='Enter')tvcAiSend()">
    <button type="button" id="tvc-ai-send-btn" onclick="tvcAiSend()">Gửi</button>
  </div>
</div>

<script>
(function(){
  const AI_KEY_STORAGE = 'tvc_gemini_direct_key_v1';
  const LANG_STORAGE = 'tvc_app_lang_v1';
  let aiMode = 'ask';
  let aiBusy = false;
  let aiLang = localStorage.getItem(LANG_STORAGE) === 'en' ? 'en' : 'vi';
  let aiHistory = [];
  const aiCache = new Map();

  const UI_DICT = [
    ['Mô phỏng 3D', '3D Digital Twin'],
    ['Tủ Điện MDB', 'MDB Panels'],
    ['Tủ điện', 'Panels'],
    ['Thiết bị', 'Equipment'],
    ['Phụ tùng', 'Spare Parts'],
    ['Kho Spare', 'Spare Stock'],
    ['Bản vẽ CAD', 'CAD Drawings'],
    ['Sự cố & Downtime', 'Downtime Log'],
    ['Kiểm toán', 'Clash Audit'],
    ['Tất cả', 'All'],
    ['Tìm kiếm', 'Search'],
    ['Lưu & Đồng bộ', 'Save & Sync'],
    ['Kiểm tra kết nối', 'Test Connection'],
    ['Kéo về', 'Pull'],
    ['Đẩy lên', 'Push'],
    ['Đang xử lý', 'In Progress'],
    ['Đã khắc phục', 'Resolved'],
    ['Tổng Downtime', 'Total Downtime'],
    ['Số Bản Ghi', 'Total Records'],
    ['Đang Dừng / Chờ Xử Lý', 'Active / Open'],
    ['Dây Chuyền Dừng Nhiều Nhất', 'Top Affected Line'],
    ['Kéo Sheets', 'Pull Sheets'],
    ['Đẩy Sheets', 'Push Sheets']
  ];

  const I18N = {
    vi: {
      langBtn: '🇻🇳 VI',
      fab: '🤖 AI Điện',
      title: '🤖 Trợ lý AI Kỹ thuật Điện Thái Việt',
      sub: 'RAG 6 nguồn dữ liệu thật • Nhớ hội thoại • VI/EN',
      mAsk: '💬 Tra cứu sâu & 3D',
      mDt: '✨ Điền Downtime',
      send: 'Gửi',
      phAsk: 'Tra chi tiết BS1034, HM1117, tủ MDB2, lỗi VFD, kho...',
      phDt: 'VD: Ca 1 Quốc báo BS1034 khu trộn quá tải 08:15-08:40 đã thông liệu reset...',
      welcome: 'Xin chào! Tôi là **Trợ lý AI Kỹ thuật Điện Thái Việt (v2)**.\\n• **Tra cứu sâu 6 nguồn thật:** Tự động tổng hợp Tủ MDB, Ngăn lộ (OUTSIDE/INSIDE), 3D/P2_REG, Kho Phụ Tùng & Lịch sử 59+ Downtime — nhớ ngữ cảnh hỏi nối tiếp.\\n• **Chọn model:** Dùng **⚡ Hydrogen** để tra nhanh hoặc **🧠 Neon** để chẩn đoán lỗi sâu.\\n• **Đổi ngôn ngữ:** Bấm **🇻🇳 VI / 🇬🇧 EN** bất cứ lúc nào!',
      quicksAsk: [
        ['⚡ Chi tiết BS1034', 'Tra chi tiết OUTSIDE, INSIDE, tủ MDB, phụ tùng và lịch sử sự cố của BS1034'],
        ['📊 Top Downtime', 'Phân tích Top 5 thiết bị dừng nhiều nhất từ lịch sử Downtime thật và nguyên nhân chính'],
        ['🔌 Tóm tắt MDB2', 'Tóm tắt cấu trúc tủ MDB2 (số ngăn lộ, tổng công suất, phụ tải chính)'],
        ['📦 Kho VFD & ACB', 'Liệt kê các phụ tùng biến tần ABB/Siemens và ACB đang có trong kho Spare']
      ],
      quicksDt: [
        ['✨ Mẫu BS1034', 'Ca 1 Quốc báo vít BS1034 khu trộn quá tải nhảy CB lúc 08:15 dừng chuyền đến 08:40 đã thông liệu reset chạy lại, ca 2 theo dõi dòng']
      ],
      fly: '🎯 Bay tới ',
      logDt: '⏱ Ghi Downtime ',
      copy: '📋 Copy',
      copied: '📋 Đã copy câu trả lời AI!',
      cfgTitle: 'Cấu hình Gemini API Key (Gọi trực tiếp siêu nhanh hoặc qua Proxy)',
      cfgDesc: 'Dán Gemini API Key (aistudio.google.com/apikey) để gọi trực tiếp Gemini 4 ngay trên app — hoặc để trống để dùng Apps Script Proxy bảo mật. Key chỉ lưu trên máy này.',
      cfgSave: '💾 Lưu Key',
      cfgClose: 'Đóng',
      savedKey: '✅ Đã lưu Gemini API Key (chế độ gọi trực tiếp Gemini 4 siêu nhanh).',
      clearedKey: '✅ Đã chuyển về chế độ Apps Script Proxy bảo mật.',
      offlineHead: '📡 **Chế độ Tra cứu Sâu Cục Bộ (Offline / Chưa gắn API Key)**\\n',
      offlineTip: '\\n💡 **Mẹo:** Bấm **⚙ Key** để dán Gemini API Key (hoặc gắn trong Apps Script) nhằm bật phân tích AI sâu & tự điền phiếu Downtime 17 cột.'
    },
    en: {
      langBtn: '🇬🇧 EN',
      fab: '🤖 AI Copilot',
      title: '🤖 Thai Viet Electrical AI Copilot',
      sub: '6-Source Plant RAG • Multi-Turn Memory • VI/EN',
      mAsk: '💬 Deep Lookup & 3D',
      mDt: '✨ Fill Downtime',
      send: 'Send',
      phAsk: 'Ask about BS1034, HM1117, MDB2, VFD faults, spare stock...',
      phDt: 'e.g. Shift 1 Quoc reported BS1034 mixer overload 08:15-08:40 cleared & reset...',
      welcome: 'Hello! I am the **Thai Viet Electrical AI Copilot (v2)**.\\n• **Deep 6-Source Plant RAG:** Cross-references 537 MDB1–MDB3 feeders (OUTSIDE/INSIDE), 1,623 devices, 76 Spare SKUs, and 59+ real Downtime logs with multi-turn memory.\\n• **Smart Model Picker:** Use **⚡ Hydrogen** for instant specs or **🧠 Neon** for deep fault diagnostics.\\n• **Bilingual:** Toggle **🇻🇳 VI / 🇬🇧 EN** anytime!',
      quicksAsk: [
        ['⚡ BS1034 Specs', 'Give a detailed OUTSIDE, INSIDE, MDB panel, spare parts, and downtime breakdown for BS1034'],
        ['📊 Top Downtime', 'Analyze the Top 5 equipment items with highest downtime from our real logs and main root causes'],
        ['🔌 MDB2 Summary', 'Summarize MDB2 panel feeders, total power kW, and major loads'],
        ['📦 VFD & ACB Spares', 'List available ABB/Siemens VFD and ACB spare parts in stock']
      ],
      quicksDt: [
        ['✨ BS1034 Sample', 'Shift 1 Quoc reported BS1034 mixer screw overload trip 08:15 to 08:40, cleared material and reset GV2P16, Shift 2 monitor amp draw']
      ],
      fly: '🎯 Fly to ',
      logDt: '⏱ Log Downtime ',
      copy: '📋 Copy',
      copied: '📋 Copied AI answer!',
      cfgTitle: 'Gemini API Key Settings (Fast Direct Mode or Secure Proxy)',
      cfgDesc: 'Paste a Gemini API Key (aistudio.google.com/apikey) for direct Gemini 4 calls — or leave empty to use the secure Apps Script Proxy. Stored locally on this device only.',
      cfgSave: '💾 Save Key',
      cfgClose: 'Close',
      savedKey: '✅ Saved Gemini API Key (Fast Direct Gemini 4 mode active).',
      clearedKey: '✅ Switched to secure Apps Script Proxy mode.',
      offlineHead: '📡 **Local Deep Plant Lookup (Offline / No API Key yet)**\\n',
      offlineTip: '\\n💡 **Tip:** Tap **⚙ Key** to add a Gemini API Key (or set it in Apps Script Properties) to unlock deep Gemini 4 troubleshooting & 1-sentence Downtime auto-fill.'
    }
  };

  function aiEsc(s){ return String(s||'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

  function renderMarkdown(raw) {
    let h = aiEsc(raw || '');
    h = h.replace(/\`([^\`]+)\`/g, '<code>$1</code>');
    h = h.replace(/\\*\\*([^*]+)\\*\\*/g, '<b>$1</b>');
    h = h.replace(/^###\\s+(.+)$/gm, '<div style="color:#7dd3fc;font-weight:800;margin-top:6px;">$1</div>');
    h = h.replace(/^[-•]\\s+(.+)$/gm, '<div style="padding-left:8px;">• $1</div>');
    h = h.replace(/\\n/g, '<br>');
    return h;
  }

  function applyDomTranslation(targetLang) {
    // Reversible lightweight text translation for top tabs/buttons outside AI drawer
    const drawer = document.getElementById('tvc-ai-drawer');
    const bar = document.getElementById('tvc-floating-bar');
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) {
      const n = walker.currentNode;
      if (!n.parentElement) continue;
      if ((drawer && drawer.contains(n)) || (bar && bar.contains(n))) continue;
      const tag = n.parentElement.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE') continue;
      if (n.nodeValue && n.nodeValue.trim().length > 1) nodes.push(n);
    }
    nodes.forEach(n => {
      let t = n.nodeValue;
      UI_DICT.forEach(([vi, en]) => {
        const from = targetLang === 'en' ? vi : en;
        const to = targetLang === 'en' ? en : vi;
        if (t.includes(from)) t = t.split(from).join(to);
      });
      if (t !== n.nodeValue) n.nodeValue = t;
    });
  }

  function syncAiUiLanguage() {
    const tr = I18N[aiLang];
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('tvc-lang-fab', tr.langBtn);
    set('tvc-ai-fab', tr.fab);
    set('tvc-ai-title', tr.title);
    set('tvc-ai-sub', tr.sub);
    set('tvc-m-ask', tr.mAsk);
    set('tvc-m-dt', tr.mDt);
    set('tvc-ai-send-btn', tr.send);
    set('tvc-cfg-title', tr.cfgTitle);
    set('tvc-cfg-desc', tr.cfgDesc);
    set('tvc-cfg-save', tr.cfgSave);
    set('tvc-cfg-close', tr.cfgClose);

    const inp = document.getElementById('tvc-ai-input');
    if (inp) inp.placeholder = aiMode === 'dt' ? tr.phDt : tr.phAsk;

    const q = document.getElementById('tvc-ai-quick');
    if (q) {
      const items = aiMode === 'dt' ? tr.quicksDt : tr.quicksAsk;
      q.innerHTML = '';
      items.forEach(([lbl, prompt]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = lbl;
        b.onclick = () => tvcAiQuick(prompt);
        q.appendChild(b);
      });
    }

    const box = document.getElementById('tvc-ai-msgs');
    if (box && box.children.length === 0) {
      tvcAiAppend('bot', tr.welcome);
    }
  }

  window.tvcSetLang = function(lang) {
    aiLang = lang === 'en' ? 'en' : 'vi';
    localStorage.setItem(LANG_STORAGE, aiLang);
    syncAiUiLanguage();
    applyDomTranslation(aiLang);
    if (typeof showToast === 'function') {
      showToast(aiLang === 'en' ? '🇬🇧 Switched to English (UI + AI)' : '🇻🇳 Đã chuyển sang Tiếng Việt (UI + AI)');
    }
  };

  window.tvcToggleLang = function() {
    tvcSetLang(aiLang === 'vi' ? 'en' : 'vi');
  };

  window.tvcAiToggle = function() {
    const d = document.getElementById('tvc-ai-drawer');
    if (!d) return;
    d.classList.toggle('open');
    if (d.classList.contains('open')) {
      syncAiUiLanguage();
      const inp = document.getElementById('tvc-ai-input');
      if (inp) setTimeout(() => inp.focus(), 100);
    }
  };

  window.tvcAiClear = function() {
    aiHistory = [];
    aiCache.clear();
    const box = document.getElementById('tvc-ai-msgs');
    if (box) box.innerHTML = '';
    tvcAiAppend('bot', I18N[aiLang].welcome);
  };

  window.tvcAiToggleCfg = function() {
    const c = document.getElementById('tvc-ai-cfg');
    if (!c) return;
    c.classList.toggle('open');
    const ki = document.getElementById('tvc-ai-key-in');
    if (ki) ki.value = localStorage.getItem(AI_KEY_STORAGE) || '';
  };

  window.tvcAiSaveKey = function() {
    const v = (document.getElementById('tvc-ai-key-in')?.value || '').trim();
    if (v) localStorage.setItem(AI_KEY_STORAGE, v);
    else localStorage.removeItem(AI_KEY_STORAGE);
    tvcAiToggleCfg();
    tvcAiAppend('bot', v ? I18N[aiLang].savedKey : I18N[aiLang].clearedKey);
  };

  window.tvcAiSetMode = function(m) {
    aiMode = m;
    document.getElementById('tvc-m-ask')?.classList.toggle('active', m === 'ask');
    document.getElementById('tvc-m-dt')?.classList.toggle('active', m === 'dt');
    syncAiUiLanguage();
  };

  window.tvcAiQuick = function(text) {
    const inp = document.getElementById('tvc-ai-input');
    if (inp) inp.value = text;
    tvcAiSend();
  };

  // Weighted Deep 6-Source Plant RAG Engine
  function collectDeepPlantContext(query) {
    const recentTags = aiHistory.slice(-2).map(h => h.text).join(' ');
    const combinedQuery = query + ' ' + recentTags;
    const qLower = query.toLowerCase();
    const exactCodes = (combinedQuery.match(/\\b(?:T[12]-[A-Z]{2,4}-[A-Z]{2,4}-\\d{3}|MDB[1-3]|(?:BS|HM|PM|SF|GD|GS|ID|IS|IW|OC|PB|PC|PD|PF|PS|GH|GF|BB|BC|SC|SP|RC)[0-9]{3,4}(?:\\.[0-9])?)\\b/gi) || []).map(x => x.toUpperCase());
    const tokens = [...new Set((qLower.match(/[a-z0-9à-ỹ._-]{2,}/gi) || []).filter(t => t.length >= 2 && !['của','cho','nào','như','với','các','một','trong','được','the','for','and','with','what','how'].includes(t)))];

    const out = [];
    const matchedTags = [];

    const scoreText = (blob) => {
      const low = blob.toLowerCase();
      const up = blob.toUpperCase();
      let s = 0;
      exactCodes.forEach(c => { if (up.includes(c)) s += 100; });
      tokens.forEach(t => { if (low.includes(t)) s += (t.length >= 4 ? 8 : 3); });
      return s;
    };

    // 1) Plant-Wide Live Executive Summary
    try {
      const fdb = typeof PRO62_FEEDER_DB !== 'undefined' ? PRO62_FEEDER_DB : [];
      const byMdb = {};
      fdb.forEach(f => {
        const m = f.mdb || 'OTHER';
        if (!byMdb[m]) byMdb[m] = { count: 0, kw: 0 };
        byMdb[m].count++;
        const km = String(f.kw||'').match(/[\\d.]+/);
        if (km) byMdb[m].kw += parseFloat(km[0]);
      });
      const mdbStr = Object.entries(byMdb).map(([m,v]) => m + ': ' + v.count + ' feeders (~' + Math.round(v.kw) + ' kW)').join(' | ');
      out.push('=== PLANT SUMMARY (TFG VIETNAM TW1 & TW2) ===');
      out.push('Panels: ' + mdbStr + ' | Total P2_REG: ' + (typeof P2_REG !== 'undefined' ? P2_REG.length : 0) + ' | Total Spare SKUs: ' + (typeof PRO48_SKUS !== 'undefined' ? PRO48_SKUS.length : 0));
    } catch(e) {}

    // 2) Top Weighted Feeders (PRO62_FEEDER_DB — 537 feeders)
    try {
      const fdb = typeof PRO62_FEEDER_DB !== 'undefined' ? PRO62_FEEDER_DB : [];
      const ranked = fdb.map(f => {
        const blob = [f.mdb, f.f, f.tag, f.col, f.face, f.kw, f.type, f.brk, f.cont, f.ovl, f.cable, f.sheet, f.desc].join(' ');
        return { f, s: scoreText(blob) };
      }).filter(x => x.s > 0).sort((a,b) => b.s - a.s).slice(0, 14);
      if (ranked.length) {
        out.push('=== MATCHED FEEDERS (MDB1-MDB3 AS-BUILT AVT68794) ===');
        ranked.forEach(({f}) => {
          if (f.tag) matchedTags.push(f.tag);
          out.push(f.tag + ' | Panel: ' + f.mdb + ' (' + f.f + ', ' + f.col + ', ' + f.face + ') | Power: ' + f.kw + ' | Starter: ' + f.type + ' | INSIDE CB: ' + f.brk + ' | Contactor: ' + f.cont + ' | OVL/VFD: ' + f.ovl + ' | Cable: ' + f.cable + ' | Sheet: ' + f.sheet + ' | OUTSIDE: Acrylic tag ' + f.tag + ' + 3x XA2 pilot lamps (RUN/STOP/OVL) | Desc: ' + f.desc);
        });
      }
    } catch(e) {}

    // 3) Top Weighted 3D Devices (P2_DEV) & Registry (P2_REG)
    try {
      const devs = typeof P2_DEV !== 'undefined' ? P2_DEV : [];
      const dRanked = devs.map(d => ({ d, s: scoreText(d.join(' ')) })).filter(x => x.s > 0).sort((a,b) => b.s - a.s).slice(0, 10);
      if (dRanked.length) {
        out.push('=== MATCHED 3D DEVICES (P2_DEV) ===');
        dRanked.forEach(({d}) => {
          if (d[0]) matchedTags.push(d[0]);
          out.push(d[0] + ' [' + d[1] + '] | Feeder: ' + d[2] + ' | EL: +' + d[3] + 'm | Flow: ' + d[4] + ' | Area: ' + d[5] + ' | ' + d[6]);
        });
      }
      const reg = typeof P2_REG !== 'undefined' ? P2_REG : [];
      const rRanked = reg.map(r => ({ r, s: scoreText(r.join(' ')) })).filter(x => x.s > 0).sort((a,b) => b.s - a.s).slice(0, 8);
      if (rRanked.length) {
        out.push('=== MATCHED PLANT REGISTRY (P2_REG) ===');
        rRanked.forEach(({r}) => out.push('#' + r[0] + ' | ' + r[2] + ' | ' + r[1] + ' | Area: ' + r[3] + ' | EL: ' + r[4] + ' | Node: ' + r[5] + ' | Feeder: ' + r[6] + '/' + r[8]));
      }
    } catch(e) {}

    // 4) Top Weighted Spare Parts (PRO48_SKUS — 76 SKUs)
    try {
      const skus = typeof PRO48_SKUS !== 'undefined' ? PRO48_SKUS : [];
      const sRanked = skus.map(s => {
        const blob = [s.sku, s.grp, s.dom, s.name, s.pno, s.maker, s.loc, s.risk].join(' ');
        return { s, sc: scoreText(blob) };
      }).filter(x => x.sc > 0).sort((a,b) => b.sc - a.sc).slice(0, 12);
      if (sRanked.length) {
        out.push('=== MATCHED SPARE PARTS INVENTORY ===');
        sRanked.forEach(({s}) => out.push(s.sku + ' | ' + s.name + ' | PartNo: ' + s.pno + ' | Maker: ' + s.maker + ' | Stock: ' + s.spare + ' ' + s.unit + ' | Priority: ' + s.prio + ' | Loc: ' + s.loc + ' | Note: ' + s.risk));
      }
    } catch(e) {}

    // 5) Real Downtime Logs + Live Top-Downtime Analytics
    try {
      const logs = JSON.parse(localStorage.getItem('tfg_tw1_pro48_dt_v1') || '[]');
      if (logs.length) {
        const byEq = {};
        let totalMin = 0;
        logs.forEach(l => {
          const eq = l.equipment_id || l.tag || 'Unknown';
          const m = Number(l.downtime_min ?? l.mins) || 0;
          totalMin += m;
          if (!byEq[eq]) byEq[eq] = { count: 0, mins: 0 };
          byEq[eq].count++;
          byEq[eq].mins += m;
        });
        const topEq = Object.entries(byEq).sort((a,b) => b[1].mins - a[1].mins || b[1].count - a[1].count).slice(0, 8)
          .map(([eq, v]) => eq + ' (' + v.count + 'x, ' + v.mins + ' min)').join(' | ');
        out.push('=== DOWNTIME ANALYTICS (' + logs.length + ' real logs, total ' + totalMin + ' min) ===');
        out.push('Top Equipment: ' + topEq);

        const lRanked = logs.map(l => ({ l, sc: scoreText(JSON.stringify(l)) })).filter(x => x.sc > 0).sort((a,b) => b.sc - a.sc).slice(0, 12);
        const pick = lRanked.length ? lRanked.map(x => x.l) : logs.slice(-10);
        out.push('=== RELEVANT DOWNTIME RECORDS ===');
        pick.forEach(l => out.push((l.report_date||l.date||'') + ' | ' + (l.shift||'') + ' | ' + (l.equipment_id||l.tag||'') + ' | ' + (l.affected_line||l.area||'') + ' | ' + (l.downtime_min??l.mins??0) + 'm | ' + (l.incident_description||l.desc||'') + ' | Action: ' + (l.action_taken||'') + ' | Handover: ' + (l.handover_actions||'')));
      }
    } catch(e) {}

    return {
      contextText: out.join('\\n'),
      matchedTags: [...new Set([...exactCodes.filter(c => !/^MDB/.test(c)), ...matchedTags])].slice(0, 5)
    };
  }

  function extractTagsFromText(text, fallbackTags) {
    const found = (String(text||'').match(/\\b(?:T[12]-[A-Z]{2,4}-[A-Z]{2,4}-\\d{3}|(?:BS|HM|PM|SF|GD|GS|ID|IS|IW|OC|PB|PC|PD|PF|PS|GH|GF|BB|BC|SC|SP|RC)[0-9]{3,4}(?:\\.[0-9])?)\\b/gi) || []);
    return [...new Set([...found, ...(fallbackTags||[])])].slice(0, 5);
  }

  function tvcAiAppend(role, text, tags) {
    const box = document.getElementById('tvc-ai-msgs');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'tvc-msg ' + role;
    el.innerHTML = role === 'bot' ? renderMarkdown(text) : aiEsc(text);

    if (role === 'bot') {
      const chips = document.createElement('div');
      chips.className = 'tvc-ai-chips';
      const tr = I18N[aiLang];
      (tags || []).forEach(tag => {
        const bFly = document.createElement('button');
        bFly.type = 'button';
        bFly.className = 'tvc-ai-chip';
        bFly.textContent = tr.fly + tag;
        bFly.onclick = () => {
          if (typeof window.p48FlyTag === 'function') window.p48FlyTag(tag);
          if (window.innerWidth < 768) tvcAiToggle();
        };
        chips.appendChild(bFly);
      });
      if (tags && tags.length) {
        const bDt = document.createElement('button');
        bDt.type = 'button';
        bDt.className = 'tvc-ai-chip dt';
        bDt.textContent = tr.logDt + tags[0];
        bDt.onclick = () => {
          if (typeof window.p48OpenDowntimeFor === 'function') window.p48OpenDowntimeFor(tags[0], '');
          tvcAiToggle();
        };
        chips.appendChild(bDt);
      }
      if (text.length > 40) {
        const bCp = document.createElement('button');
        bCp.type = 'button';
        bCp.className = 'tvc-ai-chip cp';
        bCp.textContent = tr.copy;
        bCp.onclick = () => {
          navigator.clipboard?.writeText(text).catch(()=>{});
          if (typeof showToast === 'function') showToast(tr.copied);
        };
        chips.appendChild(bCp);
      }
      if (chips.children.length) el.appendChild(chips);
    }

    box.appendChild(el);
    box.scrollTop = box.scrollHeight;
  }

  function applyParsedDowntimeToForm(p) {
    if (typeof window.switchTab === 'function') window.switchTab('downtime');
    setTimeout(() => {
      const setVal = (id, v) => {
        const el = document.getElementById(id);
        if (!el || v === undefined || v === null || v === '') return;
        if (el.type === 'date') {
          const m = String(v).match(/^(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})$/);
          el.value = m ? (m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0')) : v;
        } else {
          el.value = v;
        }
      };
      setVal('dt-date', p.report_date);
      setVal('dt-shift', p.shift);
      setVal('dt-by', p.reported_by);
      setVal('dt-cat', p.record_type);
      setVal('dt-tag', p.equipment_id);
      setVal('dt-area', p.affected_line);
      setVal('dt-desc', p.incident_description);
      setVal('dt-det', p.time_detected);
      setVal('dt-stop', p.line_stopped);
      setVal('dt-start', p.downtime_start);
      setVal('dt-est', p.estimated_restart);
      setVal('dt-end', p.actual_restart);
      setVal('dt-status', p.status);
      setVal('dt-action', p.action_taken);
      setVal('dt-handover', p.handover_actions);
      setVal('dt-owner', p.follow_up_owner);
      if (typeof showToast === 'function') {
        showToast(aiLang === 'en' ? '✨ AI filled all 17 Downtime fields — review & tap Save!' : '✨ AI đã tự điền đủ 17 cột Downtime — kiểm tra rồi bấm Lưu!');
      }
    }, 150);
  }

  // Fast Direct Gemini 4 Interactions API call when user configured their own key in ⚙ Key
  async function callDirectGemini(apiKey, model, action, question, contextText, historyText) {
    const todayStr = new Date().toLocaleDateString('vi-VN');
    let sys = '';
    let prompt = '';
    if (action === 'ai_parse_downtime') {
      sys = 'Extract engineer maintenance note into EXACTLY ONE valid JSON object (no markdown fences) with keys: report_date (dd/MM/yyyy, default ' + todayStr + '), shift ("Shift 1 / Ca 1"|"Shift 2 / Ca 2"|"Shift 3 / Ca 3"), reported_by, record_type ("Machinery / Máy móc"|"Electrical / Hệ thống điện"|"Utilities / Hệ thống phụ trợ"|"RMU"|"PLC / Sensor"|"Planned PM / Bảo trì kế hoạch"|"No incident / Không có sự cố"), equipment_id, affected_line, incident_description, time_detected (HH:mm), line_stopped ("Yes / Có"|"No / Không"), downtime_start (HH:mm or "n/a"), estimated_restart, actual_restart, status ("Resolved / Đã chạy lại"|"Down / Đang dừng"|"Handover / Theo dõi"|"Running / Không dừng"), action_taken, handover_actions, follow_up_owner.';
      prompt = 'Plant Context:\\n' + contextText + '\\n\\nEngineer Note:\\n' + question;
    } else {
      sys = aiLang === 'en'
        ? 'You are the Chief Electrical Engineering AI Copilot for Thai Viet Corporation (TFG Vietnam TW1 & TW2). Reply in structured Industrial Engineering English using Markdown bullets & bold labels grounded in the provided real plant data. For equipment queries include: Panel/Feeder ID, OUTSIDE & INSIDE specs, Compatible Spares, Downtime History, and Safe LOTO/Troubleshooting steps.'
        : 'Bạn là Trợ lý Kỹ sư Trưởng Điện nhà máy Thai Viet Corporation (TFG Vietnam TW1 & TW2). Trả lời chi tiết, thực chiến bằng Tiếng Việt (gạch đầu dòng & chữ **in đậm**) dựa trên dữ liệu thật cung cấp. Khi tra mã thiết bị hãy nêu đủ: (1) Tủ MDB & Ngăn lộ, (2) OUTSIDE & INSIDE, (3) Phụ tùng kho Spare, (4) Lịch sử Downtime, (5) Gợi ý đo kiểm an toàn LOTO.';
      prompt = (historyText ? ('Previous turns:\\n' + historyText + '\\n\\n') : '') + 'Real Plant Data:\\n' + contextText + '\\n\\nEngineer Question:\\n' + question;
    }

    const res = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({ model, system_instruction: sys, input: prompt, store: false })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data?.error?.message || ('HTTP ' + res.status));
    const parts = [];
    if (Array.isArray(data.steps)) {
      data.steps.forEach(st => {
        if (st && st.type === 'model_output' && Array.isArray(st.content)) {
          st.content.forEach(c => { if (c && c.type === 'text' && c.text) parts.push(c.text); });
        }
      });
    }
    const text = parts.join('\\n').trim();
    if (action === 'ai_parse_downtime') {
      const cleaned = text.replace(/^\`\`\`(?:json)?\\s*/i, '').replace(/\\s*\`\`\`$/i, '').trim();
      return { ok: true, parsed: JSON.parse(cleaned), model };
    }
    return { ok: true, answer: text, model };
  }

  function offlineFallbackAnswer(ctx) {
    const tr = I18N[aiLang];
    return tr.offlineHead + ctx.contextText.slice(0, 1800) + tr.offlineTip;
  }

  window.tvcAiSend = async function() {
    if (aiBusy) return;
    const inp = document.getElementById('tvc-ai-input');
    const q = (inp?.value || '').trim();
    if (!q) return;
    inp.value = '';
    tvcAiAppend('user', q);

    const ctx = collectDeepPlantContext(q);
    const model = document.getElementById('tvc-ai-model')?.value || 'gemini-4-hydrogen';
    const action = aiMode === 'dt' ? 'ai_parse_downtime' : 'ai_ask';
    const cacheKey = aiLang + '|' + model + '|' + action + '|' + q.toLowerCase();

    if (action === 'ai_ask' && aiCache.has(cacheKey)) {
      const hit = aiCache.get(cacheKey);
      if (Date.now() - hit.ts < 600000) {
        tvcAiAppend('bot', hit.answer, hit.tags);
        return;
      }
    }

    const cfg = (typeof window.p130GSheets === 'object' && window.p130GSheets.getConfig)
      ? window.p130GSheets.getConfig()
      : JSON.parse(localStorage.getItem('tfg_tw1_pro130_gsheets_v1') || '{}');
    const directKey = localStorage.getItem(AI_KEY_STORAGE) || '';

    if (!navigator.onLine || (!cfg.url && !directKey)) {
      tvcAiAppend('bot', offlineFallbackAnswer(ctx), ctx.matchedTags);
      return;
    }

    const historyText = aiHistory.slice(-6).map(h => (h.role === 'user' ? 'Engineer: ' : 'AI: ') + h.text.slice(0, 350)).join('\\n');
    aiHistory.push({ role: 'user', text: q });

    aiBusy = true;
    const btn = document.getElementById('tvc-ai-send-btn');
    if (btn) btn.textContent = '...';

    try {
      let data;
      if (directKey) {
        data = await callDirectGemini(directKey, model, action, q, ctx.contextText, historyText);
      } else {
        const res = await fetch(cfg.url.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action,
            key: cfg.key || '',
            model,
            lang: aiLang,
            question: q,
            context: ctx.contextText,
            history: historyText
          })
        });
        data = await res.json();
      }

      if (!data.ok) {
        tvcAiAppend('bot', (data.needApiKey ? '' : ('⚠ ' + (data.error || 'AI Error') + '\\n\\n')) + offlineFallbackAnswer(ctx), ctx.matchedTags);
      } else if (action === 'ai_parse_downtime' && data.parsed) {
        applyParsedDowntimeToForm(data.parsed);
        const summary = aiLang === 'en'
          ? '✨ Filled all 17 Downtime columns:\\n• **Equipment:** ' + (data.parsed.equipment_id||'—') + '\\n• **Line:** ' + (data.parsed.affected_line||'—') + '\\n• **Date/Time:** ' + (data.parsed.report_date||'—') + ' | ' + (data.parsed.downtime_start||'') + ' → ' + (data.parsed.actual_restart||'') + '\\n• **Status:** ' + (data.parsed.status||'—')
          : '✨ Đã điền sẵn đủ 17 cột Downtime:\\n• **Thiết bị:** ' + (data.parsed.equipment_id||'—') + '\\n• **Dây chuyền:** ' + (data.parsed.affected_line||'—') + '\\n• **Ngày/Giờ:** ' + (data.parsed.report_date||'—') + ' | ' + (data.parsed.downtime_start||'') + ' → ' + (data.parsed.actual_restart||'') + '\\n• **Trạng thái:** ' + (data.parsed.status||'—');
        tvcAiAppend('bot', summary, extractTagsFromText(data.parsed.equipment_id, ctx.matchedTags));
      } else {
        const ans = data.answer || '...';
        const tags = extractTagsFromText(ans, ctx.matchedTags);
        aiHistory.push({ role: 'bot', text: ans });
        if (aiHistory.length > 12) aiHistory = aiHistory.slice(-12);
        aiCache.set(cacheKey, { answer: ans, tags, ts: Date.now() });
        tvcAiAppend('bot', ans, tags);
      }
    } catch (err) {
      tvcAiAppend('bot', '⚠ ' + (err.message || err) + '\\n\\n' + offlineFallbackAnswer(ctx), ctx.matchedTags);
    } finally {
      aiBusy = false;
      if (btn) btn.textContent = I18N[aiLang].send;
    }
  };

  // Initialize language on boot
  window.addEventListener('DOMContentLoaded', () => {
    syncAiUiLanguage();
    if (aiLang === 'en') setTimeout(() => applyDomTranslation('en'), 800);
  });
  setTimeout(syncAiUiLanguage, 300);
})();
</script>
`;

const bodyCloseIdx = html.lastIndexOf('</body>');
if (bodyCloseIdx < 0) throw new Error('Could not find </body> tag');
const patched = html.slice(0, bodyCloseIdx) + copilotBlock + '\n' + html.slice(bodyCloseIdx);

const scripts = [...patched.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
scripts.forEach((s, i) => {
  try { new vm.Script(s); } catch (e) {
    throw new Error(`JS syntax error in script #${i}: ${e.message}`);
  }
});

fs.writeFileSync(htmlPath, patched, 'utf8');
console.log(`Injected Smart AI Copilot v2 + Bilingual VI/EN Switcher cleanly (${scripts.length} script blocks syntax-verified).`);
