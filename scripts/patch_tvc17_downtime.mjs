/**
 * Safely upgrades the built-in Downtime tab in any PRO 130+ HTML file to the
 * 17-column bilingual TVC Engineering Shift Incident Log synced with Google Sheets v5,
 * and validates all <script> blocks with Node's vm.Script before writing.
 */
import fs from 'node:fs';
import vm from 'node:vm';

const htmlPath = process.argv[2];
if (!htmlPath || !fs.existsSync(htmlPath)) {
  console.error('Usage: node patch_tvc17_downtime.mjs <path/to/pro.html>');
  process.exit(1);
}

let html = fs.readFileSync(htmlPath, 'utf8');

if (html.includes('function tvcFmtDate(v)')) {
  console.log('Already patched with 17-column TVC Downtime + clean date formatter.');
  process.exit(0);
}

const startMarker = "  let dtDraft = { tag: '', area: 'PELLETING' };";
const endMarker = '  window.p48DelDt =';
const sIdx = html.indexOf(startMarker);
const eIdx = html.indexOf(endMarker, sIdx);

if (sIdx < 0 || eIdx < 0) {
  console.log('Downtime legacy markers not found — keeping original HTML unchanged.');
  process.exit(0);
}

const replacement = `  let dtDraft = { tag: '', area: 'PELLETING' };
  function tvcFmtDate(v) {
    if (!v) return '';
    const s = String(v).trim();
    const iso = s.match(/^(\\d{4})-(\\d{2})-(\\d{2})/);
    if (iso) return iso[3] + '/' + iso[2] + '/' + iso[1];
    const dmy = s.match(/^(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})/);
    if (dmy) return ('0' + dmy[1]).slice(-2) + '/' + ('0' + dmy[2]).slice(-2) + '/' + dmy[3];
    const d = new Date(s);
    if (!isNaN(d.getTime())) {
      return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
    }
    return s.replace(/\\s*GMT.*$/i, '').trim();
  }
  function tvcFmtTime(v) {
    if (!v) return '';
    const s = String(v).trim();
    if (/^n\\/a$/i.test(s)) return 'n/a';
    const hm = s.match(/(\\d{1,2})\\s*[:hH]\\s*(\\d{2})/);
    if (hm) return ('0' + hm[1]).slice(-2) + ':' + hm[2];
    return s.replace(/\\s*GMT.*$/i, '').trim();
  }
  function tvcNormStatus(x) {
    const s = String(x.status || '').trim();
    if (/resolved|closed|hoàn tất|đã khắc phục|đã chạy lại/i.test(s)) return 'Resolved / Đã chạy lại';
    if (/monitor|theo dõi|handover/i.test(s)) return 'Handover / Theo dõi';
    if (/running|không dừng/i.test(s)) return 'Running / Không dừng';
    return 'Down / Đang dừng';
  }
  function renderDowntime() {
    const host = document.getElementById('downtime-body');
    if (!host) return;
    const q = (document.getElementById('p48-dt-q')?.value || '').trim().toLowerCase();
    const af = document.getElementById('p48-dt-area-f')?.value || 'ALL';
    const today = new Date().toISOString().slice(0, 10);
    const allTags = Array.from(new Set([
      ...(DATA.devices || []).map(d => d.tag),
      ...(DATA.cabinets || []).map(c => c.tag),
      ...(DATA.machines || []).map(m => m.tag)
    ])).filter(Boolean).sort();

    const filtered = dtLogs.filter(x => {
      const areaVal = x.affected_line || x.area || '';
      if (af !== 'ALL' && !areaVal.toUpperCase().includes(af.toUpperCase())) return false;
      if (q && !\`\${x.equipment_id||x.tag} \${areaVal} \${x.record_type||x.cat} \${x.incident_description||x.desc} \${x.action_taken||''} \${x.handover_actions||''} \${x.reported_by||x.by} \${x.follow_up_owner||''}\`.toLowerCase().includes(q)) return false;
      return true;
    });

    const totMin = dtLogs.reduce((a, b) => a + (Number(b.downtime_min ?? b.mins) || 0), 0);
    const openCnt = dtLogs.filter(x => !/resolved|closed|hoàn tất|đã khắc phục|đã chạy lại|running/i.test(String(x.status || ''))).length;
    const areaMap = {};
    dtLogs.forEach(x => {
      const k = x.affected_line || x.area || 'Khác';
      areaMap[k] = (areaMap[k] || 0) + (Number(x.downtime_min ?? x.mins) || 0);
    });
    const topArea = Object.entries(areaMap).sort((a, b) => b[1] - a[1])[0];

    const rowsHtml = filtered.slice().reverse().map(x => {
      const rDate = tvcFmtDate(x.report_date || x.date || '');
      const rShift = x.shift || 'Shift 1 / Ca 1';
      const rBy = x.reported_by || x.by || '—';
      const rType = x.record_type || x.cat || 'Machinery / Máy móc';
      const rEq = x.equipment_id || x.tag || '—';
      const rLine = x.affected_line || x.area || '—';
      const rDesc = x.incident_description || x.desc || '';
      const rDet = tvcFmtTime(x.time_detected || x.downtime_start || x.start || '');
      const rMins = Number(x.downtime_min ?? x.mins) || 0;
      const rStop = x.line_stopped || (rMins > 0 ? 'Yes / Có' : 'No / Không');
      const rStart = tvcFmtTime(x.downtime_start || x.start || '');
      const rEst = tvcFmtTime(x.estimated_restart || '');
      const rActT = tvcFmtTime(x.actual_restart || x.end || '');
      const rSt = tvcNormStatus(x);
      const isOk = /resolved|running/i.test(rSt);
      const rAct = x.action_taken || '';
      const rHand = x.handover_actions || '';
      const rOwner = x.follow_up_owner || '—';
      const isStopYes = /yes|có/i.test(rStop);
      const flyTag = String(rEq).split(/[\\s(]/)[0];

      return \`<tr>
        <td style="white-space:nowrap;">\${esc(rDate)}</td>
        <td style="white-space:nowrap;">\${esc(rShift)}</td>
        <td>\${esc(rBy)}</td>
        <td>\${esc(rType)}</td>
        <td><button class="ql-btn" onclick="p48FlyTag('\${esc(flyTag)}')">🎯 \${esc(rEq)}</button></td>
        <td><b>\${esc(rLine)}</b></td>
        <td style="font-size:11px;min-width:170px;">\${esc(rDesc)}\${x.sku ? \`<br><span style="color:var(--cyan);">📦 \${esc(x.sku)}</span>\` : ''}</td>
        <td style="text-align:center;">\${esc(rDet)}</td>
        <td style="text-align:center;font-weight:700;color:\${isStopYes?'#ff6b6b':'#00e676'};">\${esc(rStop)}</td>
        <td style="text-align:center;">\${esc(rStart)}</td>
        <td style="text-align:center;">\${esc(rEst || '—')}</td>
        <td style="text-align:center;">\${esc(rActT || '—')}</td>
        <td style="text-align:center;background:rgba(56,189,248,0.08);"><button class="\${isOk?'p48-pill-ok':'p48-pill-open'}" onclick="p48ToggleDtStatus('\${esc(x.id)}')">\${esc(rSt)}</button></td>
        <td style="text-align:center;font-weight:800;color:var(--amber);background:rgba(56,189,248,0.08);">\${rMins}</td>
        <td style="font-size:11px;min-width:150px;">\${esc(rAct || '—')}</td>
        <td style="font-size:11px;min-width:130px;">\${esc(rHand || '—')}</td>
        <td>\${esc(rOwner)}</td>
        <td style="text-align:center;"><button class="act-btn" style="padding:2px 6px;" onclick="p48DelDt('\${esc(x.id)}')" title="Xóa bản ghi">🗑</button></td>
      </tr>\`;
    }).join('');

    host.innerHTML = \`
      <div class="p48-kpis">
        <div class="p48-kpi"><small>Tổng Downtime</small><b>\${totMin.toLocaleString()} phút <span style="font-size:12px;color:var(--muted);">(\${(totMin/60).toFixed(1)}h)</span></b></div>
        <div class="p48-kpi"><small>Số Bản Ghi (17 cột TVC)</small><b>\${dtLogs.length}</b></div>
        <div class="p48-kpi crit"><small>Đang Dừng / Chờ Xử Lý</small><b>\${openCnt}</b></div>
        <div class="p48-kpi"><small>Dây Chuyền Dừng Nhiều Nhất</small><b style="font-size:14px;">\${topArea ? \`\${esc(topArea[0])} (\${topArea[1]}p)\` : 'Chưa có'}</b></div>
      </div>
      <div class="p48-form">
        <div class="sec-title" style="margin-bottom:6px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:6px;">
          <span>📋 TVC Engineering Shift Incident Log / Nhật Ký Sự Cố Theo Ca (17 Cột Chuẩn)</span>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button class="act-btn" style="padding:4px 10px;font-size:11px;" onclick="p130PullNow(false)">⬇ Kéo Sheets</button>
            <button class="act-btn" style="padding:4px 10px;font-size:11px;" onclick="p130PushNow('downtime','Đồng bộ thủ công')">⬆ Đẩy Sheets</button>
          </div>
        </div>
        <datalist id="p48-tag-list">\${allTags.slice(0, 600).map(t => \`<option value="\${esc(t)}">\`).join('')}</datalist>
        <div class="p48-grid" style="grid-template-columns:repeat(auto-fit,minmax(155px,1fr));">
          <label>1. Report date / Ngày<input id="dt-date" type="date" value="\${today}"></label>
          <label>2. Shift / Ca<select id="dt-shift"><option>Shift 1 / Ca 1</option><option>Shift 2 / Ca 2</option><option>Shift 3 / Ca 3</option></select></label>
          <label>3. Reported by / Người báo cáo<input id="dt-by" type="text" placeholder="VD: Quốc, Tổ Điện"></label>
          <label>4. Record type / Loại ghi nhận<select id="dt-cat">
            <option>Machinery / Máy móc</option><option>Electrical / Hệ thống điện</option><option>Utilities / Hệ thống phụ trợ</option>
            <option>RMU</option><option>PLC / Sensor</option><option>Planned PM / Bảo trì kế hoạch</option><option>No incident / Không có sự cố</option>
          </select></label>
          <label>5. Equipment name / ID<input id="dt-tag" list="p48-tag-list" placeholder="VD: BS1034, HM1117..." value="\${esc(dtDraft.tag)}"></label>
          <label>6. Affected line / Dây chuyền<input id="dt-area" type="text" placeholder="VD: Pellet mill line 1, Mixer..." value="\${esc(dtDraft.area)}"></label>
          <label>8. Time detected / Phát hiện<input id="dt-det" type="time" value="08:00"></label>
          <label>9. Line stopped? / Dừng chuyền?<select id="dt-stop"><option>Yes / Có</option><option>No / Không</option></select></label>
          <label>10. Downtime start / Bắt đầu dừng<input id="dt-start" type="time" value="08:00"></label>
          <label>11. Estimated restart / Dự kiến chạy lại<input id="dt-est" type="time" value="08:30"></label>
          <label>12. Actual restart / Thực tế chạy lại<input id="dt-end" type="time" value="08:30"></label>
          <label>13. Status / Trạng thái<select id="dt-status">
            <option>Resolved / Đã chạy lại</option><option>Down / Đang dừng</option><option>Handover / Theo dõi</option><option>Running / Không dừng</option>
          </select></label>
          <label>17. Follow-up owner / Người xử lý tiếp<input id="dt-owner" type="text" placeholder="VD: Tổ trưởng Ca 2"></label>
          <label>Vật tư Spare (tùy chọn)<select id="dt-sku">
            <option value="">— Không dùng vật tư —</option>
            \${PRO48_SKUS.map(x => \`<option value="\${x.sku} — \${esc(x.name)}">\${x.sku} • \${esc(x.name.slice(0,42))}</option>\`).join('')}
          </select></label>
          <label style="grid-column:span 2;">7. Incident description &amp; impact / Mô tả sự cố &amp; ảnh hưởng<input id="dt-desc" type="text" placeholder="VD: Quá tải vít BS1034..."></label>
          <label style="grid-column:span 2;">15. Action taken / Xử lý đã thực hiện<input id="dt-action" type="text" placeholder="VD: Thông liệu, kiểm tra dòng 3 pha, reset..."></label>
          <label style="grid-column:span 2;">16. Handover actions / Việc cần bàn giao<input id="dt-handover" type="text" placeholder="VD: Ca sau tiếp tục theo dõi dòng tải..."></label>
          <label style="justify-content:flex-end;"><button class="act-btn primary" style="padding:8px 14px;font-size:12px;width:100%;" onclick="p48AddDowntime()">💾 Lưu &amp; Đồng bộ Google Sheets</button></label>
        </div>
      </div>
      <div style="overflow-x:auto;border:1px solid var(--border);border-radius:8px;">
        <table class="data-tbl" style="min-width:1360px;">
          <thead>
            <tr>
              <th colspan="4" style="background:#5c3317;color:#fde6d0;text-align:left;font-size:10.5px;">Shift details / Thông tin ca</th>
              <th colspan="4" style="background:#663a1a;color:#fde6d0;text-align:left;font-size:10.5px;">Incident &amp; impact / Sự cố &amp; ảnh hưởng</th>
              <th colspan="4" style="background:#5e3819;color:#fde6d0;text-align:left;font-size:10.5px;">Stop &amp; restart / Dừng &amp; chạy lại</th>
              <th colspan="2" style="background:#1e3a8a;color:#dbeafe;text-align:left;font-size:10.5px;">Calculated / Tự tính</th>
              <th colspan="4" style="background:#5c3317;color:#fde6d0;text-align:left;font-size:10.5px;">Response &amp; handover / Xử lý &amp; bàn giao</th>
            </tr>
            <tr>
              <th>Report date<br>Ngày</th><th>Shift<br>Ca</th><th>Reported by<br>Người báo cáo</th><th>Record type<br>Loại ghi nhận</th>
              <th>Equipment ID<br>Thiết bị</th><th>Affected line<br>Dây chuyền</th><th>Incident &amp; impact<br>Mô tả sự cố</th><th>Detected<br>Phát hiện</th>
              <th>Stopped?<br>Dừng?</th><th>Start<br>Bắt đầu</th><th>Est. restart<br>Dự kiến</th><th>Actual<br>Thực tế</th>
              <th>Status<br>Trạng thái</th><th>Min<br>Phút</th>
              <th>Action taken<br>Xử lý đã làm</th><th>Handover<br>Bàn giao</th><th>Owner<br>Xử lý tiếp</th><th>Xóa</th>
            </tr>
          </thead>
          <tbody>\${rowsHtml || '<tr><td colspan="18" style="text-align:center;color:var(--muted);padding:20px;">Chưa có bản ghi sự cố nào. Bấm "⬇ Kéo Sheets" để tải từ Google Sheets hoặc nhập sự cố mới.</td></tr>'}</tbody>
        </table>
      </div>\`;
  }

  window.p48RenderDowntime = renderDowntime;
  window.p48OpenDowntimeFor = (tag, area) => {
    dtDraft.tag = tag || '';
    if (area) dtDraft.area = area;
    switchTab('downtime');
    setTimeout(() => { const el = document.getElementById('dt-desc'); if (el) el.focus(); }, 60);
  };
  window.p48AddDowntime = () => {
    const rawDate = document.getElementById('dt-date')?.value || new Date().toISOString().slice(0,10);
    const date = tvcFmtDate(rawDate);
    const shift = document.getElementById('dt-shift')?.value || 'Shift 1 / Ca 1';
    const by = (document.getElementById('dt-by')?.value || '').trim() || 'TVC Electrical';
    const cat = document.getElementById('dt-cat')?.value || 'Machinery / Máy móc';
    const tag = (document.getElementById('dt-tag')?.value || '').trim() || 'CHƯA GHI';
    const area = (document.getElementById('dt-area')?.value || '').trim() || 'TW1';
    const desc = (document.getElementById('dt-desc')?.value || '').trim();
    const time_detected = document.getElementById('dt-det')?.value || '';
    const line_stopped = document.getElementById('dt-stop')?.value || 'Yes / Có';
    const start = document.getElementById('dt-start')?.value || time_detected || '08:00';
    const estimated_restart = document.getElementById('dt-est')?.value || '';
    const end = document.getElementById('dt-end')?.value || '';
    const statusInput = document.getElementById('dt-status')?.value || 'Resolved / Đã chạy lại';
    const action_taken = (document.getElementById('dt-action')?.value || '').trim();
    const handover_actions = (document.getElementById('dt-handover')?.value || '').trim();
    const follow_up_owner = (document.getElementById('dt-owner')?.value || '').trim();
    const sku = document.getElementById('dt-sku')?.value || '';
    if (!desc && !/no incident|không có sự cố/i.test(cat)) { alert('Vui lòng nhập Mô tả sự cố và ảnh hưởng.'); return; }
    const isStopped = /yes|có/i.test(line_stopped);
    const mins = (isStopped && start && end) ? calcMins(start, end) : 0;
    const status = !isStopped ? 'Running / Không dừng' : statusInput;
    const newId = 'DT' + Date.now();
    dtLogs.push({
      id: newId, record_id: newId, date, report_date: date, shift, by, reported_by: by,
      cat, record_type: cat, tag, equipment_id: tag, area, affected_line: area,
      desc: desc || 'No new incident / Ca không có sự cố mới',
      incident_description: desc || 'No new incident / Ca không có sự cố mới',
      time_detected: time_detected || start, line_stopped,
      start: isStopped ? start : 'n/a', downtime_start: isStopped ? start : 'n/a',
      estimated_restart: isStopped ? estimated_restart : 'n/a',
      end: isStopped ? end : 'n/a', actual_restart: isStopped ? end : 'n/a',
      status, mins, downtime_min: mins, action_taken, handover_actions, follow_up_owner, sku
    });
    dtDraft = { tag: '', area };
    saveDt(); renderDowntime();
    p130SchedulePush('downtime', 250, \`Thêm sự cố \${tag} (\${mins}p)\`);
    if (typeof showToast === 'function') showToast(\`☁️ Đã lưu & đẩy sự cố \${tag} (\${mins}p) lên Google Sheets!\`);
  };
  window.p48ToggleDtStatus = (id) => {
    const x = dtLogs.find(i => i.id === id);
    if (!x) return;
    const cur = tvcNormStatus(x);
    x.status = /resolved/i.test(cur) ? 'Down / Đang dừng' : 'Resolved / Đã chạy lại';
    saveDt(); renderDowntime();
    p130SchedulePush('downtime', 250, \`Đổi trạng thái \${x.equipment_id||x.tag} → \${x.status}\`);
  };
`;

const patched = html.slice(0, sIdx) + replacement + html.slice(eIdx);
const scripts = [...patched.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
scripts.forEach((s, i) => {
  try { new vm.Script(s); } catch (e) {
    throw new Error(`JS syntax check failed in script #${i}: ${e.message}`);
  }
});

fs.writeFileSync(htmlPath, patched, 'utf8');
console.log(`Patched 17-col TVC Downtime module cleanly (${scripts.length} script blocks verified).`);
