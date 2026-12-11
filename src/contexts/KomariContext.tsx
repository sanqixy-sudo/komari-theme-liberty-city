import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type {
  AccountInfo,
  AdminAuditLog,
  DispatchEvent,
  LibertyThemeSettings,
  LiveDataSnapshot,
  NodeBasicInfo,
  NodeWantedStatus,
  PingMetricStat,
  PublicInfo,
  PublicPingTask,
  ResolvedNodeGeo,
} from "@/types/komari";
import { DEFAULT_THEME_SETTINGS, komariApi, mergeThemeSettings } from "@/lib/komariApi";
import {
  createMockLiveSnapshot,
  createMockSeedEvents,
  MOCK_NODES,
  MOCK_PING_STATS,
  MOCK_PING_TASKS,
  MOCK_PUBLIC_INFO,
} from "@/lib/mockSimulator";
import { applyIpCityLocations, resolveNodesGeo } from "@/lib/cityResolver";
import { resolveNodeIpCities, type IpCityLocation } from "@/lib/ipGeo";
import { diffWantedEvents, evaluateWantedStatus, type GlobalWantedReport } from "@/lib/wantedEngine";
import { COPY, detectInitialLang, persistLang, type AppLang } from "@/lib/i18n";
import { tacticalSfx } from "@/lib/audioSynth";

interface KomariContextValue {
  lang: AppLang;
  setLang: (lang: AppLang) => void;
  t: (typeof COPY)[AppLang];
  soundEnabled: boolean;
  toggleSound: () => void;
  isMockMode: boolean;
  isBooting: boolean;
  uplinkOk: boolean;
  publicInfo: PublicInfo;
  themeSettings: LibertyThemeSettings;
  account: AccountInfo;
  requiresAuth: boolean;
  nodes: NodeBasicInfo[];
  liveData: LiveDataSnapshot | null;
  pingTasks: PublicPingTask[];
  pingStats: PingMetricStat[];
  geoMap: Map<string, ResolvedNodeGeo>;
  wantedReport: GlobalWantedReport;
  events: DispatchEvent[];
  adminLogs: AdminAuditLog[];
  refreshAll: () => Promise<void>;
  refreshLiveNow: () => Promise<void>;
  loginAndReload: (username: string, password: string, twoFactor?: string) => Promise<void>;
}

const KomariContext = createContext<KomariContextValue | null>(null);

