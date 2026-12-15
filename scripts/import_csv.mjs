/**
 * Import/upsert a CSV file back into a table in db/tfg_tw1_electrical.sqlite
 * and refresh data/json/*.json + data/csv/*.csv.
 *
 * Usage:
 *   npm run db:import-csv -- devices data/csv/devices.csv
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, TABLES, exportAll } from './export_db.mjs';

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      continue;
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    if (row.some((cell) => cell !== '')) rows.push(row);
  }
  if (!rows.length) return [];

  const headers = rows[0];
  return rows.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] === '' || r[idx] === undefined ? null : r[idx];
    });
    return obj;
  });
}

function main() {
  const [table, csvFile] = process.argv.slice(2);
  if (!table || !csvFile || !TABLES.includes(table)) {
    console.error(`Usage: npm run db:import-csv -- <${TABLES.join('|')}> <path/to/file.csv>`);
    process.exit(1);
  }

  const rows = parseCsv(fs.readFileSync(path.resolve(csvFile), 'utf8'));
  if (!rows.length) {
    console.log('No rows found in CSV.');
    return;
  }

  const db = new DatabaseSync(DB_PATH);
  const cols = Object.keys(rows[0]);
  const placeholders = cols.map((c) => `@${c}`).join(', ');
  const stmt = db.prepare(`INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`);

  db.exec('BEGIN');
  try {
    for (const r of rows) {
      const params = {};
      for (const c of cols) params[`@${c}`] = r[c];
      stmt.run(params);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.close();
  }

  exportAll(DB_PATH);
  console.log(`Upserted ${rows.length} rows into "${table}" and synced JSON/CSV.`);
}

main();
