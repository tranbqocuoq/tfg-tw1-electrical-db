/**
 * THAI VIET CORPORATION — TFG VIETNAM ELECTRICAL 2-WAY AUTO-SYNC + GEMINI AI PROXY + RBAC USERS (v9)
 * ===================================================================================================
 * 1. Đồng bộ 2 chiều Downtime (17 cột song ngữ chuẩn TVC, ngày dd/MM/yyyy không GMT) & Spare Stock.
 * 2. Quản trị Phân quyền đa tài khoản (tab Users): Admin thêm/sửa/xóa User & bật/tắt 10 quyền chi tiết từ điện thoại.
 * 3. AI Proxy bảo mật (action: 'ai_ask' | 'ai_parse_downtime'):
 *    - Đọc GEMINI_API_KEY từ Project Settings -> Script Properties (không lộ key trong APK/GitHub)
 *      hoặc nhận key trực tiếp tùy chọn từ thiết bị.
 *    - Gọi Gemini Interactions API v1 (model: gemini-4-hydrogen / gemini-4-neon).
 */

const SECRET_KEY = 'TFG_TW1_SYNC_2026';
const DT_HEADER_ROW = 5;
const DT_DATA_START_ROW = 6;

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

const USER_HEADERS = [
  'Username\nTài khoản',
  'Full Name\nHọ và tên',
  'Role\nVai trò',
  'PIN Hash\nMã PIN',
  'Status\nTrạng thái',
  'DT Add\nGhi sự cố',
  'DT Edit\nSửa sự cố',
  'DT Del\nXóa sự cố',
  'Spare\nKho phụ tùng',
  'Ops\nĐóng cắt MDB/3D',
  'Machine\nSổ máy / 3D',
  'Audit\nKiểm tra Audit',
  'AI\nTrợ lý AI',
  'Sheets\nCấu hình Sync',
  'Admin\nQuản trị User',
  'Updated At\nCập nhật'
];

function hashPinServer(pin) {
  let h = 2166136261;
  const s = 'TFG_P143_' + String(pin || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 'h1:' + (h >>> 0).toString(16);
}

function yesNo(v) {
  if (v === true) return 'Yes';
  if (v === false) return 'No';
  return /^(yes|true|1|có|co|on)$/i.test(String(v || '').trim()) ? 'Yes' : 'No';
}

function isYes(v) {
  if (v === true) return true;
  return /^(yes|true|1|có|co|on)$/i.test(String(v || '').trim());
}

function ensureUsersSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Users');
  if (!sh) {
    sh = ss.insertSheet('Users');
    sh.getRange(1, 1, 1, USER_HEADERS.length).setValues([USER_HEADERS]);
  } else if (sh.getLastRow() === 0) {
    sh.getRange(1, 1, 1, USER_HEADERS.length).setValues([USER_HEADERS]);
  }
  if (sh.getLastRow() <= 1) {
    const now = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
    const defaults = [
      ['admin', 'Quản trị viên (Admin)', 'admin', hashPinServer('8888'), 'Active', 'Yes', 'Yes', 'Yes', 'Yes', 'Yes', 'Yes', 'Yes', 'Yes', 'Yes', 'Yes', now],
      ['operator', 'Vận hành Ca trực', 'operator', hashPinServer('1234'), 'Active', 'Yes', 'Yes', 'No', 'No', 'No', 'No', 'No', 'Yes', 'No', 'No', now]
    ];
    sh.getRange(2, 1, defaults.length, USER_HEADERS.length).setValues(defaults);
  }
  return sh;
}

