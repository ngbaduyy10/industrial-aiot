import { useEffect, useState, useSyncExternalStore } from "react";
import { initialState, MonitoringPoller } from "./monitoringPoller";

export function useMonitoringData(demoMode: boolean) {
  const [poller] = useState(() => new MonitoringPoller());
  const state = useSyncExternalStore(poller.subscribe, poller.getSnapshot);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    poller.start(demoMode);
    return () => poller.stop();
  }, [demoMode, poller]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, []);

  // Hide the previous mode's data before effect cleanup runs.
  const visible = state.demoMode === demoMode ? state : initialState(demoMode);
  return { ...visible, now, refresh: poller.refresh };
}
