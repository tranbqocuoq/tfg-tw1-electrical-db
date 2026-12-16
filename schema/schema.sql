-- TFG Vietnam TW1 — TVC Electrical Project Database Schema
-- Compatible with SQLite 3 (Node.js built-in node:sqlite) and easily portable to PostgreSQL / Supabase

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS panels (
    panel_code      TEXT PRIMARY KEY,
    panel_name      TEXT NOT NULL,
    drawing_no      TEXT,
    voltage_system  TEXT DEFAULT '3P 4W 400/230VAC',
    frequency_hz    INTEGER DEFAULT 50,
    location        TEXT,
    elevation_m     REAL,
    source_pdf      TEXT,
    notes           TEXT,
    updated_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS feeders (
    feeder_code       TEXT PRIMARY KEY,
    panel_code        TEXT REFERENCES panels(panel_code) ON UPDATE CASCADE ON DELETE SET NULL,
    equipment_tag     TEXT,
    description       TEXT NOT NULL,
    area              TEXT,
    power_kw          REAL,
    starter_type      TEXT,
    mcb_model         TEXT,
    contactor_model   TEXT,
    relay_model       TEXT,
    pilot_lamps       TEXT,
    cable_spec        TEXT,
    terminal_power    TEXT,
    terminal_control  TEXT,
    drawing_sheet     TEXT,
    status            TEXT DEFAULT 'Active',
    updated_at        TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS devices (
    device_tag      TEXT PRIMARY KEY,
    feeder_code     TEXT REFERENCES feeders(feeder_code) ON UPDATE CASCADE ON DELETE SET NULL,
    area            TEXT NOT NULL,
    device_type     TEXT NOT NULL,
    name            TEXT NOT NULL,
    power_kw        REAL,
    pos_x           REAL,
    pos_y           REAL,
    pos_z           REAL,
    rot_y           REAL DEFAULT 0,
    elevation_m     REAL,
    outside_spec    TEXT,
    inside_spec     TEXT,
    source_pdf      TEXT,
    pro_version     TEXT DEFAULT 'PRO 130',
    updated_at      TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS spare_parts (
    sku                 TEXT PRIMARY KEY,
    part_name           TEXT NOT NULL,
    brand               TEXT,
    category            TEXT,
    spec                TEXT,
    stock_qty           INTEGER NOT NULL DEFAULT 0,
    min_stock           INTEGER NOT NULL DEFAULT 2,
    unit                TEXT DEFAULT 'pcs',
    location_bin        TEXT,
    compatible_feeders  TEXT,
    updated_at          TEXT DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS downtime_logs (
    log_id                INTEGER PRIMARY KEY AUTOINCREMENT,
    record_id             TEXT UNIQUE,
    report_date           TEXT NOT NULL,
    shift                 TEXT NOT NULL,
    reported_by           TEXT,
    record_type           TEXT NOT NULL,
    equipment_id          TEXT NOT NULL,
    affected_line         TEXT,
    incident_description  TEXT NOT NULL,
    time_detected         TEXT,
    line_stopped          TEXT DEFAULT 'Yes',
    downtime_start        TEXT,
    estimated_restart     TEXT,
    actual_restart        TEXT,
    status                TEXT DEFAULT 'Open',
    downtime_min          INTEGER DEFAULT 0,
    action_taken          TEXT,
    handover_actions      TEXT,
    follow_up_owner       TEXT
);

CREATE TABLE IF NOT EXISTS cad_layouts (
    sheet_code      TEXT PRIMARY KEY,
    title           TEXT NOT NULL,
    category        TEXT NOT NULL,
    source_pdf      TEXT,
    image_path      TEXT,
    elevation_m     REAL,
    revision        TEXT,
    notes           TEXT
);

CREATE TABLE IF NOT EXISTS clash_audits (
    audit_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    pro_version     TEXT NOT NULL,
    group_no        INTEGER NOT NULL,
    severity        TEXT NOT NULL,
    area            TEXT NOT NULL,
    device_a        TEXT NOT NULL,
    device_b        TEXT NOT NULL,
    overlap_xyz     TEXT,
    clearance_m     REAL,
    fix_action      TEXT,
    status          TEXT DEFAULT 'Open',
    updated_at      TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_feeders_panel ON feeders(panel_code);
CREATE INDEX IF NOT EXISTS idx_devices_area ON devices(area);
CREATE INDEX IF NOT EXISTS idx_devices_feeder ON devices(feeder_code);
CREATE INDEX IF NOT EXISTS idx_downtime_equipment ON downtime_logs(equipment_id);
CREATE INDEX IF NOT EXISTS idx_clash_status ON clash_audits(status, group_no);
