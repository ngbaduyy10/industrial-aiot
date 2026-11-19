import type { EventHistoryQuery, EventHistoryResponse, IndustrialEvent } from "../../shared/api/types";

export function demoHistory(events: IndustrialEvent[], query: EventHistoryQuery): EventHistoryResponse {
  const records = events.slice(0, query.snapshot ?? events.length);
  const filtered = records.filter((event) => (!query.source_id || event.source_id === query.source_id)
    && (!query.event_type || event.event_type === query.event_type)
    && (!query.from || Date.parse(event.occurred_at) >= Date.parse(query.from))
    && (!query.to || Date.parse(event.occurred_at) <= Date.parse(query.to)))
    .sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at) || b.event_id.localeCompare(a.event_id));
  const offset = query.offset ?? 0;
  const limit = query.limit ?? 20;
  return { items: filtered.slice(offset, offset + limit), total: filtered.length, limit, offset,
    snapshot: records.length, source_ids: [...new Set(records.map((event) => event.source_id))].sort(),
    event_types: [...new Set(records.map((event) => event.event_type))].sort() };
}

export function demoExport(events: IndustrialEvent[], query: EventHistoryQuery, format: "csv" | "json"): Blob {
  const items = demoHistory(events, { ...query, offset: 0, limit: events.length || 1 }).items;
  if (format === "json") return new Blob([JSON.stringify(items, null, 2)], { type: "application/json" });
  const columns = ["event_id", "source_id", "event_type", "occurred_at", "created_at", "result"] as const;
  const escape = (value: string) => {
    const safe = /^[\s]*[=+@-]/.test(value) ? `'${value}` : value;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = items.map((event) => columns.map((key) => escape(key === "result" ? JSON.stringify(event.result) : event[key])).join(","));
  return new Blob(["\uFEFF", columns.join(","), "\r\n", rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
}

export function saveExport(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
