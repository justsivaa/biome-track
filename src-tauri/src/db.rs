use chrono::Utc;
use r2d2::Pool;
use r2d2_sqlite::SqliteConnectionManager;
use rusqlite::{params, Connection};
use std::path::Path;
use uuid::Uuid;

pub type DbPool = Pool<SqliteConnectionManager>;

pub fn init_db(db_path: &Path) -> Result<DbPool, Box<dyn std::error::Error>> {
    let manager = SqliteConnectionManager::file(db_path).with_init(|conn| {
        conn.execute_batch(
            "PRAGMA journal_mode = WAL;
             PRAGMA synchronous = NORMAL;
             PRAGMA foreign_keys = ON;
             PRAGMA busy_timeout = 5000;",
        )
    });
    let pool = Pool::builder().max_size(8).build(manager)?;
    let conn = pool.get()?;
    run_migrations(&conn)?;
    purge_expired_bin(&conn)?;
    seed_default_workspace(&conn)?;
    Ok(pool)
}

fn run_migrations(conn: &Connection) -> Result<(), rusqlite::Error> {
    conn.execute_batch(
        "
        CREATE TABLE IF NOT EXISTS projects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            key TEXT NOT NULL,
            client_name TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL,
            updated_at TEXT
        );

        CREATE TABLE IF NOT EXISTS app_kv (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS releases (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            version TEXT NOT NULL DEFAULT '',
            target_date TEXT,
            status TEXT NOT NULL DEFAULT 'Planned',
            notes TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS items (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
            seq_no INTEGER NOT NULL,
            code TEXT NOT NULL,
            title TEXT NOT NULL,
            feedback TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'Task',
            priority TEXT NOT NULL DEFAULT 'Medium',
            status TEXT NOT NULL DEFAULT 'To Do',
            module TEXT NOT NULL DEFAULT 'General',
            release_id TEXT REFERENCES releases(id) ON DELETE SET NULL,
            assignee TEXT NOT NULL DEFAULT '',
            reporter TEXT NOT NULL DEFAULT '',
            due_date TEXT,
            estimate_hours REAL,
            remarks TEXT NOT NULL DEFAULT '',
            tags_json TEXT NOT NULL DEFAULT '[]',
            is_archived INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            completed_at TEXT,
            deleted_at TEXT
        );

        CREATE INDEX IF NOT EXISTS idx_items_project_seq ON items(project_id, seq_no);
        CREATE INDEX IF NOT EXISTS idx_items_status ON items(status);
        CREATE INDEX IF NOT EXISTS idx_items_module ON items(module);

        CREATE TABLE IF NOT EXISTS subtasks (
            id TEXT PRIMARY KEY,
            item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            completed INTEGER NOT NULL DEFAULT 0,
            sort_order INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS comments (
            id TEXT PRIMARY KEY,
            item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
            author TEXT NOT NULL DEFAULT 'Team',
            body TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS attachments (
            id TEXT PRIMARY KEY,
            item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
            file_name TEXT NOT NULL,
            stored_path TEXT NOT NULL,
            size_bytes INTEGER NOT NULL DEFAULT 0,
            sha256 TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS activity_log (
            id TEXT PRIMARY KEY,
            item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE,
            item_code TEXT NOT NULL,
            action TEXT NOT NULL,
            field_name TEXT NOT NULL DEFAULT '',
            old_value TEXT NOT NULL DEFAULT '',
            new_value TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        );

        CREATE INDEX IF NOT EXISTS idx_activity_item ON activity_log(item_id, created_at DESC);

        CREATE TABLE IF NOT EXISTS saved_views (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            filter_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE VIRTUAL TABLE IF NOT EXISTS items_fts USING fts5(
            item_id UNINDEXED,
            code,
            title,
            feedback,
            remarks,
            module,
            assignee,
            tags
        );
        ",
    )?;
    let _ = conn.execute("ALTER TABLE items ADD COLUMN deleted_at TEXT", []);
    let _ = conn.execute("ALTER TABLE projects ADD COLUMN updated_at TEXT", []);
    Ok(())
}

pub fn purge_expired_bin(conn: &Connection) -> Result<(), rusqlite::Error> {
    let cutoff = (Utc::now() - chrono::Duration::days(30)).to_rfc3339();
    conn.execute(
        "DELETE FROM items_fts WHERE item_id IN (SELECT id FROM items WHERE deleted_at IS NOT NULL AND deleted_at <= ?1)",
        params![cutoff],
    )?;
    conn.execute(
        "DELETE FROM items WHERE deleted_at IS NOT NULL AND deleted_at <= ?1",
        params![cutoff],
    )?;
    Ok(())
}

pub fn sync_fts_item(conn: &Connection, item_id: &str) -> Result<(), rusqlite::Error> {
    conn.execute("DELETE FROM items_fts WHERE item_id = ?1", params![item_id])?;
    conn.execute(
        "INSERT INTO items_fts (item_id, code, title, feedback, remarks, module, assignee, tags)
         SELECT id, code, title, feedback, remarks, module, assignee, tags_json
         FROM items WHERE id = ?1",
        params![item_id],
    )?;
    Ok(())
}

pub fn derive_title(feedback: &str) -> String {
    let first_line = feedback
        .lines()
        .find(|l| !l.trim().is_empty())
        .unwrap_or("Untitled Task")
        .trim();
    if first_line.chars().count() <= 84 {
        first_line.to_string()
    } else {
        let truncated: String = first_line.chars().take(81).collect();
        format!("{}...", truncated.trim_end())
    }
}

fn seed_default_workspace(conn: &Connection) -> Result<(), rusqlite::Error> {
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM projects", [], |r| r.get(0))?;
    if count > 0 {
        return Ok(());
    }

    let now = Utc::now().to_rfc3339();
    let project_id = "proj-default".to_string();
    conn.execute(
        "INSERT INTO projects (id, name, key, client_name, description, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![
            project_id,
            "My Workspace",
            "TSK",
            "",
            "Daily task & work tracker.",
            now
        ],
    )?;

    let views = vec![
        ("To Do", r#"{"status":"To Do"}"#),
        ("In Progress", r#"{"status":"In Progress"}"#),
        ("On Hold", r#"{"status":"On Hold"}"#),
        ("Completed", r#"{"status":"Done"}"#),
    ];
    for (name, filter_json) in views {
        conn.execute(
            "INSERT INTO saved_views (id, project_id, name, filter_json, created_at)
             VALUES (?1, ?2, ?3, ?4, ?5)",
            params![Uuid::new_v4().to_string(), project_id, name, filter_json, now],
        )?;
    }

    Ok(())
}