export const KomariProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLang>(detectInitialLang);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false);
  const [isMockMode, setIsMockMode] = useState<boolean>(false);
  const [isBooting, setIsBooting] = useState<boolean>(true);
  const [uplinkOk, setUplinkOk] = useState<boolean>(true);

  const [publicInfo, setPublicInfo] = useState<PublicInfo>({ ...MOCK_PUBLIC_INFO, sitename: "" });
  const [account, setAccount] = useState<AccountInfo>({ logged_in: false, username: "Guest" });
  const [nodes, setNodes] = useState<NodeBasicInfo[]>([]);
  const [liveData, setLiveData] = useState<LiveDataSnapshot | null>(null);
  const [pingTasks, setPingTasks] = useState<PublicPingTask[]>([]);
  const [pingStats, setPingStats] = useState<PingMetricStat[]>([]);
  const [events, setEvents] = useState<DispatchEvent[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminAuditLog[]>([]);
  const [ipLocations, setIpLocations] = useState<Map<string, IpCityLocation>>(() => new Map());

  const mockTickRef = useRef(0);
  const prevUptimesRef = useRef<Map<string, number>>(new Map());
  const recentRebootRef = useRef<Set<string>>(new Set());
  const prevWantedRef = useRef<Map<string, NodeWantedStatus>>(new Map());
  const seededWantedRef = useRef(false);

  const themeSettings = useMemo(
    () => mergeThemeSettings(publicInfo.theme_settings),
    [publicInfo.theme_settings],
  );

  useEffect(() => {
    const title = themeSettings.org_name.trim() || publicInfo.sitename?.trim();
    if (title) document.title = title;
  }, [themeSettings.org_name, publicInfo.sitename]);

  const setLang = useCallback((next: AppLang) => {
    setLangState(next);
    persistLang(next);
    tacticalSfx.playMenuTick();
  }, []);

  const toggleSound = useCallback(() => {
    setSoundEnabled((prev) => {
      const next = !prev;
      tacticalSfx.setEnabled(next);
      if (next) tacticalSfx.playMenuTick();
      return next;
    });
  }, []);

  // Sync default sound preference from theme settings on first load
  useEffect(() => {
    if (themeSettings.enable_sound) {
      setSoundEnabled(true);
      tacticalSfx.setEnabled(true);
    }
  }, [themeSettings.enable_sound]);

  const requiresAuth = Boolean(!isMockMode && publicInfo.private_site && !account.logged_in);

  const activateMockMode = useCallback(() => {
    setIsMockMode(true);
    setPublicInfo(MOCK_PUBLIC_INFO);
    setAccount({ logged_in: false, username: "Guest" });
    setNodes(MOCK_NODES);
    setPingTasks(MOCK_PING_TASKS);
    setPingStats(MOCK_PING_STATS);
    setLiveData(createMockLiveSnapshot(0));
    setEvents(createMockSeedEvents());
    setUplinkOk(true);
    setIsBooting(false);
  }, []);

  const loadRealBackend = useCallback(async () => {
    const forceMock = import.meta.env.VITE_MOCK_MODE === "true";
    if (forceMock) {
      activateMockMode();
      return;
    }

    try {
      const [pub, me] = await Promise.all([
        komariApi.getPublicInfo(),
        komariApi.getMe().catch((): AccountInfo => ({ logged_in: false, username: "Guest" })),
      ]);

      setPublicInfo(pub);
      setAccount(me);
      setIsMockMode(false);

      if (pub.private_site && !me.logged_in) {
        setIsBooting(false);
        return;
      }

      komariApi.rpc.connect();

      const [nodeList, initialLive, tasks, stats] = await Promise.all([
        komariApi.getNodes(),
        komariApi.getNodesLatestStatus().catch(() => null),
        komariApi.getPublicPingTasks(),
        komariApi.getPingMetricStats(4),
      ]);

      setNodes(nodeList);
      if (initialLive) setLiveData(initialLive);
      setPingTasks(tasks);
      setPingStats(stats);
      setUplinkOk(true);

      if (me.logged_in) {
        const logs = await komariApi.getAdminLogs(40);
        setAdminLogs(logs);
      }

      setIsBooting(false);
    } catch {
      // In local dev without a live Komari proxy, seamlessly boot into simulator mode
      if (import.meta.env.DEV) {
        activateMockMode();
      } else {
        setUplinkOk(false);
        setIsBooting(false);
      }
    }
  }, [activateMockMode]);

  useEffect(() => {
    void loadRealBackend();
    return () => {
      komariApi.rpc.disconnect();
    };
  }, [loadRealBackend]);

  const refreshLiveNow = useCallback(async () => {
    if (isMockMode) {
      mockTickRef.current += 1;
      setLiveData(createMockLiveSnapshot(mockTickRef.current));
      return;
    }
    if (requiresAuth) return;
    try {
      const latest = await komariApi.getNodesLatestStatus();
      setLiveData(latest);
      setUplinkOk(true);
    } catch {
      setUplinkOk(false);
    }
  }, [isMockMode, requiresAuth]);

  // Live 2s polling loop (pauses when tab hidden, matching komari-web)
  useEffect(() => {
    if (isBooting || requiresAuth) return;
    let timer: number | undefined;
    let stopped = false;

    const tick = async () => {
      if (stopped || document.hidden) return;
      await refreshLiveNow();
      if (!stopped && !document.hidden) {
        timer = window.setTimeout(() => void tick(), 2000);
      }
    };

    const onVis = () => {
      if (document.hidden) {
        if (timer) window.clearTimeout(timer);
      } else {
        void tick();
      }
    };

    timer = window.setTimeout(() => void tick(), 2000);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [isBooting, requiresAuth, refreshLiveNow]);

  // Periodic ping stats refresh every 45s on live backend
  useEffect(() => {
    if (isBooting || isMockMode || requiresAuth) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      void komariApi.getPingMetricStats(4).then((stats) => {
        if (stats.length > 0) setPingStats(stats);
      });
    }, 45000);
    return () => window.clearInterval(id);
  }, [isBooting, isMockMode, requiresAuth]);

  // Detect node reboots via uptime drops
  useEffect(() => {
    if (!liveData) return;
    for (const [uuid, rec] of Object.entries(liveData.data)) {
      const prev = prevUptimesRef.current.get(uuid);
      if (prev !== undefined && prev > 180 && rec.uptime > 0 && rec.uptime < prev - 60) {
        recentRebootRef.current.add(uuid);
        window.setTimeout(() => recentRebootRef.current.delete(uuid), 5 * 60 * 1000);
      }
      if (rec.uptime > 0) {
        prevUptimesRef.current.set(uuid, rec.uptime);
      }
    }
  }, [liveData]);

  const localGeoMap = useMemo(
    () => resolveNodesGeo(nodes, themeSettings.custom_coordinates, lang === "zh-CN"),
    [nodes, themeSettings.custom_coordinates, lang],
  );

  const useIpGeolocation = themeSettings.ip_geolocation_enabled && !isMockMode && !isBooting;

  useEffect(() => {
    if (!useIpGeolocation) return;

    const controller = new AbortController();
    const lookupNodes = nodes.filter((node) => localGeoMap.get(node.uuid)?.source !== "explicit");
    void resolveNodeIpCities(lookupNodes, controller.signal, (ip, location) => {
      setIpLocations((previous) => new Map(previous).set(ip, location));
    });
    return () => controller.abort();
  }, [useIpGeolocation, nodes, localGeoMap]);

  const geoMap = useMemo(
    () => useIpGeolocation
      ? applyIpCityLocations(nodes, localGeoMap, ipLocations, lang === "zh-CN")
      : localGeoMap,
    [useIpGeolocation, nodes, localGeoMap, ipLocations, lang],
  );

  const wantedReport = useMemo(
    () =>
      evaluateWantedStatus(
        nodes,
        liveData,
        geoMap,
        pingStats,
        themeSettings,
        recentRebootRef.current,
      ),
    [nodes, liveData, geoMap, pingStats, themeSettings],
  );

  // Diff wanted status changes to record live dispatch events
  useEffect(() => {
    if (wantedReport.byNode.size === 0) return;

    if (!seededWantedRef.current) {
      seededWantedRef.current = true;
      prevWantedRef.current = wantedReport.byNode;
      // On real backend, synthesize initial dispatch entries from active warrants so feed isn't blank
      if (!isMockMode && wantedReport.warrants.length > 0) {
        const now = Date.now();
        const initial: DispatchEvent[] = wantedReport.warrants.map((w, idx) => {
          const top = w.charges[0];
          return {
            id: `init-${w.uuid}-${idx}`,
            timestamp: now - idx * 3000,
            uuid: w.uuid,
            nodeName: w.nodeName,
            countryCode: w.countryCode,
            category: top?.category === "billing" ? "resource" : top?.category ?? "resource",
            titleZh: `${w.nodeName} · ${top?.labelZh ?? "异常状态"}`,
            titleEn: `${w.nodeName} · ${top?.labelEn ?? "ANOMALY"}`,
            detail: top?.detail ?? w.cityLabel,
            nextStars: w.stars,
            badge: !w.online ? "WASTED" : w.stars >= 5 ? "LOCKDOWN" : undefined,
            source: "live",
          };
        });
        setEvents((prev) => [...initial, ...prev].slice(0, 80));
      }
      return;
    }

    const newEvents = diffWantedEvents(prevWantedRef.current, wantedReport.byNode, Date.now());
    prevWantedRef.current = wantedReport.byNode;
    if (newEvents.length > 0) {
      if (newEvents.some((e) => e.nextStars >= 3)) {
        tacticalSfx.playWantedAlert();
      }
      setEvents((prev) => [...newEvents, ...prev].slice(0, 80));
    }
  }, [wantedReport, isMockMode]);

  const loginAndReload = useCallback(
    async (username: string, password: string, twoFactor?: string) => {
      await komariApi.login({ username, password, twoFactor });
      setIsBooting(true);
      await loadRealBackend();
    },
    [loadRealBackend],
  );

  const value = useMemo<KomariContextValue>(
    () => ({
      lang,
      setLang,
      t: COPY[lang],
      soundEnabled,
      toggleSound,
      isMockMode,
      isBooting,
      uplinkOk,
      publicInfo,
      themeSettings: themeSettings ?? DEFAULT_THEME_SETTINGS,
      account,
      requiresAuth,
      nodes,
      liveData,
      pingTasks,
      pingStats,
      geoMap,
      wantedReport,
      events,
      adminLogs,
      refreshAll: loadRealBackend,
      refreshLiveNow,
      loginAndReload,
    }),
    [
      lang,
      setLang,
      soundEnabled,
      toggleSound,
      isMockMode,
      isBooting,
      uplinkOk,
      publicInfo,
      themeSettings,
      account,
      requiresAuth,
      nodes,
      liveData,
      pingTasks,
      pingStats,
      geoMap,
      wantedReport,
      events,
      adminLogs,
      loadRealBackend,
      refreshLiveNow,
      loginAndReload,
    ],
  );

  return <KomariContext.Provider value={value}>{children}</KomariContext.Provider>;
};

export function useKomari() {
  const ctx = useContext(KomariContext);
  if (!ctx) throw new Error("useKomari must be used inside KomariProvider");
  return ctx;
}
