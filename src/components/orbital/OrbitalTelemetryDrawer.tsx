import React, { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";
import type {
  LiveRecord,
  MetricSeries,
  NodeBasicInfo,
  NodeWantedStatus,
  PingMetricStat,
  ResolvedNodeGeo,
} from "@/types/komari";
import { useKomari } from "@/contexts/KomariContext";
import { komariApi } from "@/lib/komariApi";
import { createMockHistorySeries } from "@/lib/mockSimulator";
import {
  computeTrafficQuotaPercent,
  computeTrafficQuotaUsed,
  daysUntilExpiry,
  formatBytes,
  formatCoord,
  formatSpeed,
  formatUptime,
  getFlagAssetUrl,
} from "@/lib/format";
import { TacticalChart, type ChartSeriesItem } from "@/components/TacticalChart";

interface OrbitalTelemetryDrawerProps {
  node: NodeBasicInfo;
  record?: LiveRecord;
  online: boolean;
  geo?: ResolvedNodeGeo;
  wanted?: NodeWantedStatus;
  pingStats: PingMetricStat[];
  scanToken: number;
  onClose: () => void;
}

const RANGE_OPTIONS = [
  { label: "1H", hours: 1 },
  { label: "4H", hours: 4 },
  { label: "24H", hours: 24 },
  { label: "7D", hours: 168 },
];

export const OrbitalTelemetryDrawer: React.FC<OrbitalTelemetryDrawerProps> = ({
  node,
  record,
  online,
  geo,
  wanted,
  pingStats,
  scanToken,
  onClose,
}) => {
  const { t, lang, isMockMode } = useKomari();
  const isZh = lang === "zh-CN";

  const [tab, setTab] = useState<"load" | "ping" | "specs">("load");
  const [hours, setHours] = useState<number>(4);
  const [loadingHist, setLoadingHist] = useState<boolean>(false);
  const [loadSeries, setLoadSeries] = useState<MetricSeries[]>([]);
  const [pingSeries, setPingSeries] = useState<MetricSeries[]>([]);
  const [syncFlash, setSyncFlash] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadingHist(true);

    const run = async () => {
      if (isMockMode) {
        const sim = createMockHistorySeries(node.uuid, hours);
        if (active) {
          setLoadSeries(sim.load);
          setPingSeries(sim.ping);
          setLoadingHist(false);
        }
        return;
      }

      try {
        const res = await komariApi.getNodeHistory(node.uuid, hours, node.mem_total);
        if (active) {
          setLoadSeries(res.load);
          setPingSeries(res.ping);
        }
      } catch {
        if (active) {
          setLoadSeries([]);
          setPingSeries([]);
        }
      } finally {
        if (active) setLoadingHist(false);
      }
    };

    void run();
    return () => {
      active = false;
    };
  }, [node.uuid, node.mem_total, hours, isMockMode, scanToken]);

  useEffect(() => {
    if (scanToken === 0) return;
    const t1 = window.setTimeout(() => setSyncFlash(true), 760);
    const t2 = window.setTimeout(() => setSyncFlash(false), 1800);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [scanToken]);

  const cpuPct = online && record ? record.cpu.usage : 0;
  const ramPct = online && record && node.mem_total > 0 ? (record.ram.used / node.mem_total) * 100 : 0;
  const diskPct = record && node.disk_total > 0 ? (record.disk.used / node.disk_total) * 100 : 0;
  const quotaPct =
    record && node.traffic_limit > 0
      ? computeTrafficQuotaPercent(
          record.network.totalUp,
          record.network.totalDown,
          node.traffic_limit,
          node.traffic_limit_type,
        )
      : 0;
  const expireDays = daysUntilExpiry(node.expired_at);

  // Restrained monochrome + steel-blue chart palette
  const loadChartItems = useMemo<ChartSeriesItem[]>(() => {
    const styleMap: Record<string, { label: string; color: string }> = {
      cpu: { label: "CPU", color: "#f4f5f7" },
      ram: { label: "RAM", color: "#5d96cc" },
    };
    return loadSeries
      .filter((s) => s.metric_key === "cpu" || s.metric_key === "ram")
      .map((s) => ({
        id: s.metric_key,
        label: styleMap[s.metric_key]?.label ?? s.metric_key.toUpperCase(),
        color: styleMap[s.metric_key]?.color ?? "#9aa0a8",
        unit: "%",
        points: s.points,
      }));
  }, [loadSeries]);

  const netChartItems = useMemo<ChartSeriesItem[]>(() => {
    return loadSeries
      .filter((s) => s.metric_key === "network" || s.metric_key === "net_out" || s.metric_key === "net_in")
      .map((s) => ({
        id: s.metric_key,
        label: s.metric_key === "net_out" ? "OUT" : s.metric_key === "net_in" ? "IN" : "NET",
        color: s.metric_key === "net_in" ? "#5d96cc" : "#f4f5f7",
        unit: " MB/s",
        points: s.points,
      }));
  }, [loadSeries]);

  const pingChartItems = useMemo<ChartSeriesItem[]>(() => {
    const palette = ["#f4f5f7", "#5d96cc", "#9aa0a8", "#c9b382"];
    return pingSeries.map((s, idx) => ({
      id: `${s.metric_key}-${idx}`,
      label: s.tags?.name || (s.tags?.task_id ? `Task #${s.tags.task_id}` : `Probe ${idx + 1}`),
      color: palette[idx % palette.length],
      unit: " ms",
      points: s.points,
    }));
  }, [pingSeries]);

  const nodePingStats = useMemo(
    () => pingStats.filter((s) => s.entity_id === node.uuid),
    [pingStats, node.uuid],
  );

  return (
    <aside className="gta-panel flex h-full w-full flex-col border-l border-white/15">
      {/* Classic GTA Dark Banner Header */}
      <div className="flex items-start justify-between gap-2 border-b border-white/12 bg-black/75 p-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <img
              src={getFlagAssetUrl(geo?.countryCode ?? "UN")}
              alt={geo?.countryCode ?? "UN"}
              className="h-3.5 w-5 shrink-0 border border-white/20 object-cover"
            />
            <h2 className="truncate font-gta text-lg font-bold uppercase tracking-wider text-white">
              {node.name}
            </h2>
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono-num text-[11px] text-white/55">
            <span className={online ? "text-white/85" : "font-bold text-[#d93832]"}>
              {online ? t.online : "WASTED / OFFLINE"}
            </span>
            <span>
              · {geo?.cityLabel ?? t.locationUnknown}
              {geo?.source === "country" && ` · ${t.countryOnly}`}
              {geo && geo.source !== "country" &&
                ` (${formatCoord(geo.lat, "N", "S")}, ${formatCoord(geo.lng, "E", "W")})`}
            </span>
          </div>

          <div className="mt-2 flex items-center gap-2.5">
            <span className="font-mono-num text-[10px] text-white/45">
              UPTIME {record ? formatUptime(record.uptime, isZh) : "--"}
            </span>
            {syncFlash && (
              <span className="bg-white px-1.5 py-[1px] font-mono-num text-[9px] font-bold uppercase text-[#090a0c]">
                {t.scanComplete}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="flex h-7 w-7 shrink-0 items-center justify-center border border-white/15 text-white/60 transition-colors hover:bg-white hover:text-[#090a0c]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Uniform Achromatic GTA V Stat Gauges */}
      <div className="grid grid-cols-2 gap-2 border-b border-white/10 p-3">
        <StatGauge
          label="CPU"
          value={`${cpuPct.toFixed(1)}%`}
          sub={`${node.cpu_cores} ${t.cores} · L1 ${(record?.load.load1 ?? 0).toFixed(2)}`}
          percent={cpuPct}
        />
        <StatGauge
          label="MEMORY"
          value={`${ramPct.toFixed(1)}%`}
          sub={`${formatBytes(record?.ram.used ?? 0)} / ${formatBytes(node.mem_total)}`}
          percent={ramPct}
        />
        <StatGauge
          label="STORAGE"
          value={`${diskPct.toFixed(1)}%`}
          sub={`${formatBytes(record?.disk.used ?? 0)} / ${formatBytes(node.disk_total)}`}
          percent={diskPct}
        />
        <div className="border border-white/10 bg-black/45 p-2.5">
          <div className="flex items-center justify-between font-mono-num text-[10px] uppercase text-white/45">
            <span>NETWORK</span>
            <span>TCP {record?.connections.tcp ?? 0}</span>
          </div>
          <div className="mt-1.5 font-mono-num text-xs font-semibold text-white">
            ↑ {formatSpeed(record?.network.up ?? 0)}
          </div>
          <div className="font-mono-num text-xs text-white/65">
            ↓ {formatSpeed(record?.network.down ?? 0)}
          </div>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center justify-between border-b border-white/10 px-3 pt-2">
        <div className="flex gap-1">
          {(
            [
              ["load", t.tabLoad],
              ["ping", t.tabPing],
              ["specs", t.tabSpecs],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`border-b-2 px-2.5 pb-2 font-gta text-xs uppercase tracking-wider transition-colors ${
                tab === id
                  ? "border-white text-white"
                  : "border-transparent text-white/45 hover:text-white/80"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {tab !== "specs" && (
          <div className="mb-1.5 flex gap-0.5">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.hours}
                type="button"
                onClick={() => setHours(opt.hours)}
                className={`px-1.5 py-0.5 font-mono-num text-[10px] transition-colors ${
                  hours === opt.hours
                    ? "bg-white font-bold text-[#090a0c]"
                    : "bg-white/5 text-white/50 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {tab === "load" && (
          <>
            <div>
              <div className="mb-1 flex items-center justify-between font-mono-num text-[10px] uppercase tracking-wider text-white/45">
                <span>CPU & MEMORY (%)</span>
                {loadingHist && <span className="text-white/75">SYNCING...</span>}
              </div>
              <TacticalChart series={loadChartItems} maxFixed={100} height={144} />
            </div>

            <div>
              <div className="mb-1 font-mono-num text-[10px] uppercase tracking-wider text-white/45">
                NETWORK THROUGHPUT (MB/S)
              </div>
              <TacticalChart series={netChartItems} height={120} />
            </div>

            {wanted && wanted.charges.length > 0 && (
              <div className="border-l-2 border-l-[#d93832] bg-black/55 p-3">
                <div className="mb-1.5 font-gta text-xs uppercase tracking-wider text-[#d93832]">
                  {isZh ? "运行提示" : "STATUS NOTICES"}
                </div>
                <div className="space-y-1">
                  {wanted.charges.map((c) => (
                    <div
                      key={c.code}
                      className="flex items-center justify-between font-mono-num text-[11px]"
                    >
                      <span className="text-white/85">{isZh ? c.labelZh : c.labelEn}</span>
                      <span className="text-white/55">{c.detail}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {tab === "ping" && (
          <>
            <div>
              <div className="mb-1 flex items-center justify-between font-mono-num text-[10px] uppercase tracking-wider text-white/45">
                <span>PING LATENCY (MS)</span>
                {loadingHist && <span className="text-white/75">SYNCING...</span>}
              </div>
              <TacticalChart series={pingChartItems} height={156} />
            </div>

            <div className="space-y-1.5">
              <div className="font-mono-num text-[10px] uppercase tracking-wider text-white/45">
                PROBE STATISTICS
              </div>
              {nodePingStats.length === 0 ? (
                <div className="border border-white/10 bg-black/45 p-3 text-center font-mono-num text-xs text-white/35">
                  NO PUBLIC PING TASKS
                </div>
              ) : (
                nodePingStats.map((st) => (
                  <div
                    key={`${st.entity_id}-${st.task_id}`}
                    className="border border-white/10 bg-black/45 p-2.5 font-mono-num text-[11px]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        {st.name || `Task #${st.task_id}`}
                      </span>
                      <span className={st.loss >= 10 ? "font-bold text-[#d93832]" : "text-white/75"}>
                        LOSS {(st.loss ?? 0).toFixed(1)}%
                      </span>
                    </div>
                    <div className="mt-1 grid grid-cols-3 gap-2 text-[10px] text-white/50">
                      <span>AVG {st.avg != null ? `${st.avg.toFixed(1)}ms` : "--"}</span>
                      <span>P50 {st.p50 != null ? `${st.p50.toFixed(1)}ms` : "--"}</span>
                      <span>P99 {st.p99 != null ? `${st.p99.toFixed(1)}ms` : "--"}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}

        {tab === "specs" && (
          <div className="space-y-2.5 font-mono-num text-xs">
            <div className="border border-white/10 bg-black/45 p-3">
              <div className="mb-2 font-gta text-xs uppercase tracking-widest text-white/75">
                HARDWARE DOSSIER
              </div>
              <SpecRow label="CPU" value={node.cpu_name || "--"} />
              <SpecRow label="OS" value={node.os || "--"} />
              <SpecRow label="KERNEL" value={node.kernel_version || "--"} />
              <SpecRow label="ARCH / VIRT" value={`${node.arch || "--"} / ${node.virtualization || "--"}`} />
              {node.gpu_name && <SpecRow label="GPU" value={node.gpu_name} />}
              <SpecRow
                label="SWAP"
                value={`${formatBytes(record?.swap.used ?? 0)} / ${formatBytes(node.swap_total)}`}
              />
              <SpecRow
                label="PROC / CONN"
                value={`${record?.process ?? 0} proc · ${record?.connections.tcp ?? 0} TCP / ${record?.connections.udp ?? 0} UDP`}
              />
              {record?.temp ? <SpecRow label="TEMP" value={`${record.temp.toFixed(1)} °C`} /> : null}
            </div>

            {node.traffic_limit > 0 && record && (
              <div className="border border-white/10 bg-black/45 p-3">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="text-white/55">TRAFFIC QUOTA ({node.traffic_limit_type || "sum"})</span>
                  <span className="font-semibold text-white">{quotaPct.toFixed(1)}%</span>
                </div>
                <div className="h-1.5 w-full bg-white/12">
                  <div
                    className="h-full"
                    style={{
                      width: `${Math.min(100, quotaPct)}%`,
                      backgroundColor: quotaPct >= 92 ? "#d93832" : "#f4f5f7",
                    }}
                  />
                </div>
                <div className="mt-1.5 flex justify-between text-[10px] text-white/45">
                  <span>
                    USED:{" "}
                    {formatBytes(
                      computeTrafficQuotaUsed(
                        record.network.totalUp,
                        record.network.totalDown,
                        node.traffic_limit_type,
                      ),
                    )}
                  </span>
                  <span>LIMIT: {formatBytes(node.traffic_limit)}</span>
                </div>
              </div>
            )}

            <div className="border border-white/10 bg-black/45 p-3">
              <SpecRow label="GROUP" value={node.group || "--"} />
              <SpecRow
                label="BILLING"
                value={
                  node.price > 0
                    ? `${node.currency || "$"}${node.price} / ${node.billing_cycle || 30}d`
                    : "--"
                }
              />
              <SpecRow label="EXPIRY" value={expireDays !== null ? `${expireDays} days` : "--"} />
              {node.public_remark && <SpecRow label="REMARK" value={node.public_remark} />}
              {node.tags && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {node.tags
                    .split(/[;,]/)
                    .map((s) => s.trim())
                    .filter(Boolean)
                    .map((tag) => (
                      <span
                        key={tag}
                        className="border border-white/12 bg-white/5 px-1.5 py-0.5 text-[10px] uppercase text-white/60"
                      >
                        #{tag}
                      </span>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};

const StatGauge: React.FC<{
  label: string;
  value: string;
  sub: string;
  percent: number;
}> = ({ label, value, sub, percent }) => {
  const critical = percent >= 90;
  return (
    <div className="border border-white/10 bg-black/45 p-2.5">
      <div className="flex items-center justify-between font-mono-num text-[10px] uppercase">
        <span className="text-white/45">{label}</span>
        <span className={`font-semibold ${critical ? "text-[#d93832]" : "text-white"}`}>{value}</span>
      </div>
      <div className="mt-1.5 h-1.5 w-full bg-white/12">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${Math.max(0, Math.min(100, percent))}%`,
            backgroundColor: critical ? "#d93832" : "#f4f5f7",
          }}
        />
      </div>
      <div className="mt-1 truncate font-mono-num text-[10px] text-white/40">{sub}</div>
    </div>
  );
};

const SpecRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div className="flex items-start justify-between gap-2 border-b border-white/6 py-1 last:border-b-0">
    <span className="shrink-0 text-[10px] text-white/40">{label}</span>
    <span className="text-right text-[11px] text-white/85">{value}</span>
  </div>
);
