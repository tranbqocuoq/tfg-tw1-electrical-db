import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { seedData } from '../seeds/seed_sample_data.mjs';
import { ROOT_DIR, DB_PATH, exportAll } from './export_db.mjs';

const SCHEMA_PATH = path.join(ROOT_DIR, 'schema', 'schema.sql');

function insertRows(db, table, rows) {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  const placeholders = cols.map((c) => `@${c}`).join(', ');
  const stmt = db.prepare(
    `INSERT OR REPLACE INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`
  );
  for (const row of rows) {
    const params = {};
    for (const col of cols) {
      params[`@${col}`] = row[col] ?? null;
    }
    stmt.run(params);
  }
}

function main() {
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  if (fs.existsSync(DB_PATH)) {
    fs.unlinkSync(DB_PATH);
  }

  const db = new DatabaseSync(DB_PATH);
  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);

  db.exec('BEGIN');
  try {
    insertRows(db, 'panels', seedData.panels);
    insertRows(db, 'feeders', seedData.feeders);
    insertRows(db, 'devices', seedData.devices);
    insertRows(db, 'spare_parts', seedData.spare_parts);
    insertRows(db, 'downtime_logs', seedData.downtime_logs);
    insertRows(db, 'cad_layouts', seedData.cad_layouts);
    insertRows(db, 'clash_audits', seedData.clash_audits);
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.close();
  }

  const summary = exportAll(DB_PATH);
  console.log(`Built database at ${DB_PATH}`);
  console.table(summary.counts);
}

main();