function styleUsersSheet(sh) {
  const numCols = USER_HEADERS.length;
  sh.getRange(1, 1, 1, numCols)
    .setValues([USER_HEADERS])
    .setBackground('#1B365D').setFontColor('#FFFFFF').setFontWeight('bold')
    .setFontFamily('Arial').setFontSize(9).setHorizontalAlignment('center')
    .setVerticalAlignment('middle').setWrap(true);
  sh.setRowHeight(1, 38);
  sh.setFrozenRows(1);

  const lastRow = sh.getLastRow();
  if (lastRow <= 1) return;
  sh.getRange(2, 1, lastRow - 1, numCols)
    .setFontFamily('Arial').setFontSize(9.5).setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#E2E8F0', SpreadsheetApp.BorderStyle.SOLID);
  sh.getRange(2, 4, lastRow - 1, 1).setNumberFormat('@');
  sh.getRange(2, 3, lastRow - 1, 13).setHorizontalAlignment('center');

  for (let r = 2; r <= lastRow; r++) {
    sh.getRange(r, 1, 1, numCols).setBackground(r % 2 === 0 ? '#FFFFFF' : '#F8FAFC');
    const roleCell = sh.getRange(r, 3);
    const roleVal = String(roleCell.getValue() || '').toLowerCase();
    if (roleVal === 'admin') roleCell.setBackground('#FEF3C7').setFontColor('#B45309').setFontWeight('bold');
    else if (roleVal === 'engineer') roleCell.setBackground('#DBEAFE').setFontColor('#1D4ED8').setFontWeight('bold');
    else if (roleVal === 'operator') roleCell.setBackground('#DCFCE7').setFontColor('#15803D').setFontWeight('bold');
    else roleCell.setBackground('#F1F5F9').setFontColor('#475569').setFontWeight('bold');

    const stCell = sh.getRange(r, 5);
    const stVal = String(stCell.getValue() || '');
    if (/lock|khóa|inactive|no/i.test(stVal)) {
      stCell.setBackground('#FEE2E2').setFontColor('#B91C1C').setFontWeight('bold');
    } else {
      stCell.setBackground('#DCFCE7').setFontColor('#15803D').setFontWeight('bold');
    }

    for (let c = 6; c <= 15; c++) {
      const pc = sh.getRange(r, c);
      if (isYes(pc.getValue())) pc.setFontColor('#15803D').setFontWeight('bold');
      else pc.setFontColor('#94A3B8');
    }
    sh.setRowHeight(r, 28);
  }
  const widths = [115, 165, 95, 125, 90, 75, 75, 75, 85, 95, 85, 85, 75, 85, 85, 130];
  widths.forEach((w, i) => sh.setColumnWidth(i + 1, w));
}

function rowToUserObj(r) {
  const uname = String(r[0] || '').trim().toLowerCase();
  const role = String(r[2] || 'operator').trim().toLowerCase();
  const st = String(r[4] || 'Active').trim();
  const active = !/lock|khóa|inactive|false|no/i.test(st);
  return {
    username: uname,
    fullName: String(r[1] || uname),
    role: role,
    pinHash: String(r[3] || '').trim(),
    active: active,
    perms: {
      perm_dt_add: isYes(r[5]),
      perm_dt_edit: isYes(r[6]),
      perm_dt_del: isYes(r[7]),
      perm_spare: isYes(r[8]),
      perm_ops: isYes(r[9]),
      perm_machine: isYes(r[10]),
      perm_audit: isYes(r[11]),
      perm_ai: isYes(r[12]),
      perm_sheets: isYes(r[13]),
      perm_admin: isYes(r[14])
    },
    updatedAt: String(r[15] || '')
  };
}

