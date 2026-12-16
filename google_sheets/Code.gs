/**
 * THAI VIET CORPORATION — TFG VIETNAM ELECTRICAL 2-WAY AUTO-SYNC (UNIFIED PRO 130/136 + CLI)
 * =========================================================================================
 * Hỗ trợ ĐỒNG THỜI 100%:
 *   1. Giao thức gốc của Web SCADA & App Android "Thai Viet Equipment" (PRO 130 / PRO 136):
 *      - Tham số: key (GET ?key=... / POST { key, downtime: [...], spare: {...}, deletedIds: [...] })
 *      - Sheet chuẩn: "Downtime" (BM-TV-DT-01) & "Spare_Stock" (BM-TV-SP-02)
 *   2. Giao thức Database CLI (sync_sheets.mjs):
 *      - Tham số: secretKey (GET ?secretKey=... / POST { secretKey, spare_parts: [...], downtime_logs: [...] })
 *   3. Tự động định dạng biểu mẫu Google Sheets chuẩn công nghiệp (Header Thai Viet Navy,
 *      đóng băng tiêu đề, zebra striping, khung viền và tô màu trạng thái tự động).
 */

const SECRET_KEY = 'TFG_TW1_SYNC_2026';

const DT_HEADERS = [
  'id', 'date', 'shift', 'start', 'end', 'mins',
  'area', 'tag', 'cat', 'sku', 'by', 'desc', 'status'
];
const SP_HEADERS = ['sku', 'stock', 'status', 'updated_at'];

const CLI_SPARE_HEADERS = [
  'sku', 'part_name', 'brand', 'category', 'spec',
  'stock_qty', 'min_stock', 'unit', 'location_bin', 'compatible_feeders', 'updated_at'
];
const CLI_DT_HEADERS = [
  'device_tag', 'feeder_code', 'start_time', 'end_time', 'duration_min',
  'fault_category', 'root_cause', 'action_taken', 'technician', 'status', 'synced_at'
];

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function isAuthorized(keyVal) {
  return String(keyVal || '') === SECRET_KEY;
}

function styleHeaderRow(sheet, numCols) {
  const headerRange = sheet.getRange(1, 1, 1, numCols);
  headerRange
    .setBackground('#0B2347')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setFontFamily('Arial')
    .setFontSize(10)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setWrap(true);
  sheet.setRowHeight(1, 30);
  sheet.setFrozenRows(1);
}

function styleDataArea(sheet, numCols, statusColIdx) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;

  const dataRange = sheet.getRange(2, 1, lastRow - 1, numCols);
  dataRange
    .setFontFamily('Arial')
    .setFontSize(9.5)
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);

  // Zebra striping + conditional status highlight
  for (let r = 2; r <= lastRow; r++) {
    const rowRange = sheet.getRange(r, 1, 1, numCols);
    rowRange.setBackground(r % 2 === 0 ? '#FFFFFF' : '#F8FAFC');
    if (statusColIdx > 0) {
      const cell = sheet.getRange(r, statusColIdx);
      const val = String(cell.getValue() || '');
      if (/đang xử lý|open|cần đặt|hết hàng|tồn thấp/i.test(val)) {
        cell.setBackground('#FEE2E2').setFontColor('#B91C1C').setFontWeight('bold');
      } else if (/hoàn tất|closed|đủ tồn|ổn định|resolved/i.test(val)) {
        cell.setBackground('#DCFCE7').setFontColor('#15803D').setFontWeight('bold');
      } else if (/chờ|theo dõi/i.test(val)) {
        cell.setBackground('#FEF3C7').setFontColor('#B45309').setFontWeight('bold');
      }
    }
  }
  sheet.autoResizeColumns(1, numCols);
}

function getOrCreateStyledSheet(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    styleHeaderRow(sh, headers.length);
  } else if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
    styleHeaderRow(sh, headers.length);
  }
  return sh;
}

/**
 * Hàm chạy thủ công trong Apps Script (nếu muốn định dạng đẹp lại toàn bộ các sheet ngay lập tức)
 */
