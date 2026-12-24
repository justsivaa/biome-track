use crate::db::{derive_title, purge_expired_bin, sync_fts_item};
use crate::models::*;
use crate::AppState;
use chrono::Utc;
use rusqlite::{params, Connection};
use sha2::{Digest, Sha256};
use std::fs;
use std::path::PathBuf;
use tauri::State;
use uuid::Uuid;

fn log_activity(
    conn: &Connection,
    item_id: &str,
    item_code: &str,
    action: &str,
    field_name: &str,
    old_value: &str,
    new_value: &str,
) -> Result<(), rusqlite::Error> {
    conn.execute(
        "INSERT INTO activity_log (id, item_id, item_code, action, field_name, old_value, new_value, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            Uuid::new_v4().to_string(),
            item_id,
            item_code,
            action,
            field_name,
            old_value,
            new_value,
            Utc::now().to_rfc3339()
        ],
    )?;
    Ok(())
}

fn fetch_item_by_id(conn: &Connection, item_id: &str) -> Result<TrackerItem, String> {
    conn.query_row(
        "SELECT i.id, i.project_id, i.seq_no, i.code, i.title, i.feedback, i.category, i.priority,
                i.status, i.module, i.release_id, i.assignee, i.reporter, i.due_date, i.estimate_hours,
                i.remarks, i.tags_json, i.is_archived,
                (SELECT COUNT(*) FROM subtasks s WHERE s.item_id = i.id) as subtask_count,
                (SELECT COUNT(*) FROM subtasks s WHERE s.item_id = i.id AND s.completed = 1) as subtask_done,
                (SELECT COUNT(*) FROM comments c WHERE c.item_id = i.id) as comment_count,
                (SELECT COUNT(*) FROM attachments a WHERE a.item_id = i.id) as attachment_count,
                i.created_at, i.updated_at, i.completed_at, i.deleted_at
         FROM items i
         WHERE i.id = ?1",
        params![item_id],
        row_to_item,
    )
    .map_err(|e| format!("Failed to fetch item: {}", e))
}

fn row_to_item(row: &rusqlite::Row<'_>) -> Result<TrackerItem, rusqlite::Error> {
    let tags_str: String = row.get(16)?;
    let tags: Vec<String> = serde_json::from_str(&tags_str).unwrap_or_default();
    let is_archived_int: i64 = row.get(17)?;
    Ok(TrackerItem {
        id: row.get(0)?,
        project_id: row.get(1)?,
        seq_no: row.get(2)?,
        code: row.get(3)?,
        title: row.get(4)?,
        feedback: row.get(5)?,
        category: row.get(6)?,
        priority: row.get(7)?,
        status: row.get(8)?,
        module: row.get(9)?,
        release_id: row.get(10)?,
        assignee: row.get(11)?,
        reporter: row.get(12)?,
        due_date: row.get(13)?,
        estimate_hours: row.get(14)?,
        remarks: row.get(15)?,
        tags,
        is_archived: is_archived_int != 0,
        subtask_count: row.get(18)?,
        subtask_done: row.get(19)?,
        comment_count: row.get(20)?,
        attachment_count: row.get(21)?,
        created_at: row.get(22)?,
        updated_at: row.get(23)?,
        completed_at: row.get(24)?,
        deleted_at: row.get(25)?,
    })
}

