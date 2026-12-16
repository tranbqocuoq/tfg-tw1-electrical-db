/**
 * THAI VIET CORPORATION — TFG VIETNAM ELECTRICAL 2-WAY AUTO-SYNC (v3 — TVC 17-COLUMN SHIFT INCIDENT LOG)
 * ======================================================================================================
 * Tab "Downtime" theo chuẩn 100% 17 cột song ngữ của TVC_Engineering_Shift_Incident_Log.xlsx
 * (+ cột 18 Sync ID để đồng bộ 2 chiều mượt với PRO 130 / PRO 136 & App Android "Thai Viet Equipment").
 */

const SECRET_KEY = 'TFG_TW1_SYNC_2026';

// Exact 17 bilingual columns from TVC_Engineering_Shift_Incident_Log.xlsx + Col 18 Sync ID
const DT_HEADERS = [
  'Report date\nNgày báo cáo',
  'Shift\nCa',
  'Reported by\nNgười báo cáo',
  'Record type\nLoại ghi nhận',
  'Equipment name / ID\nThiết bị / mã thiết bị',
  'Affected line\nDây chuyền bị ảnh hưởng',
  'Incident description and impact\nMô tả sự cố và ảnh hưởng',
  'Time detected\nThời điểm phát hiện',
  'Line stopped?\nDừng dây chuyền?',
  'Downtime start\nBắt đầu dừng',
  'Estimated restart\nDự kiến chạy lại',
  'Actual restart\nThực tế chạy lại',
  'Status\nTrạng thái',
  'Downtime (min)\nThời gian dừng (phút)',
  'Action taken\nXử lý đã thực hiện',
  'Handover actions\nViệc cần bàn giao',
  'Follow-up owner\nNgười xử lý tiếp',
  'Sync ID\nMã đồng bộ'
];

const SP_HEADERS = ['SKU', 'Tồn kho\nStock', 'Trạng thái\nStatus', 'Cập nhật\nUpdated At'];

const CLI_SPARE_HEADERS = [
  'sku', 'part_name', 'brand', 'category', 'spec',
  'stock_qty', 'min_stock', 'unit', 'location_bin', 'compatible_feeders', 'updated_at'
];

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function isAuthorized(keyVal) {
  return String(keyVal || '') === SECRET_KEY;
}

function styleHeaderRow(sheet, numCols, rowHeight) {
  const headerRange = sheet.getRange(1, 1, 1, numCols);
  headerRange
    .setBackground('#0B2347')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setFontFamily('Arial')
    .setFontSize(9.5)
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle')
    .setWrap(true)
    .setBorder(true, true, true, true, true, true, '#1E3A5F', SpreadsheetApp.BorderStyle.SOLID);
  sheet.setRowHeight(1, rowHeight || 42);
  sheet.setFrozenRows(1);
}

function styleDowntimeSheet(sheet) {
  const numCols = DT_HEADERS.length;
  styleHeaderRow(sheet, numCols, 44);
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const range = sheet.getRange(2, 1, lastRow - 1, numCols);
    range
      .setFontFamily('Arial')
      .setFontSize(9.5)
      .setVerticalAlignment('middle')
      .setWrap(true)
      .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);

    for (let r = 2; r <= lastRow; r++) {
      sheet.getRange(r, 1, 1, numCols).setBackground(r % 2 === 0 ? '#FFFFFF' : '#F8FAFC');
      // Col 9 (I): Line stopped?
      const stopCell = sheet.getRange(r, 9);
      const stopVal = String(stopCell.getValue() || '');
      if (/^yes|có/i.test(stopVal)) {
        stopCell.setBackground('#FEE2E2').setFontColor('#B91C1C').setFontWeight('bold').setHorizontalAlignment('center');
      } else if (/^no|không/i.test(stopVal)) {
        stopCell.setBackground('#DCFCE7').setFontColor('#15803D').setHorizontalAlignment('center');
      }
      // Col 13 (M): Status
      const stCell = sheet.getRange(r, 13);
      const stVal = String(stCell.getValue() || '');
      if (/open|đang xử lý|chưa xong|escalat/i.test(stVal)) {
        stCell.setBackground('#FEE2E2').setFontColor('#B91C1C').setFontWeight('bold').setHorizontalAlignment('center');
      } else if (/closed|hoàn tất|done|resolved/i.test(stVal)) {
        stCell.setBackground('#DCFCE7').setFontColor('#15803D').setFontWeight('bold').setHorizontalAlignment('center');
      } else if (/monitor|theo dõi|handover|chờ/i.test(stVal)) {
        stCell.setBackground('#FEF3C7').setFontColor('#B45309').setFontWeight('bold').setHorizontalAlignment('center');
      }
      // Col 14 (N): Downtime (min) center bold
      sheet.getRange(r, 14).setHorizontalAlignment('center').setFontWeight('bold');
    }
  }
  const widths = [105, 115, 130, 135, 175, 165, 280, 95, 95, 95, 95, 95, 105, 95, 250, 220, 140, 135];
  widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));
}

