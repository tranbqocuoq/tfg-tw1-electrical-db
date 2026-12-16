/**
 * 2-way sync between local SQLite (db/tfg_tw1_electrical.sqlite) and Google Sheets Web App (/exec).
 *
 * Usage:
 *   $env:SHEETS_WEBAPP_URL="https://script.google.com/macros/s/.../exec"
 *   $env:SHEETS_SECRET_KEY="YOUR_SECRET_KEY"
 *   npm run db:sync-sheets
 *
 * Or pass as arguments:
 *   npm run db:sync-sheets -- "https://script.google.com/macros/s/.../exec" "YOUR_SECRET_KEY"
 */
import { DatabaseSync } from 'node:sqlite';
import { DB_PATH, exportAll } from './export_db.mjs';

async function main() {
  const webAppUrl = (process.argv[2] || process.env.SHEETS_WEBAPP_URL || '').trim();
  const secretKey = (process.argv[3] || process.env.SHEETS_SECRET_KEY || '').trim();

  if (!webAppUrl || !secretKey) {
    console.error(
      'Missing URL or SECRET_KEY.\n' +
        'Usage: npm run db:sync-sheets -- "<WEB_APP_URL_/exec>" "<SECRET_KEY>"\n' +
        'Or set SHEETS_WEBAPP_URL and SHEETS_SECRET_KEY environment variables.'
    );
    process.exit(1);
  }

  const db = new DatabaseSync(DB_PATH);
  const localSpares = db.prepare('SELECT * FROM spare_parts').all();
  const localDowntime = db.prepare('SELECT * FROM downtime_logs').all();

  console.log(`1/2 Pushing ${localSpares.length} spare_parts and ${localDowntime.length} downtime_logs to Google Sheets...`);
  const pushRes = await fetch(webAppUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    redirect: 'follow',
    body: JSON.stringify({
      action: 'sync_push',
      secretKey,
      spare_parts: localSpares,
      downtime_logs: localDowntime
    })
  });

  const pushText = await pushRes.text();
  let pushJson;
  try {
    pushJson = JSON.parse(pushText);
  } catch {
    throw new Error(`Unexpected response from Apps Script POST (HTTP ${pushRes.status}): ${pushText.slice(0, 300)}`);
  }
  if (!pushRes.ok || !pushJson.ok) {
    throw new Error(`Push failed: ${pushJson.error || pushText}`);
  }
  console.log('Push OK:', pushJson);

  console.log('2/2 Pulling latest operational state from Google Sheets...');
  const sep = webAppUrl.includes('?') ? '&' : '?';
  const pullUrl = `${webAppUrl}${sep}action=sync_pull&secretKey=${encodeURIComponent(secretKey)}`;
  const pullRes = await fetch(pullUrl, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    redirect: 'follow'
  });

  const pullText = await pullRes.text();
  let pullJson;
  try {
    pullJson = JSON.parse(pullText);
  } catch {
    throw new Error(`Unexpected response from Apps Script GET (HTTP ${pullRes.status}): ${pullText.slice(0, 300)}`);
  }
  if (!pullRes.ok || !pullJson.ok) {
    throw new Error(`Pull failed: ${pullJson.error || pullText}`);
  }

  const remoteSpares = Array.isArray(pullJson.spare_parts) ? pullJson.spare_parts : [];
  const remoteDowntime = Array.isArray(pullJson.downtime_logs) ? pullJson.downtime_logs : [];

  const upsertSpare = db.prepare(`
    INSERT OR REPLACE INTO spare_parts
      (sku, part_name, brand, category, spec, stock_qty, min_stock, unit, location_bin, compatible_feeders, updated_at)
    VALUES
      (@sku, @part_name, @brand, @category, @spec, @stock_qty, @min_stock, @unit, @location_bin, @compatible_feeders, datetime('now'))
  `);

  const upsertDowntime = db.prepare(`
    INSERT OR REPLACE INTO downtime_logs
      (record_id, report_date, shift, reported_by, record_type, equipment_id, affected_line,
       incident_description, time_detected, line_stopped, downtime_start, estimated_restart,
       actual_restart, status, downtime_min, action_taken, handover_actions, follow_up_owner)
    VALUES
      (@record_id, @report_date, @shift, @reported_by, @record_type, @equipment_id, @affected_line,
       @incident_description, @time_detected, @line_stopped, @downtime_start, @estimated_restart,
       @actual_restart, @status, @downtime_min, @action_taken, @handover_actions, @follow_up_owner)
  `);

  db.exec('BEGIN');
  try {
    if (remoteDowntime.length > 0) {
      db.exec('DELETE FROM downtime_logs');
      remoteDowntime.forEach((d, idx) => {
        upsertDowntime.run({
          '@record_id': String(d.record_id || d.id || `SHEET-${idx + 1}`),
          '@report_date': String(d.report_date || d.date || ''),
          '@shift': String(d.shift || ''),
          '@reported_by': String(d.reported_by || d.by || ''),
          '@record_type': String(d.record_type || d.cat || ''),
          '@equipment_id': String(d.equipment_id || d.tag || ''),
          '@affected_line': String(d.affected_line || d.area || ''),
          '@incident_description': String(d.incident_description || d.desc || ''),
          '@time_detected': String(d.time_detected || ''),
          '@line_stopped': String(d.line_stopped || ''),
          '@downtime_start': String(d.downtime_start || d.start || ''),
          '@estimated_restart': String(d.estimated_restart || ''),
          '@actual_restart': String(d.actual_restart || d.end || ''),
          '@status': String(d.status || ''),
          '@downtime_min': Number(d.downtime_min ?? d.mins ?? 0) || 0,
          '@action_taken': String(d.action_taken || ''),
          '@handover_actions': String(d.handover_actions || ''),
          '@follow_up_owner': String(d.follow_up_owner || '')
        });
      });
    }
    for (const sp of remoteSpares) {
      if (!sp.sku) continue;
      upsertSpare.run({
        '@sku': String(sp.sku),
        '@part_name': String(sp.part_name || sp.sku),
        '@brand': sp.brand || null,
        '@category': sp.category || null,
        '@spec': sp.spec || null,
        '@stock_qty': Number(sp.stock_qty || 0),
        '@min_stock': Number(sp.min_stock || 2),
        '@unit': sp.unit || 'pcs',
        '@location_bin': sp.location_bin || null,
        '@compatible_feeders': sp.compatible_feeders || null
      });
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  } finally {
    db.close();
  }

  exportAll(DB_PATH);
  console.log(
    `2-way Google Sheets sync complete! Remote has ${remoteSpares.length} spare_parts and ${remoteDowntime.length} downtime_logs. Local JSON & CSV updated.`
  );
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
