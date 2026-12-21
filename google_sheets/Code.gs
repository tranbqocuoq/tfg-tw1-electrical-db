/**
 * THAI VIET CORPORATION — TFG VIETNAM ELECTRICAL 2-WAY AUTO-SYNC + GEMINI VISION AI PROXY + SERVER-SIDE RBAC (v14)
 * ========================================================================================================
 * 1. Đồng bộ 2 chiều Downtime (17 cột song ngữ chuẩn TVC, ngày dd/MM/yyyy không GMT) & Spare Stock.
 * 2. Chuẩn Đăng nhập / Đăng xuất Doanh nghiệp (OWASP / Industrial SCADA):
 *    - Lưu kín Kho User trong ScriptProperties (KHÔNG lộ tab Users trên Sheets, KHÔNG trả danh sách User qua doGet).
 *    - Băm mật khẩu Salted SHA-256 (s2:<salt>:<hex>, tự động nâng cấp từ h1: cũ khi đăng nhập).
 *    - Cấp Session Token ngẫu nhiên phía Server (12 giờ theo ca / 7 ngày nếu Ghi nhớ), thu hồi Token ngay khi Đăng xuất.
 *    - Quản lý Thiết bị đang đăng nhập (auth_sessions & auth_revoke_session: xem & đăng xuất từng thiết bị riêng lẻ).
 *    - Chống dò mật khẩu (Brute-force lockout: sai 5 lần khóa tạm 5 phút).
 *    - Admin có thể Buộc đăng xuất từng thiết bị hoặc toàn bộ phiên của User & xem Nhật ký Đăng nhập (Audit Log).
 * 3. AI Proxy bảo mật (action: 'ai_ask' | 'ai_parse_downtime'):
 *    - Gemini Interactions API v1 (gemini-4-hydrogen / gemini-4-neon).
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

const USER_VAULT_PROP = 'TVC_RBAC_USERS_VAULT_V1';
const AUTH_SESSIONS_PROP = 'TVC_AUTH_SESSIONS_V1';
const AUTH_FAILS_PROP = 'TVC_AUTH_FAILS_V1';
const AUTH_AUDIT_PROP = 'TVC_AUTH_AUDIT_V1';
const MAX_LOGIN_FAILS = 5;
const LOCKOUT_MS = 5 * 60 * 1000;
const SHIFT_SESSION_MS = 12 * 60 * 60 * 1000;
const REMEMBER_SESSION_MS = 7 * 24 * 60 * 60 * 1000;

const ALL_PAGES_ON = {
  '3d': true, 'elookup': true, 'downtime': true, 'elec_eng': true,
  'cabinets': true, '2d': true, 'flowchart': true, 'network': true,
  'spare': true, 'register': true, 'audit': true, 'ai': true
};

const ROLE_DEFAULT_PAGES = {
  admin: Object.assign({}, ALL_PAGES_ON),
  engineer: Object.assign({}, ALL_PAGES_ON),
  operator: {
    '3d': true, 'elookup': true, 'downtime': true, 'elec_eng': false,
    'cabinets': false, '2d': false, 'flowchart': true, 'network': false,
    'spare': false, 'register': false, 'audit': false, 'ai': true
  },
  viewer: {
    '3d': true, 'elookup': false, 'downtime': false, 'elec_eng': false,
    'cabinets': false, '2d': false, 'flowchart': false, 'network': false,
    'spare': false, 'register': false, 'audit': false, 'ai': false
  }
};

const ROLE_DEFAULT_PERMS = {
  admin: { perm_dt_add: true, perm_dt_edit: true, perm_dt_del: true, perm_spare: true, perm_ops: true, perm_machine: true, perm_audit: true, perm_ai: true, perm_sheets: true, perm_admin: true },
  engineer: { perm_dt_add: true, perm_dt_edit: true, perm_dt_del: false, perm_spare: true, perm_ops: true, perm_machine: true, perm_audit: true, perm_ai: true, perm_sheets: true, perm_admin: false },
  operator: { perm_dt_add: true, perm_dt_edit: true, perm_dt_del: false, perm_spare: false, perm_ops: false, perm_machine: false, perm_audit: false, perm_ai: true, perm_sheets: true, perm_admin: false },
  viewer: { perm_dt_add: false, perm_dt_edit: false, perm_dt_del: false, perm_spare: false, perm_ops: false, perm_machine: false, perm_audit: false, perm_ai: false, perm_sheets: false, perm_admin: false }
};

function bytesToHex(bytes) {
  return bytes.map(b => ('0' + ((b < 0 ? b + 256 : b) & 0xff).toString(16)).slice(-2)).join('');
}

function sha256Hex(str) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(str || ''), Utilities.Charset.UTF_8);
  return bytesToHex(digest);
}

function hashPinLegacy(pin) {
  let h = 2166136261;
  const s = 'TFG_P143_' + String(pin || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return 'h1:' + (h >>> 0).toString(16);
}

function hashPasswordV2(rawPassword, existingSalt) {
  const salt = existingSalt || sha256Hex(Utilities.getUuid() + ':' + new Date().getTime()).slice(0, 16);
  const digest = sha256Hex('TVC_S2_' + salt + ':' + String(rawPassword || ''));
  return 's2:' + salt + ':' + digest;
}

function verifyPasswordHash(storedHash, rawInput) {
  const st = String(storedHash || '').trim();
  const inp = String(rawInput || '').trim();
  if (!st || !inp) return { ok: false, needsUpgrade: false };
  if (st.indexOf('s2:') === 0) {
    const parts = st.split(':');
    if (parts.length !== 3) return { ok: false, needsUpgrade: false };
    const expected = hashPasswordV2(inp, parts[1]);
    return { ok: expected === st, needsUpgrade: false };
  }
  if (st.indexOf('h1:') === 0) {
    const match = (st === hashPinLegacy(inp)) || (st === inp);
    return { ok: match, needsUpgrade: match };
  }
  const plainMatch = st === inp;
  return { ok: plainMatch, needsUpgrade: plainMatch };
}

function sanitizeUserPublic(u, sessionCount) {
  return {
    username: u.username,
    fullName: u.fullName,
    role: u.role,
    active: u.active !== false,
    perms: u.perms || {},
    pages: u.pages || {},
    updatedAt: u.updatedAt || '',
    lastLoginAt: u.lastLoginAt || '',
    activeSessions: typeof sessionCount === 'number' ? sessionCount : 0
  };
}

function appendAuthAudit(eventType, username, actor, detail) {
  try {
    const props = PropertiesService.getScriptProperties();
    const raw = props.getProperty(AUTH_AUDIT_PROP);
    let list = [];
    if (raw) {
      try { list = JSON.parse(raw); } catch (e) { list = []; }
    }
    if (!Array.isArray(list)) list = [];
    list.unshift({
      at: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm:ss'),
      event: String(eventType || ''),
      username: String(username || ''),
      actor: String(actor || username || ''),
      detail: String(detail || '')
    });
    if (list.length > 120) list = list.slice(0, 120);
    props.setProperty(AUTH_AUDIT_PROP, JSON.stringify(list));
  } catch (e) {}
}

function loadAuthAudit() {
  try {
    const raw = PropertiesService.getScriptProperties().getProperty(AUTH_AUDIT_PROP);
    const list = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list : [];
  } catch (e) { return []; }
}

function loadSessionsMap() {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(AUTH_SESSIONS_PROP);
  let map = {};
  if (raw) { try { map = JSON.parse(raw) || {}; } catch (e) { map = {}; } }
  const now = Date.now();
  let changed = false;
  Object.keys(map).forEach(tok => {
    if (!map[tok] || !map[tok].expiresAt || map[tok].expiresAt <= now) {
      delete map[tok];
      changed = true;
    }
  });
  if (changed) props.setProperty(AUTH_SESSIONS_PROP, JSON.stringify(map));
  return map;
}

function saveSessionsMap(map) {
  PropertiesService.getScriptProperties().setProperty(AUTH_SESSIONS_PROP, JSON.stringify(map || {}));
}

function issueSessionToken(username, remember, deviceLabel) {
  const map = loadSessionsMap();
  const uname = String(username || '').toLowerCase();
  // Keep at most 5 active sessions per user (evict oldest if needed)
  const userTokens = Object.keys(map).filter(t => map[t].username === uname)
    .sort((a, b) => (map[a].createdAt || 0) - (map[b].createdAt || 0));
  while (userTokens.length >= 5) {
    delete map[userTokens.shift()];
  }
  const now = Date.now();
  const ttl = remember ? REMEMBER_SESSION_MS : SHIFT_SESSION_MS;
  const token = 'tvc_' + sha256Hex(Utilities.getUuid() + ':' + now + ':' + Math.random()).slice(0, 48);
  map[token] = {
    username: uname,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + ttl,
    remember: !!remember,
    device: String(deviceLabel || 'Mobile').slice(0, 60)
  };
  saveSessionsMap(map);
  return { token: token, expiresAt: now + ttl };
}

function revokeSessionToken(token) {
  if (!token) return false;
  const map = loadSessionsMap();
  if (map[token]) {
    const uname = map[token].username;
    delete map[token];
    saveSessionsMap(map);
    return uname;
  }
  return false;
}

function revokeAllUserSessions(username, exceptToken) {
  const map = loadSessionsMap();
  const uname = String(username || '').toLowerCase();
  let count = 0;
  Object.keys(map).forEach(tok => {
    if (map[tok] && map[tok].username === uname && tok !== exceptToken) {
      delete map[tok];
      count++;
    }
  });
  if (count > 0) saveSessionsMap(map);
  return count;
}

function sessionIdForToken(tok) {
  return 'sid_' + sha256Hex('TVC_SID_' + String(tok || '')).slice(0, 16);
}

function fmtVnDateTime(ms) {
  if (!ms) return '';
  try {
    return Utilities.formatDate(new Date(Number(ms)), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
  } catch (e) {
    return '';
  }
}

function listSanitizedSessions(sessMap, vault, filterUsername, currentToken) {
  const userByUname = {};
  (vault || []).forEach(u => { userByUname[u.username] = u; });
  const out = [];
  Object.keys(sessMap || {}).forEach(tok => {
    const s = sessMap[tok];
    if (!s || !s.username) return;
    if (filterUsername && s.username !== filterUsername) return;
    const u = userByUname[s.username] || {};
    out.push({
      sid: sessionIdForToken(tok),
      username: s.username,
      fullName: u.fullName || s.username,
      role: u.role || 'viewer',
      device: String(s.device || 'Mobile').slice(0, 80),
      remember: !!s.remember,
      createdAt: s.createdAt || 0,
      createdText: fmtVnDateTime(s.createdAt),
      lastSeenAt: s.lastSeenAt || s.createdAt || 0,
      lastSeenText: fmtVnDateTime(s.lastSeenAt || s.createdAt),
      expiresAt: s.expiresAt || 0,
      expiresText: fmtVnDateTime(s.expiresAt),
      isCurrent: tok === currentToken
    });
  });
  out.sort((a, b) => (b.isCurrent ? 1 : 0) - (a.isCurrent ? 1 : 0) || (b.lastSeenAt - a.lastSeenAt));
  return out;
}

function revokeSessionBySid(sid, callerUser, isCallerAdmin) {
  if (!sid) return { ok: false, error: 'Thiếu mã thiết bị (sid).' };
  const map = loadSessionsMap();
  const keys = Object.keys(map);
  for (let i = 0; i < keys.length; i++) {
    const tok = keys[i];
    if (sessionIdForToken(tok) === sid) {
      const s = map[tok];
      if (!isCallerAdmin && s.username !== callerUser.username) {
        return { ok: false, error: 'Bạn chỉ được đăng xuất thiết bị của chính tài khoản mình.' };
      }
      delete map[tok];
      saveSessionsMap(map);
      return { ok: true, username: s.username, device: s.device || 'Mobile' };
    }
  }
  return { ok: false, error: 'Phiên thiết bị này đã hết hạn hoặc đã được đăng xuất trước đó.' };
}

function verifySessionToken(token, usersList, requireAdmin) {
  if (!token) return null;
  const map = loadSessionsMap();
  const sess = map[token];
  if (!sess || sess.expiresAt <= Date.now()) return null;
  const user = usersList.find(u => u.username === sess.username);
  if (!user || !user.active) {
    delete map[token];
    saveSessionsMap(map);
    return null;
  }
  if (requireAdmin && !(user.role === 'admin' || (user.perms && user.perms.perm_admin))) {
    return null;
  }
  // Sliding expiration refresh
  const now = Date.now();
  sess.lastSeenAt = now;
  sess.expiresAt = now + (sess.remember ? REMEMBER_SESSION_MS : SHIFT_SESSION_MS);
  map[token] = sess;
  saveSessionsMap(map);
  return { user: user, session: sess };
}

function checkAndUpdateBruteForce(username, isFailure, resetNow) {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(AUTH_FAILS_PROP);
  let map = {};
  if (raw) { try { map = JSON.parse(raw) || {}; } catch (e) { map = {}; } }
  const uname = String(username || '').toLowerCase();
  const now = Date.now();
  const rec = map[uname] || { count: 0, lockedUntil: 0 };

  if (resetNow) {
    if (map[uname]) { delete map[uname]; props.setProperty(AUTH_FAILS_PROP, JSON.stringify(map)); }
    return { locked: false, remainingSec: 0, attemptsLeft: MAX_LOGIN_FAILS };
  }
  if (rec.lockedUntil && rec.lockedUntil > now) {
    return { locked: true, remainingSec: Math.ceil((rec.lockedUntil - now) / 1000), attemptsLeft: 0 };
  }
  if (rec.lockedUntil && rec.lockedUntil <= now) {
    rec.count = 0;
    rec.lockedUntil = 0;
  }
  if (isFailure) {
    rec.count = (rec.count || 0) + 1;
    if (rec.count >= MAX_LOGIN_FAILS) {
      rec.lockedUntil = now + LOCKOUT_MS;
    }
    map[uname] = rec;
    props.setProperty(AUTH_FAILS_PROP, JSON.stringify(map));
    return {
      locked: rec.lockedUntil > now,
      remainingSec: rec.lockedUntil > now ? Math.ceil((rec.lockedUntil - now) / 1000) : 0,
      attemptsLeft: Math.max(0, MAX_LOGIN_FAILS - rec.count)
    };
  }
  return { locked: false, remainingSec: 0, attemptsLeft: Math.max(0, MAX_LOGIN_FAILS - (rec.count || 0)) };
}

function hashPinServer(pin) {
  return hashPasswordV2(pin);
}

function isYes(v) {
  if (v === true) return true;
  return /^(yes|true|1|có|co|on)$/i.test(String(v || '').trim());
}

function normalizeUserServer(u, existing) {
  const uname = String((u && u.username) || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
  if (!uname || uname === 'guest') return null;
  const roleRaw = String((u && u.role) || (existing && existing.role) || 'operator').trim().toLowerCase();
  const role = ROLE_DEFAULT_PERMS[roleRaw] ? roleRaw : 'operator';
  const rawPin = String((u && (u.password || u.pin || u.pinHash)) || '').trim();
  const pinHash = rawPin
    ? ((rawPin.indexOf('s2:') === 0 || rawPin.indexOf('h1:') === 0) ? rawPin : hashPasswordV2(rawPin))
    : ((existing && existing.pinHash) ? existing.pinHash : hashPasswordV2('1234'));

  const basePerms = ROLE_DEFAULT_PERMS[role];
  const inPerms = (u && u.perms) || {};
  const perms = {};
  Object.keys(basePerms).forEach(k => {
    perms[k] = (typeof inPerms[k] === 'boolean') ? inPerms[k] : isYes(inPerms[k] !== undefined ? inPerms[k] : basePerms[k]);
  });
  const isAdm = (uname === 'admin') || (role === 'admin') || !!perms.perm_admin;
  if (isAdm) {
    Object.keys(perms).forEach(k => { perms[k] = true; });
  }

  const basePages = ROLE_DEFAULT_PAGES[role];
  const inPages = (u && u.pages) || {};
  const pages = {};
  Object.keys(ALL_PAGES_ON).forEach(k => {
    if (isAdm) {
      pages[k] = true;
    } else if (typeof inPages[k] === 'boolean') {
      pages[k] = inPages[k];
    } else if (inPages[k] !== undefined) {
      pages[k] = isYes(inPages[k]);
    } else {
      pages[k] = !!basePages[k];
    }
  });
  // Always allow at least 1 visible page (3d) if all non-ai pages are off
  const anyPage = Object.keys(pages).some(k => k !== 'ai' && pages[k]);
  if (!anyPage) pages['3d'] = true;

  const now = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
  return {
    username: uname,
    fullName: String((u && u.fullName) || (existing && existing.fullName) || uname).trim(),
    role: uname === 'admin' ? 'admin' : role,
    pinHash: pinHash,
    active: uname === 'admin' ? true : (u && u.active === false ? false : true),
    perms: perms,
    pages: pages,
    lastLoginAt: (u && u.lastLoginAt) || (existing && existing.lastLoginAt) || '',
    updatedAt: now
  };
}

function getDefaultVaultUsers() {
  const now = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
  return [
    {
      username: 'admin',
      fullName: 'Quản trị viên (Admin)',
      role: 'admin',
      pinHash: hashPinServer('8888'),
      active: true,
      perms: Object.assign({}, ROLE_DEFAULT_PERMS.admin),
      pages: Object.assign({}, ROLE_DEFAULT_PAGES.admin),
      updatedAt: now
    },
    {
      username: 'operator',
      fullName: 'Vận hành Ca trực',
      role: 'operator',
      pinHash: hashPinServer('1234'),
      active: true,
      perms: Object.assign({}, ROLE_DEFAULT_PERMS.operator),
      pages: Object.assign({}, ROLE_DEFAULT_PAGES.operator),
      updatedAt: now
    }
  ];
}

function loadUsersVault() {
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty(USER_VAULT_PROP);
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const list = parsed.map(u => normalizeUserServer(u, u)).filter(Boolean);
        if (!list.some(u => u.username === 'admin')) {
          list.unshift(getDefaultVaultUsers()[0]);
        }
        return list;
      }
    } catch (e) {}
  }

  // First-time migration: if legacy visible `Users` sheet exists, import its rows into hidden ScriptProperties vault
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const legacySh = ss.getSheetByName('Users');
  let migrated = [];
  if (legacySh && legacySh.getLastRow() > 1) {
    const rows = legacySh.getRange(2, 1, legacySh.getLastRow() - 1, Math.min(legacySh.getLastColumn(), 16)).getValues();
    rows.forEach(r => {
      const uname = String(r[0] || '').trim().toLowerCase();
      if (!uname) return;
      const role = String(r[2] || 'operator').trim().toLowerCase();
      const active = !/lock|khóa|inactive|false|no/i.test(String(r[4] || 'Active'));
      const obj = normalizeUserServer({
        username: uname,
        fullName: String(r[1] || uname),
        role: role,
        pinHash: String(r[3] || '').trim(),
        active: active,
        perms: {
          perm_dt_add: isYes(r[5]), perm_dt_edit: isYes(r[6]), perm_dt_del: isYes(r[7]),
          perm_spare: isYes(r[8]), perm_ops: isYes(r[9]), perm_machine: isYes(r[10]),
          perm_audit: isYes(r[11]), perm_ai: isYes(r[12]), perm_sheets: isYes(r[13]),
          perm_admin: isYes(r[14])
        }
      }, null);
      if (obj) migrated.push(obj);
    });
  }

  const initial = migrated.length > 0 ? migrated : getDefaultVaultUsers();
  if (!initial.some(u => u.username === 'admin')) initial.unshift(getDefaultVaultUsers()[0]);
  saveUsersVault(initial);
  return initial;
}

function saveUsersVault(list) {
  const clean = (Array.isArray(list) ? list : []).map(u => normalizeUserServer(u, u)).filter(Boolean);
  if (!clean.some(u => u.username === 'admin')) {
    clean.unshift(getDefaultVaultUsers()[0]);
  }
  PropertiesService.getScriptProperties().setProperty(USER_VAULT_PROP, JSON.stringify(clean));
  return clean;
}

function removeVisibleUsersSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const legacySh = ss.getSheetByName('Users');
  if (legacySh && ss.getSheets().length > 1) {
    ss.deleteSheet(legacySh);
    return true;
  }
  return false;
}

function verifyServerUserAuth(auth, usersList, requireAdmin) {
  if (!auth || !auth.username || !auth.pinHash) return null;
  const uname = String(auth.username).trim().toLowerCase();
  const ph = String(auth.pinHash).trim();
  const found = usersList.find(u => u.username === uname);
  if (!found || !found.active) return null;
  const pinMatch = (found.pinHash === ph) || (found.pinHash === hashPinServer(ph));
  if (!pinMatch) return null;
  if (requireAdmin && !(found.role === 'admin' || (found.perms && found.perms.perm_admin))) {
    return null;
  }
  return found;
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

  // Migrate any legacy Users tab into hidden ScriptProperties vault and delete visible Users tab from Sheets
  loadUsersVault();
  removeVisibleUsersSheet();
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

  // Zero-leak: doGet NEVER exposes user accounts or password hashes!
  return jsonOut({
    ok: true,
    authVersion: 'v14_server_rbac_vision_ai_sha256',
    vault: 'hidden_script_properties',
    updatedAt: new Date().toISOString(),
    downtime: downtime,
    spare: spare,
    downtime_logs: downtime,
    spare_parts: cliSpSh ? sheetToObjects(cliSpSh) : []
  });
}

function callGeminiInteractions(apiKey, systemInstruction, userPrompt, requestedModel, imageBase64, imageMime) {
  const allowedModels = {
    'gemini-4-hydrogen': true,
    'gemini-4-neon': true,
    'gemini-3.5-flash-lite': true
  };
  const model = allowedModels[requestedModel] ? requestedModel : 'gemini-4-hydrogen';
  const endpoint = 'https://generativelanguage.googleapis.com/v1/interactions';
  const hasImg = !!(imageBase64 && String(imageBase64).length > 32);
  const inputVal = hasImg
    ? [
        { type: 'text', text: userPrompt },
        { type: 'image', data: String(imageBase64), mime_type: String(imageMime || 'image/jpeg') }
      ]
    : userPrompt;
  const payload = {
    model: model,
    system_instruction: systemInstruction,
    input: inputVal,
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
  const contextText = String(body.context || '').slice(0, 30000);
  const historyText = String(body.history || '').slice(0, 5000);
  const requestedModel = String(body.model || 'gemini-4-hydrogen');
  const imageBase64 = String(body.imageBase64 || '').replace(/^data:[^;]+;base64,/i, '').trim();
  const imageMime = String(body.imageMime || 'image/jpeg').trim();
  if (!question && !imageBase64) {
    return jsonOut({ ok: false, error: lang === 'en' ? 'Please enter a question, photo, or incident description.' : 'Vui lòng nhập câu hỏi, ảnh chụp hoặc mô tả sự cố.' });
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
        'You are the Chief Electrical Engineering AI Copilot for Thai Viet Corporation (TFG Vietnam Feedmill TW1 & TW2, PRO 170).',
        'Reply in clear, structured, practical Industrial Engineering English using Markdown bullets and bold labels.',
        'Ground EVERY answer in the real plant context provided (6 Transformers 16,060 kVA Antaco SGL, TR-5 overload alert, TW1 MDB1-3 & TW2 MDB2/3-TW2 5,126.27 kW / 342 feeders / XX2xxx tags, 507 Cold Loop Check, 31 TVC Engineering Handbooks including ABB ACS580 faults & IND320 calibration, 76 Spare SKUs, and real Downtime logs).',
        'If a field photo is attached (panel, VFD fault code, PLC LED, relay, sensor), read all visible codes/LEDs/labels carefully, diagnose root cause, cross-reference plant specs & spares, and give step-by-step LOTO safety checks.',
        'Always write exact equipment/feeder tags (e.g., BS1034, HM1117, GH2110, PM2117) so the app auto-generates 3D Fly-To buttons.'
      ].join(' ')
    : [
        'Bạn là Trợ lý Kỹ sư Trưởng Điện (TVC Electrical AI Copilot v3 • PRO 170) của nhà máy thức ăn chăn nuôi Thai Viet Corporation (TFG Vietnam TW1 & TW2).',
        'Trả lời chi tiết, mạch lạc, thực chiến bằng Tiếng Việt (dùng gạch đầu dòng và chữ **in đậm**) dựa 100% trên dữ liệu thật cung cấp (6 MBA Antaco SGL 16.060 kVA, cảnh báo TR-5, TW1 MDB1–MDB3 & TW2 MDB2/3-TW2 5.126,27 kW / 342 lộ / mã XX2xxx, 507 điểm Cold Loop Check, 31 Sổ tay TVC gồm mã lỗi ABB ACS580 & hiệu chuẩn IND320, 76 SKU kho Spare và lịch sử Downtime thực tế).',
        'Nếu có ảnh chụp hiện trường (màn hình biến tần, đèn LED PLC iQ-R, rơ-le Mikro/ACB, tủ điện, cảm biến), hãy đọc chính xác mọi mã lỗi/trạng thái đèn nhìn thấy, chẩn đoán nguyên nhân gốc, đối chiếu phụ tùng trong kho và hướng dẫn các bước đo kiểm an toàn LOTO.',
        'Luôn viết đúng mã thiết bị/feeder (vd: BS1034, PM1117, GH2110, PM2117) để app tự sinh nút bay camera 3D.'
      ].join(' ');

  const prompt = (historyText ? ('Previous conversation:\n' + historyText + '\n\n') : '') +
    'Matched Real Plant Data:\n' + contextText +
    '\n\nCurrent Engineer Question:\n' + (question || (lang === 'en' ? 'Analyze this electrical field photo and provide diagnosis + LOTO checks.' : 'Phân tích ảnh chụp hiện trường điện này, đọc mã lỗi/đèn LED và hướng dẫn xử lý an toàn LOTO.'));
  const res = callGeminiInteractions(apiKey, sys, prompt, requestedModel, imageBase64, imageMime);
  return jsonOut({ ok: true, mode: 'ai_ask', answer: res.text, model: res.model, vision: !!imageBase64 });
}

function userHasPerm(user, permKey) {
  if (!user || user.active === false) return false;
  if (user.role === 'admin' || (user.perms && user.perms.perm_admin)) return true;
  return !!(user.perms && user.perms[permKey]);
}

function doPost(e) {
  try {
    const rawBody = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    const preKey = rawBody.key || rawBody.secretKey || '';
    if (rawBody.action === 'ai_ask' || rawBody.action === 'ai_parse_downtime') {
      if (!isAuthorized(preKey)) {
        return jsonOut({ ok: false, error: 'Sai SECRET_KEY' });
      }
      const vault = loadUsersVault();
      const verifiedAi = verifySessionToken(String(rawBody.token || ''), vault, false);
      if (!verifiedAi) {
        return jsonOut({ ok: false, expired: true, error: 'Cần đăng nhập hợp lệ để sử dụng Trợ lý AI (Server-side RBAC).' });
      }
      const aiAllowed = userHasPerm(verifiedAi.user, 'perm_ai') ||
        (rawBody.action === 'ai_parse_downtime' && userHasPerm(verifiedAi.user, 'perm_dt_add'));
      if (!aiAllowed) {
        appendAuthAudit('AI_DENIED', verifiedAi.user.username, verifiedAi.user.username, 'Không có quyền perm_ai cho ' + rawBody.action);
        return jsonOut({ ok: false, forbidden: true, error: 'Tài khoản "' + verifiedAi.user.fullName + '" chưa được Admin cấp quyền dùng AI.' });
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

    // =========================================================================
    // ENTERPRISE STANDARD AUTH & SESSION ENDPOINTS (v11 — Token + SHA-256 + Lockout)
    // =========================================================================
    if (body.action === 'auth_login') {
      const uname = String(body.username || '').trim().toLowerCase();
      const rawPass = String(body.password || body.pin || '').trim();
      const remember = !!body.remember;
      const device = String(body.device || 'Mobile');
      if (!uname || !rawPass) {
        return jsonOut({ ok: false, error: 'Vui lòng nhập đầy đủ Tên đăng nhập và Mật khẩu / Mã PIN.' });
      }

      const bfCheck = checkAndUpdateBruteForce(uname, false, false);
      if (bfCheck.locked) {
        appendAuthAudit('LOCKED_OUT', uname, uname, 'Bị chặn ' + bfCheck.remainingSec + 's');
        return jsonOut({
          ok: false,
          locked: true,
          remainingSec: bfCheck.remainingSec,
          error: 'Tài khoản tạm khóa do nhập sai nhiều lần. Vui lòng thử lại sau ' + Math.ceil(bfCheck.remainingSec / 60) + ' phút.'
        });
      }

      const vault = loadUsersVault();
      const idx = vault.findIndex(u => u.username === uname);
      const found = idx >= 0 ? vault[idx] : null;
      const pwRes = found ? verifyPasswordHash(found.pinHash, rawPass) : { ok: false, needsUpgrade: false };

      if (!found || !pwRes.ok) {
        const bf = checkAndUpdateBruteForce(uname, true, false);
        appendAuthAudit('LOGIN_FAIL', uname, uname, 'Sai thông tin (còn ' + bf.attemptsLeft + ' lần)');
        return jsonOut({
          ok: false,
          attemptsLeft: bf.attemptsLeft,
          locked: bf.locked,
          remainingSec: bf.remainingSec,
          error: bf.locked
            ? 'Nhập sai quá 5 lần. Tài khoản tạm khóa 5 phút!'
            : ('Tên đăng nhập hoặc mật khẩu không đúng (còn ' + bf.attemptsLeft + ' lần thử).')
        });
      }
      if (!found.active) {
        appendAuthAudit('LOGIN_BLOCKED', uname, uname, 'Tài khoản đã bị Admin khóa');
        return jsonOut({ ok: false, error: 'Tài khoản này đang bị Admin khóa. Vui lòng liên hệ quản trị viên.' });
      }

      // Reset brute-force counter, auto-upgrade legacy h1: hash to salted SHA-256 s2:, update lastLoginAt
      checkAndUpdateBruteForce(uname, false, true);
      vault[idx].lastLoginAt = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
      if (pwRes.needsUpgrade) {
        vault[idx].pinHash = hashPasswordV2(rawPass);
      }
      saveUsersVault(vault);

      const issued = issueSessionToken(found.username, remember, device);
      appendAuthAudit('LOGIN_OK', found.username, found.username, (remember ? 'Ghi nhớ 7 ngày' : 'Phiên ca 12 giờ') + ' • ' + device);
      return jsonOut({
        ok: true,
        token: issued.token,
        expiresAt: issued.expiresAt,
        remember: remember,
        user: sanitizeUserPublic(vault[idx])
      });
    }

    if (body.action === 'auth_me') {
      const vault = loadUsersVault();
      const tok = String(body.token || '');
      const verified = verifySessionToken(tok, vault, false);
      if (!verified) {
        return jsonOut({ ok: false, expired: true, error: 'Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.' });
      }
      return jsonOut({
        ok: true,
        sid: sessionIdForToken(tok),
        expiresAt: verified.session.expiresAt,
        remember: !!verified.session.remember,
        device: verified.session.device || 'Mobile',
        user: sanitizeUserPublic(verified.user)
      });
    }

    if (body.action === 'auth_sessions') {
      const vault = loadUsersVault();
      const tok = String(body.token || '');
      const verified = verifySessionToken(tok, vault, false);
      if (!verified) {
        return jsonOut({ ok: false, expired: true, error: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.' });
      }
      const sessMap = loadSessionsMap();
      const callerIsAdmin = verified.user.role === 'admin' || !!(verified.user.perms && verified.user.perms.perm_admin);
      const mySessions = listSanitizedSessions(sessMap, vault, verified.user.username, tok);
      const allSessions = callerIsAdmin ? listSanitizedSessions(sessMap, vault, '', tok) : [];
      return jsonOut({
        ok: true,
        isAdmin: callerIsAdmin,
        mySessions: mySessions,
        allSessions: allSessions
      });
    }

    if (body.action === 'auth_revoke_session') {
      const vault = loadUsersVault();
      const tok = String(body.token || '');
      const verified = verifySessionToken(tok, vault, false);
      if (!verified) {
        return jsonOut({ ok: false, expired: true, error: 'Phiên đăng nhập không hợp lệ.' });
      }
      const callerIsAdmin = verified.user.role === 'admin' || !!(verified.user.perms && verified.user.perms.perm_admin);
      const sid = String(body.sid || '').trim();
      const resRev = revokeSessionBySid(sid, verified.user, callerIsAdmin);
      if (!resRev.ok) return jsonOut(resRev);
      appendAuthAudit(
        'REVOKE_DEVICE',
        resRev.username,
        verified.user.username,
        'Đăng xuất thiết bị: ' + resRev.device
      );
      return jsonOut({ ok: true, revokedUsername: resRev.username, device: resRev.device });
    }

    if (body.action === 'auth_logout') {
      const tok = String(body.token || '');
      const uname = revokeSessionToken(tok);
      if (uname) appendAuthAudit('LOGOUT', uname, uname, 'Đăng xuất chủ động');
      return jsonOut({ ok: true, revoked: !!uname });
    }

    if (body.action === 'auth_change_password') {
      const vault = loadUsersVault();
      const tok = String(body.token || '');
      const verified = verifySessionToken(tok, vault, false);
      if (!verified) {
        return jsonOut({ ok: false, expired: true, error: 'Phiên đăng nhập không hợp lệ.' });
      }
      const curPwd = String(body.currentPassword || '').trim();
      const newPwd = String(body.newPassword || '').trim();
      if (newPwd.length < 4) {
        return jsonOut({ ok: false, error: 'Mật khẩu / Mã PIN mới cần tối thiểu 4 ký tự.' });
      }
      if (!verifyPasswordHash(verified.user.pinHash, curPwd).ok) {
        return jsonOut({ ok: false, error: 'Mật khẩu hiện tại không chính xác.' });
      }
      const idx = vault.findIndex(u => u.username === verified.user.username);
      vault[idx].pinHash = hashPasswordV2(newPwd);
      vault[idx].updatedAt = Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm');
      saveUsersVault(vault);
      // Revoke all other sessions on password change (OWASP standard)
      revokeAllUserSessions(verified.user.username, tok);
      appendAuthAudit('CHANGE_PWD', verified.user.username, verified.user.username, 'Đổi mật khẩu thành công & thu hồi phiên khác');
      return jsonOut({ ok: true, user: sanitizeUserPublic(vault[idx]) });
    }

    if (body.action === 'admin_list_users') {
      const vault = loadUsersVault();
      const tok = String(body.token || '');
      const adm = verifySessionToken(tok, vault, true);
      if (!adm) return jsonOut({ ok: false, error: 'Chỉ Admin đã đăng nhập mới được xem danh sách tài khoản.' });
      const sessMap = loadSessionsMap();
      const countByUser = {};
      Object.keys(sessMap).forEach(t => {
        const un = sessMap[t].username;
        countByUser[un] = (countByUser[un] || 0) + 1;
      });
      return jsonOut({
        ok: true,
        users: vault.map(u => sanitizeUserPublic(u, countByUser[u.username] || 0)),
        sessions: listSanitizedSessions(sessMap, vault, '', tok),
        audit: loadAuthAudit().slice(0, 60)
      });
    }

    if (body.action === 'admin_save_user') {
      const vault = loadUsersVault();
      const adm = verifySessionToken(String(body.token || ''), vault, true);
      if (!adm) return jsonOut({ ok: false, error: 'Truy cập bị từ chối: Cần phiên Admin hợp lệ!' });
      const u = body.user || {};
      const uname = String(u.username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
      if (!uname || uname.length < 2 || uname === 'guest') {
        return jsonOut({ ok: false, error: 'Tên đăng nhập không hợp lệ.' });
      }
      const idx = vault.findIndex(x => x.username === uname);
      const existing = idx >= 0 ? vault[idx] : null;
      const newRawPass = String(u.password || u.pin || '').trim();
      if (!existing && newRawPass.length < 4) {
        return jsonOut({ ok: false, error: 'User mới cần mật khẩu / mã PIN tối thiểu 4 ký tự.' });
      }
      const norm = normalizeUserServer({
        username: uname,
        fullName: u.fullName,
        role: u.role,
        password: newRawPass || undefined,
        active: u.active,
        perms: u.perms,
        pages: u.pages
      }, existing);
      if (idx >= 0) vault[idx] = norm;
      else vault.push(norm);
      saveUsersVault(vault);
      checkAndUpdateBruteForce(uname, false, true);
      // Revoke target user's sessions if locked or password was reset by Admin
      if (!norm.active || newRawPass) {
        revokeAllUserSessions(uname, uname === adm.user.username ? String(body.token || '') : '');
      }
      appendAuthAudit('ADMIN_SAVE_USER', uname, adm.user.username, existing ? 'Cập nhật quyền/thông tin' : 'Tạo User mới');
      return jsonOut({ ok: true, user: sanitizeUserPublic(norm) });
    }

    if (body.action === 'admin_delete_user') {
      const vault = loadUsersVault();
      const adm = verifySessionToken(String(body.token || ''), vault, true);
      if (!adm) return jsonOut({ ok: false, error: 'Truy cập bị từ chối: Cần phiên Admin hợp lệ!' });
      const uname = String(body.username || '').trim().toLowerCase();
      if (!uname || uname === 'admin') return jsonOut({ ok: false, error: 'Không thể xóa tài khoản Admin gốc.' });
      const next = vault.filter(u => u.username !== uname);
      saveUsersVault(next);
      revokeAllUserSessions(uname, '');
      appendAuthAudit('ADMIN_DELETE_USER', uname, adm.user.username, 'Xóa tài khoản & thu hồi toàn bộ phiên');
      return jsonOut({ ok: true, deleted: uname });
    }

    if (body.action === 'admin_force_logout') {
      const vault = loadUsersVault();
      const adm = verifySessionToken(String(body.token || ''), vault, true);
      if (!adm) return jsonOut({ ok: false, error: 'Truy cập bị từ chối: Cần phiên Admin hợp lệ!' });
      const uname = String(body.username || '').trim().toLowerCase();
      const revokedCount = revokeAllUserSessions(uname, uname === adm.user.username ? String(body.token || '') : '');
      appendAuthAudit('ADMIN_FORCE_LOGOUT', uname, adm.user.username, 'Thu hồi ' + revokedCount + ' phiên đăng nhập');
      return jsonOut({ ok: true, revokedCount: revokedCount });
    }

    // =========================================================================
    // SERVER-SIDE RBAC ENFORCEMENT FOR DATA WRITES (v14)
    // =========================================================================
    const incomingDt = [].concat(
      Array.isArray(body.downtime) ? body.downtime : [],
      Array.isArray(body.downtime_logs) ? body.downtime_logs : []
    );
    const hasDeletedIds = Array.isArray(body.deletedIds) && body.deletedIds.length > 0;
    const hasSpareObj = body.spare && typeof body.spare === 'object' && !Array.isArray(body.spare) && Object.keys(body.spare).length > 0;
    const hasSpareArr = Array.isArray(body.spare_parts) && body.spare_parts.length > 0;
    const isWriteAction = incomingDt.length > 0 || hasDeletedIds || hasSpareObj || hasSpareArr;

    let callerUser = null;
    if (isWriteAction) {
      const vaultW = loadUsersVault();
      const verifiedW = verifySessionToken(String(body.token || ''), vaultW, false);
      if (!verifiedW) {
        return jsonOut({ ok: false, expired: true, error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại để đồng bộ.' });
      }
      callerUser = verifiedW.user;
    }

    const canWriteDt = callerUser && (userHasPerm(callerUser, 'perm_dt_add') || userHasPerm(callerUser, 'perm_dt_edit') || userHasPerm(callerUser, 'perm_sheets'));
    const canDelDt = callerUser && userHasPerm(callerUser, 'perm_dt_del');
    const canWriteSpare = callerUser && userHasPerm(callerUser, 'perm_spare');
    let skippedSpare = false;
    let skippedDtDel = false;

    if ((incomingDt.length > 0 && canWriteDt) || (hasDeletedIds && canDelDt)) {
      const sh = ensureDowntimeSheet();
      const map = {};
      if (sh.getLastRow() >= DT_DATA_START_ROW) {
        sh.getRange(DT_DATA_START_ROW, 1, sh.getLastRow() - DT_DATA_START_ROW + 1, DT_HEADERS.length)
          .getValues().forEach(r => {
            const rid = String(r[17] || '');
            if (rid) map[rid] = r;
          });
      }
      if (hasDeletedIds) {
        if (canDelDt) {
          body.deletedIds.forEach(id => { delete map[String(id)]; });
        } else {
          skippedDtDel = true;
        }
      }
      if (incomingDt.length > 0 && canWriteDt) {
        incomingDt.forEach(x => {
          if (!x) return;
          const row = objToDowntimeRow(x);
          map[row[17]] = row;
          pushedDt++;
        });
      }
      const outRows = Object.values(map);
      if (sh.getLastRow() >= DT_DATA_START_ROW) {
        sh.getRange(DT_DATA_START_ROW, 1, sh.getLastRow() - DT_DATA_START_ROW + 1, DT_HEADERS.length).clearContent();
      }
      if (outRows.length > 0) {
        sh.getRange(DT_DATA_START_ROW, 1, outRows.length, DT_HEADERS.length).setValues(outRows);
      }
      applyDowntimeDropdownsAndStyles(sh);
    } else if (hasDeletedIds && !canDelDt) {
      skippedDtDel = true;
    }

    if (hasSpareObj) {
      if (canWriteSpare) {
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
      } else {
        skippedSpare = true;
      }
    }

    if (hasSpareArr) {
      if (canWriteSpare) {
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
      } else {
        skippedSpare = true;
      }
    }

    if (isWriteAction && pushedDt === 0 && pushedSp === 0 && !hasDeletedIds) {
      return jsonOut({ ok: false, forbidden: true, error: 'Tài khoản "' + callerUser.fullName + '" chưa được cấp quyền ghi dữ liệu này lên Google Sheets.' });
    }

    return jsonOut({
      ok: true,
      updatedAt: now,
      actor: callerUser ? callerUser.username : '',
      pushed_downtime: pushedDt,
      pushed_spares: pushedSp,
      pushed_users: pushedUsers,
      skipped_spare: skippedSpare,
      skipped_dt_del: skippedDtDel
    });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
