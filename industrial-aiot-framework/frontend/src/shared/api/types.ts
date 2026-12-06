/**
 * Frontend DTOs mirror the current aiot-stream-cv HTTP contract.
 * Keep these shapes aligned with docs/data-contract.md when the backend contract changes.
 */
export type EvidenceStatus = "none" | "pending" | "ready" | "failed" | "expired" | "missing" | "interrupted";

export interface EventFilters {
  source_id?: string;
  event_type?: string;
  from?: string;
  to?: string;
}
export interface EventHistoryQuery extends EventFilters {
  limit?: number;
  offset?: number;
  snapshot?: number;
}
export interface EventHistoryResponse {
  items: IndustrialEvent[];
  total: number;
  limit: number;
  offset: number;
  snapshot: number;
  source_ids: string[];
  event_types: string[];
}

export interface IndustrialEvent {
  event_id: string;
  source_id: string;
  event_type: string;
  occurred_at: string;
  created_at: string;
  result: Record<string, unknown>;
  evidence_path: string | null;
  evidence_clip: string | null;
  image_status?: EvidenceStatus;
  clip_status?: EvidenceStatus;
  clip_error?: string | null;
  clip_playable?: boolean | null;
}

export interface SourceHealth {
  source_id: string;
  uri: string;
  state: string;
  healthy: boolean;
  fps: number;
  processing_fps: number;
  frames_received: number;
  frames_dropped: number;
  buffered: number;
  reconnects: number;
  last_error: string | null;
  last_frame_age_s: number | null;
}

export interface Track {
  track_id: number;
  class: string;
  confidence: number;
  bbox: number[];
  zones: string[];
}

/** One analyzer's latest measurement (foam_coverage, overflow, water_colour). Non-"ok" status = unknown. */
export interface AnalyzerMeasurement {
  status: string;
  updated_at?: string;
  error?: string;
  foam_coverage_pct?: number;
  frames_left?: number;
  zone_id?: string;
  active?: boolean;
  changed_ratio?: number;
  colour?: string;
  colour_vi?: string;
  hex?: string;
}

export interface Observation {
  source_id: string;
  status: "ok" | "error" | "waiting";
  seq?: number;
  measured_at?: string;
  counts?: Record<string, number>;
  tracks?: Track[];
  infer_ms?: number;
  latency_ms?: number;
  error?: string;
  analyzers?: Record<string, AnalyzerMeasurement | unknown>;
}

export interface Percentiles {
  p50: number | null;
  p95: number | null;
  max: number | null;
}

export interface SourceMetrics {
  source_id: string;
  uptime_s: number;
  frames_received: number;
  frames_processed: number;
  frames_dropped: number;
  drop_rate: number | null;
  input_fps: number;
  processing_fps: number;
  infer_ms: Percentiles;
  latency_ms: Percentiles;
  reconnects: number;
  inference_errors: number;
  events: Record<string, number>;
  clips_written: number;
  clips_failed: number;
}

export interface HealthResponse {
  time: string;
  sources: SourceHealth[];
}

export interface MetricsResponse {
  time: string;
  sources: SourceMetrics[];
}

export interface RestrictedZone {
  zone_id: string;
  polygon: [number, number][];
  min_dwell_s: number;
  lost_timeout_s: number;
  classes: string[] | null;
}

export interface ZonesResponse {
  time: string;
  sources: { source_id: string; zones: RestrictedZone[] }[];
}

export interface MonitoringData {
  health: HealthResponse | null;
  observations: Record<string, Observation> | null;
  events: IndustrialEvent[] | null;
  metrics: MetricsResponse | null;
  zones: ZonesResponse | null;
}

export type MonitoringEndpoint = keyof MonitoringData;
export type EndpointErrors = Partial<Record<MonitoringEndpoint, string>>;
export type EndpointUpdatedAt = Partial<Record<MonitoringEndpoint, number>>;
