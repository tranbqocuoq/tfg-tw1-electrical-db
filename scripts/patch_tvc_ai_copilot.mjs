/**
 * Injects the Thai Viet Electrical AI Copilot (Gemini 4 Hydrogen via secure Apps Script Proxy
 * + optional direct API key + Offline Smart Plant Lookup + 3D Camera Fly-To + 1-Sentence Downtime Auto-Fill)
 * into any PRO 142+ HTML file and validates all <script> blocks with Node's vm.Script.
 */
import fs from 'node:fs';
import vm from 'node:vm';

const htmlPath = process.argv[2];
if (!htmlPath || !fs.existsSync(htmlPath)) {
  console.error('Usage: node patch_tvc_ai_copilot.mjs <path/to/pro.html>');
  process.exit(1);
}

let html = fs.readFileSync(htmlPath, 'utf8');
if (html.includes('id="tvc-ai-fab"')) {
  console.log('AI Copilot already injected.');
  process.exit(0);
}

const copilotBlock = `
<!-- ===== THAI VIET ELECTRICAL AI COPILOT (GEMINI 4 HYDROGEN + OFFLINE RAG + DOWNTIME AUTO-FILL) ===== -->
<style>
  #tvc-ai-fab {
    position: fixed;
    right: 16px;
    bottom: 18px;
    z-index: 99990;
    background: linear-gradient(135deg, #0b5cab 0%, #00b4d8 100%);
    color: #fff;
    border: 1.5px solid rgba(255,255,255,0.35);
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
  #tvc-ai-fab:active { transform: scale(0.96); }
  #tvc-ai-drawer {
    position: fixed;
    right: 12px;
    bottom: 68px;
    width: min(420px, calc(100vw - 24px));
    height: min(560px, calc(100vh - 92px));
    z-index: 99991;
    background: rgba(9, 20, 36, 0.97);
    border: 1px solid rgba(56, 189, 248, 0.45);
    border-radius: 14px;
    box-shadow: 0 14px 40px rgba(0, 0, 0, 0.65);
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
    gap: 8px;
  }
  .tvc-ai-head strong { font-size: 13px; color: #fff; }
  .tvc-ai-head small { display: block; font-size: 10.5px; color: #7dd3fc; }
  .tvc-ai-modes {
    display: flex;
    gap: 6px;
    padding: 8px 10px;
    background: rgba(15, 29, 50, 0.9);
    border-bottom: 1px solid rgba(56, 189, 248, 0.18);
  }
  .tvc-ai-mbtn {
    flex: 1;
    border: 1px solid rgba(56, 189, 248, 0.25);
    background: rgba(11, 22, 38, 0.8);
    color: #93a7c4;
    border-radius: 8px;
    padding: 6px 8px;
    font-size: 11.5px;
    font-weight: 700;
    cursor: pointer;
  }
  .tvc-ai-mbtn.active {
    background: #38bdf8;
    color: #061222;
    border-color: #38bdf8;
  }
  .tvc-ai-msgs {
    flex: 1;
    overflow-y: auto;
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
    font-size: 12.5px;
    line-height: 1.48;
  }
  .tvc-msg {
    padding: 9px 11px;
    border-radius: 10px;
    max-width: 94%;
    white-space: pre-wrap;
    word-break: break-word;
  }
  .tvc-msg.user {
    align-self: flex-end;
    background: #0b5cab;
    color: #ffffff;
  }
  .tvc-msg.bot {
    align-self: flex-start;
    background: #13243d;
    border: 1px solid rgba(56, 189, 248, 0.22);
    color: #e6f0fa;
  }
  .tvc-ai-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    margin-top: 6px;
  }
  .tvc-ai-chip {
    background: rgba(56, 189, 248, 0.16);
    border: 1px solid rgba(56, 189, 248, 0.45);
    color: #7dd3fc;
    border-radius: 999px;
    padding: 3px 9px;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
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

<button id="tvc-ai-fab" type="button" onclick="tvcAiToggle()">🤖 AI Điện</button>

<div id="tvc-ai-drawer" aria-label="Trợ lý AI Kỹ thuật Điện Thái Việt">
  <div class="tvc-ai-head">
    <div>
      <strong>🤖 Trợ lý AI Kỹ thuật Điện Thái Việt</strong>
      <small id="tvc-ai-sub">Gemini 4 Hydrogen • Dữ liệu thật TW1/TW2 + Offline RAG</small>
    </div>
    <div style="display:flex;gap:4px;">
      <button type="button" onclick="tvcAiToggleCfg()" style="background:#193152;color:#fff;border:1px solid #38bdf8;border-radius:6px;padding:4px 8px;font-size:11px;cursor:pointer;">⚙ Key</button>
      <button type="button" onclick="tvcAiToggle()" style="background:#193152;color:#fff;border:none;border-radius:6px;padding:4px 8px;font-size:12px;cursor:pointer;">✕</button>
    </div>
  </div>

  <div id="tvc-ai-cfg">
    <div style="color:#7dd3fc;font-weight:700;margin-bottom:4px;">Cấu hình Gemini API Key (tùy chọn)</div>
    <div style="color:#93a7c4;font-size:11px;">Mặc định app gọi qua Apps Script Proxy bảo mật. Nếu muốn gọi trực tiếp hoặc chưa gắn key ở Apps Script, dán Gemini API Key (aistudio.google.com/apikey) vào đây (chỉ lưu cục bộ trên máy này):</div>
    <input id="tvc-ai-key-in" type="password" placeholder="AIza... (để trống = dùng Apps Script Proxy)">
    <div style="display:flex;gap:6px;margin-top:4px;">
      <button type="button" onclick="tvcAiSaveKey()" style="background:#22c55e;color:#05140a;border:none;border-radius:6px;padding:5px 10px;font-weight:700;cursor:pointer;">💾 Lưu Key</button>
      <button type="button" onclick="tvcAiToggleCfg()" style="background:#334155;color:#fff;border:none;border-radius:6px;padding:5px 10px;cursor:pointer;">Đóng</button>
    </div>
  </div>

  <div class="tvc-ai-modes">
    <button id="tvc-m-ask" class="tvc-ai-mbtn active" type="button" onclick="tvcAiSetMode('ask')">💬 Hỏi Kỹ Thuật &amp; 3D</button>
    <button id="tvc-m-dt" class="tvc-ai-mbtn" type="button" onclick="tvcAiSetMode('dt')">✨ AI Điền Downtime 17 Cột</button>
  </div>

  <div class="tvc-ai-msgs" id="tvc-ai-msgs">
    <div class="tvc-msg bot">Xin chào! Tôi là <b>Trợ lý AI Kỹ thuật Điện Thái Việt</b>.
• Chế độ <b>Hỏi Kỹ Thuật</b>: Hỏi mã tủ/ngăn lộ (vd: BS1034, HM1117, SF221), lỗi VFD/CB, phụ tùng kho hoặc thống kê Downtime — có sẵn nút <b>🎯 bay camera 3D</b>.
• Chế độ <b>✨ Điền Downtime</b>: Nhập hoặc nói 1 câu mô tả sự cố, tôi tự điền đủ 17 cột song ngữ TVC để bạn bấm Lưu lên Google Sheets!</div>
  </div>

  <div class="tvc-ai-quick" id="tvc-ai-quick">
    <button type="button" onclick="tvcAiQuick('BS1034 nằm tủ nào, dùng CB và Contactor mã gì?')">⚡ Tra BS1034</button>
    <button type="button" onclick="tvcAiQuick('Thống kê thiết bị bị dừng nhiều nhất gần đây trong lịch sử Downtime?')">📊 Top Downtime</button>
    <button type="button" onclick="tvcAiQuick('Kho có sẵn những phụ tùng biến tần hoặc ACB nào?')">📦 Tra Kho Spare</button>
  </div>

  <div class="tvc-ai-foot">
    <input id="tvc-ai-input" type="text" placeholder="Hỏi về thiết bị, tủ MDB, lỗi VFD..." onkeydown="if(event.key==='Enter')tvcAiSend()">
    <button type="button" id="tvc-ai-send-btn" onclick="tvcAiSend()">Gửi</button>
  </div>
</div>

<script>
(function(){
  const AI_KEY_STORAGE = 'tvc_gemini_direct_key_v1';
  let aiMode = 'ask';
  let aiBusy = false;

  function aiEsc(s){ return String(s||'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

  window.tvcAiToggle = function() {
    const d = document.getElementById('tvc-ai-drawer');
    if (!d) return;
    d.classList.toggle('open');
    if (d.classList.contains('open')) {
      const inp = document.getElementById('tvc-ai-input');
      if (inp) setTimeout(() => inp.focus(), 120);
    }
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
    tvcAiAppend('bot', v ? '✅ Đã lưu Gemini API Key cục bộ trên thiết bị này.' : '✅ Đã chuyển về chế độ mặc định (gọi qua Apps Script Proxy).');
  };

  window.tvcAiSetMode = function(m) {
    aiMode = m;
    document.getElementById('tvc-m-ask')?.classList.toggle('active', m === 'ask');
    document.getElementById('tvc-m-dt')?.classList.toggle('active', m === 'dt');
    const inp = document.getElementById('tvc-ai-input');
    const q = document.getElementById('tvc-ai-quick');
    if (m === 'dt') {
      if (inp) inp.placeholder = 'VD: Ca 1 Quốc báo BS1034 khu trộn quá tải 08:15-08:40 đã thông liệu reset...';
      if (q) q.innerHTML = '<button type="button" onclick="tvcAiQuick(\\'Ca 1 Quốc báo vít BS1034 khu trộn quá tải nhảy CB lúc 08:15 dừng chuyền đến 08:40 đã thông liệu reset chạy lại, ca 2 theo dõi dòng\\')">✨ Ví dụ điền nhanh BS1034</button>';
    } else {
      if (inp) inp.placeholder = 'Hỏi về thiết bị, tủ MDB, lỗi VFD, phụ tùng...';
      if (q) q.innerHTML = '<button type="button" onclick="tvcAiQuick(\\'BS1034 nằm tủ nào, dùng CB và Contactor mã gì?\\')">⚡ Tra BS1034</button><button type="button" onclick="tvcAiQuick(\\'Thống kê thiết bị bị dừng nhiều nhất gần đây trong lịch sử Downtime?\\')">📊 Top Downtime</button><button type="button" onclick="tvcAiQuick(\\'Kho có sẵn những phụ tùng biến tần hoặc ACB nào?\\')">📦 Tra Kho Spare</button>';
    }
  };

  window.tvcAiQuick = function(text) {
    const inp = document.getElementById('tvc-ai-input');
    if (inp) inp.value = text;
    tvcAiSend();
  };

  function collectPlantContext(query) {
    const q = String(query || '').toLowerCase();
    const tokens = (q.match(/[a-z0-9._-]{2,}/gi) || []).filter(t => t.length >= 2);
    const out = [];
    const matchedTags = [];

    try {
      const fdb = typeof PRO62_FEEDER_DB !== 'undefined' ? PRO62_FEEDER_DB : [];
      const fHits = fdb.filter(f => {
        const blob = (f.mdb+' '+f.f+' '+f.tag+' '+f.desc+' '+f.brk+' '+f.cont+' '+f.col).toLowerCase();
        return tokens.some(t => blob.includes(t));
      }).slice(0, 12);
      if (fHits.length) {
        out.push('=== FEEDERS (MDB1-MDB3) ===');
        fHits.forEach(f => {
          if (f.tag) matchedTags.push(f.tag);
          out.push(f.tag + ' | ' + f.mdb + ' ' + f.f + ' ' + f.col + ' | ' + f.kw + ' | ' + f.type + ' | CB: ' + f.brk + ' | Cont: ' + f.cont + ' | OVL: ' + f.ovl + ' | Cable: ' + f.cable + ' | ' + f.desc);
        });
      }
    } catch(e) {}

    try {
      const devs = typeof P2_DEV !== 'undefined' ? P2_DEV : [];
      const dHits = devs.filter(d => {
        const blob = d.join(' ').toLowerCase();
        return tokens.some(t => blob.includes(t));
      }).slice(0, 10);
      if (dHits.length) {
        out.push('=== 3D DEVICES ===');
        dHits.forEach(d => {
          if (d[0]) matchedTags.push(d[0]);
          out.push(d[0] + ' (' + d[1] + ') | Feeder: ' + d[2] + ' | EL: ' + d[3] + 'm | ' + d[5] + ' | ' + d[6]);
        });
      }
    } catch(e) {}

    try {
      const skus = typeof PRO48_SKUS !== 'undefined' ? PRO48_SKUS : [];
      const sHits = skus.filter(s => {
        const blob = (s.sku+' '+s.grp+' '+s.name+' '+s.pno+' '+s.maker+' '+s.loc).toLowerCase();
        return tokens.some(t => blob.includes(t));
      }).slice(0, 10);
      if (sHits.length) {
        out.push('=== SPARE PARTS ===');
        sHits.forEach(s => out.push(s.sku + ' | ' + s.name + ' | ' + s.pno + ' | ' + s.maker + ' | SL: ' + s.spare + ' ' + s.unit + ' | ' + s.loc));
      }
    } catch(e) {}

    try {
      const logs = JSON.parse(localStorage.getItem('tfg_tw1_pro48_dt_v1') || '[]');
      if (logs.length) {
        const lHits = logs.filter(l => {
          const blob = JSON.stringify(l).toLowerCase();
          return tokens.some(t => blob.includes(t));
        });
        const pick = (lHits.length ? lHits : logs).slice(-12);
        out.push('=== RECENT DOWNTIME LOGS (' + logs.length + ' total) ===');
        pick.forEach(l => out.push((l.report_date||l.date||'') + ' | ' + (l.equipment_id||l.tag||'') + ' | ' + (l.affected_line||l.area||'') + ' | ' + (l.downtime_min??l.mins??0) + 'm | ' + (l.incident_description||l.desc||'') + ' | Action: ' + (l.action_taken||'')));
      }
    } catch(e) {}

    return { contextText: out.join('\\n') || 'Nhà máy TFG Vietnam TW1 & TW2 (MDB1-MDB3, 537 feeders, 1623 devices, 76 spare SKUs).', matchedTags: [...new Set(matchedTags)].slice(0, 5) };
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
    el.innerHTML = aiEsc(text);
    if (role === 'bot' && tags && tags.length) {
      const chips = document.createElement('div');
      chips.className = 'tvc-ai-chips';
      tags.forEach(tag => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'tvc-ai-chip';
        b.textContent = '🎯 Bay tới ' + tag;
        b.onclick = () => {
          if (typeof window.p48FlyTag === 'function') window.p48FlyTag(tag);
          if (window.innerWidth < 768) tvcAiToggle();
        };
        chips.appendChild(b);
      });
      el.appendChild(chips);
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
      if (typeof showToast === 'function') showToast('✨ AI đã tự điền đủ 17 cột Downtime — kiểm tra rồi bấm Lưu!');
    }, 150);
  }

  function offlineFallbackAnswer(q, ctx) {
    return '📡 (Chế độ Tra cứu Cục bộ — chưa có mạng hoặc chưa gắn GEMINI_API_KEY)\\n\\nDữ liệu khớp trong nhà máy:\\n' + ctx.contextText.slice(0, 1400) + '\\n\\n💡 Để bật trả lời AI phân tích sâu & tự điền phiếu Downtime, hãy thêm GEMINI_API_KEY vào Apps Script (Project Settings → Script Properties) hoặc bấm nút ⚙ Key ở góc trên.';
  }

  window.tvcAiSend = async function() {
    if (aiBusy) return;
    const inp = document.getElementById('tvc-ai-input');
    const q = (inp?.value || '').trim();
    if (!q) return;
    inp.value = '';
    tvcAiAppend('user', q);

    const ctx = collectPlantContext(q);
    const cfg = (typeof window.p130GSheets === 'object' && window.p130GSheets.getConfig) ? window.p130GSheets.getConfig() : JSON.parse(localStorage.getItem('tfg_tw1_pro130_gsheets_v1') || '{}');
    const directKey = localStorage.getItem(AI_KEY_STORAGE) || '';

    if (!navigator.onLine || (!cfg.url && !directKey)) {
      tvcAiAppend('bot', offlineFallbackAnswer(q, ctx), ctx.matchedTags);
      return;
    }

    aiBusy = true;
    const btn = document.getElementById('tvc-ai-send-btn');
    if (btn) btn.textContent = '...';
    try {
      const action = aiMode === 'dt' ? 'ai_parse_downtime' : 'ai_ask';
      const res = await fetch(cfg.url.trim(), {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action,
          key: cfg.key || '',
          geminiApiKey: directKey,
          question: q,
          context: ctx.contextText
        })
      });
      const data = await res.json();
      if (!data.ok) {
        if (data.needApiKey) {
          tvcAiAppend('bot', offlineFallbackAnswer(q, ctx), ctx.matchedTags);
        } else {
          tvcAiAppend('bot', '⚠ ' + (data.error || 'Không gọi được AI') + '\\n\\n' + offlineFallbackAnswer(q, ctx), ctx.matchedTags);
        }
      } else if (action === 'ai_parse_downtime' && data.parsed) {
        applyParsedDowntimeToForm(data.parsed);
        tvcAiAppend('bot', '✨ Đã phân tích và điền sẵn đủ 17 cột vào tab Downtime:\\n• Thiết bị: ' + (data.parsed.equipment_id||'—') + '\\n• Dây chuyền: ' + (data.parsed.affected_line||'—') + '\\n• Ngày: ' + (data.parsed.report_date||'—') + ' | ' + (data.parsed.downtime_start||'') + ' → ' + (data.parsed.actual_restart||'') + '\\n• Trạng thái: ' + (data.parsed.status||'—') + '\\nHãy kiểm tra lại trong tab Downtime và bấm "💾 Lưu & Đồng bộ Google Sheets"!', extractTagsFromText(data.parsed.equipment_id, ctx.matchedTags));
      } else {
        const ans = data.answer || 'Không có phản hồi từ AI.';
        tvcAiAppend('bot', ans, extractTagsFromText(ans, ctx.matchedTags));
      }
    } catch (err) {
      tvcAiAppend('bot', '⚠ Lỗi kết nối AI: ' + (err.message || err) + '\\n\\n' + offlineFallbackAnswer(q, ctx), ctx.matchedTags);
    } finally {
      aiBusy = false;
      if (btn) btn.textContent = 'Gửi';
    }
  };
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
console.log(`Injected Thai Viet AI Copilot cleanly (${scripts.length} script blocks syntax-verified).`);
