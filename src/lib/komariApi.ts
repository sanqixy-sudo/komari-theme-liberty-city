import type {
  AccountInfo,
  AdminAuditLog,
  LibertyThemeSettings,
  LiveDataSnapshot,
  LiveRecord,
  MetricSeries,
  NodeBasicInfo,
  PingMetricStat,
  PublicInfo,
  PublicPingTask,
} from "@/types/komari";
import { KomariRPC2Client } from "./rpc2";

export const DEFAULT_THEME_SETTINGS: LibertyThemeSettings = {
  org_name: "",
  enable_sound: false,
  reduce_flashing: false,
  ceo_bg_url: "",
  ceo_atmosphere: "night",
  fleet_style: "gta",
  show_billing_stats: true,
  orbital_default_optics: "satellite",
  orbital_scanlines: true,
  ip_geolocation_enabled: true,
  custom_coordinates: "",
  warn_cpu_threshold: 75,
  crit_cpu_threshold: 90,
  warn_ram_threshold: 80,
  crit_ram_threshold: 92,
  warn_disk_threshold: 85,
  lockdown_offline_count: 2,
  expire_warn_days: 7,
};

export function mergeThemeSettings(
  raw?: Partial<LibertyThemeSettings> & Record<string, unknown>,
): LibertyThemeSettings {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_THEME_SETTINGS };
  const num = (v: unknown, fb: number) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 ? n : fb;
  };
  const str = (v: unknown, fb: string) => (typeof v === "string" ? v : fb);
  const bool = (v: unknown, fb: boolean) => (typeof v === "boolean" ? v : fb);

  const atm = raw.ceo_atmosphere;
  const fleetStyle = raw.fleet_style;
  const optics = raw.orbital_default_optics;

  return {
    org_name: str(raw.org_name, DEFAULT_THEME_SETTINGS.org_name),
    enable_sound: bool(raw.enable_sound, DEFAULT_THEME_SETTINGS.enable_sound),
    reduce_flashing: bool(raw.reduce_flashing, DEFAULT_THEME_SETTINGS.reduce_flashing),
    ceo_bg_url: str(raw.ceo_bg_url, DEFAULT_THEME_SETTINGS.ceo_bg_url),
    ceo_atmosphere:
      atm === "night" || atm === "gold" || atm === "rain"
        ? atm
        : DEFAULT_THEME_SETTINGS.ceo_atmosphere,
    fleet_style:
      fleetStyle === "gta" || fleetStyle === "atlas"
        ? fleetStyle
        : DEFAULT_THEME_SETTINGS.fleet_style,
    show_billing_stats: bool(raw.show_billing_stats, DEFAULT_THEME_SETTINGS.show_billing_stats),
    orbital_default_optics:
      optics === "satellite" || optics === "thermal" || optics === "link"
        ? optics
        : DEFAULT_THEME_SETTINGS.orbital_default_optics,
    orbital_scanlines: bool(raw.orbital_scanlines, DEFAULT_THEME_SETTINGS.orbital_scanlines),
    ip_geolocation_enabled: bool(raw.ip_geolocation_enabled, DEFAULT_THEME_SETTINGS.ip_geolocation_enabled),
    custom_coordinates: str(raw.custom_coordinates, DEFAULT_THEME_SETTINGS.custom_coordinates),
    warn_cpu_threshold: num(raw.warn_cpu_threshold, DEFAULT_THEME_SETTINGS.warn_cpu_threshold),
    crit_cpu_threshold: num(raw.crit_cpu_threshold, DEFAULT_THEME_SETTINGS.crit_cpu_threshold),
    warn_ram_threshold: num(raw.warn_ram_threshold, DEFAULT_THEME_SETTINGS.warn_ram_threshold),
    crit_ram_threshold: num(raw.crit_ram_threshold, DEFAULT_THEME_SETTINGS.crit_ram_threshold),
    warn_disk_threshold: num(raw.warn_disk_threshold, DEFAULT_THEME_SETTINGS.warn_disk_threshold),
    lockdown_offline_count: num(
      raw.lockdown_offline_count,
      DEFAULT_THEME_SETTINGS.lockdown_offline_count,
    ),
    expire_warn_days: num(raw.expire_warn_days, DEFAULT_THEME_SETTINGS.expire_warn_days),
  };
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, {
    credentials: "same-origin",
    ...init,
  });
  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status}`);
  }
  const ct = resp.headers.get("content-type") || "";
  if (!ct.includes("application/json")) {
    throw new Error("Non-JSON response");
  }
  return (await resp.json()) as T;
}

export function normalizeRpcLiveStatus(result: Record<string, any>): LiveDataSnapshot {
  const online: string[] = [];
  const data: Record<string, LiveRecord> = {};

  for (const [uuid, raw] of Object.entries(result || {})) {
    const r = raw as any;
    if (!r || typeof r !== "object") continue;
    const id = typeof r.client === "string" && r.client ? r.client : uuid;
    if (r.online) online.push(id);

    data[id] = {
      cpu: { usage: typeof r.cpu === "number" ? r.cpu : r.cpu?.usage ?? 0 },
      ram: { used: typeof r.ram === "number" ? r.ram : r.ram?.used ?? 0 },
      swap: { used: typeof r.swap === "number" ? r.swap : r.swap?.used ?? 0 },
      load: {
        load1: typeof r.load === "number" ? r.load : r.load?.load1 ?? 0,
        load5: typeof r.load5 === "number" ? r.load5 : r.load?.load5 ?? 0,
        load15: typeof r.load15 === "number" ? r.load15 : r.load?.load15 ?? 0,
      },
      disk: { used: typeof r.disk === "number" ? r.disk : r.disk?.used ?? 0 },
      network: {
        up: r.net_out ?? r.network?.up ?? 0,
        down: r.net_in ?? r.network?.down ?? 0,
        totalUp: r.net_total_out ?? r.net_total_up ?? r.network?.totalUp ?? 0,
        totalDown: r.net_total_in ?? r.net_total_down ?? r.network?.totalDown ?? 0,
      },
      connections: {
        tcp: typeof r.connections === "number" ? r.connections : r.connections?.tcp ?? 0,
        udp: r.connections_udp ?? r.connections?.udp ?? 0,
      },
      gpu:
        typeof r.gpu === "number"
          ? { count: 1, average_usage: r.gpu }
          : r.gpu && typeof r.gpu === "object"
            ? { count: r.gpu.count ?? 1, average_usage: r.gpu.average_usage ?? 0 }
            : undefined,
      temp: typeof r.temp === "number" ? r.temp : undefined,
      uptime: r.uptime ?? 0,
      process: r.process ?? 0,
      message: r.message ?? "",
      updated_at: r.time ?? r.updated_at ?? new Date().toISOString(),
    };
  }

  return { online, data };
}

export class KomariApiAdapter {
  readonly rpc = new KomariRPC2Client("/api/rpc2");

  async getPublicInfo(): Promise<PublicInfo> {
    const res = await fetchJson<{ status: string; data: PublicInfo }>("/api/public");
    if (!res || !res.data) throw new Error("Empty public info");
    return res.data;
  }

  async getMe(): Promise<AccountInfo> {
    return fetchJson<AccountInfo>("/api/me");
  }

  async login(payload: { username: string; password: string; twoFactor?: string }) {
    const body: Record<string, string> = {
      username: payload.username,
      password: payload.password,
    };
    if (payload.twoFactor) {
      body["2fa_code"] = payload.twoFactor;
    }
    const resp = await fetch("/api/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const json = await resp.json().catch(() => ({}));
    if (!resp.ok || json.status === "error") {
      throw new Error(json.message || `Login failed (${resp.status})`);
    }
    return json;
  }

  async getNodes(): Promise<NodeBasicInfo[]> {
    try {
      const result = await this.rpc.call<undefined, Record<string, NodeBasicInfo>>("common:getNodes");
      if (result && typeof result === "object") {
        return Object.values(result).map((n) => ({
          ...n,
          version: n.version ?? "",
          weight: n.weight ?? 0,
          price: n.price ?? 0,
          tags: n.tags ?? "",
          billing_cycle: n.billing_cycle ?? 0,
          currency: n.currency ?? "",
          group: n.group ?? "",
          traffic_limit: n.traffic_limit ?? 0,
          expired_at: n.expired_at ?? "",
          created_at: n.created_at ?? "",
          updated_at: n.updated_at ?? "",
        }));
      }
    } catch {
      // fallback to REST /api/nodes
    }

    const rest = await fetchJson<{ status: string; data: NodeBasicInfo[] }>("/api/nodes");
    return Array.isArray(rest.data) ? rest.data : [];
  }

  async getNodesLatestStatus(): Promise<LiveDataSnapshot> {
    const result = await this.rpc.call<undefined, Record<string, any>>(
      "common:getNodesLatestStatus",
    );
    return normalizeRpcLiveStatus(result);
  }

  async getNodeRecent(uuid: string): Promise<LiveRecord[]> {
    const res = await fetchJson<{ data?: any[] }>(`/api/recent/${encodeURIComponent(uuid)}`);
    if (!Array.isArray(res?.data)) return [];
    return res.data.map((r) => ({
      cpu: { usage: typeof r.cpu === "number" ? r.cpu : r.cpu?.usage ?? 0 },
      ram: { used: typeof r.ram === "number" ? r.ram : r.ram?.used ?? 0 },
      swap: { used: typeof r.swap === "number" ? r.swap : r.swap?.used ?? 0 },
      load: {
        load1: typeof r.load === "number" ? r.load : r.load?.load1 ?? 0,
        load5: r.load5 ?? r.load?.load5 ?? 0,
        load15: r.load15 ?? r.load?.load15 ?? 0,
      },
      disk: { used: typeof r.disk === "number" ? r.disk : r.disk?.used ?? 0 },
      network: {
        up: r.net_out ?? r.network?.up ?? 0,
        down: r.net_in ?? r.network?.down ?? 0,
        totalUp: r.net_total_up ?? r.network?.totalUp ?? 0,
        totalDown: r.net_total_down ?? r.network?.totalDown ?? 0,
      },
      connections: {
        tcp: typeof r.connections === "number" ? r.connections : r.connections?.tcp ?? 0,
        udp: r.connections_udp ?? r.connections?.udp ?? 0,
      },
      temp: typeof r.temp === "number" ? r.temp : undefined,
      uptime: r.uptime ?? 0,
      process: r.process ?? 0,
      message: r.message ?? "",
      updated_at: r.time ?? r.updated_at ?? new Date().toISOString(),
    }));
  }

  async getPublicPingTasks(): Promise<PublicPingTask[]> {
    try {
      const tasks = await this.rpc.call<undefined, PublicPingTask[]>("public:getPublicPingTasks");
      if (Array.isArray(tasks)) return tasks;
    } catch {
      // fallback REST
    }
    try {
      const rest = await fetchJson<{ data?: PublicPingTask[] }>("/api/task/ping");
      return Array.isArray(rest?.data) ? rest.data : [];
    } catch {
      return [];
    }
  }

  async getPingMetricStats(hours = 4, entityId?: string): Promise<PingMetricStat[]> {
    try {
      const res = await this.rpc.call<Record<string, unknown>, { stats?: PingMetricStat[] }>(
        "public:getPingMetricStats",
        {
          ...(entityId ? { entity_id: entityId } : {}),
          hours,
          max_points: 200,
        },
      );
      return Array.isArray(res?.stats) ? res.stats : [];
    } catch {
      return [];
    }
  }

  async getFleetPingHistory(uuid: string): Promise<{ series: MetricSeries[]; raw: boolean }> {
    try {
      const result = await fetchJson<{ data?: { records?: { task_id: number; time: string; value: number }[] } }>(
        `/api/records/ping?uuid=${encodeURIComponent(uuid)}&hours=4`,
        { signal: AbortSignal.timeout(15000) },
      );
      if (Array.isArray(result.data?.records) && result.data.records.length) {
        const grouped = new Map<string, MetricSeries>();
        for (const point of result.data.records) {
          const id = String(point.task_id);
          if (!grouped.has(id)) grouped.set(id, { metric_key: "ping_latency", entity_id: uuid, tags: { task_id: id }, points: [] });
          grouped.get(id)!.points.push({ time: point.time, value: point.value });
        }
        return { series: [...grouped.values()], raw: true };
      }
    } catch { /* Modern installations may only expose queryMetrics. */ }
    const result = await this.rpc.call<Record<string, unknown>, { series?: MetricSeries[] }>("public:queryMetrics", {
      metric_keys: ["ping_latency"], entity_id: uuid, hours: 4, max_points: 120, aggregation: "avg", fill_empty: true,
    });
    return { series: result.series ?? [], raw: false };
  }

  async getNodeHistory(
    uuid: string,
    hours: number,
    memTotal: number,
  ): Promise<{ load: MetricSeries[]; ping: MetricSeries[] }> {
    // Try modern public:queryMetrics first
    try {
      const [loadRes, pingRes] = await Promise.all([
        this.rpc.call<Record<string, unknown>, { series?: MetricSeries[] }>("public:queryMetrics", {
          metric_keys: ["cpu", "ram", "net_out", "net_in"],
          entity_id: uuid,
          hours,
          max_points: 180,
          aggregation: "avg",
          fill_empty: true,
        }),
        this.rpc
          .call<Record<string, unknown>, { series?: MetricSeries[] }>("public:queryMetrics", {
            metric_keys: ["ping_latency"],
            entity_id: uuid,
            hours,
            max_points: 180,
            aggregation: "avg",
            fill_empty: true,
          })
          .catch(() => ({ series: [] })),
      ]);

      const loadSeries = Array.isArray(loadRes?.series) ? loadRes.series : [];
      const pingSeries = Array.isArray(pingRes?.series) ? pingRes.series : [];

      if (loadSeries.length > 0 || pingSeries.length > 0) {
        // Normalize RAM bytes -> percentage if values look like bytes
        const normalizedLoad = loadSeries.map((s) => {
          if (s.metric_key === "ram" && memTotal > 0) {
            const maxVal = Math.max(...s.points.map((p) => p.value ?? 0));
            if (maxVal > 105) {
              return {
                ...s,
                unit: "%",
                points: s.points.map((p) => ({
                  ...p,
                  value: p.value !== null ? Number(((p.value / memTotal) * 100).toFixed(1)) : null,
                })),
              };
            }
          }
          if ((s.metric_key === "net_out" || s.metric_key === "net_in") && s.unit !== "MB/s") {
            return {
              ...s,
              unit: "MB/s",
              points: s.points.map((p) => ({
                ...p,
                value: p.value !== null ? Number((p.value / (1024 * 1024)).toFixed(2)) : null,
              })),
            };
          }
          return s;
        });
        return { load: normalizedLoad, ping: pingSeries };
      }
    } catch {
      // Fall back to REST /api/records/*
    }

    // Legacy REST fallback
    const [loadRest, pingRest] = await Promise.all([
      fetchJson<{ data?: { records?: any[] } }>(
        `/api/records/load?uuid=${encodeURIComponent(uuid)}&hours=${hours}`,
      ).catch(() => ({ data: { records: [] } })),
      fetchJson<{ data?: { records?: any[]; tasks?: PublicPingTask[] } }>(
        `/api/records/ping?uuid=${encodeURIComponent(uuid)}&hours=${hours}`,
      ).catch(() => ({ data: { records: [], tasks: [] } })),
    ]);

    const recs = loadRest?.data?.records ?? [];
    const load: MetricSeries[] = [
      {
        metric_key: "cpu",
        entity_id: uuid,
        unit: "%",
        points: recs.map((r) => ({ time: r.time, value: typeof r.cpu === "number" ? r.cpu : null })),
      },
      {
        metric_key: "ram",
        entity_id: uuid,
        unit: "%",
        points: recs.map((r) => ({
          time: r.time,
          value:
            typeof r.ram === "number" && (r.ram_total || memTotal) > 0
              ? Number(((r.ram / (r.ram_total || memTotal)) * 100).toFixed(1))
              : null,
        })),
      },
    ];

    for (const [key, direction] of [["net_out", "up"], ["net_in", "down"]] as const) {
      load.push({
        metric_key: key,
        entity_id: uuid,
        unit: "MB/s",
        points: recs.map(r => {
          const value = r[key] ?? r.network?.[direction];
          return { time: r.time, value: typeof value === "number" && Number.isFinite(value) ? value / (1024 * 1024) : null };
        }),
      });
    }
    const pingByTask = new Map<string, { time: string; value: number | null }[]>();
    const taskNameMap = new Map<string, string>();
    for (const t of pingRest?.data?.tasks ?? []) {
      taskNameMap.set(String(t.id), t.name);
    }
    for (const r of pingRest?.data?.records ?? []) {
      const tid = String(r.task_id ?? "0");
      const arr = pingByTask.get(tid) ?? [];
      arr.push({ time: r.time, value: r.value >= 0 ? r.value : null });
      pingByTask.set(tid, arr);
    }
    const ping: MetricSeries[] = Array.from(pingByTask.entries()).map(([tid, points]) => ({
      metric_key: "ping_latency",
      entity_id: uuid,
      unit: "ms",
      tags: { task_id: tid, name: taskNameMap.get(tid) ?? `Task #${tid}` },
      points,
    }));

    return { load, ping };
  }

  async getAdminLogs(limit = 40): Promise<AdminAuditLog[]> {
    try {
      const res = await fetchJson<{ data?: { logs?: AdminAuditLog[] } }>(
        `/api/admin/logs?limit=${limit}&page=1`,
      );
      return Array.isArray(res?.data?.logs) ? res.data.logs : [];
    } catch {
      return [];
    }
  }
}

export const komariApi = new KomariApiAdapter();