function styleGenericSheet(sheet, numCols, statusColIdx) {
  styleHeaderRow(sheet, numCols, 34);
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;
  sheet.getRange(2, 1, lastRow - 1, numCols)
    .setFontFamily('Arial')
    .setFontSize(9.5)
    .setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
  for (let r = 2; r <= lastRow; r++) {
    sheet.getRange(r, 1, 1, numCols).setBackground(r % 2 === 0 ? '#FFFFFF' : '#F8FAFC');
    if (statusColIdx > 0) {
      const cell = sheet.getRange(r, statusColIdx);
      const val = String(cell.getValue() || '');
      if (/cần đặt|hết hàng|tồn thấp|open/i.test(val)) {
        cell.setBackground('#FEE2E2').setFontColor('#B91C1C').setFontWeight('bold');
      } else if (/đủ tồn|ổn định|closed|hoàn tất/i.test(val)) {
        cell.setBackground('#DCFCE7').setFontColor('#15803D').setFontWeight('bold');
      }
    }
  }
  sheet.autoResizeColumns(1, numCols);
}

function ensureDowntimeSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Downtime');
  if (!sh) {
    sh = ss.insertSheet('Downtime');
  }
  // Always ensure the exact 17+1 TVC_Engineering_Shift_Incident_Log bilingual headers are on Row 1
  const currentCols = sh.getLastColumn();
  const firstHeader = sh.getLastRow() >= 1 ? String(sh.getRange(1, 1).getValue() || '') : '';
  if (sh.getLastRow() === 0 || currentCols < DT_HEADERS.length || firstHeader.indexOf('Report date') === -1) {
    sh.getRange(1, 1, 1, DT_HEADERS.length).setValues([DT_HEADERS]);
    styleDowntimeSheet(sh);
  }
  return sh;
}

function getOrCreateSheet(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return sh;
}

function formatAllSheets() {
  const dtSh = ensureDowntimeSheet();
  styleDowntimeSheet(dtSh);

  const spSh = getOrCreateSheet('Spare_Stock', SP_HEADERS);
  spSh.getRange(1, 1, 1, SP_HEADERS.length).setValues([SP_HEADERS]);
  styleGenericSheet(spSh, SP_HEADERS.length, 3);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cliSp = ss.getSheetByName('spare_parts');
  if (cliSp) styleGenericSheet(cliSp, Math.max(cliSp.getLastColumn(), CLI_SPARE_HEADERS.length), 0);
}

function rowToDowntimeObj(r) {
  const id = String(r[17] || ('DT-' + String(r[0] || '') + '-' + String(r[4] || '')));
  return {
    // Exact PRO 130 / PRO 136 fields
    id: id,
    date: String(r[0] || ''),
    shift: String(r[1] || ''),
    by: String(r[2] || ''),
    cat: String(r[3] || ''),
    tag: String(r[4] || ''),
    area: String(r[5] || ''),
    desc: String(r[6] || ''),
    start: String(r[9] || r[7] || ''),
    end: String(r[11] || r[10] || ''),
    status: String(r[12] || 'Open'),
    mins: Number(r[13]) || 0,
    sku: '',
    // Full 17 TVC_Engineering_Shift_Incident_Log fields
    record_id: id,
    report_date: String(r[0] || ''),
    reported_by: String(r[2] || ''),
    record_type: String(r[3] || ''),
    equipment_id: String(r[4] || ''),
    affected_line: String(r[5] || ''),
    incident_description: String(r[6] || ''),
    time_detected: String(r[7] || ''),
    line_stopped: String(r[8] || 'Yes'),
    downtime_start: String(r[9] || ''),
    estimated_restart: String(r[10] || ''),
    actual_restart: String(r[11] || ''),
    downtime_min: Number(r[13]) || 0,
    action_taken: String(r[14] || ''),
    handover_actions: String(r[15] || ''),
    follow_up_owner: String(r[16] || '')
  };
}

