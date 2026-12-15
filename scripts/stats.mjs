import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, TABLES } from './export_db.mjs';

const db = new DatabaseSync(DB_PATH, { readOnly: true });
const report = TABLES.map((table) => ({
  table,
  rows: db.prepare(`SELECT COUNT(*) AS c FROM ${table}`).get().c
}));
db.close();
console.table(report);
