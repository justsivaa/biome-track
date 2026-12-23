use crate::AppState;
use rusqlite::params;
use rust_xlsxwriter::{Color, Format, FormatAlign, FormatBorder, Workbook};
use tauri::State;

#[tauri::command]
pub fn export_xlsx(
    state: State<'_, AppState>,
    project_id: String,
    dest_path: String,
) -> Result<String, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT seq_no, code, title, feedback, category, priority, status,
                    module, assignee, COALESCE(due_date, ''), remarks
             FROM items
             WHERE project_id = ?1 AND is_archived = 0
             ORDER BY seq_no ASC",
        )
        .map_err(|e| e.to_string())?;

    let rows: Vec<(i64, String, String, String, String, String, String, String, String, String, String)> = stmt
        .query_map(params![project_id], |r| {
            Ok((
                r.get(0)?,
                r.get(1)?,
                r.get(2)?,
                r.get(3)?,
                r.get(4)?,
                r.get(5)?,
                r.get(6)?,
                r.get(7)?,
                r.get(8)?,
                r.get(9)?,
                r.get(10)?,
            ))
        })
        .map_err(|e| e.to_string())?
        .collect::<Result<Vec<_>, _>>()
        .map_err(|e| e.to_string())?;

    let mut workbook = Workbook::new();
    let sheet = workbook.add_worksheet();
    sheet.set_name("Tasks").map_err(|e| e.to_string())?;

    let header_fmt = Format::new()
        .set_bold()
        .set_background_color(Color::RGB(0x18181B))
        .set_font_color(Color::White)
        .set_border(FormatBorder::Thin)
        .set_align(FormatAlign::VerticalCenter);

    let cell_fmt = Format::new()
        .set_text_wrap()
        .set_border(FormatBorder::Thin)
        .set_align(FormatAlign::Top);

    let done_fmt = Format::new()
        .set_background_color(Color::RGB(0xDCFCE7))
        .set_font_color(Color::RGB(0x166534))
        .set_border(FormatBorder::Thin)
        .set_align(FormatAlign::Center);

    let hold_fmt = Format::new()
        .set_background_color(Color::RGB(0xFEF3C7))
        .set_font_color(Color::RGB(0x92400E))
        .set_border(FormatBorder::Thin)
        .set_align(FormatAlign::Center);

    let headers = [
        "#",
        "ID",
        "Task",
        "Description",
        "Category",
        "Priority",
        "Status",
        "Area",
        "Assignee",
        "Due Date",
        "Notes",
    ];

    for (col, h) in headers.iter().enumerate() {
        sheet
            .write_string_with_format(0, col as u16, *h, &header_fmt)
            .map_err(|e| e.to_string())?;
    }

    let widths = [6.0, 11.0, 34.0, 48.0, 14.0, 12.0, 14.0, 16.0, 16.0, 13.0, 34.0];
    for (col, w) in widths.iter().enumerate() {
        sheet.set_column_width(col as u16, *w).map_err(|e| e.to_string())?;
    }
    sheet.set_freeze_panes(1, 0).map_err(|e| e.to_string())?;

    for (idx, row) in rows.iter().enumerate() {
        let r = (idx + 1) as u32;
        sheet.write_number_with_format(r, 0, row.0 as f64, &cell_fmt).map_err(|e| e.to_string())?;
        sheet.write_string_with_format(r, 1, &row.1, &cell_fmt).map_err(|e| e.to_string())?;
        sheet.write_string_with_format(r, 2, &row.2, &cell_fmt).map_err(|e| e.to_string())?;
        sheet.write_string_with_format(r, 3, &row.3, &cell_fmt).map_err(|e| e.to_string())?;
        sheet.write_string_with_format(r, 4, &row.4, &cell_fmt).map_err(|e| e.to_string())?;
        sheet.write_string_with_format(r, 5, &row.5, &cell_fmt).map_err(|e| e.to_string())?;
        let st_fmt = match row.6.as_str() {
            "Done" => &done_fmt,
            "On Hold" => &hold_fmt,
            _ => &cell_fmt,
        };
        sheet.write_string_with_format(r, 6, &row.6, st_fmt).map_err(|e| e.to_string())?;
        sheet.write_string_with_format(r, 7, &row.7, &cell_fmt).map_err(|e| e.to_string())?;
        sheet.write_string_with_format(r, 8, &row.8, &cell_fmt).map_err(|e| e.to_string())?;
        sheet.write_string_with_format(r, 9, &row.9, &cell_fmt).map_err(|e| e.to_string())?;
        sheet.write_string_with_format(r, 10, &row.10, &cell_fmt).map_err(|e| e.to_string())?;
    }

    sheet
        .autofilter(0, 0, rows.len() as u32, (headers.len() - 1) as u16)
        .map_err(|e| e.to_string())?;

    workbook.save(&dest_path).map_err(|e| format!("Failed to save XLSX: {}", e))?;
    Ok(dest_path)
}

#[tauri::command]
pub fn export_csv(
    state: State<'_, AppState>,
    project_id: String,
    dest_path: String,
) -> Result<String, String> {
    let conn = state.pool.get().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare(
            "SELECT seq_no, code, title, feedback, category, priority, status, module, assignee, COALESCE(due_date, ''), remarks
             FROM items WHERE project_id = ?1 AND is_archived = 0 ORDER BY seq_no ASC",
        )
        .map_err(|e| e.to_string())?;

    let mut wtr = csv::Writer::from_path(&dest_path).map_err(|e| e.to_string())?;
    wtr.write_record([
        "#",
        "ID",
        "Task",
        "Description",
        "Category",
        "Priority",
        "Status",
        "Area",
        "Assignee",
        "Due Date",
        "Notes",
    ])
    .map_err(|e| e.to_string())?;

    let mut rows = stmt.query(params![project_id]).map_err(|e| e.to_string())?;
    while let Some(r) = rows.next().map_err(|e| e.to_string())? {
        let seq: i64 = r.get(0).map_err(|e| e.to_string())?;
        wtr.write_record([
            seq.to_string(),
            r.get::<_, String>(1).unwrap_or_default(),
            r.get::<_, String>(2).unwrap_or_default(),
            r.get::<_, String>(3).unwrap_or_default(),
            r.get::<_, String>(4).unwrap_or_default(),
            r.get::<_, String>(5).unwrap_or_default(),
            r.get::<_, String>(6).unwrap_or_default(),
            r.get::<_, String>(7).unwrap_or_default(),
            r.get::<_, String>(8).unwrap_or_default(),
            r.get::<_, String>(9).unwrap_or_default(),
            r.get::<_, String>(10).unwrap_or_default(),
        ])
        .map_err(|e| e.to_string())?;
    }
    wtr.flush().map_err(|e| e.to_string())?;
    Ok(dest_path)
}
