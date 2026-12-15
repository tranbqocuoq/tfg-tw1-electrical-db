/**
 * Import 100% real TFG Vietnam TW1 data from PRO 130+ standalone HTML
 * (PRO62_FEEDER_DB, P2_DEV, P2_REG, PRO48_SKUS) into db/tfg_tw1_electrical.sqlite
 * and refresh data/json/*.json + data/csv/*.csv.
 *
 * Usage:
 *   npm run db:import-pro -- imports/PRO130.html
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
  const start = match.index + match[0].length - 1;
  let depth = 0;
  let inString = false;
  let quote = '';
  let escaped = false;

  for (let i = start; i < html.length; i++) {
    const ch = html[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) inString = false;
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
        return JSON.parse(raw);
      }
    }
  }
  return null;
}

function parseKw(val) {
  if (val === null || val === undefined) return 0;
  const m = String(val).match(/[\d.]+/);
  return m ? parseFloat(m[0]) : 0;
}

function parseElevation(val) {
  if (val === null || val === undefined) return 0;
  const m = String(val).match(/-?[\d.]+/);
  return m ? parseFloat(m[0]) : 0;
}

function main() {
  const inputPath = process.argv[2];
  if (!inputPath) {
    console.error('Usage: npm run db:import-pro -- <PRO130.html>');
    process.exit(1);
  }
  const resolved = path.resolve(inputPath);
  const html = fs.readFileSync(resolved, 'utf8');

  const pro62 = extractJsonAssignment(html, 'PRO62_FEEDER_DB') || [];
  const p2Dev = extractJsonAssignment(html, 'P2_DEV') || [];
  const p2Reg = extractJsonAssignment(html, 'P2_REG') || [];
  const pro48 = extractJsonAssignment(html, 'PRO48_SKUS') || [];

  const db = new DatabaseSync(DB_PATH);
  const knownPanels = new Set(db.prepare('SELECT panel_code FROM panels').all().map((r) => r.panel_code));

  const insertPanel = db.prepare(`
    INSERT OR IGNORE INTO panels (panel_code, panel_name, drawing_no, voltage_system, location)
    VALUES (@panel_code, @panel_name, 'AVT68794', '3P 4W 400/230VAC', 'Electrical Room — Feedmill TW1')
  `);

  const upsertFeeder = db.prepare(`
    INSERT OR REPLACE INTO feeders
      (feeder_code, panel_code, equipment_tag, description, area, power_kw, starter_type,
       mcb_model, contactor_model, relay_model, pilot_lamps, cable_spec, terminal_power,
       terminal_control, drawing_sheet, status, updated_at)
    VALUES
      (@feeder_code, @panel_code, @equipment_tag, @description, @area, @power_kw, @starter_type,
       @mcb_model, @contactor_model, @relay_model, @pilot_lamps, @cable_spec, @terminal_power,
       @terminal_control, @drawing_sheet, 'Active', datetime('now'))
  `);

  const upsertDevice = db.prepare(`
    INSERT OR REPLACE INTO devices
      (device_tag, feeder_code, area, device_type, name, power_kw, pos_x, pos_y, pos_z,
       elevation_m, outside_spec, inside_spec, source_pdf, pro_version, updated_at)
    VALUES
      (@device_tag, @feeder_code, @area, @device_type, @name, @power_kw, 0, @elevation_m, 0,
       @elevation_m, @outside_spec, @inside_spec, @source_pdf, 'PRO 130', datetime('now'))
  `);

  const upsertSpare = db.prepare(`
    INSERT OR REPLACE INTO spare_parts
      (sku, part_name, brand, category, spec, stock_qty, min_stock, unit, location_bin, compatible_feeders, updated_at)
    VALUES
      (@sku, @part_name, @brand, @category, @spec, @stock_qty, @min_stock, @unit, @location_bin, @compatible_feeders, datetime('now'))
  `);

  db.exec('BEGIN');
  try {
    // 1) Feeders from PRO62_FEEDER_DB (535 rows)
    const knownFeeders = new Set(db.prepare('SELECT feeder_code FROM feeders').all().map((r) => r.feeder_code));
    let feederCount = 0;
    const feederByTag = new Map();

    for (const f of pro62) {
      const mdb = String(f.mdb || 'MDB1').trim();
      if (!knownPanels.has(mdb)) {
        insertPanel.run({ '@panel_code': mdb, '@panel_name': `${mdb} PANEL` });
        knownPanels.add(mdb);
      }
      const rawTag = String(f.tag || '').trim();
      const feederCode = rawTag || `${mdb}-${f.f || feederCount + 1}`;
      const kw = parseKw(f.kw);
      upsertFeeder.run({
        '@feeder_code': feederCode,
        '@panel_code': mdb,
        '@equipment_tag': `${mdb} / ${f.f || ''} / ${f.col || ''}`.trim(),
        '@description': String(f.desc || rawTag || feederCode),
        '@area': `${f.col || ''} (${f.face || ''})`.trim(),
        '@power_kw': kw,
        '@starter_type': String(f.type || 'DOL'),
        '@mcb_model': String(f.brk || ''),
        '@contactor_model': String(f.cont || ''),
        '@relay_model': String(f.ovl || ''),
        '@pilot_lamps': 'RUN/STOP/OVERLOAD Schneider XA2 (230VAC)',
        '@cable_spec': String(f.cable || ''),
        '@terminal_power': '-TB+',
        '@terminal_control': '-TX+',
        '@drawing_sheet': String(f.sheet || 'AVT68794')
      });
      knownFeeders.add(feederCode);
      feederByTag.set(feederCode.toUpperCase(), { mdb, kw, brk: f.brk || '', cont: f.cont || '', ovl: f.ovl || '', cable: f.cable || '', col: f.col || '', face: f.face || '' });
      feederCount++;
    }

    // 2) Devices from P2_DEV (744 3D devices) + P2_REG (1,623 registry rows)
    let deviceCount = 0;
    const seenDevices = new Set();

    for (const d of p2Dev) {
      const tag = String(d[0] || '').trim();
      if (!tag) continue;
      const devType = String(d[1] || 'Equipment').trim();
      const rawFeeder = String(d[2] || '').trim();
      const fCode = knownFeeders.has(rawFeeder) ? rawFeeder : null;
      const fMeta = feederByTag.get(rawFeeder.toUpperCase());
      const el = parseElevation(d[3]);
      const flowStep = String(d[4] || '');
      const area = String(d[5] || 'General').trim();
      const name = String(d[6] || tag).trim();

      upsertDevice.run({
        '@device_tag': tag,
        '@feeder_code': fCode,
        '@area': area,
        '@device_type': devType,
        '@name': name,
        '@power_kw': fMeta ? fMeta.kw : 0,
        '@elevation_m': el,
        '@outside_spec': rawFeeder ? `Tag ${rawFeeder} (${fMeta?.mdb || 'MDB'} ${fMeta?.col || ''}); 3x XA2 status lamps` : `Tag ${tag}; Flow ${flowStep}`,
        '@inside_spec': fMeta ? `Breaker: ${fMeta.brk} | Contactor: ${fMeta.cont} | OVL: ${fMeta.ovl} | Cable: ${fMeta.cable}` : `Flow step ${flowStep}`,
        '@source_pdf': `Flow ${flowStep} — PRO 130`
      });
      seenDevices.add(tag);
      deviceCount++;
    }

    for (const r of p2Reg) {
      const tag = String(r[2] || '').trim();
      if (!tag || seenDevices.has(tag)) continue;
      const name = String(r[1] || tag).trim();
      const area = String(r[3] || 'General').trim();
      const el = parseElevation(r[4]);
      const rawFeeder = String(r[6] || '').trim();
      const fCode = knownFeeders.has(rawFeeder) ? rawFeeder : null;
      const fMeta = feederByTag.get(rawFeeder.toUpperCase());
      const flowStep = String(r[7] || '');

      upsertDevice.run({
        '@device_tag': tag,
        '@feeder_code': fCode,
        '@area': area,
        '@device_type': 'Registry Equipment',
        '@name': name,
        '@power_kw': fMeta ? fMeta.kw : 0,
        '@elevation_m': el,
        '@outside_spec': rawFeeder ? `Tag ${rawFeeder}; Node ${r[5] || ''}` : `Node ${r[5] || ''}`,
        '@inside_spec': fMeta ? `Breaker: ${fMeta.brk} | Contactor: ${fMeta.cont} | OVL: ${fMeta.ovl}` : `Flow ${flowStep}`,
        '@source_pdf': `P2_REG #${r[0] || ''}`
      });
      seenDevices.add(tag);
      deviceCount++;
    }

    // 3) Spare Parts from PRO48_SKUS (76 real SKUs)
    let spareCount = 0;
    if (pro48.length > 0) {
      db.exec('DELETE FROM spare_parts');
      for (const s of pro48) {
        const sku = String(s.sku || '').trim();
        if (!sku) continue;
        upsertSpare.run({
          '@sku': sku,
          '@part_name': String(s.name || sku),
          '@brand': String(s.maker || ''),
          '@category': String(s.grp || s.dom || 'Electrical'),
          '@spec': String(s.pno || ''),
          '@stock_qty': Number(s.spare ?? 1),
          '@min_stock': Math.max(1, Math.ceil(Number(s.spare ?? 1) * 0.5)),
          '@unit': String(s.unit || 'Cái'),
          '@location_bin': String(s.loc || 'Kho Điện TW1'),
          '@compatible_feeders': String(s.risk || s.dom || '')
        });
        spareCount++;
      }
    }

    db.exec('COMMIT');
    console.log(`Imported REAL PRO 130 data: ${feederCount} feeders, ${deviceCount} devices, ${spareCount} spare SKUs.`);
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.close();
  }

  const summary = exportAll(DB_PATH);
  console.table(summary.counts);
}

main();