function formatAllSheets() {
  const dtSh = getOrCreateStyledSheet('Downtime', DT_HEADERS);
  styleHeaderRow(dtSh, DT_HEADERS.length);
  styleDataArea(dtSh, DT_HEADERS.length, 13);

  const spSh = getOrCreateStyledSheet('Spare_Stock', SP_HEADERS);
  styleHeaderRow(spSh, SP_HEADERS.length);
  styleDataArea(spSh, SP_HEADERS.length, 3);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cliSp = ss.getSheetByName('spare_parts');
  if (cliSp) {
    styleHeaderRow(cliSp, CLI_SPARE_HEADERS.length);
    styleDataArea(cliSp, CLI_SPARE_HEADERS.length, 0);
  }
  const cliDt = ss.getSheetByName('downtime_logs');
  if (cliDt) {
    styleHeaderRow(cliDt, CLI_DT_HEADERS.length);
    styleDataArea(cliDt, CLI_DT_HEADERS.length, 10);
  }
}

function sheetToObjects(sheet) {
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) return [];
  const headers = values[0];
  return values.slice(1).filter(r => r.some(c => c !== '')).map(row => {
    const obj = {};
    headers.forEach((h, i) => { obj[h] = row[i]; });
    return obj;
  });
}

function doGet(e) {
  const params = (e && e.parameter) || {};
  const key = params.key || params.secretKey || '';
  if (!isAuthorized(key)) {
    return jsonOut({ ok: false, error: 'Sai SECRET_KEY' });
  }

  // 1) PRO 130 / PRO 136 Native Protocol (?key=...)
  const dtSh = getOrCreateStyledSheet('Downtime', DT_HEADERS);
  const spSh = getOrCreateStyledSheet('Spare_Stock', SP_HEADERS);

  const dtRows = dtSh.getLastRow() > 1
    ? dtSh.getRange(2, 1, dtSh.getLastRow() - 1, DT_HEADERS.length).getValues()
    : [];
  const downtime = dtRows.filter(r => r[0]).map(r => ({
    id: String(r[0]), date: String(r[1]), shift: String(r[2]), start: String(r[3]), end: String(r[4]),
    mins: Number(r[5]) || 0, area: String(r[6]), tag: String(r[7]), cat: String(r[8]),
    sku: String(r[9]), by: String(r[10]), desc: String(r[11]), status: String(r[12] || 'Đang xử lý')
  }));

  const spRows = spSh.getLastRow() > 1
    ? spSh.getRange(2, 1, spSh.getLastRow() - 1, SP_HEADERS.length).getValues()
    : [];
  const spare = {};
  spRows.forEach(r => {
    if (r[0]) spare[String(r[0])] = { stock: Number(r[1]) || 0, status: String(r[2] || 'Cần Đặt Hàng') };
  });

  // 2) Also include CLI tables if present
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cliSpSh = ss.getSheetByName('spare_parts');
  const cliDtSh = ss.getSheetByName('downtime_logs');

  return jsonOut({
    ok: true,
    updatedAt: new Date().toISOString(),
    downtime: downtime,
    spare: spare,
    spare_parts: cliSpSh ? sheetToObjects(cliSpSh) : [],
    downtime_logs: cliDtSh ? sheetToObjects(cliDtSh) : []
  });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const key = body.key || body.secretKey || '';
    if (!isAuthorized(key)) {
      return jsonOut({ ok: false, error: 'Sai SECRET_KEY' });
    }

    const now = new Date().toISOString();
    let pushedDt = 0;
    let pushedSp = 0;

    // A) Handle PRO 130 / PRO 136 Downtime sync
    if (Array.isArray(body.downtime) || Array.isArray(body.deletedIds)) {
      const sh = getOrCreateStyledSheet('Downtime', DT_HEADERS);
      const map = {};
      if (sh.getLastRow() > 1) {
        sh.getRange(2, 1, sh.getLastRow() - 1, DT_HEADERS.length).getValues().forEach(r => {
          if (r[0]) map[String(r[0])] = r;
        });
      }
      (body.deletedIds || []).forEach(id => { delete map[String(id)]; });
      (body.downtime || []).forEach(x => {
        if (!x || !x.id) return;
        map[String(x.id)] = [
          String(x.id), x.date || '', x.shift || '', x.start || '', x.end || '',
          Number(x.mins) || 0, x.area || '', x.tag || '', x.cat || '',
          x.sku || '', x.by || '', x.desc || '', x.status || 'Đang xử lý'
        ];
        pushedDt++;
      });
      const outRows = Object.values(map);
      if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, DT_HEADERS.length).clearContent();
      if (outRows.length > 0) {
        sh.getRange(2, 1, outRows.length, DT_HEADERS.length).setValues(outRows);
        styleDataArea(sh, DT_HEADERS.length, 13);
      }
    }

    // B) Handle PRO 130 / PRO 136 Spare_Stock sync
    if (body.spare && typeof body.spare === 'object' && !Array.isArray(body.spare)) {
      const sh = getOrCreateStyledSheet('Spare_Stock', SP_HEADERS);
      const map = {};
      if (sh.getLastRow() > 1) {
        sh.getRange(2, 1, sh.getLastRow() - 1, SP_HEADERS.length).getValues().forEach(r => {
          if (r[0]) map[String(r[0])] = r;
        });
      }
      Object.keys(body.spare).forEach(sku => {
        const item = body.spare[sku] || {};
        map[String(sku)] = [
          String(sku), Number(item.stock) || 0, String(item.status || 'Cần Đặt Hàng'), now
        ];
        pushedSp++;
      });
      const outRows = Object.values(map);
      if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, SP_HEADERS.length).clearContent();
      if (outRows.length > 0) {
        sh.getRange(2, 1, outRows.length, SP_HEADERS.length).setValues(outRows);
        styleDataArea(sh, SP_HEADERS.length, 3);
      }
    }

    // C) Handle CLI sync_sheets.mjs format (spare_parts & downtime_logs)
    if (Array.isArray(body.spare_parts) && body.spare_parts.length > 0) {
      const sh = getOrCreateStyledSheet('spare_parts', CLI_SPARE_HEADERS);
      const data = sh.getDataRange().getValues();
      const idxBySku = {};
      for (let i = 1; i < data.length; i++) {
        if (data[i][0]) idxBySku[String(data[i][0])] = i + 1;
      }
      body.spare_parts.forEach(sp => {
        const rowValues = [
          sp.sku || '', sp.part_name || '', sp.brand || '', sp.category || '', sp.spec || '',
          Number(sp.stock_qty || 0), Number(sp.min_stock || 2), sp.unit || 'Cái',
          sp.location_bin || '', sp.compatible_feeders || '', now
        ];
        const existingRow = idxBySku[String(sp.sku)];
        if (existingRow) sh.getRange(existingRow, 1, 1, CLI_SPARE_HEADERS.length).setValues([rowValues]);
        else sh.appendRow(rowValues);
        pushedSp++;
      });
      styleDataArea(sh, CLI_SPARE_HEADERS.length, 0);
    }

    if (Array.isArray(body.downtime_logs) && body.downtime_logs.length > 0) {
      const sh = getOrCreateStyledSheet('downtime_logs', CLI_DT_HEADERS);
      body.downtime_logs.forEach(log => {
        sh.appendRow([
          log.device_tag || '', log.feeder_code || '', log.start_time || now,
          log.end_time || '', Number(log.duration_min || 0), log.fault_category || '',
          log.root_cause || '', log.action_taken || '', log.technician || '',
          log.status || 'Closed', now
        ]);
        pushedDt++;
      });
      styleDataArea(sh, CLI_DT_HEADERS.length, 10);
    }

    return jsonOut({
      ok: true,
      updatedAt: now,
      pushed_downtime: pushedDt,
      pushed_spares: pushedSp
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