#[tauri::command]
pub fn list_projects(state: State<'_, AppState>) -> Result<Vec<Project>, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, name, key, client_name, description, created_at FROM projects ORDER BY created_at ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map([], |r| {
            Ok(Project {
                id: r.get(0)?,
                name: r.get(1)?,
                key: r.get(2)?,
                client_name: r.get(3)?,
                description: r.get(4)?,
                created_at: r.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_project(
    state: State<'_, AppState>,
    name: String,
    key: String,
    client_name: String,
    description: String,
) -> Result<Project, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let project = Project {
        id: Uuid::new_v4().to_string(),
        name: name.trim().to_string(),
        key: key.trim().to_uppercase(),
        client_name: client_name.trim().to_string(),
        description: description.trim().to_string(),
        created_at: Utc::now().to_rfc3339(),
    };
    conn.execute(
        "INSERT INTO projects (id, name, key, client_name, description, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
        params![
            project.id,
            project.name,
            project.key,
            project.client_name,
            project.description,
            project.created_at
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(project)
}

#[tauri::command]
pub fn list_releases(state: State<'_, AppState>, project_id: String) -> Result<Vec<Release>, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT id, project_id, name, version, target_date, status, notes, created_at
             FROM releases WHERE project_id = ?1 ORDER BY created_at ASC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![project_id], |r| {
            Ok(Release {
                id: r.get(0)?,
                project_id: r.get(1)?,
                name: r.get(2)?,
                version: r.get(3)?,
                target_date: r.get(4)?,
                status: r.get(5)?,
                notes: r.get(6)?,
                created_at: r.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_release(
    state: State<'_, AppState>,
    project_id: String,
    name: String,
    version: String,
    target_date: Option<String>,
    notes: String,
) -> Result<Release, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let release = Release {
        id: Uuid::new_v4().to_string(),
        project_id,
        name: name.trim().to_string(),
        version: version.trim().to_string(),
        target_date,
        status: "Planned".to_string(),
        notes: notes.trim().to_string(),
        created_at: Utc::now().to_rfc3339(),
    };
    conn.execute(
        "INSERT INTO releases (id, project_id, name, version, target_date, status, notes, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
        params![
            release.id,
            release.project_id,
            release.name,
            release.version,
            release.target_date,
            release.status,
            release.notes,
            release.created_at
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(release)
}

#[tauri::command]
pub fn update_release(
    state: State<'_, AppState>,
    release_id: String,
    status: String,
    notes: String,
) -> Result<(), String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE releases SET status = ?1, notes = ?2 WHERE id = ?3",
        params![status, notes, release_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}


#[tauri::command]
pub fn rename_project(
    state: State<'_, AppState>,
    project_id: String,
    name: String,
    key: Option<String>,
) -> Result<(), String> {
    let clean = name.trim();
    if clean.is_empty() {
        return Err("Workspace name cannot be empty".into());
    }
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let current_key: String = conn
        .query_row("SELECT key FROM projects WHERE id = ?1", params![project_id], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    let new_key = key
        .map(|k| k.trim().to_uppercase())
        .filter(|k| !k.is_empty())
        .unwrap_or_else(|| current_key.clone());

    conn.execute(
        "UPDATE projects SET name = ?1, key = ?2 WHERE id = ?3",
        params![clean, new_key, project_id],
    )
    .map_err(|e| e.to_string())?;

    if new_key != current_key {
        let mut stmt = conn
            .prepare("SELECT id, seq_no FROM items WHERE project_id = ?1")
            .map_err(|e| e.to_string())?;
        let pairs: Vec<(String, i64)> = stmt
            .query_map(params![project_id], |r| Ok((r.get(0)?, r.get(1)?)))
            .map_err(|e| e.to_string())?
            .collect::<Result<Vec<_>, _>>()
            .map_err(|e| e.to_string())?;
        for (item_id, seq_no) in pairs {
            let new_code = format!("{}-{:03}", new_key, seq_no);
            conn.execute(
                "UPDATE items SET code = ?1 WHERE id = ?2",
                params![new_code, item_id],
            )
            .map_err(|e| e.to_string())?;
            conn.execute(
                "UPDATE activity_log SET item_code = ?1 WHERE item_id = ?2",
                params![new_code, item_id],
            )
            .ok();
            let _ = sync_fts_item(&conn, &item_id);
        }
    }
    Ok(())
}

#[tauri::command]
pub fn delete_project(
    state: State<'_, AppState>,
    project_id: String,
) -> Result<(), String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let count: i64 = conn
        .query_row("SELECT COUNT(*) FROM projects", [], |r| r.get(0))
        .map_err(|e| e.to_string())?;
    if count <= 1 {
        return Err("Cannot delete the only workspace".into());
    }
    conn.execute(
        "DELETE FROM items_fts WHERE item_id IN (SELECT id FROM items WHERE project_id = ?1)",
        params![project_id],
    )
    .ok();
    conn.execute("DELETE FROM projects WHERE id = ?1", params![project_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_items(state: State<'_, AppState>, filter: ItemFilter) -> Result<Vec<TrackerItem>, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let include_archived = filter.include_archived.unwrap_or(false);

    let mut sql = String::from(
        "SELECT i.id, i.project_id, i.seq_no, i.code, i.title, i.feedback, i.category, i.priority,
                i.status, i.module, i.release_id, i.assignee, i.reporter, i.due_date, i.estimate_hours,
                i.remarks, i.tags_json, i.is_archived,
                (SELECT COUNT(*) FROM subtasks s WHERE s.item_id = i.id) as subtask_count,
                (SELECT COUNT(*) FROM subtasks s WHERE s.item_id = i.id AND s.completed = 1) as subtask_done,
                (SELECT COUNT(*) FROM comments c WHERE c.item_id = i.id) as comment_count,
                (SELECT COUNT(*) FROM attachments a WHERE a.item_id = i.id) as attachment_count,
                i.created_at, i.updated_at, i.completed_at, i.deleted_at
         FROM items i
         WHERE i.project_id = ?1 AND i.deleted_at IS NULL",
    );

    let mut args: Vec<rusqlite::types::Value> = vec![filter.project_id.into()];

    if !include_archived {
        sql.push_str(" AND i.is_archived = 0");
    }
    if let Some(status) = filter.status.filter(|s| !s.is_empty() && s != "All") {
        args.push(status.into());
        sql.push_str(&format!(" AND i.status = ?{}", args.len()));
    }
    if let Some(category) = filter.category.filter(|s| !s.is_empty() && s != "All") {
        args.push(category.into());
        sql.push_str(&format!(" AND i.category = ?{}", args.len()));
    }
    if let Some(priority) = filter.priority.filter(|s| !s.is_empty() && s != "All") {
        args.push(priority.into());
        sql.push_str(&format!(" AND i.priority = ?{}", args.len()));
    }
    if let Some(module) = filter.module.filter(|s| !s.is_empty() && s != "All") {
        args.push(module.into());
        sql.push_str(&format!(" AND i.module = ?{}", args.len()));
    }
    if let Some(release_id) = filter.release_id.filter(|s| !s.is_empty() && s != "All") {
        args.push(release_id.into());
        sql.push_str(&format!(" AND i.release_id = ?{}", args.len()));
    }
    if let Some(search) = filter.search.filter(|s| !s.trim().is_empty()) {
        let cleaned = search
            .trim()
            .split_whitespace()
            .map(|w| format!("\"{}\"*", w.replace('"', "")))
            .collect::<Vec<_>>()
            .join(" ");
        args.push(cleaned.into());
        sql.push_str(&format!(
            " AND i.id IN (SELECT item_id FROM items_fts WHERE items_fts MATCH ?{})",
            args.len()
        ));
    }

    sql.push_str(" ORDER BY i.seq_no ASC");

    let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(rusqlite::params_from_iter(args.iter()), row_to_item)
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_item(state: State<'_, AppState>, payload: CreateItemPayload) -> Result<TrackerItem, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();

    let project_key: String = conn
        .query_row(
            "SELECT key FROM projects WHERE id = ?1",
            params![payload.project_id],
            |r| r.get(0),
        )
        .unwrap_or_else(|_| "CR".to_string());

    let next_seq: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(seq_no), 0) + 1 FROM items WHERE project_id = ?1",
            params![payload.project_id],
            |r| r.get(0),
        )
        .map_err(|e| e.to_string())?;

    let prefix = payload
        .code_prefix
        .as_deref()
        .map(|s| s.trim().to_uppercase())
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| project_key.clone());

    let prefix_pat = format!("{}-%", prefix);
    let mut p_stmt = conn
        .prepare("SELECT code FROM items WHERE project_id = ?1 AND code LIKE ?2")
        .map_err(|e| e.to_string())?;
    let existing_nums: Vec<i64> = p_stmt
        .query_map(params![payload.project_id, prefix_pat], |r| {
            let c: String = r.get(0)?;
            Ok(c.rsplit('-').next().and_then(|n| n.parse::<i64>().ok()).unwrap_or(0))
        })
        .map_err(|e| e.to_string())?
        .filter_map(Result::ok)
        .collect();
    let next_prefix_num = existing_nums.into_iter().max().unwrap_or(0) + 1;

    let id = Uuid::new_v4().to_string();
    let code = format!("{}-{:03}", prefix, next_prefix_num);
    let title = payload
        .title
        .filter(|t| !t.trim().is_empty())
        .unwrap_or_else(|| derive_title(&payload.feedback));
    let tags_json = serde_json::to_string(&payload.tags.unwrap_or_default()).unwrap_or_else(|_| "[]".to_string());
    let completed_at = if payload.status == "Done" {
        Some(now.clone())
    } else {
        None
    };

    conn.execute(
        "INSERT INTO items (
            id, project_id, seq_no, code, title, feedback, category, priority, status,
            module, release_id, assignee, reporter, due_date, estimate_hours, remarks,
            tags_json, is_archived, created_at, updated_at, completed_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, 0, ?18, ?19, ?20)",
        params![
            id,
            payload.project_id,
            next_seq,
            code,
            title,
            payload.feedback.trim(),
            payload.category,
            payload.priority,
            payload.status,
            payload.module,
            payload.release_id,
            payload.assignee.unwrap_or_default(),
            payload.reporter.unwrap_or_default(),
            payload.due_date,
            payload.estimate_hours,
            payload.remarks.unwrap_or_default(),
            tags_json,
            now,
            now,
            completed_at
        ],
    )
    .map_err(|e| e.to_string())?;

    sync_fts_item(&conn, &id).map_err(|e| e.to_string())?;
    log_activity(&conn, &id, &code, "Created", "item", "", &title).map_err(|e| e.to_string())?;

    fetch_item_by_id(&conn, &id)
}

#[tauri::command]
pub fn update_item(
    state: State<'_, AppState>,
    item_id: String,
    payload: UpdateItemPayload,
) -> Result<TrackerItem, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let current = fetch_item_by_id(&conn, &item_id)?;
    let now = Utc::now().to_rfc3339();

    let new_title = payload.title.unwrap_or_else(|| current.title.clone());
    let new_feedback = payload.feedback.unwrap_or_else(|| current.feedback.clone());
    let new_category = payload.category.unwrap_or_else(|| current.category.clone());
    let new_priority = payload.priority.unwrap_or_else(|| current.priority.clone());
    let new_status = payload.status.unwrap_or_else(|| current.status.clone());
    let new_module = payload.module.unwrap_or_else(|| current.module.clone());
    let new_release_id = payload.release_id.unwrap_or_else(|| current.release_id.clone());
    let new_assignee = payload.assignee.unwrap_or_else(|| current.assignee.clone());
    let new_reporter = payload.reporter.unwrap_or_else(|| current.reporter.clone());
    let new_due_date = payload.due_date.unwrap_or_else(|| current.due_date.clone());
    let new_estimate = payload.estimate_hours.unwrap_or(current.estimate_hours);
    let new_remarks = payload.remarks.unwrap_or_else(|| current.remarks.clone());
    let new_tags = payload.tags.unwrap_or_else(|| current.tags.clone());
    let new_archived = payload.is_archived.unwrap_or(current.is_archived);

    let completed_at = if new_status == "Done" && current.status != "Done" {
        Some(now.clone())
    } else if new_status != "Done" {
        None
    } else {
        current.completed_at.clone()
    };

    let tags_json = serde_json::to_string(&new_tags).unwrap_or_else(|_| "[]".to_string());

    conn.execute(
        "UPDATE items SET
            title = ?1, feedback = ?2, category = ?3, priority = ?4, status = ?5,
            module = ?6, release_id = ?7, assignee = ?8, reporter = ?9, due_date = ?10,
            estimate_hours = ?11, remarks = ?12, tags_json = ?13, is_archived = ?14,
            updated_at = ?15, completed_at = ?16
         WHERE id = ?17",
        params![
            new_title,
            new_feedback,
            new_category,
            new_priority,
            new_status,
            new_module,
            new_release_id,
            new_assignee,
            new_reporter,
            new_due_date,
            new_estimate,
            new_remarks,
            tags_json,
            if new_archived { 1 } else { 0 },
            now,
            completed_at,
            item_id
        ],
    )
    .map_err(|e| e.to_string())?;

    if new_status != current.status {
        let _ = log_activity(&conn, &item_id, &current.code, "Updated", "Status", &current.status, &new_status);
    }
    if new_priority != current.priority {
        let _ = log_activity(&conn, &item_id, &current.code, "Updated", "Priority", &current.priority, &new_priority);
    }
    if new_category != current.category {
        let _ = log_activity(&conn, &item_id, &current.code, "Updated", "Type", &current.category, &new_category);
    }
    if new_module != current.module {
        let _ = log_activity(&conn, &item_id, &current.code, "Updated", "Module", &current.module, &new_module);
    }
    if new_remarks != current.remarks {
        let _ = log_activity(&conn, &item_id, &current.code, "Updated", "Remarks", &current.remarks, &new_remarks);
    }

    sync_fts_item(&conn, &item_id).map_err(|e| e.to_string())?;
    fetch_item_by_id(&conn, &item_id)
}

#[tauri::command]
pub fn delete_item(state: State<'_, AppState>, item_id: String) -> Result<(), String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();
    conn.execute("DELETE FROM items_fts WHERE item_id = ?1", params![item_id])
        .map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE items SET deleted_at = ?1, updated_at = ?1 WHERE id = ?2",
        params![now, item_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn list_bin_items(state: State<'_, AppState>, project_id: String) -> Result<Vec<TrackerItem>, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let _ = purge_expired_bin(&conn);
    let mut stmt = conn
        .prepare(
            "SELECT i.id, i.project_id, i.seq_no, i.code, i.title, i.feedback, i.category, i.priority,
                    i.status, i.module, i.release_id, i.assignee, i.reporter, i.due_date, i.estimate_hours,
                    i.remarks, i.tags_json, i.is_archived,
                    (SELECT COUNT(*) FROM subtasks s WHERE s.item_id = i.id) as subtask_count,
                    (SELECT COUNT(*) FROM subtasks s WHERE s.item_id = i.id AND s.completed = 1) as subtask_done,
                    (SELECT COUNT(*) FROM comments c WHERE c.item_id = i.id) as comment_count,
                    (SELECT COUNT(*) FROM attachments a WHERE a.item_id = i.id) as attachment_count,
                    i.created_at, i.updated_at, i.completed_at, i.deleted_at
             FROM items i
             WHERE i.project_id = ?1 AND i.deleted_at IS NOT NULL
             ORDER BY i.deleted_at DESC",
        )
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![project_id], row_to_item)
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn restore_item(state: State<'_, AppState>, item_id: String) -> Result<(), String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "UPDATE items SET deleted_at = NULL, updated_at = ?1 WHERE id = ?2",
        params![now, item_id],
    )
    .map_err(|e| e.to_string())?;
    sync_fts_item(&conn, &item_id).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn purge_item(state: State<'_, AppState>, item_id: String) -> Result<(), String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM items_fts WHERE item_id = ?1", params![item_id])
        .map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM items WHERE id = ?1", params![item_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn empty_bin(state: State<'_, AppState>, project_id: String) -> Result<(), String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM items_fts WHERE item_id IN (SELECT id FROM items WHERE project_id = ?1 AND deleted_at IS NOT NULL)",
        params![project_id],
    )
    .map_err(|e| e.to_string())?;
    conn.execute(
        "DELETE FROM items WHERE project_id = ?1 AND deleted_at IS NOT NULL",
        params![project_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn rename_module(
    state: State<'_, AppState>,
    project_id: String,
    old_name: String,
    new_name: String,
    code_prefix: Option<String>,
) -> Result<(), String> {
    let clean = new_name.trim();
    if clean.is_empty() {
        return Err("Module name cannot be empty".into());
    }
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();
    let mut stmt = conn
        .prepare("SELECT id, seq_no FROM items WHERE project_id = ?1 AND module = ?2 ORDER BY seq_no ASC")
        .map_err(|e| e.to_string())?;
    let rows: Vec<(String, i64)> = stmt
        .query_map(params![project_id, old_name], |r| Ok((r.get(0)?, r.get(1)?)))
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE items SET module = ?1, updated_at = ?2 WHERE project_id = ?3 AND module = ?4",
        params![clean, now, project_id, old_name],
    )
    .map_err(|e| e.to_string())?;

    if let Some(pref_opt) = code_prefix {
        let target_prefix = if pref_opt.trim().is_empty() {
            conn.query_row("SELECT key FROM projects WHERE id = ?1", params![project_id], |r| r.get::<_, String>(0))
                .unwrap_or_else(|_| "TSK".to_string())
        } else {
            pref_opt.trim().to_uppercase()
        };
        for (idx, (id, _seq)) in rows.iter().enumerate() {
            let new_code = format!("{}-{:03}", target_prefix, idx + 1);
            conn.execute("UPDATE items SET code = ?1 WHERE id = ?2", params![new_code, id])
                .map_err(|e| e.to_string())?;
            conn.execute("UPDATE activity_log SET item_code = ?1 WHERE item_id = ?2", params![new_code, id]).ok();
        }
    }

    for (id, _) in rows {
        let _ = sync_fts_item(&conn, &id);
    }
    Ok(())
}

#[tauri::command]
pub fn bulk_update_items(state: State<'_, AppState>, payload: BulkUpdatePayload) -> Result<usize, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let now = Utc::now().to_rfc3339();
    let mut updated = 0usize;

    for item_id in &payload.item_ids {
        let current = match fetch_item_by_id(&conn, item_id) {
            Ok(it) => it,
            Err(_) => continue,
        };
        let status = payload.status.clone().unwrap_or_else(|| current.status.clone());
        let priority = payload.priority.clone().unwrap_or_else(|| current.priority.clone());
        let category = payload.category.clone().unwrap_or_else(|| current.category.clone());
        let module = payload.module.clone().unwrap_or_else(|| current.module.clone());
        let release_id = payload.release_id.clone().unwrap_or_else(|| current.release_id.clone());
        let archived = payload.is_archived.unwrap_or(current.is_archived);
        let completed_at = if status == "Done" && current.status != "Done" {
            Some(now.clone())
        } else if status != "Done" {
            None
        } else {
            current.completed_at.clone()
        };

        conn.execute(
            "UPDATE items SET status = ?1, priority = ?2, category = ?3, module = ?4,
             release_id = ?5, is_archived = ?6, updated_at = ?7, completed_at = ?8
             WHERE id = ?9",
            params![
                status,
                priority,
                category,
                module,
                release_id,
                if archived { 1 } else { 0 },
                now,
                completed_at,
                item_id
            ],
        )
        .map_err(|e| e.to_string())?;

        if status != current.status {
            let _ = log_activity(&conn, item_id, &current.code, "Bulk Updated", "Status", &current.status, &status);
        }
        if priority != current.priority {
            let _ = log_activity(&conn, item_id, &current.code, "Bulk Updated", "Priority", &current.priority, &priority);
        }
        let _ = sync_fts_item(&conn, item_id);
        updated += 1;
    }

    Ok(updated)
}

#[tauri::command]
pub fn get_item_details(state: State<'_, AppState>, item_id: String) -> Result<ItemDetails, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let item = fetch_item_by_id(&conn, &item_id)?;

    let mut sub_stmt = conn
        .prepare("SELECT id, item_id, title, completed, sort_order, created_at FROM subtasks WHERE item_id = ?1 ORDER BY sort_order ASC, created_at ASC")
        .map_err(|e| e.to_string())?;
    let subtasks = sub_stmt
        .query_map(params![item_id], |r| {
            Ok(Subtask {
                id: r.get(0)?,
                item_id: r.get(1)?,
                title: r.get(2)?,
                completed: r.get::<_, i64>(3)? != 0,
                sort_order: r.get(4)?,
                created_at: r.get(5)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    let mut com_stmt = conn
        .prepare("SELECT id, item_id, author, body, created_at FROM comments WHERE item_id = ?1 ORDER BY created_at DESC")
        .map_err(|e| e.to_string())?;
    let comments = com_stmt
        .query_map(params![item_id], |r| {
            Ok(Comment {
                id: r.get(0)?,
                item_id: r.get(1)?,
                author: r.get(2)?,
                body: r.get(3)?,
                created_at: r.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    let mut att_stmt = conn
        .prepare("SELECT id, item_id, file_name, stored_path, size_bytes, sha256, created_at FROM attachments WHERE item_id = ?1 ORDER BY created_at DESC")
        .map_err(|e| e.to_string())?;
    let attachments = att_stmt
        .query_map(params![item_id], |r| {
            Ok(Attachment {
                id: r.get(0)?,
                item_id: r.get(1)?,
                file_name: r.get(2)?,
                stored_path: r.get(3)?,
                size_bytes: r.get(4)?,
                sha256: r.get(5)?,
                created_at: r.get(6)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    let mut act_stmt = conn
        .prepare("SELECT id, item_id, item_code, action, field_name, old_value, new_value, created_at FROM activity_log WHERE item_id = ?1 ORDER BY created_at DESC LIMIT 50")
        .map_err(|e| e.to_string())?;
    let activity = act_stmt
        .query_map(params![item_id], |r| {
            Ok(ActivityEntry {
                id: r.get(0)?,
                item_id: r.get(1)?,
                item_code: r.get(2)?,
                action: r.get(3)?,
                field_name: r.get(4)?,
                old_value: r.get(5)?,
                new_value: r.get(6)?,
                created_at: r.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(ItemDetails {
        item,
        subtasks,
        comments,
        attachments,
        activity,
    })
}

#[tauri::command]
pub fn add_subtask(state: State<'_, AppState>, item_id: String, title: String) -> Result<Subtask, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let next_order: i64 = conn
        .query_row(
            "SELECT COALESCE(MAX(sort_order), 0) + 1 FROM subtasks WHERE item_id = ?1",
            params![item_id],
            |r| r.get(0),
        )
        .unwrap_or(1);
    let sub = Subtask {
        id: Uuid::new_v4().to_string(),
        item_id,
        title: title.trim().to_string(),
        completed: false,
        sort_order: next_order,
        created_at: Utc::now().to_rfc3339(),
    };
    conn.execute(
        "INSERT INTO subtasks (id, item_id, title, completed, sort_order, created_at)
         VALUES (?1, ?2, ?3, 0, ?4, ?5)",
        params![sub.id, sub.item_id, sub.title, sub.sort_order, sub.created_at],
    )
    .map_err(|e| e.to_string())?;
    Ok(sub)
}

#[tauri::command]
pub fn toggle_subtask(state: State<'_, AppState>, subtask_id: String, completed: bool) -> Result<(), String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    conn.execute(
        "UPDATE subtasks SET completed = ?1 WHERE id = ?2",
        params![if completed { 1 } else { 0 }, subtask_id],
    )
    .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn delete_subtask(state: State<'_, AppState>, subtask_id: String) -> Result<(), String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM subtasks WHERE id = ?1", params![subtask_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn add_comment(
    state: State<'_, AppState>,
    item_id: String,
    author: String,
    body: String,
) -> Result<Comment, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let comment = Comment {
        id: Uuid::new_v4().to_string(),
        item_id: item_id.clone(),
        author: if author.trim().is_empty() {
            "Engineer".to_string()
        } else {
            author.trim().to_string()
        },
        body: body.trim().to_string(),
        created_at: Utc::now().to_rfc3339(),
    };
    conn.execute(
        "INSERT INTO comments (id, item_id, author, body, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5)",
        params![comment.id, comment.item_id, comment.author, comment.body, comment.created_at],
    )
    .map_err(|e| e.to_string())?;
    Ok(comment)
}

#[tauri::command]
pub fn delete_comment(state: State<'_, AppState>, comment_id: String) -> Result<(), String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM comments WHERE id = ?1", params![comment_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn sanitize_folder_segment(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            _ => c,
        })
        .collect();
    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() {
        "task".to_string()
    } else {
        trimmed.to_string()
    }
}

fn unique_dest_path(dir: &std::path::Path, file_name: &str) -> PathBuf {
    let candidate = dir.join(file_name);
    if !candidate.exists() {
        return candidate;
    }
    let path = std::path::Path::new(file_name);
    let stem = path
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or(file_name);
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| format!(".{}", e))
        .unwrap_or_default();
    for i in 1..10000 {
        let next = dir.join(format!("{} ({}){}", stem, i, ext));
        if !next.exists() {
            return next;
        }
    }
    dir.join(format!("{}-{}{}", stem, Uuid::new_v4(), ext))
}

fn store_single_file(
    conn: &Connection,
    attachments_root: &std::path::Path,
    item_id: &str,
    item_folder_name: &str,
    src: &std::path::Path,
    rel_display_name: &str,
    rel_disk_path: Option<&std::path::Path>,
) -> Result<Attachment, String> {
    let bytes = fs::read(src).map_err(|e| format!("Could not read file {}: {}", src.display(), e))?;
    let size_bytes = bytes.len() as i64;
    let mut hasher = Sha256::new();
    hasher.update(&bytes);
    let sha256 = hex::encode(hasher.finalize());

    let task_dir = attachments_root.join(sanitize_folder_segment(item_folder_name));
    let dest = if let Some(rel_path) = rel_disk_path {
        let target = task_dir.join(rel_path);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create folder structure: {}", e))?;
        }
        if target.exists() {
            let parent = target.parent().unwrap_or(&task_dir);
            let fname = target
                .file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("file");
            unique_dest_path(parent, fname)
        } else {
            target
        }
    } else {
        fs::create_dir_all(&task_dir)
            .map_err(|e| format!("Failed to create attachments folder: {}", e))?;
        let fname = src
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| "Invalid file name".to_string())?;
        unique_dest_path(&task_dir, fname)
    };

    fs::write(&dest, &bytes).map_err(|e| format!("Failed to store attachment: {}", e))?;

    let stored_path = dest.to_string_lossy().to_string();
    let att = Attachment {
        id: Uuid::new_v4().to_string(),
        item_id: item_id.to_string(),
        file_name: rel_display_name.to_string(),
        stored_path,
        size_bytes,
        sha256,
        created_at: Utc::now().to_rfc3339(),
    };

    conn.execute(
        "INSERT INTO attachments (id, item_id, file_name, stored_path, size_bytes, sha256, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            att.id,
            att.item_id,
            att.file_name,
            att.stored_path,
            att.size_bytes,
            att.sha256,
            att.created_at
        ],
    )
    .map_err(|e| e.to_string())?;
    Ok(att)
}

fn collect_files_recursively(
    base_dir: &std::path::Path,
    current_dir: &std::path::Path,
    out: &mut Vec<(PathBuf, PathBuf)>,
) -> Result<(), String> {
    let entries = fs::read_dir(current_dir)
        .map_err(|e| format!("Could not read folder {}: {}", current_dir.display(), e))?;
    let mut items: Vec<_> = entries.filter_map(Result::ok).collect();
    items.sort_by_key(|e| e.file_name());

    for entry in items {
        let path = entry.path();
        let name = entry.file_name().to_string_lossy().to_string();
        if name.eq_ignore_ascii_case("Thumbs.db")
            || name.eq_ignore_ascii_case("desktop.ini")
            || name == ".DS_Store"
        {
            continue;
        }
        if path.is_dir() {
            collect_files_recursively(base_dir, &path, out)?;
        } else if path.is_file() {
            let rel = path
                .strip_prefix(base_dir)
                .map_err(|e| e.to_string())?
                .to_path_buf();
            out.push((path, rel));
        }
    }
    Ok(())
}

#[tauri::command]
pub fn add_attachment(
    state: State<'_, AppState>,
    item_id: String,
    source_path: String,
) -> Result<Attachment, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let item = fetch_item_by_id(&conn, &item_id)?;
    let src = PathBuf::from(&source_path);
    let file_name = src
        .file_name()
        .and_then(|n| n.to_str())
        .ok_or_else(|| "Invalid file name".to_string())?
        .to_string();
    store_single_file(
        &conn,
        &state.attachments_dir,
        &item_id,
        &item.code,
        &src,
        &file_name,
        None,
    )
}

#[tauri::command]
pub fn add_attachments(
    state: State<'_, AppState>,
    item_id: String,
    source_paths: Vec<String>,
) -> Result<Vec<Attachment>, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let item = fetch_item_by_id(&conn, &item_id)?;
    let mut added = Vec::new();
    for source_path in source_paths {
        let src = PathBuf::from(&source_path);
        if !src.is_file() {
            continue;
        }
        let file_name = src
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| "Invalid file name".to_string())?
            .to_string();
        let att = store_single_file(
            &conn,
            &state.attachments_dir,
            &item_id,
            &item.code,
            &src,
            &file_name,
            None,
        )?;
        added.push(att);
    }
    Ok(added)
}

#[tauri::command]
pub fn add_folder_attachment(
    state: State<'_, AppState>,
    item_id: String,
    folder_path: String,
) -> Result<Vec<Attachment>, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let item = fetch_item_by_id(&conn, &item_id)?;
    let folder = PathBuf::from(&folder_path);
    if !folder.is_dir() {
        return Err("Selected path is not a folder".to_string());
    }
    let root_name = folder
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("Folder")
        .to_string();

    let mut files = Vec::new();
    collect_files_recursively(&folder, &folder, &mut files)?;
    if files.is_empty() {
        return Err("Selected folder contains no files".to_string());
    }

    let mut added = Vec::new();
    for (abs_path, rel_inside_folder) in files {
        let rel_with_root = PathBuf::from(&root_name).join(&rel_inside_folder);
        let display_name = rel_with_root
            .to_string_lossy()
            .replace('\\', "/");
        let att = store_single_file(
            &conn,
            &state.attachments_dir,
            &item_id,
            &item.code,
            &abs_path,
            &display_name,
            Some(&rel_with_root),
        )?;
        added.push(att);
    }
    Ok(added)
}

#[tauri::command]
pub fn reveal_in_explorer(path: String) -> Result<(), String> {
    let target = PathBuf::from(&path);
    let existing = if target.exists() {
        target
    } else if let Some(parent) = target.parent().filter(|p| p.exists()) {
        parent.to_path_buf()
    } else {
        return Err("Attachment file or folder not found on disk".to_string());
    };

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        let path_str = existing.to_string_lossy().replace('/', "\\");
        if existing.is_dir() {
            std::process::Command::new("explorer")
                .arg(&path_str)
                .spawn()
                .map_err(|e| format!("Failed to open File Explorer: {}", e))?;
        } else {
            std::process::Command::new("explorer")
                .raw_arg(format!("/select,\"{}\"", path_str))
                .spawn()
                .map_err(|e| format!("Failed to open File Explorer: {}", e))?;
        }
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg("-R")
            .arg(&existing)
            .spawn()
            .map_err(|e| format!("Failed to open Finder: {}", e))?;
    }

    #[cfg(all(not(target_os = "windows"), not(target_os = "macos")))]
    {
        let dir = if existing.is_dir() {
            existing
        } else {
            existing.parent().unwrap_or(&existing).to_path_buf()
        };
        std::process::Command::new("xdg-open")
            .arg(&dir)
            .spawn()
            .map_err(|e| format!("Failed to open file manager: {}", e))?;
    }

    Ok(())
}

#[tauri::command]
pub fn delete_attachment(state: State<'_, AppState>, attachment_id: String) -> Result<(), String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let stored_path: Option<String> = conn
        .query_row(
            "SELECT stored_path FROM attachments WHERE id = ?1",
            params![attachment_id],
            |r| r.get(0),
        )
        .ok();

    conn.execute("DELETE FROM attachments WHERE id = ?1", params![attachment_id])
        .map_err(|e| e.to_string())?;

    if let Some(path_str) = stored_path {
        let remaining: i64 = conn
            .query_row(
                "SELECT COUNT(*) FROM attachments WHERE stored_path = ?1",
                params![path_str],
                |r| r.get(0),
            )
            .unwrap_or(0);
        if remaining == 0 {
            let p = PathBuf::from(&path_str);
            if p.starts_with(&state.attachments_dir) && p.is_file() {
                let _ = fs::remove_file(&p);
            }
        }
    }
    Ok(())
}

#[tauri::command]
pub fn list_saved_views(state: State<'_, AppState>, project_id: String) -> Result<Vec<SavedView>, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, project_id, name, filter_json, created_at FROM saved_views WHERE project_id = ?1 ORDER BY created_at ASC")
        .map_err(|e| e.to_string())?;
    let rows = stmt
        .query_map(params![project_id], |r| {
            Ok(SavedView {
                id: r.get(0)?,
                project_id: r.get(1)?,
                name: r.get(2)?,
                filter_json: r.get(3)?,
                created_at: r.get(4)?,
            })
        })
        .map_err(|e| e.to_string())?;
    rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn create_saved_view(
    state: State<'_, AppState>,
    project_id: String,
    name: String,
    filter_json: String,
) -> Result<SavedView, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let view = SavedView {
        id: Uuid::new_v4().to_string(),
        project_id,
        name: name.trim().to_string(),
        filter_json,
        created_at: Utc::now().to_rfc3339(),
    };
    conn.execute(
        "INSERT INTO saved_views (id, project_id, name, filter_json, created_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![view.id, view.project_id, view.name, view.filter_json, view.created_at],
    )
    .map_err(|e| e.to_string())?;
    Ok(view)
}

#[tauri::command]
pub fn delete_saved_view(state: State<'_, AppState>, view_id: String) -> Result<(), String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    conn.execute("DELETE FROM saved_views WHERE id = ?1", params![view_id])
        .map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
pub fn get_analytics(state: State<'_, AppState>, project_id: String) -> Result<AnalyticsSummary, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;

    let group_counts = |col: &str| -> Result<Vec<CountBucket>, String> {
        let sql = format!(
            "SELECT {col}, COUNT(*) FROM items WHERE project_id = ?1 AND is_archived = 0 AND deleted_at IS NULL GROUP BY {col} ORDER BY COUNT(*) DESC"
        );
        let mut stmt = conn.prepare(&sql).map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map(params![project_id], |r| {
                Ok(CountBucket {
                    label: r.get(0)?,
                    count: r.get(1)?,
                })
            })
            .map_err(|e| e.to_string())?;
        rows.collect::<Result<Vec<_>, _>>().map_err(|e| e.to_string())
    };

    let by_status = group_counts("status")?;
    let by_priority = group_counts("priority")?;
    let by_category = group_counts("category")?;
    let by_module = group_counts("module")?;

    let total: i64 = by_status.iter().map(|b| b.count).sum();
    let count_of = |buckets: &[CountBucket], key: &str| -> i64 {
        buckets.iter().find(|b| b.label == key).map(|b| b.count).unwrap_or(0)
    };
    let completed = count_of(&by_status, "Done");
    let open = count_of(&by_status, "To Do");
    let in_progress = count_of(&by_status, "In Progress");
    let later = count_of(&by_status, "On Hold");
    let blocked = count_of(&by_status, "Blocked");
    let unprioritized = count_of(&by_priority, "None");
    let completion_rate = if total > 0 {
        (completed as f64 / total as f64) * 100.0
    } else {
        0.0
    };

    let mut act_stmt = conn
        .prepare(
            "SELECT a.id, a.item_id, a.item_code, a.action, a.field_name, a.old_value, a.new_value, a.created_at
             FROM activity_log a
             JOIN items i ON i.id = a.item_id
             WHERE i.project_id = ?1
             ORDER BY a.created_at DESC LIMIT 20",
        )
        .map_err(|e| e.to_string())?;
    let recent_activity = act_stmt
        .query_map(params![project_id], |r| {
            Ok(ActivityEntry {
                id: r.get(0)?,
                item_id: r.get(1)?,
                item_code: r.get(2)?,
                action: r.get(3)?,
                field_name: r.get(4)?,
                old_value: r.get(5)?,
                new_value: r.get(6)?,
                created_at: r.get(7)?,
            })
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    Ok(AnalyticsSummary {
        total,
        completed,
        open,
        in_progress,
        later,
        blocked,
        unprioritized,
        completion_rate,
        by_status,
        by_priority,
        by_category,
        by_module,
        recent_activity,
    })
}

#[tauri::command]
pub fn create_db_backup(state: State<'_, AppState>, dest_path: String) -> Result<String, String> {
    let src_conn = state.pool.get().map_err(|e| e.to_string())?;
    let mut dst_conn = Connection::open(&dest_path).map_err(|e| format!("Cannot open backup path: {}", e))?;
    let backup = rusqlite::backup::Backup::new(&src_conn, &mut dst_conn).map_err(|e| e.to_string())?;
    backup
        .run_to_completion(64, std::time::Duration::from_millis(10), None)
        .map_err(|e| e.to_string())?;
    Ok(dest_path)
}
