import Database from 'better-sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync } from 'fs';

const __dir = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dir, '../data/fm_enterprise.db');
mkdirSync(join(__dir, '../data'), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    username    TEXT    UNIQUE NOT NULL,
    password    TEXT    NOT NULL,
    full_name   TEXT    NOT NULL,
    role        TEXT    DEFAULT 'admin',
    created_at  TEXT    DEFAULT (datetime('now')),
    last_login  TEXT
  );

  CREATE TABLE IF NOT EXISTS projects (
    id          TEXT    PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name        TEXT    NOT NULL,
    location    TEXT,
    type        TEXT    DEFAULT 'hotel',
    currency    TEXT    DEFAULT 'USD',
    data        TEXT    NOT NULL,
    status      TEXT    DEFAULT 'active',
    created_at  TEXT    DEFAULT (datetime('now')),
    updated_at  TEXT    DEFAULT (datetime('now')),
    version     INTEGER DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS audit_log (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id     INTEGER REFERENCES users(id),
    project_id  TEXT,
    action      TEXT    NOT NULL,
    detail      TEXT,
    ip          TEXT,
    created_at  TEXT    DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id);
`);

export const Q = {
  createUser:    db.prepare(`INSERT INTO users (username, password, full_name, role) VALUES (?,?,?,?)`),
  getUserByName: db.prepare(`SELECT * FROM users WHERE username = ?`),
  getUserById:   db.prepare(`SELECT id, username, full_name, role, created_at, last_login FROM users WHERE id = ?`),
  updateLogin:   db.prepare(`UPDATE users SET last_login = datetime('now') WHERE id = ?`),
  countUsers:    db.prepare(`SELECT COUNT(*) as n FROM users`),
  listProjects:  db.prepare(`SELECT id, name, location, type, currency, status, created_at, updated_at FROM projects WHERE user_id = ? ORDER BY updated_at DESC`),
  getProject:    db.prepare(`SELECT * FROM projects WHERE id = ? AND user_id = ?`),
  saveProject:   db.prepare(`
    INSERT INTO projects (id, user_id, name, location, type, currency, data)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name=excluded.name, location=excluded.location, type=excluded.type,
      currency=excluded.currency, data=excluded.data,
      updated_at=datetime('now'), version=version+1
  `),
  deleteProject: db.prepare(`DELETE FROM projects WHERE id = ? AND user_id = ?`),
  log:           db.prepare(`INSERT INTO audit_log (user_id, project_id, action, detail, ip) VALUES (?,?,?,?,?)`),
};

export default db;
