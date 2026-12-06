import { snapshotUrl } from "../../shared/api/client";
import type { AnalyzerMeasurement, EndpointUpdatedAt, MonitoringData, Observation, SourceHealth } from "../../shared/api/types";
import { formatDateTime } from "../events/eventPresentation";
import SnapshotPreview from "./SnapshotPreview";
import { sourceStatus } from "./monitoringStatus";

function analyzer(observation: Observation | undefined, name: string): AnalyzerMeasurement | undefined {
  const value = observation?.analyzers?.[name];
  return value && typeof value === "object" && "status" in value ? value as AnalyzerMeasurement : undefined;
}

function pending(m: AnalyzerMeasurement): string {
  if (m.status === "calibrating") return `Đang hiệu chuẩn${m.frames_left !== undefined ? ` (${m.frames_left} khung)` : ""}`;
  if (m.status === "learning") return "Đang học vùng trống";
  if (m.status === "no_water") return "Không thấy mặt nước";
  return "Chưa xác định";
}

interface SourceDetailsProps {
  source: SourceHealth;
  observation?: Observation;
  data: MonitoringData;
  updatedAt: EndpointUpdatedAt;
  now: number;
  demoMode: boolean;
  healthStale: boolean;
  observationsStale: boolean;
  metricsStale: boolean;
  zonesStale: boolean;
  zonesError?: string;
}

