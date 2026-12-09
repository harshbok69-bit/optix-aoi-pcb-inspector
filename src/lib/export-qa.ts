import {
  countDefectsByCategory,
  type InspectionLogEntry,
} from "@/lib/aoi-types";

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportQaReportJson(history: InspectionLogEntry[]) {
  const payload = {
    report_generated_at: new Date().toISOString(),
    total_inspections: history.length,
    passed_count: history.filter((h) => h.result.board_status === "PASS").length,
    failed_count: history.filter((h) => h.result.board_status === "FAIL").length,
    inspections: history.map((entry) => ({
      id: entry.id,
      timestamp: entry.timestamp,
      source: entry.source,
      model: entry.model,
      engine: entry.engine,
      latency_ms: entry.latencyMs,
      category_counts: countDefectsByCategory(entry.result.defects),
      ...entry.result,
    })),
  };

  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  triggerDownload(
    `circuitsight-ai-qa-report-${stamp}.json`,
    JSON.stringify(payload, null, 2),
    "application/json;charset=utf-8",
  );
}

export function exportQaReportCsv(history: InspectionLogEntry[]) {
  const headers = [
    "Inspection ID",
    "Timestamp",
    "Source",
    "Model",
    "Engine",
    "Latency (ms)",
    "Board Status",
    "Total Defects",
    "Solder Bridge",
    "Tombstoning",
    "Missing Component",
    "Misalignment",
    "Insufficient Solder",
    "Engineering Summary",
    "Defect Details",
  ];

  const rows = history.map((entry) => {
    const counts = countDefectsByCategory(entry.result.defects);
    const details = entry.result.defects
      .map(
        (d, idx) =>
          `#${idx + 1} [${d.defect_type}|${d.severity}|${d.confidence}%] ${d.component_ref} @ [${d.bounding_box.join(",")}]: ${d.visual_observation} -> Rework: ${d.rework_action}`,
      )
      .join(" ; ");

    return [
      entry.id,
      entry.timestamp,
      entry.source,
      entry.model,
      entry.engine,
      entry.latencyMs,
      entry.result.board_status,
      entry.result.total_defects,
      counts["Solder Bridge"],
      counts.Tombstoning,
      counts["Missing Component"],
      counts.Misalignment,
      counts["Insufficient Solder"],
      entry.result.inspection_summary,
      details || "None",
    ]
      .map(escapeCsvCell)
      .join(",");
  });

  const csv = [headers.map(escapeCsvCell).join(","), ...rows].join("\r\n");
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  triggerDownload(
    `circuitsight-ai-qa-report-${stamp}.csv`,
    csv,
    "text/csv;charset=utf-8",
  );
}
