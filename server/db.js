// ═══════════════════════════════════════════════════════════════
// FM Enterprise — Database Layer (using @sqlite.org/sqlite-wasm compatible)
// Using 'sql.js' — pure JS SQLite, no native compilation needed
// ═══════════════════════════════════════════════════════════════
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const __dir   = dirname(fileURLToPath(import.meta.url));
const DB_PATH = join(__dir, '../data/fm_enterprise.json');

mkdirSync(join(__dir, '../data'), { recursive: true });

// ── Simple JSON-based store (no native deps, works everywhere) ──
// Stores: users[], projects[], audit[]
function loadDB() {
  if (existsSync(DB_PATH)) {
    try { return JSON.parse(readFileSync(DB_PATH, 'utf8')); } catch {}
  }
  return { users: [], projects: [], audit: [], _seq: { users: 0, audit: 0 } };
}

function saveDB(data) {
  writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

let _db = loadDB();
const persist = () => saveDB(_db);

// ── Query Interface (mirrors original Q object) ─────────────────
export const Q = {

  // ── USERS ────────────────────────────────────────────────────
  createUser: {
    run: (username, password, full_name, role) => {
      _db._seq.users = (_db._seq.users || 0) + 1;
      const id = _db._seq.users;
      const user = {
        id, username, password, full_name, role,
        created_at: new Date().toISOString(),
        last_login: null
      };
      _db.users.push(user);
      persist();
      return { lastInsertRowid: id };
    }
  },

  getUserByName: {
    get: (username) => _db.users.find(u => u.username === username) || null
  },

  getUserById: {
    get: (id) => {
      const u = _db.users.find(u => u.id === id);
      if (!u) return null;
      const { password: _, ...safe } = u;
      return safe;
    }
  },

  updateLogin: {
    run: (id) => {
      const u = _db.users.find(u => u.id === id);
      if (u) { u.last_login = new Date().toISOString(); persist(); }
    }
  },

  countUsers: {
    get: () => ({ n: _db.users.length })
  },

  // ── PROJECTS ─────────────────────────────────────────────────
  listProjects: {
    all: (user_id) => _db.projects
      .filter(p => p.user_id === user_id && p.status !== 'deleted')
      .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
      .map(({ data: _, ...meta }) => meta)
  },

  getProject: {
    get: (id, user_id) =>
      _db.projects.find(p => p.id === id && p.user_id === user_id) || null
  },

  saveProject: {
    run: (id, user_id, name, location, type, currency, data) => {
      const now = new Date().toISOString();
      const idx = _db.projects.findIndex(p => p.id === id);
      if (idx >= 0) {
        _db.projects[idx] = {
          ..._db.projects[idx],
          name, location, type, currency, data,
          updated_at: now,
          version: (_db.projects[idx].version || 1) + 1
        };
      } else {
        _db.projects.push({
          id, user_id, name, location, type, currency, data,
          status: 'active',
          created_at: now, updated_at: now, version: 1
        });
      }
      persist();
      return { changes: 1 };
    }
  },

  deleteProject: {
    run: (id, user_id) => {
      const idx = _db.projects.findIndex(p => p.id === id && p.user_id === user_id);
      if (idx >= 0) {
        _db.projects.splice(idx, 1);
        persist();
        return { changes: 1 };
      }
      return { changes: 0 };
    }
  },

  // ── AUDIT ────────────────────────────────────────────────────
  log: {
    run: (user_id, project_id, action, detail, ip) => {
      _db._seq.audit = (_db._seq.audit || 0) + 1;
      _db.audit.push({
        id: _db._seq.audit,
        user_id, project_id, action, detail, ip,
        created_at: new Date().toISOString()
      });
      // Keep only last 1000 audit entries
      if (_db.audit.length > 1000) _db.audit = _db.audit.slice(-1000);
      persist();
    }
  },
};

export default _db;
