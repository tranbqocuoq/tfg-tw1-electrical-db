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
    gap: 5px;
    align-items: center;
    background: #0b1628;
  }
  .tvc-ai-foot input {
    flex: 1;
    min-width: 0;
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
    padding: 8px 12px;
    font-weight: 800;
    font-size: 12.5px;
    cursor: pointer;
    flex-shrink: 0;
  }
  .tvc-ai-foot button.ic-btn {
    background: #13243d;
    color: #7dd3fc;
    border: 1px solid rgba(56, 189, 248, 0.35);
    padding: 7px 9px;
    font-size: 14px;
  }
  .tvc-ai-foot button.ic-btn.rec {
    background: #dc2626;
    color: #fff;
    border-color: #f87171;
  }
  #tvc-ai-img-prev {
    display: none;
    align-items: center;
    gap: 8px;
    padding: 6px 10px;
    background: #0f2038;
    border-top: 1px solid rgba(56, 189, 248, 0.22);
    font-size: 11.5px;
    color: #bae6fd;
  }
  #tvc-ai-img-prev.on { display: flex; }
  #tvc-ai-img-prev img { width: 42px; height: 42px; object-fit: cover; border-radius: 6px; border: 1px solid #38bdf8; }
  #tvc-ai-img-prev button { margin-left: auto; background: rgba(239,68,68,0.2); color: #fca5a5; border: 1px solid #ef4444; border-radius: 6px; padding: 3px 8px; cursor: pointer; font-size: 11px; font-weight: 700; }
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
      <strong id="tvc-ai-title">🤖 Trợ lý AI Kỹ thuật Điện Thái Việt v3</strong>
      <small id="tvc-ai-sub">PRO 170 • RAG 9 nguồn • 31 Sổ tay • Vision 📷 &amp; Giọng nói 🎙️</small>
    </div>
    <div style="display:flex;gap:4px;">
      <button type="button" onclick="tvcAiOpenAnalytical()" title="Mở AI Phân tích 20 trục & Kho học thuộc" style="background:#0f3a60;color:#7dd3fc;border:1px solid rgba(56,189,248,0.45);border-radius:6px;padding:4px 7px;font-size:11px;font-weight:700;cursor:pointer;">📊 20 Trục</button>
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
  <div id="tvc-ai-img-prev">
    <img id="tvc-ai-img-thumb" src="" alt="Photo preview">
    <span id="tvc-ai-img-name">Ảnh chụp hiện trường</span>
    <button type="button" onclick="tvcAiClearPhoto()">✕ Bỏ ảnh</button>
  </div>

  <div class="tvc-ai-foot">
    <input id="tvc-ai-photo-in" type="file" accept="image/*" style="display:none" onchange="tvcAiHandlePhoto(this)">
    <button type="button" class="ic-btn" id="tvc-ai-cam-btn" onclick="document.getElementById('tvc-ai-photo-in').click()" title="Chụp / chọn ảnh tủ điện, biến tần, đèn LED PLC">📷</button>
    <button type="button" class="ic-btn" id="tvc-ai-mic-btn" onclick="tvcAiToggleVoice()" title="Nhập giọng nói / Voice Input">🎙️</button>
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
  let pendingPhoto = null; // { base64, mime, dataUrl, name }
  let activeSpeech = null;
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
      title: '🤖 Trợ lý AI Kỹ thuật Điện Thái Việt v3',
      sub: 'SUPPER 2.8.2 (PRO 219) • Phòng Điều Khiển 3D • 22 Hố Âm • Vision 📷',
      mAsk: '💬 Tra cứu sâu & Vision',
      mDt: '✨ Điền Downtime',
      send: 'Gửi',
      phAsk: 'Hỏi thiết bị (BS1034, GH2110), chụp ảnh lỗi VFD/PLC 📷 hoặc nói 🎙️...',
      phDt: 'VD: Ca 1 Quốc báo BS1034 khu trộn quá tải 08:15-08:40 đã thông liệu reset...',
      welcome: 'Xin chào! Tôi là **Trợ lý AI Kỹ thuật Điện Thái Việt (v3 • PRO 170)**.\\n• **RAG 9 nguồn dữ liệu thật:** Liên kết 6 MBA Antaco 16.060 kVA, TW1 (MDB1–3) + **TW2 PRO 170 (342 lộ / 5.126 kW / 507 Loop Check / GĐ 1–5)**, **31 Sổ tay TVC** (ABB ACS580, IND320, Mikro/ACB/PM2230, PLC iQ-R), Kho Spare 76 SKU & Lịch sử Downtime.\\n• **Vision 📷 & Giọng nói 🎙️:** Bấm **📷** chụp màn hình biến tần/đèn LED PLC để AI đọc lỗi ngay, hoặc **🎙️** đọc nhanh báo cáo sự cố.\\n• **Tự hiểu thiết bị 3D đang chọn** và tự động kết nối Gemini 4 Proxy bảo mật!',
      quicksAsk: [
        ['🏥 Sức khỏe nhà máy', 'Phân tích sức khỏe kỹ thuật nhà máy (6 MBA 16.060 kVA, cảnh báo TR-5, Top Downtime và vật tư ưu tiên Đợt 1)'],
        ['⚡ What-If TR-5', 'Phân tích kịch bản What-If nếu sự cố mất TR-5 / MSB-05 và phương án sa thải tải ưu tiên'],
        ['🧭 TW2 (2xxx) GĐ1–5', 'Tóm tắt đồng bộ Tháp 2 PRO 170 (342 lộ, 5.126,27 kW, TR.3/TR.4, 507 điểm Cold Loop Check và 22 van đáy bin RTU2-TW2)'],
        ['🔧 Mã lỗi ACS580', 'Tra bảng mã lỗi biến tần ABB ACS580 phổ biến (2310, 2330, 3210, 3381, FA81) và quy trình kiểm tra LOTO'],
        ['⚖️ Hiệu chuẩn IND320', 'Quy trình 4 bước kiểm tra Loadcell và hiệu chuẩn đầu cân Mettler Toledo IND320 về PCCB1'],
        ['📊 Top Downtime', 'Phân tích Top 5 thiết bị dừng nhiều nhất từ lịch sử Downtime thật và nguyên nhân gốc'],
        ['📋 Bàn giao ca AI', 'Tổng hợp ngắn gọn biên bản bàn giao ca trực điện từ các sự cố Downtime gần nhất và việc cần theo dõi']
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
      title: '🤖 Thai Viet Electrical AI Copilot v3',
      sub: 'SUPPER 2.8.2 (PRO 219) • 3D Control Room • 22 Underground Pits • Vision 📷',
      mAsk: '💬 Deep Lookup & Vision',
      mDt: '✨ Fill Downtime',
      send: 'Send',
      phAsk: 'Ask tags (BS1034, GH2110), attach VFD/PLC photo 📷 or speak 🎙️...',
      phDt: 'e.g. Shift 1 Quoc reported BS1034 mixer overload 08:15-08:40 cleared & reset...',
      welcome: 'Hello! I am **Thai Viet Electrical AI Copilot (v3 • PRO 170)**.\\n• **9-Source Plant RAG:** Cross-references 6 Antaco Transformers (16,060 kVA), TW1 + **TW2 PRO 170 (342 feeders / 5,126 kW / 507 Cold Loop Check / Phases 1–5)**, **31 TVC Handbooks** (ABB ACS580, IND320, Mikro/ACB/PM2230, PLC iQ-R), 76 Spare SKUs & live Downtime logs.\\n• **Vision 📷 & Voice 🎙️:** Tap **📷** to diagnose VFD faults / PLC LEDs from a field photo, or **🎙️** to dictate hands-free.\\n• Automatically understands your selected 3D equipment!',
      quicksAsk: [
        ['🏥 Plant Health', 'Analyze overall plant electrical health (6 transformers 16,060 kVA, TR-5 overload, Top Downtime & Batch 1 critical spares)'],
        ['⚡ What-If TR-5', 'Simulate What-If scenario for TR-5 / MSB-05 outage and emergency load shedding plan'],
        ['🧭 TW2 Phase 1-5', 'Summarize Tower 2 PRO 170 commissioning specs (342 feeders, 5,126.27 kW, TR.3/TR.4, 507 Cold Loop Check & 22 RTU2 valves)'],
        ['🔧 ACS580 Faults', 'Decode common ABB ACS580 fault codes (2310, 2330, 3210, 3381, FA81) and LOTO checks'],
        ['⚖️ IND320 Calib', '4-step Mettler Toledo IND320 scale & loadcell calibration SOP connected to PCCB1'],
        ['📊 Top Downtime', 'Analyze Top 5 highest-downtime equipment items and root causes from real logs'],
        ['📋 Shift Handover', 'Draft a concise electrical shift handover report from the latest Downtime records and open follow-ups']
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

  window.tvcAiOpenAnalytical = function() {
    tvcAiToggle();
    if (window.p143AI && typeof window.p143AI.open === 'function') {
      window.p143AI.open();
    } else if (typeof showToast === 'function') {
      showToast(aiLang === 'en' ? 'Analytical 20-Axis AI is available for authorized accounts.' : 'AI Phân tích 20 trục chỉ mở cho tài khoản được cấp quyền.');
    }
  };

  window.tvcAiClearPhoto = function() {
    pendingPhoto = null;
    const prev = document.getElementById('tvc-ai-img-prev');
    if (prev) prev.classList.remove('on');
    const fi = document.getElementById('tvc-ai-photo-in');
    if (fi) fi.value = '';
  };

  window.tvcAiHandlePhoto = function(inputEl) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev) {
      const img = new Image();
      img.onload = function() {
        const MAX = 1024;
        let w = img.width, h = img.height;
        if (w > MAX || h > MAX) {
          if (w >= h) { h = Math.round(h * MAX / w); w = MAX; }
          else { w = Math.round(w * MAX / h); h = MAX; }
        }
        const cv = document.createElement('canvas');
        cv.width = w; cv.height = h;
        cv.getContext('2d').drawImage(img, 0, 0, w, h);
        const dataUrl = cv.toDataURL('image/jpeg', 0.82);
        const b64 = dataUrl.split(',')[1] || '';
        pendingPhoto = { base64: b64, mime: 'image/jpeg', dataUrl, name: file.name || 'field_photo.jpg' };
        const th = document.getElementById('tvc-ai-img-thumb');
        const nm = document.getElementById('tvc-ai-img-name');
        const prev = document.getElementById('tvc-ai-img-prev');
        if (th) th.src = dataUrl;
        if (nm) nm.textContent = '📷 ' + pendingPhoto.name + ' (' + Math.round(b64.length * 0.75 / 1024) + ' KB)';
        if (prev) prev.classList.add('on');
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  };

  window.tvcAiToggleVoice = function() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const btn = document.getElementById('tvc-ai-mic-btn');
    if (!SR) {
      if (typeof showToast === 'function') showToast(aiLang === 'en' ? 'Voice input not supported on this WebView.' : 'Trình duyệt/WebView này chưa hỗ trợ thu âm trực tiếp.');
      return;
    }
    if (activeSpeech) {
      try { activeSpeech.stop(); } catch(e) {}
      activeSpeech = null;
      if (btn) btn.classList.remove('rec');
      return;
    }
    const rec = new SR();
    rec.lang = aiLang === 'en' ? 'en-US' : 'vi-VN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    activeSpeech = rec;
    if (btn) btn.classList.add('rec');
    rec.onresult = function(ev) {
      const text = ev.results && ev.results[0] && ev.results[0][0] ? ev.results[0][0].transcript : '';
      const inp = document.getElementById('tvc-ai-input');
      if (inp && text) {
        inp.value = (inp.value ? (inp.value + ' ') : '') + text;
        inp.focus();
      }
    };
    rec.onend = rec.onerror = function() {
      activeSpeech = null;
      if (btn) btn.classList.remove('rec');
    };
    try { rec.start(); } catch(e) { activeSpeech = null; if (btn) btn.classList.remove('rec'); }
  };

  window.tvcAiQuick = function(text) {
    const inp = document.getElementById('tvc-ai-input');
    if (inp) inp.value = text;
    tvcAiSend();
  };

  // Weighted Deep 9-Source Plant RAG Engine (PRO 170 + 31 Handbooks + TFG_MASTER_MAP + TW2 + 3D Selected)
  function collectDeepPlantContext(query) {
    const recentTags = aiHistory.slice(-2).map(h => h.text).join(' ');
    const selTag = (typeof window.selectedDevice !== 'undefined' && window.selectedDevice && window.selectedDevice.tag) ? String(window.selectedDevice.tag) : '';
    const combinedQuery = query + ' ' + recentTags + ' ' + selTag;
    const qLower = query.toLowerCase();
    const exactCodes = (combinedQuery.match(/\\b(?:T[12]-[A-Z]{2,4}-[A-Z]{2,4}-\\d{3}|MSB-0[1-6]|MDB[1-3](?:-TW2)?|TR[.-][1-6]|PCCB[12]|RTU[1-3](?:-TW2)?|SCALE[0-9]{1,2}|SV-[A-Z]{2}\\d{4}|(?:BS|HM|PM|SF|GD|GS|ID|IS|IW|IC|IB|IT|OC|PB|PC|PD|PF|PS|PV|GH|GF|BB|BC|BM|SC|SP|RC|LP|FATS)[0-9]{2,4}[A-Z]?(?:\\.[0-9])?)\\b/gi) || []).map(x => x.toUpperCase());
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

    // 0) Currently Selected 3D Equipment Context
    try {
      if (typeof window.selectedDevice !== 'undefined' && window.selectedDevice && window.selectedDevice.tag) {
        const sd = window.selectedDevice;
        matchedTags.push(sd.tag);
        out.push('=== CURRENTLY SELECTED 3D EQUIPMENT ===');
        out.push('Tag: ' + sd.tag + ' | Name: ' + (sd.name||'') + ' | Area: ' + (sd.area||'') + ' | Cabinet: ' + (sd.cabinet||'') + ' | PLC: ' + (sd.plcAddress||'') + ' | Model: ' + (sd.model||''));
      }
    } catch(e) {}

    // 1) Plant-Wide Live Executive Summary + TFG_MASTER_MAP (16,060 kVA) + PRO 170 TW2 Commissioning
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
      out.push('=== PLANT SUMMARY (TFG VIETNAM TW1 & TW2 — PRO 170) ===');
      out.push('TW1 Panels: ' + mdbStr + ' | P2_REG: ' + (typeof P2_REG !== 'undefined' ? P2_REG.length : 0) + ' | Spare SKUs: ' + (typeof PRO48_SKUS !== 'undefined' ? PRO48_SKUS.length : 0));
      out.push('SUPPER 2.8.2 (PRO 218 & PRO 219 + SUPPER 2.8.0) Highlights: (1) PRO 219 Central Control & Operation Room 3D at EL.+10.000m bridging TW1 (Z=20..26m) & TW2 (Z=26..32m) — raised ESD floor, 3x 42U Server Racks (.1 DB, .243/.246 Core Switch, 3kVA UPS), 2x Console Desks (5 PC stations / 11x 27" live SMARTFEEDMILL.NET SCADA screens), 2x overhead Video Walls (FM1/FM2), Shift Supervisor desk & 5 animated 3D TVC operators (OP-TW1-01..03, OP-TW2-01..02); (2) PRO 218 Real 3D Underground Pits & Concrete Trenches Engine (22 real pits EL.-0.40m to -3.80m: 4x MBA oil pits, 4x LIFT pits, 2x Intake bag-dump pits TW1/TW2, 4x Silo CN10/CN9 pits, 4x Silo CN5/CN4 tunnels, BK1-BK5 trench + PIT-SB168 -3.80m, 2x Boiler CN7 pits + ground X-Ray mode); (3) SUPPER 2.8.0 As-Built Pellet Crumbler XCS40-180 exclusively on Line 4 (PC1423/FB-PW1423/PR1423.A-C) & Line 5 (PC1523/FB-PW1523/PR1523.A-C) matching SCADA MODBUS PL4/PL5 (Lines 1-3 direct).');
      out.push('SUPPER 2.7.9 (incl. 2.7.7 & 2.7.8) Highlights: LayoutTRMSB power sync: TR.2/MSB-02 (3,000 kVA, 5000A ACB, 5000/5A CT) & TR.4/MSB-04 (3,000 kVA, 5000A ACB, 4000/5A CT), Boiler CN7 main DN150 steam pipe & T-branch sealed 0.00m into T2-STEAM-HDR, 90-deg L-elbow piping & optimized BS1023.. screw coordinates.');
      out.push('SUPPER 2.7.6 (incl. 2.7.5) Highlights: Elevated FATD11/12 (3,000L Fat Day Tanks) & LP1103/1104 dosing pumps in TW1 up to EL.+10.000m (Y=10.40m) with Oil Bund Tray (4.60x3.40xH0.18m) & 4x H200x200x5.0m steel support columns from EL.+5.0m + 100% 90° L-elbow 3D piping routes for LP1115 oil dosing, LP1116 water dosing (SCALE11 -> Surged Tank -> BM1106) and SUS304 conveyor BC1617 -> BM1106 mixer top inlet + updated SW168.1/FATD11/12/LP1101-1104 coordinates.');
      out.push('SUPPER 2.7.4 Highlights: Fixed always-accessible ☰ Menu button (#p214-top-menu-btn, 44x40px, auto-compacts to ☰ icon on <390px screens when Back is active) on Mobile Topbar opening the 4-group Action Sheet in 1 tap + 3-layer Admin/User Login Sync (PRO 162 <-> PRO 183 <-> PRO 214 <-> TVC Server RBAC v14) eliminating startup race conditions + Android WebView polish (dim-reset pill shifted to top:52px below 40Hz/ECO badge).');
      out.push('SUPPER 2.7.3 (PRO 217) Highlights: IEC 60447 / ISA-101 Mobile Industrial HMI Ergonomics & Zero-Collision (44px+ touch targets, tactile haptic vibration 10ms/22ms on primary & E-STOP/ACB controls, zero 300ms tap delay, automatic Focus Bar vs Zone Spotlight collision guard, orientation layout resync) + Smart Silo Multi-Level Walkable Floors & Catwalks (5 new zones: Elevator Tower 1,500T up to +35.4m, Tower 300T up to +25.0m, 10x CN5 Corn Silos catwalk +31.25m, 12x CN4 RM Silos catwalk +20.85m, Silo Bridge +15.2m) + 13 Verified Inspection Waypoints.');
      out.push('SUPPER 2.7 (PRO 216) Highlights: Operator Inspection Suite — Live Proximity Equipment Radar Card (auto-detects closest machine within 10 m ahead with 1-tap Open Profile & 1-tap Log 17-col Downtime), 10 Verified Factory Inspection Waypoints across TW1/TW2/Boiler/Pre-Mix, Cruise Auto-Walk & 3-Speed Mode (Slow 1.5 / Walk 2.6 / Run 6.2 m/s), Live 8-Direction Compass readout, Field Inspection PNG Snapshot stamped with timestamp/coordinates/compass/tag, and compact 2-tier collapsible Mobile Viewer HUD.');
      out.push('SUPPER 2.6 (PRO 213/214/215) Highlights: PRO 213 Angular Hard-Surface Sculpted PBR Thai Viet Engineer Avatar (superellipse torso/shoulders, back yoke pleats, local shoulder rim light) + PRO 214 Unified Mobile UX (clean 3-slot topbar, ergonomic 4-button bottom bar, 4-group swipeable Action Sheet with search & isolated E-STOP/ACB safety zone, hardware/swipe Back Stack, Anti-Dim 3D recovery pill) + PRO 215 Default GTA Over-the-Shoulder Cam (gta/third/first) & 100% Offline GLTF 2.0 (.GLB) SkinnedMesh Avatar Engine with AnimationMixer (idle/walk/run) & IndexedDB persistence.');
      out.push('SUPPER 2.3 (PRO 212) Highlights: Upgraded 3D Operator Avatar to photorealistic Thai Viet Corporation M&E Engineer PPE — 3 offline Base64 WebP logos (white V-Gard helmet, left-chest navy shirt, high-contrast back badge), long-sleeve navy twill workwear with seamless 360° silver reflective band (<1 mm alignment), 512x512 face with 3D nose/ears, knit gloves + chrome wrench, CH-04 radio, tool pouch, cargo pants & steel-toe boots; 6 WebGL1/Three.js r128 mobile GPU fixes (POT 512x512 canvas logo textures, removed invalid SRGBColorSpace, curved helmet badge fit); preserves full PRO 210 GTA 3D Viewer/1.62m Eye View, collision, floor snapping & mobile Virtual Joystick.');
      out.push('SUPPER 2.1 (PRO 210) Highlights: Operator GTA 3D Mode (key G / mobile pill "Đi bộ GTA (G)") — 3rd-person 1.75m engineer avatar (hard hat + headlamp L, reflective vest, anti-clipping camera) + 1st-person 1.65m eye view (V), default collision ON against machineAABBs + No-Clip toggle (N) + OP_FLOOR_ZONES floor snapping across TW1/TW2/Boiler/Pre-Mix/Yard (Q/E floor step, Space jump), Mobile/Tablet Multi-Touch Virtual Joystick + 360° touch look + floating pad, Search-to-Teleport facing selected machine, accessible to Admin/User/Guest.');
      out.push('SUPPER 2.0 (PRO 209) Highlights: Fixed 103/110 floating/misaligned 3D equipment points across WP1-WP6 (TW2 CN3.2 36 pts, CN7 Liquid 13 pts, TW1 CN3.1 38 pts, CN1.1 Pre-Mix & Silos 16 pts, concrete plinths EL.+1.10m for outdoor M&E panels), Unified 17-Zone 3D Spotlight + 9-Zone / 45-Route 3D Material Flow, Boiler CN7 Direct 3D, Antaco Power Flow Simulator (PRO 182), Blackscreen Mobile Fix (PRO 181), WebP 26 drawings (~8 MB fast mobile load).');
      out.push('TW2 PRO 179 Finalized (1:1 TW1 ↔ TW2): 2,291 total devices, 1,223 I/O, 1,925 wires, 5 ACBs (MDB1-3 + MDB2/3-TW2), 10 Pellet lines (FM1+FM2 L1-L5), 342 TW2 feeders (5,126.27 kW), 178 slide valves + 43 new 3D field units (T2-BD2945, T2-LP2101..2116, T2-PD2101..2504, T2-LIFT2A/2B, T2-OS2157/OC2256/OB2156, 2x bulk trucks), 0 legacy 1xxx codes.');
      out.push('OT Network Plan (PRO 178 — 10.11.10.0/24, 110 nodes, 0 conflicts): PCCB1 10.11.10.11, PLC-SILO 10.11.10.12, PCCB2 10.11.10.21, 7 Managed Switches 10.11.10.241-.247 (replaces legacy 192.168.10.x).');
      if (window.TFG_MASTER_MAP && window.TFG_MASTER_MAP.totals) {
        const mm = window.TFG_MASTER_MAP;
        out.push('Master Power Map (Antaco SGL): 6x MBA total 16,060 kVA + 7,410 kVAr capacitors + 110 kVA GEN ATS 250A | Total load 14,831.4 kW | Hotspot: TR-5 / MSB-05 (2,000 kVA, 109.6% @ PF 0.85 / 98.1% @ PF 0.95) | Boiler Apolytech 20T/h CN7.');
      }
    } catch(e) {}

    // 1B) PRO 165-179 TW2 Valves, Phase 1 Resolutions, Rev19 ITEM Codes & OT Network 10.11.10.0/24
    try {
      if (Array.isArray(window.PRO176_REV19_ITEMS) && window.PRO176_REV19_ITEMS.length && /item|rev19|flowchart|\d+\.\d+/i.test(qLower)) {
        const iRanked = window.PRO176_REV19_ITEMS.map(x => ({ x, s: scoreText(JSON.stringify(x)) })).filter(x => x.s > 0).sort((a,b) => b.s - a.s).slice(0, 8);
        if (iRanked.length) {
          out.push('=== MATCHED FLOWCHART REV19 ITEM CODES (PRO 176) ===');
          iRanked.forEach(({x}) => out.push(JSON.stringify(x)));
        }
      }
      if (Array.isArray(window.PRO178_IP_PLAN) && window.PRO178_IP_PLAN.length && /ip|10\.11\.10|network|mang|mạng|switch|vlan|pccb|rtu|oppc|plc/i.test(qLower)) {
        const nRanked = window.PRO178_IP_PLAN.map(x => ({ x, s: scoreText(JSON.stringify(x)) })).filter(x => x.s > 0).sort((a,b) => b.s - a.s).slice(0, 10);
        if (nRanked.length) {
          out.push('=== MATCHED OT NETWORK IP PLAN 10.11.10.0/24 (PRO 178) ===');
          nRanked.forEach(({x}) => out.push(JSON.stringify(x)));
        }
      }
      if (Array.isArray(window.PRO165_RTU2_VALVES) && window.PRO165_RTU2_VALVES.length) {
        const vRanked = window.PRO165_RTU2_VALVES.map(v => ({ v, s: scoreText(JSON.stringify(v)) })).filter(x => x.s > 0).sort((a,b) => b.s - a.s).slice(0, 8);
        if (vRanked.length) {
          out.push('=== MATCHED TW2 RTU2-TW2 VALVES (PRO 165) ===');
          vRanked.forEach(({v}) => out.push(JSON.stringify(v)));
        }
      }
      if (Array.isArray(window.PRO166_RESOLUTIONS) && /tw2|thap 2|tháp 2|gd1|gđ1|chot|chốt|350|pm2|gh2|trung|trùng|phase/i.test(qLower)) {
        out.push('=== TW2 PHASE 1 DESIGN FREEZE (12 DISCREPANCY RESOLUTIONS — PRO 166) ===');
        window.PRO166_RESOLUTIONS.slice(0, 12).forEach(r => out.push(JSON.stringify(r)));
      }
    } catch(e) {}

    // 1C) All 31 TVC Engineering Handbooks + Admin Self-Taught Memory (PRO 156-163)
    try {
      const pbs = (window.p156Advisor && Array.isArray(window.p156Advisor.playbooks)) ? window.p156Advisor.playbooks : [];
      const mems = (window.p156Advisor && typeof window.p156Advisor.listMemory === 'function') ? window.p156Advisor.listMemory() : [];
      const allDocs = pbs.concat(mems);
      const pbRanked = allDocs.map(d => ({ d, s: scoreText([d.id, d.cat, d.title, d.kw, d.body].join(' ')) })).filter(x => x.s > 0).sort((a,b) => b.s - a.s).slice(0, 4);
      if (pbRanked.length) {
        out.push('=== MATCHED TVC TECHNICAL HANDBOOKS (31 PLAYBOOKS & LEARNED MEMORY) ===');
        pbRanked.forEach(({d}) => out.push('[' + (d.id || d.cat || 'KB') + '] ' + (d.title || '') + ':\\n' + String(d.body || '').slice(0, 1100)));
      }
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
    const found = (String(text||'').match(/\\b(?:T[12]-[A-Z]{2,4}-[A-Z]{2,4}-\\d{3}|SV-[A-Z]{2}\\d{4}|(?:BS|HM|PM|SF|GD|GS|ID|IS|IW|IC|IB|IT|OC|PB|PC|PD|PF|PS|PV|GH|GF|BB|BC|BM|SC|SP|RC|LP|FATS)[0-9]{2,4}[A-Z]?(?:\\.[0-9])?)\\b/gi) || []);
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

  // Fast Direct Gemini 4 Interactions API call (with Vision multimodal support) when user configured their own key in ⚙ Key
  async function callDirectGemini(apiKey, model, action, question, contextText, historyText, photoObj) {
    const todayStr = new Date().toLocaleDateString('vi-VN');
    let sys = '';
    let prompt = '';
    if (action === 'ai_parse_downtime') {
      sys = 'Extract engineer maintenance note into EXACTLY ONE valid JSON object (no markdown fences) with keys: report_date (dd/MM/yyyy, default ' + todayStr + '), shift ("Shift 1 / Ca 1"|"Shift 2 / Ca 2"|"Shift 3 / Ca 3"), reported_by, record_type ("Machinery / Máy móc"|"Electrical / Hệ thống điện"|"Utilities / Hệ thống phụ trợ"|"RMU"|"PLC / Sensor"|"Planned PM / Bảo trì kế hoạch"|"No incident / Không có sự cố"), equipment_id, affected_line, incident_description, time_detected (HH:mm), line_stopped ("Yes / Có"|"No / Không"), downtime_start (HH:mm or "n/a"), estimated_restart, actual_restart, status ("Resolved / Đã chạy lại"|"Down / Đang dừng"|"Handover / Theo dõi"|"Running / Không dừng"), action_taken, handover_actions, follow_up_owner.';
      prompt = 'Plant Context:\\n' + contextText + '\\n\\nEngineer Note:\\n' + question;
    } else {
      sys = aiLang === 'en'
        ? 'You are the Chief Electrical Engineering AI Copilot for Thai Viet Corporation (TFG Vietnam TW1 & TW2, PRO 170). Reply in structured Industrial Engineering English using Markdown bullets & bold labels grounded in the provided real plant data (6 MBA 16,060 kVA, TW1/TW2 342 feeders, 31 TVC Handbooks, Spares, Downtime). If an image is attached, read visible fault codes/LEDs/labels and give safe LOTO troubleshooting steps.'
        : 'Bạn là Trợ lý Kỹ sư Trưởng Điện nhà máy Thai Viet Corporation (TFG Vietnam TW1 & TW2 • PRO 170). Trả lời chi tiết, thực chiến bằng Tiếng Việt (gạch đầu dòng & chữ **in đậm**) dựa trên dữ liệu thật cung cấp (6 MBA 16.060 kVA, TW1/TW2 342 lộ, 31 Sổ tay TVC, Kho Spare, Downtime). Nếu có ảnh chụp hiện trường, hãy đọc chính xác mã lỗi/đèn LED và hướng dẫn xử lý an toàn LOTO.';
      prompt = (historyText ? ('Previous turns:\\n' + historyText + '\\n\\n') : '') + 'Real Plant Data:\\n' + contextText + '\\n\\nEngineer Question:\\n' + (question || (aiLang === 'en' ? 'Diagnose this electrical field photo and provide LOTO checks.' : 'Phân tích ảnh chụp hiện trường này, đọc mã lỗi/đèn LED và hướng dẫn đo kiểm LOTO.'));
    }

    const inputVal = (photoObj && photoObj.base64)
      ? [
          { type: 'text', text: prompt },
          { type: 'image', data: photoObj.base64, mime_type: photoObj.mime || 'image/jpeg' }
        ]
      : prompt;

    const res = await fetch('https://generativelanguage.googleapis.com/v1/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({ model, system_instruction: sys, input: inputVal, store: false })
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

  function stripHtmlToPlain(h) {
    const d = document.createElement('div');
    d.innerHTML = String(h || '').replace(/<br\\s*\\/?>/gi, '\\n').replace(/<\\/(div|p|li|tr|h[1-6])>/gi, '\\n');
    return (d.textContent || d.innerText || '').replace(/\\n{3,}/g, '\\n\\n').trim();
  }

  function offlineFallbackAnswer(ctx, query) {
    const tr = I18N[aiLang];
    try {
      const engine = (typeof window.p157BuildSmartReply === 'function')
        ? window.p157BuildSmartReply
        : ((typeof window.p156BuildAdvisoryReply === 'function') ? window.p156BuildAdvisoryReply : null);
      if (engine && query) {
        const r = engine(query);
        if (r && r.html) {
          const txt = stripHtmlToPlain(r.html);
          if (txt.length > 60) {
            return '⚡ **AI Phân Tích Cục Bộ 20 Trục & 31 Sổ Tay TVC (Offline 0ms)**\\n' + txt.slice(0, 2400);
          }
        }
      }
    } catch(e) {}
    return tr.offlineHead + ctx.contextText.slice(0, 1800) + tr.offlineTip;
  }

  window.tvcAiSend = async function() {
    if (aiBusy) return;
    const inp = document.getElementById('tvc-ai-input');
    const q = (inp?.value || '').trim();
    const photoSnap = pendingPhoto ? Object.assign({}, pendingPhoto) : null;
    if (!q && !photoSnap) return;
    inp.value = '';
    if (photoSnap) tvcAiClearPhoto();
    tvcAiAppend('user', (photoSnap ? ('📷 [' + photoSnap.name + '] ') : '') + (q || (aiLang === 'en' ? 'Analyze attached electrical photo' : 'Phân tích ảnh chụp hiện trường')));

    const ctx = collectDeepPlantContext(q || 'photo electrical panel vfd plc');
    const model = document.getElementById('tvc-ai-model')?.value || 'gemini-4-hydrogen';
    const action = (aiMode === 'dt' && !photoSnap) ? 'ai_parse_downtime' : 'ai_ask';
    const cacheKey = aiLang + '|' + model + '|' + action + '|' + q.toLowerCase();

    if (action === 'ai_ask' && !photoSnap && aiCache.has(cacheKey)) {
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
      tvcAiAppend('bot', offlineFallbackAnswer(ctx, q), ctx.matchedTags);
      return;
    }

    const historyText = aiHistory.slice(-6).map(h => (h.role === 'user' ? 'Engineer: ' : 'AI: ') + h.text.slice(0, 350)).join('\\n');
    aiHistory.push({ role: 'user', text: q || '[Vision Photo]' });

    aiBusy = true;
    const btn = document.getElementById('tvc-ai-send-btn');
    if (btn) btn.textContent = '...';

    try {
      let data;
      if (directKey) {
        data = await callDirectGemini(directKey, model, action, q, ctx.contextText, historyText, photoSnap);
      } else {
        const res = await fetch(cfg.url.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action,
            key: cfg.key || '',
            token: (window.tvcRbac && window.tvcRbac.getToken ? window.tvcRbac.getToken() : ''),
            model,
            lang: aiLang,
            question: q,
            context: ctx.contextText,
            history: historyText,
            imageBase64: photoSnap ? photoSnap.base64 : '',
            imageMime: photoSnap ? photoSnap.mime : ''
          })
        });
        data = await res.json();
      }

      if (!data.ok) {
        tvcAiAppend('bot', (data.needApiKey ? '' : ('⚠ ' + (data.error || 'AI Error') + '\\n\\n')) + offlineFallbackAnswer(ctx, q), ctx.matchedTags);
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
        if (!photoSnap) aiCache.set(cacheKey, { answer: ans, tags, ts: Date.now() });
        tvcAiAppend('bot', ans, tags);
      }
    } catch (err) {
      tvcAiAppend('bot', '⚠ ' + (err.message || err) + '\\n\\n' + offlineFallbackAnswer(ctx, q), ctx.matchedTags);
    } finally {
      aiBusy = false;
      if (btn) btn.textContent = I18N[aiLang].send;
    }
  };

  // Bridge Built-in PRO 159-163 Analytical AI (#p143-ai-drawer) to Secure Apps Script v13 Gemini Proxy when no personal API key is set!
  function bridgeBuiltInAnalyticalAI() {
    if (typeof window.p157CallOnlineLLM !== 'function' || window.p157CallOnlineLLM.__tvcProxyBridge) return;
    const origCall = window.p157CallOnlineLLM;
    const wrapped = async function(cfgArg, query, localRes, historyArr) {
      const hasOwnKey = cfgArg && cfgArg.apiKey && String(cfgArg.apiKey).trim().length > 6;
      const directKey = localStorage.getItem(AI_KEY_STORAGE) || '';
      if (hasOwnKey) return origCall.apply(this, arguments);
      const sheetsCfg = (typeof window.p130GSheets === 'object' && window.p130GSheets.getConfig)
        ? window.p130GSheets.getConfig()
        : JSON.parse(localStorage.getItem('tfg_tw1_pro130_gsheets_v1') || '{}');
      if (!sheetsCfg.url && !directKey) return origCall.apply(this, arguments);
      const ctx = collectDeepPlantContext(query || '');
      const imgObj = window.__p163PendingImg || null;
      const photo = (imgObj && imgObj.base64) ? { base64: imgObj.base64, mime: imgObj.mime || 'image/jpeg' } : null;
      const histText = (historyArr || []).slice(-6).map(h => (h.role === 'user' ? 'Engineer: ' : 'AI: ') + String(h.text || '').slice(0, 300)).join('\\n');
      if (directKey) {
        const r = await callDirectGemini(directKey, 'gemini-4-hydrogen', 'ai_ask', query, ctx.contextText, histText, photo);
        return { text: r.answer || '', model: r.model || 'gemini-4-hydrogen (Direct)' };
      }
      const resp = await fetch(sheetsCfg.url.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'ai_ask',
          key: sheetsCfg.key || '',
          token: (window.tvcRbac && window.tvcRbac.getToken ? window.tvcRbac.getToken() : ''),
          model: 'gemini-4-hydrogen',
          lang: aiLang,
          question: query,
          context: ctx.contextText,
          history: histText,
          imageBase64: photo ? photo.base64 : '',
          imageMime: photo ? photo.mime : ''
        })
      });
      const d = await resp.json();
      if (d && d.ok && d.answer) {
        return { text: d.answer, model: (d.model || 'gemini-4-hydrogen') + ' (TVC Proxy)' };
      }
      return origCall.apply(this, arguments);
    };
    wrapped.__tvcProxyBridge = true;
    window.p157CallOnlineLLM = wrapped;
  }

  // Initialize language & zero-key AI proxy bridge on boot
  window.addEventListener('DOMContentLoaded', () => {
    syncAiUiLanguage();
    bridgeBuiltInAnalyticalAI();
    if (aiLang === 'en') setTimeout(() => applyDomTranslation('en'), 800);
  });
  setTimeout(() => { syncAiUiLanguage(); bridgeBuiltInAnalyticalAI(); }, 400);
  setTimeout(bridgeBuiltInAnalyticalAI, 1500);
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
