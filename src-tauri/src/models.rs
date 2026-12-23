use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    pub key: String,
    pub client_name: String,
    pub description: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Release {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub version: String,
    pub target_date: Option<String>,
    pub status: String,
    pub notes: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrackerItem {
    pub id: String,
    pub project_id: String,
    pub seq_no: i64,
    pub code: String,
    pub title: String,
    pub feedback: String,
    pub category: String,
    pub priority: String,
    pub status: String,
    pub module: String,
    pub release_id: Option<String>,
    pub assignee: String,
    pub reporter: String,
    pub due_date: Option<String>,
    pub estimate_hours: Option<f64>,
    pub remarks: String,
    pub tags: Vec<String>,
    pub is_archived: bool,
    pub subtask_count: i64,
    pub subtask_done: i64,
    pub comment_count: i64,
    pub attachment_count: i64,
    pub created_at: String,
    pub updated_at: String,
    pub completed_at: Option<String>,
    pub deleted_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Subtask {
    pub id: String,
    pub item_id: String,
    pub title: String,
    pub completed: bool,
    pub sort_order: i64,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Comment {
    pub id: String,
    pub item_id: String,
    pub author: String,
    pub body: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Attachment {
    pub id: String,
    pub item_id: String,
    pub file_name: String,
    pub stored_path: String,
    pub size_bytes: i64,
    pub sha256: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActivityEntry {
    pub id: String,
    pub item_id: String,
    pub item_code: String,
    pub action: String,
    pub field_name: String,
    pub old_value: String,
    pub new_value: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemDetails {
    pub item: TrackerItem,
    pub subtasks: Vec<Subtask>,
    pub comments: Vec<Comment>,
    pub attachments: Vec<Attachment>,
    pub activity: Vec<ActivityEntry>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedView {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub filter_json: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ItemFilter {
    pub project_id: String,
    pub search: Option<String>,
    pub status: Option<String>,
    pub category: Option<String>,
    pub priority: Option<String>,
    pub module: Option<String>,
    pub release_id: Option<String>,
    pub include_archived: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CreateItemPayload {
    pub project_id: String,
    pub title: Option<String>,
    pub feedback: String,
    pub category: String,
    pub priority: String,
    pub status: String,
    pub module: String,
    pub release_id: Option<String>,
    pub assignee: Option<String>,
    pub reporter: Option<String>,
    pub due_date: Option<String>,
    pub estimate_hours: Option<f64>,
    pub remarks: Option<String>,
    pub tags: Option<Vec<String>>,
    pub code_prefix: Option<String>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateItemPayload {
    pub title: Option<String>,
    pub feedback: Option<String>,
    pub category: Option<String>,
    pub priority: Option<String>,
    pub status: Option<String>,
    pub module: Option<String>,
    pub release_id: Option<Option<String>>,
    pub assignee: Option<String>,
    pub reporter: Option<String>,
    pub due_date: Option<Option<String>>,
    pub estimate_hours: Option<Option<f64>>,
    pub remarks: Option<String>,
    pub tags: Option<Vec<String>>,
    pub is_archived: Option<bool>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct BulkUpdatePayload {
    pub item_ids: Vec<String>,
    pub status: Option<String>,
    pub priority: Option<String>,
    pub category: Option<String>,
    pub module: Option<String>,
    pub release_id: Option<Option<String>>,
    pub is_archived: Option<bool>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CountBucket {
    pub label: String,
    pub count: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsSummary {
    pub total: i64,
    pub completed: i64,
    pub open: i64,
    pub in_progress: i64,
    pub later: i64,
    pub blocked: i64,
    pub unprioritized: i64,
    pub completion_rate: f64,
    pub by_status: Vec<CountBucket>,
    pub by_priority: Vec<CountBucket>,
    pub by_category: Vec<CountBucket>,
    pub by_module: Vec<CountBucket>,
    pub recent_activity: Vec<ActivityEntry>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ImportResult {
    pub imported: usize,
    pub skipped: usize,
    pub warnings: Vec<String>,
}
