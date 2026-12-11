import { useMemo, useState } from "react";
import { ArrowUpRight, Moon, Search, Sun } from "lucide-react";
import { useKomari } from "@/contexts/KomariContext";
import {
  computeTrafficQuotaUsed,
  daysUntilExpiry,
  formatBytes,
  formatSpeed,
  formatUptime,
  getFlagAssetUrl,
} from "@/lib/format";
import { FleetMap } from "@/components/FleetMap";
import { FleetPing } from "@/components/FleetPing";
import type { NodeBasicInfo } from "@/types/komari";
import "@/fleet.css";

type FleetStyle = "gta" | "atlas";

interface CeoOverviewPageProps {
  onOrbitJump: (uuid: string, label: string) => void;
  fleetStyle: FleetStyle;
  onSelectFleetStyle: (next: FleetStyle) => void;
}

function residual(node: NodeBasicInfo) {
  const days = daysUntilExpiry(node.expired_at);
  return days !== null && node.billing_cycle > 0 && node.price > 0
    ? (node.price * Math.max(0, days)) / node.billing_cycle
    : null;
}

export function CeoOverviewPage({
  onOrbitJump,
  fleetStyle,
  onSelectFleetStyle,
}: CeoOverviewPageProps) {
  const { nodes, liveData, geoMap, lang, themeSettings, publicInfo, uplinkOk, isMockMode } = useKomari();
  const zh = lang === "zh-CN";
  const [search, setSearch] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const [status, setStatus] = useState("all");

  const online = new Set(liveData?.online ?? []);
  const groups = [...new Set(nodes.map((n) => n.group?.trim() || (zh ? "未分组" : "Ungrouped")))];

  const summary = useMemo(() => {
    let ram = 0,
      ramTotal = 0,
      disk = 0,
      diskTotal = 0,
      up = 0,
      down = 0,
      traffic = 0;
    const value = new Map<string, number>();
    for (const n of nodes) {
      const r = liveData?.data[n.uuid];
      ramTotal += n.mem_total;
      diskTotal += n.disk_total;
      if (r) {
        ram += r.ram.used;
        disk += r.disk.used;
        traffic += r.network.totalUp + r.network.totalDown;
        if (liveData?.online.includes(n.uuid)) {
          up += r.network.up;
          down += r.network.down;
        }
      }
      const remaining = residual(n);
      if (remaining !== null) {
        value.set(n.currency || "$", (value.get(n.currency || "$") ?? 0) + remaining);
      }
    }
    return { ram, ramTotal, disk, diskTotal, up, down, traffic, value };
  }, [nodes, liveData]);

  const filtered = nodes.filter((n) => {
    const g = n.group?.trim() || (zh ? "未分组" : "Ungrouped");
    const rec = liveData?.data[n.uuid];
    const high =
      online.has(n.uuid) &&
      rec &&
      (rec.cpu.usage >= themeSettings.warn_cpu_threshold ||
        (n.mem_total > 0 && (rec.ram.used / n.mem_total) * 100 >= themeSettings.warn_ram_threshold));
    const expiry = daysUntilExpiry(n.expired_at);
    return (
      (group === null || g === group) &&
      (status !== "online" || online.has(n.uuid)) &&
      (status !== "offline" || (liveData !== null && !online.has(n.uuid))) &&
      (status !== "high" || high) &&
      (status !== "expiry" || (expiry !== null && expiry <= themeSettings.expire_warn_days)) &&
      `${n.name} ${n.group} ${n.tags} ${geoMap.get(n.uuid)?.cityLabel ?? ""}`
        .toLowerCase()
        .includes(search.toLowerCase().trim())
    );
  });

  const sortedFiltered = useMemo(
    () =>
      [...filtered].sort((a, b) =>
        a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" }),
      ),
    [filtered],
  );

  const officeImage =
    themeSettings.ceo_bg_url.trim() || `${import.meta.env.BASE_URL}assets/ceo-office-bg.jpg`;
  const regionCount = new Set([...geoMap.values()].map((g) => g.countryCode)).size;
  const onlineRate =
    nodes.length && liveData ? `${((online.size / nodes.length) * 100).toFixed(1)}%` : "—";
  const valueEntries = [...summary.value].map(([currency, amount]) => `${currency}${amount.toFixed(2)}`);
  const primaryValue = valueEntries[0] ?? "—";
  const extraValues = valueEntries.slice(1);
  const ramPercent = summary.ramTotal ? (summary.ram / summary.ramTotal) * 100 : 0;
  const diskPercent = summary.diskTotal ? (summary.disk / summary.diskTotal) * 100 : 0;
  const displayTitle =
    themeSettings.org_name.trim() ||
    publicInfo.sitename?.trim() ||
    (zh ? "全球资产控制中心" : "GLOBAL OPERATIONS");

  return (
    <div className="fleet-page km-page-index" data-fleet-style={fleetStyle}>
      {/* Ambient executive backdrop for GTA Night mode */}
      <div className="fleet-ambient" data-atmosphere={themeSettings.ceo_atmosphere} aria-hidden="true">
        <img
          src={officeImage}
          alt=""
          onError={(e) => {
            const fallback = `${import.meta.env.BASE_URL}assets/ceo-office-bg.jpg`;
            if (e.currentTarget.src !== new URL(fallback, window.location.href).href) {
              e.currentTarget.src = fallback;
            }
          }}
        />
      </div>

      <div className="fleet-container">
        <header className="fleet-header">
          <div className="fleet-header-copy">
            <span className="fleet-kicker">SECUROSERV EXECUTIVE TERMINAL // NETWORK OPS</span>
            <h1>{displayTitle}</h1>
            <div className="fleet-header-meta">
              <span className={`fleet-live-dot ${uplinkOk ? "" : "offline"}`} />
              <span>
                {online.size} / {nodes.length} {zh ? "在线" : "ONLINE"}
              </span>
              <span className="fleet-meta-sep">//</span>
              <span>
                {regionCount} {zh ? "地区" : "REGIONS"}
              </span>
              <span className="fleet-meta-sep">//</span>
              <span>
                {isMockMode
                  ? zh
                    ? "模拟演示"
                    : "SIMULATION"
                  : uplinkOk
                    ? zh
                      ? "实时链路"
                      : "LIVE UPLINK"
                    : zh
                      ? "链路中断"
                      : "LINK LOST"}
              </span>
            </div>
          </div>

          <div className="fleet-style-switch" aria-label={zh ? "视觉方案" : "Appearance"}>
            <button
              type="button"
              aria-pressed={fleetStyle === "gta"}
              className={fleetStyle === "gta" ? "active" : ""}
              onClick={() => onSelectFleetStyle("gta")}
            >
              <Moon size={12} />
              GTA {zh ? "夜色" : "DARK"}
            </button>
            <button
              type="button"
              aria-pressed={fleetStyle === "atlas"}
              className={fleetStyle === "atlas" ? "active" : ""}
              onClick={() => onSelectFleetStyle("atlas")}
            >
              <Sun size={12} />
              ATLAS {zh ? "浅色" : "LIGHT"}
            </button>
          </div>
        </header>

        {/* Split Hero Stage: Full-bleed Map (left) + 2x3 KPI Matrix (right) */}
        <section className="fleet-stage" aria-label={zh ? "全球态势与资源汇总" : "Global overview"}>
          <FleetMap onJump={onOrbitJump} />

          <div className="fleet-summary" aria-label={zh ? "资源汇总" : "Resource summary"}>
            <Summary
              code="01"
              title={zh ? "内存占用" : "MEMORY"}
              value={formatBytes(summary.ram)}
              sub={`${Math.round(ramPercent)}% / ${formatBytes(summary.ramTotal)}`}
              percent={ramPercent}
            />
            <Summary
              code="02"
              title={zh ? "硬盘占用" : "STORAGE"}
              value={formatBytes(summary.disk)}
              sub={`${Math.round(diskPercent)}% / ${formatBytes(summary.diskTotal)}`}
              percent={diskPercent}
            />
            <Summary
              code="03"
              title={zh ? "实时上行" : "UPLOAD"}
              value={formatSpeed(summary.up)}
              sub={zh ? "出站带宽" : "OUTBOUND"}
              accent
            />
            <Summary
              code="04"
              title={zh ? "实时下行" : "DOWNLOAD"}
              value={formatSpeed(summary.down)}
              sub={zh ? "入站带宽" : "INBOUND"}
              accent
            />
            <Summary
              code="05"
              title={zh ? "累计流量" : "TRANSFER"}
              value={formatBytes(summary.traffic)}
              sub={zh ? "上行 + 下行" : "UP + DOWN"}
            />
            {themeSettings.show_billing_stats ? (
              <Summary
                code="06"
                title={zh ? "剩余价值" : "VALUATION"}
                value={primaryValue}
                sub={extraValues.length ? extraValues.join(" · ") : zh ? "按账期折算" : "PRORATED"}
                brass
              />
            ) : (
              <Summary
                code="06"
                title={zh ? "节点在线率" : "UPTIME"}
                value={onlineRate}
                sub={`${online.size} / ${nodes.length}`}
                brass
              />
            )}
          </div>
        </section>

        <section className="fleet-inventory">
          <div className="fleet-toolbar">
            <div className="fleet-tabs">
              <button className={group === null ? "active" : ""} onClick={() => setGroup(null)}>
                {zh ? "全部" : "All"} <small>{nodes.length}</small>
              </button>
              {groups.map((g) => (
                <button key={g} className={group === g ? "active" : ""} onClick={() => setGroup(g)}>
                  {g}
                  <small>
                    {nodes.filter((n) => (n.group?.trim() || (zh ? "未分组" : "Ungrouped")) === g).length}
                  </small>
                </button>
              ))}
            </div>

            <div className="fleet-toolbar-right">
              <label className="fleet-search">
                <Search size={14} />
                <input
                  aria-label={zh ? "搜索服务器" : "Search servers"}
                  placeholder={zh ? "搜索节点、地区、标签..." : "Filter servers..."}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
              <select
                aria-label={zh ? "筛选状态" : "Filter status"}
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="all">{zh ? "全部状态" : "All status"}</option>
                <option value="online">{zh ? "仅在线" : "Online"}</option>
                <option value="offline">{zh ? "仅离线" : "Offline"}</option>
                <option value="high">{zh ? "高负载" : "High load"}</option>
                <option value="expiry">{zh ? "即将到期" : "Expiring"}</option>
              </select>
            </div>
          </div>

          {!sortedFiltered.length && (
            <div className="fleet-empty">{zh ? "没有符合条件的服务器" : "No matching servers"}</div>
          )}

          {sortedFiltered.length > 0 && (
            <div className="fleet-grid">
              {sortedFiltered.map((node) => (
                <ServerCard key={node.uuid} node={node} onJump={onOrbitJump} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function Summary({
  code,
  title,
  value,
  sub,
  percent,
  accent,
  brass,
}: {
  code: string;
  title: string;
  value: string;
  sub: string;
  percent?: number;
  accent?: boolean;
  brass?: boolean;
}) {
  return (
    <div className="fleet-summary-card km-dashboard-card">
      <div className="fleet-summary-top">
        <span className="fleet-summary-label">{title}</span>
        <span className="fleet-summary-code">{code}</span>
      </div>
      <strong className={accent ? "fleet-accent" : brass ? "fleet-brass" : ""}>{value}</strong>
      <small>{sub}</small>
      {percent !== undefined && (
        <div className="fleet-meter">
          <i
            className={percent >= 90 ? "critical" : percent >= 78 ? "warn" : ""}
            style={{ width: `${Math.min(100, Math.max(0, percent))}%` }}
          />
        </div>
      )}
    </div>
  );
}

function Resource({
  label,
  percent,
  detail,
}: {
  label: string;
  percent: number | null;
  detail: string;
}) {
  const tone =
    percent === null ? "" : percent >= 90 ? "critical" : percent >= 78 ? "warn" : "";
  return (
    <div className="fleet-resource">
      <div className="fleet-resource-head">
        <span>{label}</span>
        <b className={tone ? `is-${tone}` : ""}>{percent === null ? "—" : `${percent.toFixed(1)}%`}</b>
      </div>
      <div className="fleet-meter">
        <i className={tone} style={{ width: `${Math.min(100, Math.max(0, percent ?? 0))}%` }} />
      </div>
      <small>{detail}</small>
    </div>
  );
}

function ServerCard({
  node,
  onJump,
}: {
  node: NodeBasicInfo;
  onJump: (uuid: string, label: string) => void;
}) {
  const { liveData, geoMap, lang, themeSettings } = useKomari();
  const zh = lang === "zh-CN";
  const geo = geoMap.get(node.uuid);
  const rec = liveData?.data[node.uuid];
  const online = liveData?.online.includes(node.uuid);
  const active = online && rec;
  const days = daysUntilExpiry(node.expired_at);
  const remaining = residual(node);
  const traffic = rec
    ? computeTrafficQuotaUsed(rec.network.totalUp, rec.network.totalDown, node.traffic_limit_type)
    : null;
  const cycle =
    node.billing_cycle === 365
      ? zh
        ? "年"
        : "yr"
      : node.billing_cycle === 30
        ? zh
          ? "月"
          : "mo"
        : node.billing_cycle > 0
          ? `${node.billing_cycle}${zh ? "天" : "d"}`
          : zh
            ? "次"
            : "once";

  const specs = [
    `${node.cpu_cores}C`,
    node.os || node.arch || null,
    themeSettings.show_billing_stats && node.price > 0
      ? `${node.currency}${node.price}/${cycle}`
      : null,
  ].filter(Boolean);

  return (
    <article className={`fleet-server km-node-card ${liveData && !online ? "is-offline" : ""}`}>
      <div className="fleet-server-head">
        <button className="fleet-server-title" onClick={() => onJump(node.uuid, node.name)}>
          <span className={`fleet-live-dot ${online ? "" : "offline"}`} />
          <h3>{node.name}</h3>
          <img
            src={getFlagAssetUrl(geo?.countryCode ?? "UN")}
            alt={geo?.countryCode ?? "Unknown"}
          />
        </button>
        <div className="fleet-server-sub">
          <span>
            {geo?.cityLabel ?? (zh ? "位置未知" : "Unknown")}
            {geo?.source === "country" ? (zh ? " · 仅国家级" : " · Country") : ""}
            {specs.length ? ` · ${specs.join(" · ")}` : ""}
          </span>
          <span className={`fleet-server-uptime ${liveData && !online ? "is-offline" : ""}`}>
            {!liveData
              ? "—"
              : online
                ? rec
                  ? formatUptime(rec.uptime, zh)
                  : "—"
                : zh
                  ? "离线"
                  : "Offline"}
          </span>
        </div>
      </div>

      <div className="fleet-resources">
        <Resource
          label="CPU"
          percent={active ? rec.cpu.usage : null}
          detail={
            active
              ? [rec.load.load1, rec.load.load5, rec.load.load15].map((v) => v.toFixed(2)).join(" / ")
              : "—"
          }
        />
        <Resource
          label={zh ? "内存" : "RAM"}
          percent={active && node.mem_total > 0 ? (rec.ram.used / node.mem_total) * 100 : null}
          detail={`${rec ? formatBytes(rec.ram.used) : "—"} / ${formatBytes(node.mem_total)}`}
        />
        <Resource
          label={zh ? "硬盘" : "Disk"}
          percent={rec && node.disk_total > 0 ? (rec.disk.used / node.disk_total) * 100 : null}
          detail={`${rec ? formatBytes(rec.disk.used) : "—"} / ${formatBytes(node.disk_total)}`}
        />
        <Resource
          label={zh ? "流量" : "Traffic"}
          percent={traffic !== null && node.traffic_limit > 0 ? (traffic / node.traffic_limit) * 100 : null}
          detail={`${traffic !== null ? formatBytes(traffic) : "—"} / ${node.traffic_limit > 0 ? formatBytes(node.traffic_limit) : "∞"}`}
        />
      </div>

      <div className="fleet-network-grid">
        <div>
          <span>{zh ? "实时上行" : "Upload"}</span>
          <b className="fleet-accent">{active ? formatSpeed(rec.network.up) : "—"}</b>
          <small>↑ {rec ? formatBytes(rec.network.totalUp) : "—"}</small>
        </div>
        <div>
          <span>{zh ? "实时下行" : "Download"}</span>
          <b>{active ? formatSpeed(rec.network.down) : "—"}</b>
          <small>↓ {rec ? formatBytes(rec.network.totalDown) : "—"}</small>
        </div>
        <div>
          <span>{zh ? "到期" : "Expiry"}</span>
          <b className={days !== null && days <= themeSettings.expire_warn_days ? "fleet-danger" : ""}>
            {days === null ? "—" : days < 0 ? (zh ? "已到期" : "Expired") : `${days}${zh ? "天" : "d"}`}
          </b>
          <small>
            {themeSettings.show_billing_stats && remaining !== null
              ? `${node.currency}${remaining.toFixed(2)}`
              : node.auto_renewal
                ? zh
                  ? "自动续费"
                  : "Auto"
                : "—"}
          </small>
        </div>
      </div>

      <FleetPing uuid={node.uuid} />

      <div className="fleet-server-foot">
        <span className="fleet-connections">
          TCP <b>{active ? rec.connections.tcp.toLocaleString() : "—"}</b> · UDP{" "}
          <b>{active ? rec.connections.udp.toLocaleString() : "—"}</b> · {zh ? "进程" : "Proc"}{" "}
          <b>{active ? rec.process : "—"}</b>
        </span>
        <button className="fleet-server-detail" onClick={() => onJump(node.uuid, node.name)}>
          {zh ? "轨道锁定" : "LOCK ON"}
          <ArrowUpRight size={12} />
        </button>
      </div>
    </article>
  );
}
