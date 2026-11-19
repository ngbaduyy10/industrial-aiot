import { useEffect, useRef, useState } from "react";
import { downloadEventExport, fetchEventHistory } from "../../shared/api/client";
import type { EventHistoryQuery, EventHistoryResponse, IndustrialEvent } from "../../shared/api/types";
import { demoMonitoringData } from "../monitoring/demoData";
import { EventDetailsDialog } from "./EventDetailsDialog";
import { demoExport, demoHistory, saveExport } from "./eventHistory";
import { eventLabel, eventSummary, eventTone, formatDateTime } from "./eventPresentation";

export default function EventsPage({ demoMode }: { demoMode: boolean }) {
  const [draft, setDraft] = useState({ source_id: "", event_type: "", from: "", to: "" });
  const [query, setQuery] = useState<EventHistoryQuery>({ limit: 20, offset: 0 });
  const [state, setState] = useState<{ query: EventHistoryQuery; data: EventHistoryResponse | null; loading: boolean; error: string }>({ query, data: null, loading: true, error: "" });
  const [facets, setFacets] = useState({ sources: [] as string[], types: [] as string[] });
  const [validationError, setValidationError] = useState("");
  const [selected, setSelected] = useState<IndustrialEvent | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const exportController = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setState({ query, data: null, loading: true, error: "" });
    const load = async () => {
      try {
        const data = demoMode ? demoHistory(demoMonitoringData.events ?? [], query)
          : await fetchEventHistory(query, controller.signal);
        if (controller.signal.aborted) return;
        setState({ query, data, loading: false, error: "" });
        setFacets({ sources: data.source_ids, types: data.event_types });
      } catch (error) {
        if (!controller.signal.aborted) setState({ query, data: null, loading: false,
          error: error instanceof Error ? error.message : String(error) });
      }
    };
    void load();
    return () => controller.abort();
  }, [query, demoMode]);
  useEffect(() => {
    exportController.current?.abort();
    exportController.current = null;
    setExporting(false); setExportError("");
    return () => exportController.current?.abort();
  }, [query, demoMode]);

  const visible = state.query === query ? state : { data: null, loading: true, error: "" };
  const data = visible.data;
  const apply = (event: React.FormEvent) => {
    event.preventDefault();
    if ((draft.from && !Number.isFinite(Date.parse(draft.from))) || (draft.to && !Number.isFinite(Date.parse(draft.to)))) {
      setValidationError("Thời gian lọc không hợp lệ."); return;
    }
    if (draft.from && draft.to && Date.parse(draft.from) > Date.parse(draft.to)) {
      setValidationError("Thời gian bắt đầu phải trước hoặc bằng thời gian kết thúc."); return;
    }
    setValidationError(""); setExportError("");
    setQuery({ limit: query.limit, offset: 0, source_id: draft.source_id || undefined,
      event_type: draft.event_type || undefined,
      from: draft.from ? new Date(draft.from).toISOString() : undefined,
      to: draft.to ? new Date(draft.to).toISOString() : undefined });
  };
  const exportData = async (format: "csv" | "json") => {
    if (!data || exportController.current) return;
    const controller = new AbortController();
    exportController.current = controller;
    setExporting(true); setExportError("");
    try {
      const filters = { ...query, snapshot: data.snapshot };
      const blob = demoMode ? demoExport(demoMonitoringData.events ?? [], filters, format)
        : await downloadEventExport(filters, format, controller.signal);
      if (!controller.signal.aborted) saveExport(blob, `events${demoMode ? "-demo" : ""}.${format}`);
    } catch (error) {
      if (!controller.signal.aborted) setExportError(error instanceof Error ? error.message : String(error));
    } finally {
      if (!controller.signal.aborted) setExporting(false);
      if (exportController.current === controller) exportController.current = null;
    }
  };

  return (
    <>
      <section className="page-heading"><div><div className="eyebrow">VẬN HÀNH / LỊCH SỬ</div><h1>Lịch sử sự kiện</h1>
        <p>Tra cứu cảnh báo và bằng chứng đã lưu, kể cả từ các phiên chạy trước.</p></div>
        <button className="button button-secondary" disabled={visible.loading} onClick={() => setQuery({ ...query, offset: 0, snapshot: undefined })}>Lấy dữ liệu mới nhất</button>
      </section>
      {demoMode && <div className="notice notice-demo">Dữ liệu minh họa; file xuất được đánh dấu demo.</div>}
      <form className="panel history-filters" onSubmit={apply}>
        <label>Camera<select value={draft.source_id} onChange={(e) => setDraft({ ...draft, source_id: e.target.value })}><option value="">Tất cả camera</option>{facets.sources.map((id) => <option key={id}>{id}</option>)}</select></label>
        <label>Loại sự kiện<select value={draft.event_type} onChange={(e) => setDraft({ ...draft, event_type: e.target.value })}><option value="">Tất cả loại</option>{facets.types.map((type) => <option key={type} value={type}>{eventLabel(type)}</option>)}</select></label>
        <label>Từ thời điểm<input type="datetime-local" step="1" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} /></label>
        <label>Đến thời điểm<input type="datetime-local" step="1" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} /></label>
        <button className="button button-secondary" type="submit">Áp dụng bộ lọc</button>
        <button className="button button-secondary" type="button" onClick={() => { setDraft({ source_id: "", event_type: "", from: "", to: "" }); setValidationError(""); setQuery({ limit: query.limit, offset: 0 }); }}>Xóa bộ lọc</button>
      </form>
      {validationError && <div className="notice notice-error" role="alert">{validationError}</div>}
      {visible.error && <div className="notice notice-error" role="alert">Không tải được lịch sử: {visible.error}</div>}
      {exportError && <div className="notice notice-error" role="alert">Không xuất được dữ liệu: {exportError}</div>}
      <section className="panel history-panel" aria-label="Danh sách sự kiện">
        <div className="panel-heading"><h2>{data ? `${data.total} sự kiện phù hợp` : "Sự kiện"}</h2>
          <div className="history-actions"><button className="button button-secondary" disabled={!data || exporting || visible.loading} onClick={() => void exportData("csv")}>Xuất CSV</button><button className="button button-secondary" disabled={!data || exporting || visible.loading} onClick={() => void exportData("json")}>Xuất JSON</button></div></div>
        <p className="camera-frame-note">Bộ lọc thời gian dùng giờ trên máy bạn. File xuất chứa toàn bộ kết quả của bộ lọc đã áp dụng, không chỉ trang hiện tại. Chọn “Lấy dữ liệu mới nhất” để nhận sự kiện mới.</p>
        {visible.loading ? <p className="detail-empty" role="status">Đang tải lịch sử…</p> : data && data.items.length ? (
          <div className="event-table-wrap"><table className="event-table"><thead><tr><th>Thời điểm</th><th>Camera</th><th>Loại sự kiện</th><th>Chi tiết</th><th /></tr></thead>
            <tbody>{data.items.map((event) => <tr key={event.event_id} onClick={() => setSelected(event)}>
              <td>{formatDateTime(event.occurred_at)}</td><td>{event.source_id}</td><td><span className={`event-badge ${eventTone(event.event_type)}`}>{eventLabel(event.event_type)}</span></td><td>{eventSummary(event)}</td>
              <td><button className="row-action" onClick={(e) => { e.stopPropagation(); setSelected(event); }}>Xem chi tiết {event.event_id}</button></td>
            </tr>)}</tbody></table></div>
        ) : !visible.error && <p className="detail-empty">Không có sự kiện phù hợp.</p>}
        <div className="history-pagination">
          <label>Số dòng mỗi trang<select aria-label="Số dòng mỗi trang" value={query.limit} onChange={(e) => setQuery({ ...query, limit: Number(e.target.value), offset: 0, snapshot: data?.snapshot })}>{[10, 20, 50, 100].map((size) => <option key={size}>{size}</option>)}</select></label>
          <span>{data ? `${data.total ? data.offset + 1 : 0}–${Math.min(data.offset + data.limit, data.total)} / ${data.total}` : "—"}</span>
          <button className="button button-secondary" disabled={!data || visible.loading || data.offset === 0} onClick={() => data && setQuery({ ...query, offset: Math.max(0, data.offset - data.limit), snapshot: data.snapshot })}>Trang trước</button>
          <button className="button button-secondary" disabled={!data || visible.loading || data.offset + data.limit >= data.total} onClick={() => data && setQuery({ ...query, offset: data.offset + data.limit, snapshot: data.snapshot })}>Trang sau</button>
        </div>
      </section>
      <EventDetailsDialog key={selected?.event_id ?? "none"} event={selected} onClose={() => setSelected(null)} demoMode={demoMode} />
    </>
  );
}
