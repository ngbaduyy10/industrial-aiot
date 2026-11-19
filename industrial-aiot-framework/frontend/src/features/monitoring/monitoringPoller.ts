import { fetchEvents, fetchHealth, fetchMetrics, fetchObservations, fetchZones } from "../../shared/api/client";
import type { EndpointErrors, EndpointUpdatedAt, MonitoringData } from "../../shared/api/types";
import { demoMonitoringData } from "./demoData";

export const POLL_INTERVAL_MS = 5_000;
export const EMPTY_DATA: MonitoringData = { health: null, observations: null, events: null, metrics: null, zones: null };

export interface MonitoringState {
  demoMode: boolean;
  data: MonitoringData;
  errors: EndpointErrors;
  updatedAt: EndpointUpdatedAt;
  lastUpdated: number | null;
  refreshing: boolean;
}

export function initialState(demoMode: boolean): MonitoringState {
  return {
    demoMode,
    data: demoMode ? demoMonitoringData : EMPTY_DATA,
    errors: {}, updatedAt: {}, lastUpdated: null, refreshing: !demoMode,
  };
}

const requests = {
  health: fetchHealth,
  observations: fetchObservations,
  events: (signal: AbortSignal) => fetchEvents(100, signal),
  metrics: fetchMetrics,
  zones: fetchZones,
};

// Own the polling lifecycle, including StrictMode cleanup and mode changes.
export class MonitoringPoller {
  private state = initialState(false);
  private listeners = new Set<() => void>();
  private generation = 0;
  private active = false;
  private controller: AbortController | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  getSnapshot = () => this.state;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  private publish(state: MonitoringState) {
    this.state = state;
    this.listeners.forEach((listener) => listener());
  }

  start(demoMode: boolean) {
    this.stop();
    this.active = true;
    this.publish(initialState(demoMode));
    void this.refresh();
  }

  stop() {
    this.active = false;
    this.generation += 1;
    this.controller?.abort();
    this.controller = null;
    clearTimeout(this.timer);
  }

  refresh = async () => {
    if (!this.active || this.controller) return;
    clearTimeout(this.timer);
    if (this.state.demoMode) {
      this.publish({ ...initialState(true), lastUpdated: Date.now() });
      return;
    }
    const generation = this.generation;
    const controller = new AbortController();
    this.controller = controller;
    this.publish({ ...this.state, refreshing: true });
    const endpoints = Object.keys(requests) as (keyof typeof requests)[];
    const results = await Promise.allSettled(endpoints.map((endpoint) => requests[endpoint](controller.signal)));
    // A cancelled transport may still resolve: discard every response from an old generation.
    if (!this.active || generation !== this.generation) return;
    const data = { ...this.state.data };
    const updatedAt = { ...this.state.updatedAt };
    const errors: EndpointErrors = {};
    const now = Date.now();
    results.forEach((result, index) => {
      const endpoint = endpoints[index];
      if (result.status === "fulfilled") {
        Object.assign(data, { [endpoint]: result.value });
        updatedAt[endpoint] = now;
      } else {
        errors[endpoint] = result.reason instanceof Error ? result.reason.message : String(result.reason);
      }
    });
    this.controller = null;
    this.publish({
      demoMode: false, data, errors, updatedAt, refreshing: false,
      lastUpdated: results.some((result) => result.status === "fulfilled") ? now : this.state.lastUpdated,
    });
    // Schedule only after the current batch finishes, including slow/failed requests.
    this.timer = setTimeout(() => void this.refresh(), POLL_INTERVAL_MS);
  };
}