export default function SourceDetails({ source, observation, data, updatedAt, now, demoMode,
  healthStale, observationsStale, metricsStale, zonesStale, zonesError }: SourceDetailsProps) {
  const status = sourceStatus(source, observation, healthStale, observationsStale, now, demoMode);
  const validObservation = status.count !== null;
  const tracks = validObservation ? observation?.tracks ?? [] : [];
  const peopleInZones = tracks.filter((track) => track.class === "person" && track.zones.length > 0);
  const metrics = data.metrics?.sources.find((item) => item.source_id === source.source_id);
  const zoneConfig = data.zones?.sources.find((item) => item.source_id === source.source_id);
  const imageUrl = !demoMode && validObservation && updatedAt.observations !== undefined
    ? snapshotUrl(source.source_id, updatedAt.observations) : null;
  const foam = validObservation ? analyzer(observation, "foam_coverage") : undefined;
  const overflow = validObservation ? analyzer(observation, "overflow") : undefined;
  const colour = validObservation ? analyzer(observation, "water_colour") : undefined;
  const showHealth = (value: number) => healthStale ? "—" : value.toLocaleString("vi-VN");

  return (
    <section className="panel camera-detail-panel" aria-label={`Chi tiết camera ${source.source_id}`}>
      <div className="panel-heading">
        <div><span className="eyebrow">CAMERA ĐANG CHỌN</span><h2>Chi tiết camera · {source.source_id}</h2></div>
        <span className={`event-badge ${status.tone}`}>{status.label}</span>
      </div>
      <div className="camera-detail-grid">
        <div>
          <div className="camera-detail-preview">
            <SnapshotPreview src={imageUrl} sourceId={source.source_id}
              placeholder={demoMode ? "Khung hình minh họa · dữ liệu mẫu" : status.label} />
          </div>
          <p className="camera-frame-note">Ảnh có khung nhận diện, ID theo dõi và đường viền vùng cấm; tự cập nhật theo lượt lấy dữ liệu.</p>
          <p className="camera-frame-note">Kết quả AI: {observation?.measured_at ? formatDateTime(observation.measured_at) : "Chưa có"}</p>
          <dl className="camera-kpis">
            <div><dt>FPS đầu vào</dt><dd>{healthStale ? "—" : source.fps.toFixed(1)}</dd></div>
            <div><dt>FPS xử lý</dt><dd>{healthStale ? "—" : source.processing_fps.toFixed(1)}</dd></div>
            <div><dt>Thời gian AI</dt><dd>{validObservation && observation?.infer_ms !== undefined ? `${observation.infer_ms.toFixed(0)} ms` : "—"}</dd></div>
            <div><dt>Độ trễ khung hình</dt><dd>{validObservation && observation?.latency_ms !== undefined ? `${observation.latency_ms.toFixed(0)} ms` : "—"}</dd></div>
            <div><dt>Khung hình đã nhận</dt><dd>{showHealth(source.frames_received)}</dd></div>
            <div><dt>Khung hình bị bỏ</dt><dd>{showHealth(source.frames_dropped)}</dd></div>
            <div><dt>Lần kết nối lại</dt><dd>{showHealth(source.reconnects)}</dd></div>
            <div><dt>Độ trễ p95{metricsStale ? " · đã cũ" : ""}</dt><dd>{!metricsStale && metrics?.latency_ms.p95 != null ? `${metrics.latency_ms.p95.toFixed(0)} ms` : "—"}</dd></div>
          </dl>
          {(foam || overflow || colour) && (
            <>
              <div className="detail-section-heading"><h3>Chỉ số bể nước thải</h3><span>Cập nhật ~2 lần/giây</span></div>
              <dl className="camera-kpis">
                {foam && <div><dt>Bọt phủ mặt bể</dt><dd>{foam.status === "ok" && foam.foam_coverage_pct !== undefined ? `${foam.foam_coverage_pct.toFixed(1)}%` : pending(foam)}</dd></div>}
                {overflow && <div><dt>Tràn bể{overflow.zone_id ? ` · ${overflow.zone_id}` : ""}</dt><dd>{overflow.status === "ok" && overflow.active !== undefined ? (overflow.active ? <span className="event-badge danger">Đang tràn</span> : "Bình thường") : pending(overflow)}</dd></div>}
                {colour && <div><dt>Màu nước</dt><dd>{colour.status === "ok" ? <>{colour.hex && <span aria-hidden="true" style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, marginRight: 6, verticalAlign: "-1px", background: colour.hex, border: "1px solid #c9d1d9" }} />}{colour.colour_vi ?? colour.colour}</> : pending(colour)}</dd></div>}
              </dl>
              {[foam, overflow, colour].some((m) => m?.status === "error") && <div className="notice notice-error">Phân tích bể lỗi: {[foam, overflow, colour].find((m) => m?.status === "error")?.error}</div>}
            </>
          )}
          {source.last_error && <div className="notice notice-error">Camera: {source.last_error}</div>}
          {observation?.status === "error" && <div className="notice notice-error">AI: {observation.error}</div>}
        </div>
        <div className="camera-detail-information">
          <div className="detail-section-heading"><h3>Đối tượng được theo dõi</h3><span>{validObservation ? `${status.count} đối tượng` : "Chưa xác định"}</span></div>
          <p className="camera-detail-summary">Người đang trong vùng cấm: <strong>{validObservation ? peopleInZones.length : "—"}</strong></p>
          {validObservation ? tracks.length ? (
            <div className="event-table-wrap">
              <table className="event-table track-table">
                <caption className="sr-only">ID theo dõi và vùng của camera {source.source_id}</caption>
                <thead><tr><th>ID</th><th>Loại</th><th>Độ tin cậy</th><th>Vị trí</th></tr></thead>
                <tbody>{tracks.map((track) => (
                  <tr key={track.track_id} className={track.zones.length ? "track-in-zone" : ""}>
                    <td className="mono">#{track.track_id}</td><td>{track.class === "person" ? "Người" : track.class}</td>
                    <td>{(track.confidence * 100).toFixed(0)}%</td>
                    <td>{track.zones.length ? track.zones.join(", ") : "Ngoài vùng cấm"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ) : <p className="detail-empty">Không có đối tượng được theo dõi trong kết quả này.</p>
            : <p className="detail-empty">{status.label}. Chưa thể xác định vị trí và số người hiện tại.</p>}
          <p className="camera-frame-note">ID có thể thay đổi sau khi mất dấu hoặc khởi động lại. Người trong vùng chưa nhất thiết đã đủ thời gian để phát cảnh báo.</p>

          <div className="detail-section-heading"><h3>Vùng cấm đã cấu hình</h3><span>{zoneConfig ? `${zoneConfig.zones.length} vùng` : "Chưa có dữ liệu"}</span></div>
          {zonesStale && <div className="notice notice-demo">{zonesError ? "Chưa lấy được cấu hình vùng mới nhất." : "Cấu hình vùng chưa có hoặc đã cũ."} {zoneConfig ? "Đang hiển thị cấu hình nhận gần nhất." : "Kiểm tra kết nối và phiên bản CV API."}</div>}
          {zoneConfig?.zones.map((zone) => {
            const occupants = tracks.filter((track) => track.class === "person" && track.zones.includes(zone.zone_id));
            return (
              <article className="zone-detail-card" key={zone.zone_id}>
                <h4>{zone.zone_id}</h4>
                <dl>
                  <div><dt>Thời gian trong vùng để cảnh báo</dt><dd>{zone.min_dwell_s} giây</dd></div>
                  <div><dt>Thời gian xác nhận đã rời vùng</dt><dd>{zone.lost_timeout_s} giây</dd></div>
                  <div><dt>Đối tượng áp dụng</dt><dd>{zone.classes?.map((name) => name === "person" ? "Người" : name).join(", ") ?? "Tất cả"}</dd></div>
                  <div><dt>Người đang trong vùng</dt><dd>{validObservation && !zonesStale ? `${occupants.length}${occupants.length ? ` · ${occupants.map((track) => `#${track.track_id}`).join(", ")}` : ""}` : "Chưa xác định"}</dd></div>
                </dl>
                <details><summary>Tọa độ vùng trên ảnh gốc (pixel)</summary><p className="zone-coordinates">{zone.polygon.map(([x, y]) => `(${x}, ${y})`).join(" → ")}</p></details>
              </article>
            );
          })}
          {zoneConfig?.zones.length === 0 && <p className="detail-empty">Camera này chưa cấu hình vùng cấm.</p>}
          <p className="camera-frame-note">Cấu hình vùng hiện được đọc từ file cấu hình của CV. Chỉnh sửa file rồi khởi động lại CV để áp dụng.</p>
        </div>
      </div>
    </section>
  );
}
