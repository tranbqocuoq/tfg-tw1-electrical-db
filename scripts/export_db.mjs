import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT_DIR = path.resolve(__dirname, '..');
export const DB_PATH = path.join(ROOT_DIR, 'db', 'tfg_tw1_electrical.sqlite');
export const JSON_DIR = path.join(ROOT_DIR, 'data', 'json');
export const CSV_DIR = path.join(ROOT_DIR, 'data', 'csv');

export const TABLES = [
  'panels',
  'feeders',
  'devices',
  'spare_parts',
  'downtime_logs',
  'cad_layouts',
  'clash_audits'
];

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

const DOWNTIME_CSV_MAP = [
  ['report_date', 'Report date\nNgày báo cáo'],
  ['shift', 'Shift\nCa'],
  ['reported_by', 'Reported by\nNgười báo cáo'],
  ['record_type', 'Record type\nLoại ghi nhận'],
  ['equipment_id', 'Equipment name / ID\nThiết bị / mã thiết bị'],
  ['affected_line', 'Affected line\nDây chuyền bị ảnh hưởng'],
  ['incident_description', 'Incident description and impact\nMô tả sự cố và ảnh hưởng'],
  ['time_detected', 'Time detected\nThời điểm phát hiện'],
  ['line_stopped', 'Line stopped?\nDừng dây chuyền?'],
  ['downtime_start', 'Downtime start\nBắt đầu dừng'],
  ['estimated_restart', 'Estimated restart\nDự kiến chạy lại'],
  ['actual_restart', 'Actual restart\nThực tế chạy lại'],
  ['status', 'Status\nTrạng thái'],
  ['downtime_min', 'Downtime (min)\nThời gian dừng (phút)'],
  ['action_taken', 'Action taken\nXử lý đã thực hiện'],
  ['handover_actions', 'Handover actions\nViệc cần bàn giao'],
  ['follow_up_owner', 'Follow-up owner\nNgười xử lý tiếp']
];

function fmtDateOnly(v) {
  if (v === null || v === undefined || v === '') return '';
  const s = String(v).trim();
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return `${iso[3]}/${iso[2]}/${iso[1]}`;
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) return `${dmy[1].padStart(2, '0')}/${dmy[2].padStart(2, '0')}/${dmy[3]}`;
  return s.replace(/\s*GMT.*$/i, '').trim();
}

function toCsv(rows, table) {
  if (!rows.length) return '';
  if (table === 'downtime_logs') {
    const headerLine = DOWNTIME_CSV_MAP.map(([, label]) => csvEscape(label)).join(',');
    const lines = [headerLine];
    for (const row of rows) {
      lines.push(DOWNTIME_CSV_MAP.map(([key]) => csvEscape(key === 'report_date' ? fmtDateOnly(row[key]) : row[key])).join(','));
    }
    return '\uFEFF' + lines.join('\r\n') + '\r\n';
  }
  const headers = Object.keys(rows[0]);
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(headers.map((h) => csvEscape(row[h])).join(','));
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n';
}

export function exportAll(dbPath = DB_PATH) {
  fs.mkdirSync(JSON_DIR, { recursive: true });
  fs.mkdirSync(CSV_DIR, { recursive: true });

  const db = new DatabaseSync(dbPath, { readOnly: true });
  const counts = {};

  for (const table of TABLES) {
    const rows = db.prepare(`SELECT * FROM ${table}`).all();
    counts[table] = rows.length;
    fs.writeFileSync(
      path.join(JSON_DIR, `${table}.json`),
      JSON.stringify(rows, null, 2) + '\n',
      'utf8'
    );
    fs.writeFileSync(path.join(CSV_DIR, `${table}.csv`), toCsv(rows, table), 'utf8');
  }

  const openClashes = db
    .prepare(`SELECT COUNT(*) AS c FROM clash_audits WHERE status = 'Open'`)
    .get().c;
  const lowStock = db
    .prepare(`SELECT COUNT(*) AS c FROM spare_parts WHERE stock_qty <= min_stock`)
    .get().c;

  const summary = {
    project: 'TFG Vietnam TW1 — TVC Electrical Database',
    generated_at: new Date().toISOString(),
    database_file: 'db/tfg_tw1_electrical.sqlite',
    counts,
    metrics: {
      open_clash_groups: openClashes,
      low_stock_skus: lowStock
    }
  };

  fs.writeFileSync(
    path.join(JSON_DIR, 'summary.json'),
    JSON.stringify(summary, null, 2) + '\n',
    'utf8'
  );

  db.close();
  return summary;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const summary = exportAll();
  console.log('Exported SQLite -> JSON & CSV successfully:');
  console.table(summary.counts);
}