function objToUserRow(u) {
  const uname = String(u.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const role = String(u.role || 'operator').trim().toLowerCase();
  const rawPin = String(u.pinHash || u.pin || '').trim();
  const pinHash = rawPin ? (rawPin.indexOf('h1:') === 0 ? rawPin : hashPinServer(rawPin)) : hashPinServer('1234');
  const p = u.perms || {};
  const isAdm = role === 'admin' || !!p.perm_admin;
  const now = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
  return [
    uname,
    String(u.fullName || uname).trim(),
    role,
    pinHash,
    u.active === false ? 'Locked' : 'Active',
    yesNo(isAdm ? true : p.perm_dt_add),
    yesNo(isAdm ? true : p.perm_dt_edit),
    yesNo(isAdm ? true : p.perm_dt_del),
    yesNo(isAdm ? true : p.perm_spare),
    yesNo(isAdm ? true : p.perm_ops),
    yesNo(isAdm ? true : p.perm_machine),
    yesNo(isAdm ? true : p.perm_audit),
    yesNo(isAdm ? true : p.perm_ai),
    yesNo(isAdm ? true : p.perm_sheets),
    yesNo(p.perm_admin || role === 'admin'),
    now
  ];
}

function jsonOut(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function isAuthorized(keyVal) {
  return String(keyVal || '') === SECRET_KEY;
}

function buildDowntimeChrome(sheet) {
  const numCols = DT_HEADERS.length;
  // Clear merges in top 5 rows cleanly before rebuilding
  sheet.getRange(1, 1, 5, numCols).breakApart().clearFormat().clearContent();

  // Row 1: Title + As of timestamp
  sheet.getRange('A1:I1').merge()
    .setValue('TVC Engineering Shift Incident Log / Nhật ký sự cố kỹ thuật theo ca')
    .setFontFamily('Arial').setFontSize(14).setFontWeight('bold').setFontColor('#0F2942')
    .setVerticalAlignment('middle').setHorizontalAlignment('left');

  sheet.getRange('J1').setValue('As of / Mốc tạm tính')
    .setFontFamily('Arial').setFontSize(9.5).setFontWeight('bold').setFontColor('#334155')
    .setVerticalAlignment('middle').setHorizontalAlignment('right');

  sheet.getRange('K1:L1').merge()
    .setFormula('=TODAY()')
    .setNumberFormat('dd/MM/yyyy')
    .setBackground('#E0F2FE').setFontFamily('Arial').setFontSize(10).setFontWeight('bold').setFontColor('#0369A1')
    .setVerticalAlignment('middle').setHorizontalAlignment('center')
    .setBorder(true, true, true, true, false, false, '#7DD3FC', SpreadsheetApp.BorderStyle.SOLID);

  sheet.getRange('M1:R1').merge()
    .setValue('THAI VIET CORPORATION • TFG VIETNAM TW1 & TW2')
    .setFontFamily('Arial').setFontSize(9).setFontWeight('bold').setFontColor('#B91C1C')
    .setVerticalAlignment('middle').setHorizontalAlignment('right');

  // Row 2: English instructions
  sheet.getRange('A2:I2').merge()
    .setValue('For each incident, use one row per affected line. Update the same row at handover. If there is no new incident, complete columns A–D only.')
    .setFontFamily('Arial').setFontSize(8.5).setFontColor('#475569').setVerticalAlignment('middle');
  sheet.getRange('J2:R2').merge()
    .setValue('Enter dates and times (HH:MM). While the line is down, enter estimated restart. Downtime calculates automatically when actual restart is entered.')
    .setFontFamily('Arial').setFontSize(8.5).setFontColor('#475569').setVerticalAlignment('middle');

  // Row 3: Vietnamese instructions
  sheet.getRange('A3:I3').merge()
    .setValue('Mỗi sự cố ghi một dòng cho từng dây chuyền bị ảnh hưởng. Ca sau cập nhật trên dòng đó. Ca không có sự cố mới chỉ nhập các cột A–D.')
    .setFontFamily('Arial').setFontSize(8.5).setFontColor('#64748B').setFontStyle('italic').setVerticalAlignment('middle');
  sheet.getRange('J3:R3').merge()
    .setValue('Nhập ngày và giờ (vd: 08:40). Khi đang dừng, ghi dự kiến chạy lại. Số phút dừng và trạng thái sẽ tự cập nhật gọn gàng khi chốt giờ chạy lại thực tế.')
    .setFontFamily('Arial').setFontSize(8.5).setFontColor('#64748B').setFontStyle('italic').setVerticalAlignment('middle');

  // Row 4: 5 Color-Coded Section Group Super-Headers (exact match to template!)
  const groups = [
    { range: 'A4:D4', text: 'Shift details\nThông tin ca', bg: '#FCE8D5', fg: '#7C2D12' },
    { range: 'E4:H4', text: 'Incident and impact\nSự cố và ảnh hưởng', bg: '#FDE6D0', fg: '#7C2D12' },
    { range: 'I4:L4', text: 'Stop and restart\nDừng và chạy lại', bg: '#FBE3C6', fg: '#7C2D12' },
    { range: 'M4:N4', text: 'Calculated fields\nTự động tính', bg: '#DBEAFE', fg: '#1E40AF' },
    { range: 'O4:Q4', text: 'Response and handover\nXử lý và bàn giao', bg: '#FCE8D5', fg: '#7C2D12' },
    { range: 'R4:R4', text: 'Sync\nĐồng bộ', bg: '#E2E8F0', fg: '#334155' }
  ];
  groups.forEach(g => {
    sheet.getRange(g.range).merge()
      .setValue(g.text)
      .setBackground(g.bg).setFontColor(g.fg)
      .setFontFamily('Arial').setFontSize(9).setFontWeight('bold')
      .setHorizontalAlignment('left').setVerticalAlignment('middle').setWrap(true)
      .setBorder(true, true, true, true, false, false, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);
  });

  // Row 5: Deep Navy Column Headers (#1B365D)
  sheet.getRange(DT_HEADER_ROW, 1, 1, numCols)
    .setValues([DT_HEADERS])
    .setBackground('#1B365D').setFontColor('#FFFFFF')
    .setFontFamily('Arial').setFontSize(9).setFontWeight('bold')
    .setHorizontalAlignment('center').setVerticalAlignment('middle').setWrap(true)
    .setBorder(true, true, true, true, true, true, '#334E7B', SpreadsheetApp.BorderStyle.SOLID);

  sheet.setRowHeight(1, 30);
  sheet.setRowHeight(2, 19);
  sheet.setRowHeight(3, 19);
  sheet.setRowHeight(4, 30);
  sheet.setRowHeight(5, 42);
  sheet.setFrozenRows(DT_HEADER_ROW);
  sheet.setFrozenColumns(0);

  // Set crisp column widths matching the screenshot proportions
  const widths = [100, 115, 110, 155, 155, 155, 290, 95, 105, 95, 100, 100, 145, 100, 260, 220, 140, 130];
  widths.forEach((w, idx) => sheet.setColumnWidth(idx + 1, w));
}

function applyDowntimeDropdownsAndStyles(sheet) {
  const numCols = DT_HEADERS.length;
  const lastRow = Math.max(sheet.getLastRow(), DT_DATA_START_ROW + 29);

  // Data validation dropdowns for Shift, Record Type, Line Stopped?
  const shiftRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Shift 1 / Ca 1', 'Shift 2 / Ca 2', 'Shift 3 / Ca 3'], true)
    .setAllowInvalid(true).build();
  const typeRule = SpreadsheetApp.newDataValidation()
    .requireValueInList([
      'Machinery / Máy móc',
      'Electrical / Hệ thống điện',
      'Utilities / Hệ thống phụ trợ',
      'RMU',
      'PLC / Sensor',
      'Planned PM / Bảo trì kế hoạch',
      'No incident / Không có sự cố'
    ], true).setAllowInvalid(true).build();
  const stopRule = SpreadsheetApp.newDataValidation()
    .requireValueInList(['Yes / Có', 'No / Không'], true)
    .setAllowInvalid(true).build();

  const rowCount = lastRow - DT_DATA_START_ROW + 1;
  sheet.getRange(DT_DATA_START_ROW, 2, rowCount, 1).setDataValidation(shiftRule);
  sheet.getRange(DT_DATA_START_ROW, 4, rowCount, 1).setDataValidation(typeRule);
  sheet.getRange(DT_DATA_START_ROW, 9, rowCount, 1).setDataValidation(stopRule);

  // Clean grid styling for populated data rows
  const actualLast = sheet.getLastRow();
  if (actualLast < DT_DATA_START_ROW) return;

  const dataRowCount = actualLast - DT_DATA_START_ROW + 1;
  // Clean existing raw Date/GMT values in Col A (date) & Cols H,J,K,L (time) to crisp dd/MM/yyyy & HH:mm plain text
  const curVals = sheet.getRange(DT_DATA_START_ROW, 1, dataRowCount, numCols).getValues();
  for (let i = 0; i < curVals.length; i++) {
    curVals[i][0] = fmtDateOnly(curVals[i][0]);
    curVals[i][7] = fmtTimeOnly(curVals[i][7]);
    curVals[i][9] = fmtTimeOnly(curVals[i][9]);
    curVals[i][10] = fmtTimeOnly(curVals[i][10]);
    curVals[i][11] = fmtTimeOnly(curVals[i][11]);
  }
  sheet.getRange(DT_DATA_START_ROW, 1, dataRowCount, 1).setNumberFormat('@');
  sheet.getRange(DT_DATA_START_ROW, 8, dataRowCount, 1).setNumberFormat('@');
  sheet.getRange(DT_DATA_START_ROW, 10, dataRowCount, 3).setNumberFormat('@');
  sheet.getRange(DT_DATA_START_ROW, 1, dataRowCount, numCols).setValues(curVals);

  const fullDataRange = sheet.getRange(DT_DATA_START_ROW, 1, dataRowCount, numCols);
  fullDataRange
    .setFontFamily('Arial').setFontSize(9.5).setFontColor('#0F172A')
    .setVerticalAlignment('middle').setWrap(true)
    .setBorder(true, true, true, true, true, true, '#E2E8F0', SpreadsheetApp.BorderStyle.SOLID);

  for (let r = DT_DATA_START_ROW; r <= actualLast; r++) {
    const baseBg = (r % 2 === 0) ? '#FFFFFF' : '#F8FAFC';
    sheet.getRange(r, 1, 1, numCols).setBackground(baseBg);

    // Center compact columns (A, B, H, I, J, K, L, M, N)
    sheet.getRange(r, 1, 1, 2).setHorizontalAlignment('center');
    sheet.getRange(r, 8, 1, 7).setHorizontalAlignment('center');

    // Soft ice-blue tint for Calculated columns M & N
    sheet.getRange(r, 13, 1, 2).setBackground('#EFF6FF');
    sheet.getRange(r, 14).setFontWeight('bold').setFontColor('#0F2942');

    // Line stopped? (Col I) highlight
    const stopVal = String(sheet.getRange(r, 9).getValue() || '');
    if (/yes|có/i.test(stopVal)) {
      sheet.getRange(r, 9).setFontColor('#B91C1C').setFontWeight('bold');
    } else if (/no|không/i.test(stopVal)) {
      sheet.getRange(r, 9).setFontColor('#15803D');
    }

    // Status (Col M) executive color badge
    const stCell = sheet.getRange(r, 13);
    const stVal = String(stCell.getValue() || '');
    if (/open|đang dừng|đang xử lý|check|kiểm tra|down/i.test(stVal)) {
      stCell.setBackground('#FEE2E2').setFontColor('#B91C1C').setFontWeight('bold');
    } else if (/closed|resolved|hoàn tất|đã chạy lại|done/i.test(stVal)) {
      stCell.setBackground('#DCFCE7').setFontColor('#15803D').setFontWeight('bold');
    } else if (/monitor|theo dõi|handover|chờ/i.test(stVal)) {
      stCell.setBackground('#FEF3C7').setFontColor('#B45309').setFontWeight('bold');
    }

    sheet.setRowHeight(r, 34);
  }
}

function ensureDowntimeSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName('Downtime');
  if (!sh) {
    sh = ss.insertSheet('Downtime');
    buildDowntimeChrome(sh);
    return sh;
  }

  // Migrate legacy v3 sheet (headers on row 1) cleanly to v4 (headers on row 5) without losing existing data!
  const row5A = sh.getLastRow() >= DT_HEADER_ROW ? String(sh.getRange(DT_HEADER_ROW, 1).getValue() || '') : '';
  if (row5A.indexOf('Report date') === -1) {
    let existingRows = [];
    const row1A = sh.getLastRow() >= 1 ? String(sh.getRange(1, 1).getValue() || '') : '';
    if (row1A.indexOf('Report date') !== -1 && sh.getLastRow() > 1) {
      existingRows = sh.getRange(2, 1, sh.getLastRow() - 1, Math.min(sh.getLastColumn(), DT_HEADERS.length)).getValues()
        .filter(r => r.some(c => c !== ''));
    }
    sh.clear();
    buildDowntimeChrome(sh);
    if (existingRows.length > 0) {
      const padded = existingRows.map(r => {
        const out = new Array(DT_HEADERS.length).fill('');
        for (let i = 0; i < Math.min(r.length, DT_HEADERS.length); i++) out[i] = r[i];
        return out;
      });
      sh.getRange(DT_DATA_START_ROW, 1, padded.length, DT_HEADERS.length).setValues(padded);
    }
    applyDowntimeDropdownsAndStyles(sh);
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

function styleGenericSheet(sheet, numCols, statusColIdx) {
  sheet.getRange(1, 1, 1, numCols)
    .setBackground('#1B365D').setFontColor('#FFFFFF').setFontWeight('bold')
    .setFontFamily('Arial').setFontSize(9.5).setHorizontalAlignment('center')
    .setVerticalAlignment('middle').setWrap(true);
  sheet.setRowHeight(1, 34);
  sheet.setFrozenRows(1);

  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;
  sheet.getRange(2, 1, lastRow - 1, numCols)
    .setFontFamily('Arial').setFontSize(9.5).setVerticalAlignment('middle')
    .setBorder(true, true, true, true, true, true, '#E2E8F0', SpreadsheetApp.BorderStyle.SOLID);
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

function formatAllSheets() {
  const dtSh = ensureDowntimeSheet();
  buildDowntimeChrome(dtSh);
  applyDowntimeDropdownsAndStyles(dtSh);

  const spSh = getOrCreateSheet('Spare_Stock', SP_HEADERS);
  spSh.getRange(1, 1, 1, SP_HEADERS.length).setValues([SP_HEADERS]);
  styleGenericSheet(spSh, SP_HEADERS.length, 3);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const cliSp = ss.getSheetByName('spare_parts');
  if (cliSp) styleGenericSheet(cliSp, Math.max(cliSp.getLastColumn(), CLI_SPARE_HEADERS.length), 0);

  const usrSh = ensureUsersSheet();
  styleUsersSheet(usrSh);
}

function normalizeShift(v) {
  const s = String(v || '').trim();
  if (/1/.test(s)) return 'Shift 1 / Ca 1';
  if (/2/.test(s)) return 'Shift 2 / Ca 2';
  if (/3/.test(s)) return 'Shift 3 / Ca 3';
  return s || 'Shift 1 / Ca 1';
}

function normalizeStop(v, mins) {
  const s = String(v || '').trim();
  if (/^yes|có/i.test(s)) return 'Yes / Có';
  if (/^no|không/i.test(s)) return 'No / Không';
  return mins > 0 ? 'Yes / Có' : 'No / Không';
}

function normalizeStatus(v) {
  const s = String(v || '').trim();
  if (/^closed|resolved|hoàn tất|done/i.test(s)) return 'Resolved / Đã chạy lại';
  if (/^open|đang xử lý|down/i.test(s)) return 'Down / Đang dừng';
  if (/^monitor|theo dõi|handover/i.test(s)) return 'Handover / Theo dõi';
  return s || 'Resolved / Đã chạy lại';
}

function fmtDateOnly(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) {
    return Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy');
  }
  const s = String(v).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[3] + '/' + iso[2] + '/' + iso[1];
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) return ('0' + dmy[1]).slice(-2) + '/' + ('0' + dmy[2]).slice(-2) + '/' + dmy[3];
  const parsed = new Date(s);
  if (!isNaN(parsed.getTime())) {
    return Utilities.formatDate(parsed, 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy');
  }
  return s.replace(/\s*GMT.*$/i, '').trim();
}

function fmtTimeOnly(v) {
  if (v === null || v === undefined || v === '') return '';
  if (Object.prototype.toString.call(v) === '[object Date]' && !isNaN(v.getTime())) {
    return Utilities.formatDate(v, 'Asia/Ho_Chi_Minh', 'HH:mm');
  }
  const s = String(v).trim();
  if (/^n\/a$/i.test(s)) return 'n/a';
  const hm = s.match(/(\d{1,2})\s*[:hH]\s*(\d{2})/);
  if (hm) return ('0' + hm[1]).slice(-2) + ':' + hm[2];
  return s.replace(/\s*GMT.*$/i, '').trim();
}

function rowToDowntimeObj(r) {
  const cleanDate = fmtDateOnly(r[0]);
  const cleanDet = fmtTimeOnly(r[7]);
  const cleanStart = fmtTimeOnly(r[9]);
  const cleanEst = fmtTimeOnly(r[10]);
  const cleanAct = fmtTimeOnly(r[11]);
  const id = String(r[17] || ('DT-' + cleanDate + '-' + String(r[4] || '')));
  return {
    id: id,
    date: cleanDate,
    shift: String(r[1] || ''),
    by: String(r[2] || ''),
    cat: String(r[3] || ''),
    tag: String(r[4] || ''),
    area: String(r[5] || ''),
    desc: String(r[6] || ''),
    start: cleanStart || cleanDet,
    end: cleanAct || cleanEst,
    status: String(r[12] || 'Down / Đang dừng'),
    mins: Number(r[13]) || 0,
    sku: '',
    record_id: id,
    report_date: cleanDate,
    reported_by: String(r[2] || ''),
    record_type: String(r[3] || ''),
    equipment_id: String(r[4] || ''),
    affected_line: String(r[5] || ''),
    incident_description: String(r[6] || ''),
    time_detected: cleanDet,
    line_stopped: String(r[8] || 'Yes / Có'),
    downtime_start: cleanStart,
    estimated_restart: cleanEst,
    actual_restart: cleanAct,
    downtime_min: Number(r[13]) || 0,
    action_taken: String(r[14] || ''),
    handover_actions: String(r[15] || ''),
    follow_up_owner: String(r[16] || '')
  };
}

function objToDowntimeRow(x) {
  const mins = Number(x.downtime_min !== undefined ? x.downtime_min : x.mins) || 0;
  const startVal = fmtTimeOnly(x.downtime_start || x.start || '');
  const detectedVal = fmtTimeOnly(x.time_detected || startVal);
  const estVal = fmtTimeOnly(x.estimated_restart || '');
  const actualVal = fmtTimeOnly(x.actual_restart || x.end || '');
  const id = String(x.record_id || x.id || ('DT-' + new Date().getTime()));
  return [
    fmtDateOnly(x.report_date || x.date || ''),
    normalizeShift(x.shift),
    String(x.reported_by || x.by || ''),
    String(x.record_type || x.cat || 'Machinery / Máy móc'),
    String(x.equipment_id || x.tag || ''),
    String(x.affected_line || x.area || ''),
    String(x.incident_description || x.desc || ''),
    detectedVal,
    normalizeStop(x.line_stopped, mins),
    startVal,
    estVal,
    actualVal,
    normalizeStatus(x.status),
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

  const dtRows = dtSh.getLastRow() >= DT_DATA_START_ROW
    ? dtSh.getRange(DT_DATA_START_ROW, 1, dtSh.getLastRow() - DT_DATA_START_ROW + 1, DT_HEADERS.length).getValues()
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

  const usrSh = ensureUsersSheet();
  const usrRows = usrSh.getLastRow() > 1
    ? usrSh.getRange(2, 1, usrSh.getLastRow() - 1, USER_HEADERS.length).getValues()
    : [];
  const users = usrRows.filter(r => String(r[0] || '').trim() !== '').map(rowToUserObj);

  return jsonOut({
    ok: true,
    updatedAt: new Date().toISOString(),
    downtime: downtime,
    spare: spare,
    users: users,
    downtime_logs: downtime,
    spare_parts: cliSpSh ? sheetToObjects(cliSpSh) : []
  });
}

function callGeminiInteractions(apiKey, systemInstruction, userPrompt, requestedModel) {
  const allowedModels = {
    'gemini-4-hydrogen': true,
    'gemini-4-neon': true,
    'gemini-3.5-flash-lite': true
  };
  const model = allowedModels[requestedModel] ? requestedModel : 'gemini-4-hydrogen';
  const endpoint = 'https://generativelanguage.googleapis.com/v1/interactions';
  const payload = {
    model: model,
    system_instruction: systemInstruction,
    input: userPrompt,
    store: false
  };
  const resp = UrlFetchApp.fetch(endpoint, {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-goog-api-key': apiKey },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  const code = resp.getResponseCode();
  const txt = resp.getContentText();
  if (code < 200 || code >= 300) {
    throw new Error('Gemini API HTTP ' + code + ': ' + txt.slice(0, 260));
  }
  const data = JSON.parse(txt);
  const parts = [];
  if (Array.isArray(data.steps)) {
    data.steps.forEach(st => {
      if (st && st.type === 'model_output' && Array.isArray(st.content)) {
        st.content.forEach(c => { if (c && c.type === 'text' && c.text) parts.push(c.text); });
      }
    });
  }
  if (!parts.length && Array.isArray(data.outputs)) {
    data.outputs.forEach(o => { if (o && o.text) parts.push(o.text); });
  }
  return { text: parts.join('\n').trim(), model: model };
}

function handleAiRequest(body) {
  const scriptKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || '';
  const apiKey = String(body.geminiApiKey || scriptKey || '').trim();
  const lang = String(body.lang || 'vi').toLowerCase() === 'en' ? 'en' : 'vi';
  if (!apiKey) {
    return jsonOut({
      ok: false,
      needApiKey: true,
      error: lang === 'en'
        ? 'GEMINI_API_KEY is not configured in Apps Script (Project Settings -> Script Properties) or in App AI Settings.'
        : 'Chưa cấu hình GEMINI_API_KEY trong Apps Script (Project Settings -> Script Properties) hoặc trong mục Cài đặt AI của App.'
    });
  }

  const question = String(body.question || '').trim();
  const contextText = String(body.context || '').slice(0, 20000);
  const historyText = String(body.history || '').slice(0, 4000);
  const requestedModel = String(body.model || 'gemini-4-hydrogen');
  if (!question) {
    return jsonOut({ ok: false, error: lang === 'en' ? 'Please enter a question or incident description.' : 'Vui lòng nhập câu hỏi hoặc mô tả sự cố.' });
  }

  if (body.action === 'ai_parse_downtime') {
    const todayStr = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy');
    const sys = [
      'You are an industrial maintenance data-entry assistant for Thai Viet Corporation (TFG Vietnam TW1/TW2) TVC Engineering Shift Incident Log (17 columns).',
      'Extract fields from the engineer description into EXACTLY ONE valid JSON object (NO markdown ```json fences) with keys:',
      'report_date (dd/MM/yyyy, default ' + todayStr + '), shift ("Shift 1 / Ca 1" | "Shift 2 / Ca 2" | "Shift 3 / Ca 3"), reported_by, record_type ("Machinery / Máy móc" | "Electrical / Hệ thống điện" | "Utilities / Hệ thống phụ trợ" | "RMU" | "PLC / Sensor" | "Planned PM / Bảo trì kế hoạch" | "No incident / Không có sự cố"), equipment_id, affected_line, incident_description, time_detected (HH:mm), line_stopped ("Yes / Có" | "No / Không"), downtime_start (HH:mm or "n/a"), estimated_restart (HH:mm or ""), actual_restart (HH:mm or ""), status ("Resolved / Đã chạy lại" | "Down / Đang dừng" | "Handover / Theo dõi" | "Running / Không dừng"), action_taken, handover_actions, follow_up_owner.',
      'Cross-reference the provided plant context to fill accurate Equipment ID and Affected Line if mentioned implicitly.'
    ].join(' ');
    const prompt = 'Plant Context:\n' + contextText + '\n\nEngineer Note:\n' + question;
    const res = callGeminiInteractions(apiKey, sys, prompt, 'gemini-4-hydrogen');
    const cleaned = res.text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    const parsed = JSON.parse(cleaned);
    return jsonOut({ ok: true, mode: 'ai_parse_downtime', parsed: parsed, model: res.model });
  }

  // Deep Technical Electrical Engineering Copilot (bilingual VI / EN)
  const sys = lang === 'en'
    ? [
        'You are the Chief Electrical Engineering AI Copilot for Thai Viet Corporation (TFG Vietnam Feedmill TW1 & TW2).',
        'Reply in clear, structured, practical Industrial Engineering English using Markdown bullets and bold labels.',
        'Ground EVERY answer in the real plant context provided (MDB1–MDB3 feeders, 3D devices, P2_REG registry, Spare Parts inventory, and 59+ real Downtime logs).',
        'When an equipment or feeder tag is queried, provide a structured breakdown: (1) Identification & Panel Location (MDB, Feeder, Column/Face, Power kW, Drawing Sheet), (2) OUTSIDE & INSIDE Hardware Specs (Tagname, Pilot Lamps XA2, Breaker/MCCB, Contactor, Overload/VFD, Cable), (3) Compatible Spare Parts in Stock, (4) Historical Downtime Patterns & Root Causes, and (5) Practical Safe Troubleshooting / LOTO Steps.',
        'Always write exact equipment/feeder tags (e.g., BS1034, HM1117, SF221) so the app auto-generates 3D Fly-To buttons.'
      ].join(' ')
    : [
        'Bạn là Trợ lý Kỹ sư Trưởng Điện (TVC Electrical AI Copilot) của nhà máy thức ăn chăn nuôi Thai Viet Corporation (TFG Vietnam TW1 & TW2).',
        'Trả lời chi tiết, mạch lạc, thực chiến bằng Tiếng Việt (dùng gạch đầu dòng và chữ **in đậm** rõ ràng) dựa 100% trên dữ liệu thật của nhà máy được cung cấp (537 ngăn lộ MDB1–MDB3, 1.623 thiết bị P2_REG/3D, 76 phụ tùng kho Spare và lịch sử Downtime thực tế).',
        'Khi người dùng tra cứu 1 thiết bị hoặc ngăn lộ cụ thể, trình bày đủ 5 mục rõ ràng: (1) Định danh & Vị trí tủ (MDB, Ngăn lộ, Cột/Mặt tủ, Công suất kW, Tờ bản vẽ), (2) Chi tiết OUTSIDE & INSIDE (Nhãn tag, Đèn báo XA2, CB/MCCB, Contactor, Rơ-le nhiệt/VFD, Cáp), (3) Phụ tùng thay thế tương thích trong kho, (4) Lịch sử sự cố Downtime liên quan (nếu có), và (5) Gợi ý kiểm tra / xử lý an toàn điện (LOTO, đo dòng 3 pha, cách điện).',
        'Luôn viết đúng mã thiết bị/feeder (vd: BS1034, HM1117, SF221) để app tự sinh nút bay camera 3D.'
      ].join(' ');

  const prompt = (historyText ? ('Previous conversation:\n' + historyText + '\n\n') : '') +
    'Matched Real Plant Data:\n' + contextText +
    '\n\nCurrent Engineer Question:\n' + question;
  const res = callGeminiInteractions(apiKey, sys, prompt, requestedModel);
  return jsonOut({ ok: true, mode: 'ai_ask', answer: res.text, model: res.model });
}

function doPost(e) {
  try {
    const rawBody = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const preKey = rawBody.key || rawBody.secretKey || '';
    if (rawBody.action === 'ai_ask' || rawBody.action === 'ai_parse_downtime') {
      if (!isAuthorized(preKey)) {
        return jsonOut({ ok: false, error: 'Sai SECRET_KEY' });
      }
      return handleAiRequest(rawBody);
    }
  } catch (aiErr) {
    return jsonOut({ ok: false, error: String(aiErr) });
  }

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
    let pushedUsers = 0;

    if (Array.isArray(body.users) || Array.isArray(body.deletedUsers)) {
      const sh = ensureUsersSheet();
      const map = {};
      if (sh.getLastRow() > 1) {
        sh.getRange(2, 1, sh.getLastRow() - 1, USER_HEADERS.length).getValues().forEach(r => {
          const uname = String(r[0] || '').trim().toLowerCase();
          if (uname) map[uname] = r;
        });
      }
      (body.deletedUsers || []).forEach(u => {
        const k = String(u || '').trim().toLowerCase();
        if (k && k !== 'admin') delete map[k];
      });
      (body.users || []).forEach(u => {
        if (!u || !u.username) return;
        const row = objToUserRow(u);
        if (!row[0]) return;
        // Preserve existing PIN hash if client sent empty pinHash on edit
        if (!u.pin && !u.pinHash && map[row[0]]) {
          row[3] = map[row[0]][3];
        }
        map[row[0]] = row;
        pushedUsers++;
      });
      // Always guarantee at least one active admin exists
      if (!map['admin']) {
        map['admin'] = objToUserRow({ username: 'admin', fullName: 'Quản trị viên (Admin)', role: 'admin', pinHash: hashPinServer('8888'), active: true, perms: { perm_admin: true } });
      }
      const outRows = Object.values(map);
      if (sh.getLastRow() > 1) {
        sh.getRange(2, 1, sh.getLastRow() - 1, USER_HEADERS.length).clearContent();
      }
      if (outRows.length > 0) {
        sh.getRange(2, 1, outRows.length, USER_HEADERS.length).setValues(outRows);
      }
      styleUsersSheet(sh);
    }

    const incomingDt = [].concat(
      Array.isArray(body.downtime) ? body.downtime : [],
      Array.isArray(body.downtime_logs) ? body.downtime_logs : []
    );
    if (incomingDt.length > 0 || Array.isArray(body.deletedIds)) {
      const sh = ensureDowntimeSheet();
      const map = {};
      if (sh.getLastRow() >= DT_DATA_START_ROW) {
        sh.getRange(DT_DATA_START_ROW, 1, sh.getLastRow() - DT_DATA_START_ROW + 1, DT_HEADERS.length)
          .getValues().forEach(r => {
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
      if (sh.getLastRow() >= DT_DATA_START_ROW) {
        sh.getRange(DT_DATA_START_ROW, 1, sh.getLastRow() - DT_DATA_START_ROW + 1, DT_HEADERS.length).clearContent();
      }
      if (outRows.length > 0) {
        sh.getRange(DT_DATA_START_ROW, 1, outRows.length, DT_HEADERS.length).setValues(outRows);
      }
      applyDowntimeDropdownsAndStyles(sh);
    }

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
      pushed_spares: pushedSp,
      pushed_users: pushedUsers
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
