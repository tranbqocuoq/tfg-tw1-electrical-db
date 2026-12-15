/**
 * Import real equipment & feeder data from a PRO 130+ standalone HTML file
 * or an extracted data/ JSON folder into db/tfg_tw1_electrical.sqlite.
 *
 * Usage:
 *   npm run db:import-pro -- path/to/scada_digital_twin_3d_tfg_vietnam_tw1_PRO130.html
 *   npm run db:import-pro -- path/to/extracted_github_pages_folder/data
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, exportAll } from './export_db.mjs';

function extractJsonAssignment(html, varName) {
  const regex = new RegExp(`(?:const|let|var|window\\.)\\s*${varName}\\s*=\\s*([\\[\\{])`, 'm');
  const match = regex.exec(html);
  if (!match) return null;

  const openChar = match[1];
  const closeChar = openChar === '[' ? ']' : '}';
  let start = match.index + match[0].length - 1;
  let depth = 0;
  let inString = false;
  let quote = '';
  let escaped = false;

  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === quote) {
        inString = false;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      inString = true;
      quote = ch;
    } else if (ch === openChar) {
      depth++;
    } else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        const raw = html.slice(start, i + 1);
        try {
          return JSON.parse(raw);
        } catch {
          return null;
        }
      }
    }
  }
  return null;
}

function upsertImported(db, { feeders = [], devices = [] }) {
  const feederStmt = db.prepare(`
    INSERT INTO feeders (feeder_code, panel_code, equipment_tag, description, area, power_kw, starter_type, mcb_model, contactor_model, status)
    VALUES (@feeder_code, @panel_code, @equipment_tag, @description, @area, @power_kw, @starter_type, @mcb_model, @contactor_model, 'Active')
    ON CONFLICT(feeder_code) DO UPDATE SET
      equipment_tag = COALESCE(excluded.equipment_tag, feeders.equipment_tag),
      description = COALESCE(excluded.description, feeders.description),
      area = COALESCE(excluded.area, feeders.area),
      power_kw = COALESCE(excluded.power_kw, feeders.power_kw),
      updated_at = datetime('now')
  `);

  const deviceStmt = db.prepare(`
    INSERT INTO devices (device_tag, feeder_code, area, device_type, name, power_kw, pos_x, pos_y, pos_z, elevation_m, source_pdf)
    VALUES (@device_tag, @feeder_code, @area, @device_type, @name, @power_kw, @pos_x, @pos_y, @pos_z, @elevation_m, @source_pdf)
    ON CONFLICT(device_tag) DO UPDATE SET
      feeder_code = COALESCE(excluded.feeder_code, devices.feeder_code),
      area = COALESCE(excluded.area, devices.area),
      device_type = COALESCE(excluded.device_type, devices.device_type),
      name = COALESCE(excluded.name, devices.name),
      power_kw = COALESCE(excluded.power_kw, devices.power_kw),
      pos_x = COALESCE(excluded.pos_x, devices.pos_x),
      pos_y = COALESCE(excluded.pos_y, devices.pos_y),
      pos_z = COALESCE(excluded.pos_z, devices.pos_z),
      elevation_m = COALESCE(excluded.elevation_m, devices.elevation_m),
      updated_at = datetime('now')
  `);

  const knownPanels = new Set(
    db.prepare('SELECT panel_code FROM panels').all().map((r) => r.panel_code)
  );
  const knownFeeders = new Set(
    db.prepare('SELECT feeder_code FROM feeders').all().map((r) => r.feeder_code)
  );

  let feederCount = 0;
  for (const f of feeders) {
    const code = f.feeder_code || f.code || f.feeder || f.id;
    if (!code) continue;
    const panel = knownPanels.has(f.panel_code || f.panel) ? (f.panel_code || f.panel) : null;
    feederStmt.run({
      '@feeder_code': String(code),
      '@panel_code': panel,
      '@equipment_tag': f.equipment_tag || f.tag || null,
      '@description': String(f.description || f.name || code),
      '@area': f.area || f.section || null,
      '@power_kw': Number.isFinite(Number(f.power_kw ?? f.kw)) ? Number(f.power_kw ?? f.kw) : null,
      '@starter_type': f.starter_type || f.starter || null,
      '@mcb_model': f.mcb_model || f.mcb || null,
      '@contactor_model': f.contactor_model || f.contactor || null
    });
    knownFeeders.add(String(code));
    feederCount++;
  }

  let deviceCount = 0;
  for (const d of devices) {
    const tag = d.device_tag || d.tag || d.id || d.code;
    if (!tag) continue;
    const fCode = knownFeeders.has(d.feeder_code || d.feeder) ? (d.feeder_code || d.feeder) : null;
    deviceStmt.run({
      '@device_tag': String(tag),
      '@feeder_code': fCode,
      '@area': String(d.area || d.section || 'General'),
      '@device_type': String(d.device_type || d.type || 'Equipment'),
      '@name': String(d.name || d.description || tag),
      '@power_kw': Number.isFinite(Number(d.power_kw ?? d.kw)) ? Number(d.power_kw ?? d.kw) : null,
      '@pos_x': Number.isFinite(Number(d.pos_x ?? d.x)) ? Number(d.pos_x ?? d.x) : null,
      '@pos_y': Number.isFinite(Number(d.pos_y ?? d.y)) ? Number(d.pos_y ?? d.y) : null,
      '@pos_z': Number.isFinite(Number(d.pos_z ?? d.z)) ? Number(d.pos_z ?? d.z) : null,
      '@elevation_m': Number.isFinite(Number(d.elevation_m ?? d.el)) ? Number(d.elevation_m ?? d.el) : null,
      '@source_pdf': d.source_pdf || d.pdf || null
    });
    deviceCount++;
  }

  return { feederCount, deviceCount };
}

function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error('Usage: npm run db:import-pro -- <PRO130.html | data-folder>');
    process.exit(1);
  }

  const resolved = path.resolve(inputPath);
  if (!fs.existsSync(resolved)) {
    console.error(`Path not found: ${resolved}`);
    process.exit(1);
  }

  let feeders = [];
  let devices = [];

  const stat = fs.statSync(resolved);
  if (stat.isDirectory()) {
    for (const file of fs.readdirSync(resolved).filter((f) => f.endsWith('.json'))) {
      const content = JSON.parse(fs.readFileSync(path.join(resolved, file), 'utf8'));
      const rows = Array.isArray(content) ? content : Object.values(content);
      if (/feeder/i.test(file)) feeders.push(...rows);
      else if (/reg|dev/i.test(file)) devices.push(...rows);
    }
  } else {
    const html = fs.readFileSync(resolved, 'utf8');
    const feederRaw = extractJsonAssignment(html, 'PRO62_FEEDER_DB');
    const regRaw = extractJsonAssignment(html, 'P2_REG');
    const devRaw = extractJsonAssignment(html, 'P2_DEV');
    if (feederRaw) feeders = Array.isArray(feederRaw) ? feederRaw : Object.values(feederRaw);
    if (regRaw) devices.push(...(Array.isArray(regRaw) ? regRaw : Object.values(regRaw)));
    if (devRaw) devices.push(...(Array.isArray(devRaw) ? devRaw : Object.values(devRaw)));
  }

  const db = new DatabaseSync(DB_PATH);
  db.exec('BEGIN');
  let result;
  try {
    result = upsertImported(db, { feeders, devices });
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.close();
  }

  exportAll(DB_PATH);
  console.log(`Imported ${result.feederCount} feeders and ${result.deviceCount} devices, then refreshed JSON & CSV.`);
}

main();