function objToDowntimeRow(x) {
  const mins = Number(x.downtime_min !== undefined ? x.downtime_min : x.mins) || 0;
  const lineStopped = x.line_stopped || (mins > 0 ? 'Yes' : 'No');
  const startVal = x.downtime_start || x.start || '';
  const detectedVal = x.time_detected || startVal;
  const actualVal = x.actual_restart || x.end || '';
  const id = String(x.record_id || x.id || ('DT-' + new Date().getTime()));
  return [
    String(x.report_date || x.date || ''),
    String(x.shift || ''),
    String(x.reported_by || x.by || ''),
    String(x.record_type || x.cat || ''),
    String(x.equipment_id || x.tag || ''),
    String(x.affected_line || x.area || ''),
    String(x.incident_description || x.desc || ''),
    String(detectedVal),
    String(lineStopped),
    String(startVal),
    String(x.estimated_restart || ''),
    String(actualVal),
    String(x.status || 'Open'),
    mins,
    String(x.action_taken || ''),
    String(x.handover_actions || ''),
    String(x.follow_up_owner || ''),
    id
  ];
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

  const dtSh = ensureDowntimeSheet();
  const spSh = getOrCreateSheet('Spare_Stock', SP_HEADERS);

  const dtRows = dtSh.getLastRow() > 1
    ? dtSh.getRange(2, 1, dtSh.getLastRow() - 1, DT_HEADERS.length).getValues()
    : [];
  const downtime = dtRows.filter(r => r[0] || r[4] || r[17]).map(rowToDowntimeObj);

  const spRows = spSh.getLastRow() > 1
    ? spSh.getRange(2, 1, spSh.getLastRow() - 1, SP_HEADERS.length).getValues()
    : [];
  const spare = {};
  spRows.forEach(r => {
    if (r[0]) spare[String(r[0])] = { stock: Number(r[1]) || 0, status: String(r[2] || 'Cần Đặt Hàng') };
  });

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cliSpSh = ss.getSheetByName('spare_parts');

  return jsonOut({
    ok: true,
    updatedAt: new Date().toISOString(),
    downtime: downtime,
    spare: spare,
    downtime_logs: downtime,
    spare_parts: cliSpSh ? sheetToObjects(cliSpSh) : []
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

    // A) Downtime sync (both PRO 130/136 `downtime` and CLI `downtime_logs` write to the same 17-col `Downtime` tab!)
    const incomingDt = [].concat(
      Array.isArray(body.downtime) ? body.downtime : [],
      Array.isArray(body.downtime_logs) ? body.downtime_logs : []
    );
    if (incomingDt.length > 0 || Array.isArray(body.deletedIds)) {
      const sh = ensureDowntimeSheet();
      const map = {};
      if (sh.getLastRow() > 1) {
        sh.getRange(2, 1, sh.getLastRow() - 1, DT_HEADERS.length).getValues().forEach(r => {
          const rid = String(r[17] || '');
          if (rid) map[rid] = r;
        });
      }
      (body.deletedIds || []).forEach(id => { delete map[String(id)]; });
      incomingDt.forEach(x => {
        if (!x) return;
        const row = objToDowntimeRow(x);
        map[row[17]] = row;
        pushedDt++;
      });
      const outRows = Object.values(map);
      if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, DT_HEADERS.length).clearContent();
      if (outRows.length > 0) {
        sh.getRange(2, 1, outRows.length, DT_HEADERS.length).setValues(outRows);
      }
      styleDowntimeSheet(sh);
    }

    // B) PRO 130 / PRO 136 Spare_Stock sync
    if (body.spare && typeof body.spare === 'object' && !Array.isArray(body.spare)) {
      const sh = getOrCreateSheet('Spare_Stock', SP_HEADERS);
      const map = {};
      if (sh.getLastRow() > 1) {
        sh.getRange(2, 1, sh.getLastRow() - 1, SP_HEADERS.length).getValues().forEach(r => {
          if (r[0]) map[String(r[0])] = r;
        });
      }
      Object.keys(body.spare).forEach(sku => {
        const item = body.spare[sku] || {};
        map[String(sku)] = [String(sku), Number(item.stock) || 0, String(item.status || 'Cần Đặt Hàng'), now];
        pushedSp++;
      });
      const outRows = Object.values(map);
      if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, SP_HEADERS.length).clearContent();
      if (outRows.length > 0) sh.getRange(2, 1, outRows.length, SP_HEADERS.length).setValues(outRows);
      styleGenericSheet(sh, SP_HEADERS.length, 3);
    }

    // C) CLI full spare_parts catalog sync
    if (Array.isArray(body.spare_parts) && body.spare_parts.length > 0) {
      const sh = getOrCreateSheet('spare_parts', CLI_SPARE_HEADERS);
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
      styleGenericSheet(sh, CLI_SPARE_HEADERS.length, 0);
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
