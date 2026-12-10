import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { OFFLINE_ACTION_BLOCKED_EVENT } from "@/lib/network";

export type ConnectivityStatus = "online" | "reconnecting" | "offline";

interface ConnectivityContextValue {
  status: ConnectivityStatus;
  isOnline: boolean;
  blockedAction: boolean;
  setRealtimeConnecting: () => void;
  setRealtimeConnected: () => void;
}

const ConnectivityContext = createContext<ConnectivityContextValue | null>(null);

export function ConnectivityProvider({ children }: { children: ReactNode }) {
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [realtimeConnected, setRealtimeConnectedState] = useState(true);
  const [blockedAction, setBlockedAction] = useState(false);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    let blockedTimer: ReturnType<typeof setTimeout> | undefined;
    const onBlockedAction = () => {
      setBlockedAction(true);
      clearTimeout(blockedTimer);
      blockedTimer = setTimeout(() => setBlockedAction(false), 4_000);
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener(OFFLINE_ACTION_BLOCKED_EVENT, onBlockedAction);
    return () => {
      clearTimeout(blockedTimer);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener(OFFLINE_ACTION_BLOCKED_EVENT, onBlockedAction);
    };
  }, []);

  const setRealtimeConnecting = useCallback(() => setRealtimeConnectedState(false), []);
  const setRealtimeConnected = useCallback(() => setRealtimeConnectedState(true), []);
  // Silent for the first ~3 reconnect attempts (backoff 1s+2s+4s); only a
  // persistent drop shows the "weak connection" notice. Meanwhile the app
  // falls back to polling (refetch event) so the citizen notices nothing.
  const [weakLink, setWeakLink] = useState(false);
  useEffect(() => {
    if (realtimeConnected || !isOnline) { setWeakLink(false); return; }
    const notice = setTimeout(() => setWeakLink(true), 8_000);
    const poll = setInterval(() => window.dispatchEvent(new Event("gdna:realtime-refetch")), 10_000);
    return () => { clearTimeout(notice); clearInterval(poll); };
  }, [realtimeConnected, isOnline]);
  const status: ConnectivityStatus = !isOnline ? "offline" : realtimeConnected || !weakLink ? "online" : "reconnecting";

  return (
    <ConnectivityContext.Provider value={{ status, isOnline, blockedAction, setRealtimeConnecting, setRealtimeConnected }}>
      {children}
    </ConnectivityContext.Provider>
  );
}

export function useConnectivity() {
  const context = useContext(ConnectivityContext);
  if (!context) throw new Error("useConnectivity must be used inside ConnectivityProvider");
  return context;
}