import type {
  DispatchEvent,
  LibertyThemeSettings,
  LiveDataSnapshot,
  NodeBasicInfo,
  NodeWantedStatus,
  PingMetricStat,
  ResolvedNodeGeo,
  WantedCharge,
} from "@/types/komari";
import { computeTrafficQuotaPercent, daysUntilExpiry } from "./format";

export interface GlobalWantedReport {
  globalStars: 0 | 1 | 2 | 3 | 4 | 5;
  offlineCount: number;
  wantedNodeCount: number;
  byNode: Map<string, NodeWantedStatus>;
  warrants: NodeWantedStatus[];
  headlineZh: string;
  headlineEn: string;
}

export function evaluateWantedStatus(
  nodes: NodeBasicInfo[],
  liveData: LiveDataSnapshot | null,
  geoMap: Map<string, ResolvedNodeGeo>,
  pingStats: PingMetricStat[],
  settings: LibertyThemeSettings,
  recentRebootUuids: Set<string>,
): GlobalWantedReport {
  const onlineSet = new Set(liveData?.online ?? []);
  const byNode = new Map<string, NodeWantedStatus>();

  const pingByNode = new Map<string, PingMetricStat[]>();
  for (const stat of pingStats) {
    const arr = pingByNode.get(stat.entity_id) ?? [];
    arr.push(stat);
    pingByNode.set(stat.entity_id, arr);
  }

  let offlineCount = 0;
  let maxNodeStars = 0;

  for (const node of nodes) {
    const geo = geoMap.get(node.uuid);
    const countryCode = geo?.countryCode ?? "UN";
    const cityLabel = geo?.cityLabel ?? countryCode;
    const isOnline = liveData ? onlineSet.has(node.uuid) : true;
    const record = liveData?.data[node.uuid];
    const charges: WantedCharge[] = [];

    if (!isOnline) {
      offlineCount++;
      charges.push({
        code: "SIGNAL_LOST",
        labelZh: "节点信号失联",
        labelEn: "SIGNAL LOST",
        detail: "Agent heartbeat interrupted",
        stars: 4,
        category: "offline",
      });
    } else if (record) {
      // CPU
      const cpu = record.cpu.usage;
      if (cpu >= settings.crit_cpu_threshold) {
        charges.push({
          code: "CPU_CRITICAL",
          labelZh: "CPU 严重过载",
          labelEn: "CPU OVERLOAD",
          detail: `${cpu.toFixed(1)}% >= ${settings.crit_cpu_threshold}%`,
          stars: 3,
          category: "resource",
        });
      } else if (cpu >= settings.warn_cpu_threshold) {
        charges.push({
          code: "CPU_HIGH",
          labelZh: "CPU 高负载预警",
          labelEn: "HIGH CPU LOAD",
          detail: `${cpu.toFixed(1)}% >= ${settings.warn_cpu_threshold}%`,
          stars: cpu >= (settings.warn_cpu_threshold + settings.crit_cpu_threshold) / 2 ? 2 : 1,
          category: "resource",
        });
      }

      // RAM
      const ramPct = node.mem_total > 0 ? (record.ram.used / node.mem_total) * 100 : 0;
      if (ramPct >= settings.crit_ram_threshold) {
        charges.push({
          code: "RAM_CRITICAL",
          labelZh: "内存逼近耗尽",
          labelEn: "MEMORY EXHAUSTED",
          detail: `${ramPct.toFixed(1)}% >= ${settings.crit_ram_threshold}%`,
          stars: 3,
          category: "resource",
        });
      } else if (ramPct >= settings.warn_ram_threshold) {
        charges.push({
          code: "RAM_HIGH",
          labelZh: "内存水位偏高",
          labelEn: "HIGH MEMORY USAGE",
          detail: `${ramPct.toFixed(1)}% >= ${settings.warn_ram_threshold}%`,
          stars: ramPct >= (settings.warn_ram_threshold + settings.crit_ram_threshold) / 2 ? 2 : 1,
          category: "resource",
        });
      }

      // Disk
      const diskPct = node.disk_total > 0 ? (record.disk.used / node.disk_total) * 100 : 0;
      if (diskPct >= 95) {
        charges.push({
          code: "DISK_FULL",
          labelZh: "磁盘空间告急",
          labelEn: "DISK CRITICAL",
          detail: `${diskPct.toFixed(1)}%`,
          stars: 3,
          category: "resource",
        });
      } else if (diskPct >= settings.warn_disk_threshold) {
        charges.push({
          code: "DISK_HIGH",
          labelZh: "磁盘占用偏高",
          labelEn: "HIGH DISK USAGE",
          detail: `${diskPct.toFixed(1)}% >= ${settings.warn_disk_threshold}%`,
          stars: 2,
          category: "resource",
        });
      }

      // Traffic Quota
      if (node.traffic_limit > 0) {
        const quotaPct = computeTrafficQuotaPercent(
          record.network.totalUp,
          record.network.totalDown,
          node.traffic_limit,
          node.traffic_limit_type,
        );
        if (quotaPct >= 98) {
          charges.push({
            code: "QUOTA_EXCEEDED",
            labelZh: "流量配额触顶",
            labelEn: "TRAFFIC QUOTA LIMIT",
            detail: `${quotaPct.toFixed(1)}%`,
            stars: 3,
            category: "network",
          });
        } else if (quotaPct >= 80) {
          charges.push({
            code: "QUOTA_WARN",
            labelZh: "流量配额预警",
            labelEn: "TRAFFIC QUOTA HIGH",
            detail: `${quotaPct.toFixed(1)}%`,
            stars: 1,
            category: "network",
          });
        }
      }

      // Recent Reboot
      if (recentRebootUuids.has(node.uuid)) {
        charges.push({
          code: "REBOOTED",
          labelZh: "节点刚发生重启",
          labelEn: "NODE RESPAWNED",
          detail: `Uptime reset (${Math.max(1, Math.round(record.uptime / 60))}m)`,
          stars: 3,
          category: "reboot",
        });
      }
    }

    // Ping packet loss / high latency
    const nodePings = pingByNode.get(node.uuid) ?? [];
    if (isOnline && nodePings.length > 0) {
      const worstLoss = Math.max(...nodePings.map((p) => p.loss ?? 0));
      const worstP99 = Math.max(...nodePings.map((p) => p.p99 ?? p.avg ?? 0));
      if (worstLoss >= 20) {
        charges.push({
          code: "LOSS_SEVERE",
          labelZh: "网络严重丢包",
          labelEn: "SEVERE PACKET LOSS",
          detail: `${worstLoss.toFixed(1)}% loss`,
          stars: 3,
          category: "network",
        });
      } else if (worstLoss >= 5) {
        charges.push({
          code: "LOSS_WARN",
          labelZh: "网络链路丢包",
          labelEn: "PACKET LOSS",
          detail: `${worstLoss.toFixed(1)}% loss`,
          stars: 2,
          category: "network",
        });
      } else if (worstP99 >= 280) {
        charges.push({
          code: "LATENCY_HIGH",
          labelZh: "探测延迟激增",
          labelEn: "HIGH LATENCY SPIKE",
          detail: `P99 ${worstP99.toFixed(0)} ms`,
          stars: 1,
          category: "network",
        });
      }
    }

    // Expiry warning
    const expireDays = daysUntilExpiry(node.expired_at);
    if (expireDays !== null && expireDays <= settings.expire_warn_days) {
      charges.push({
        code: "EXPIRING",
        labelZh: expireDays <= 0 ? "节点契约已到期" : "节点即将到期",
        labelEn: expireDays <= 0 ? "CONTRACT EXPIRED" : "EXPIRING SOON",
        detail: expireDays <= 0 ? `${expireDays}d` : `${expireDays}d remaining`,
        stars: expireDays <= 0 ? 2 : 1,
        category: "billing",
      });
    }

    charges.sort((a, b) => b.stars - a.stars);

    let stars: 0 | 1 | 2 | 3 | 4 | 5 = 0;
    if (charges.length > 0) {
      const top = charges[0].stars;
      const severeCount = charges.filter((c) => c.stars >= 3).length;
      if (!isOnline) {
        stars = 4;
      } else if (severeCount >= 2) {
        stars = 4;
      } else {
        stars = top as 1 | 2 | 3 | 4 | 5;
      }
    }

    maxNodeStars = Math.max(maxNodeStars, stars);

    const tag: NodeWantedStatus["tag"] = !isOnline
      ? "WASTED"
      : recentRebootUuids.has(node.uuid)
        ? "RESPAWNED"
        : stars >= 3
          ? "SERIOUS"
          : stars === 2
            ? "CAUTION"
            : stars === 1
              ? "MINOR"
              : "CLEAR";

    byNode.set(node.uuid, {
      uuid: node.uuid,
      nodeName: node.name,
      countryCode,
      cityLabel,
      online: isOnline,
      stars,
      charges,
      tag,
    });
  }

  const lockdownThreshold = Math.max(2, Number(settings.lockdown_offline_count) || 2);
  let globalStars = maxNodeStars as 0 | 1 | 2 | 3 | 4 | 5;
  if (offlineCount >= lockdownThreshold || (nodes.length >= 4 && offlineCount / nodes.length >= 0.35)) {
    globalStars = 5;
  }

  const warrants = Array.from(byNode.values())
    .filter((w) => w.stars > 0)
    .sort((a, b) => b.stars - a.stars || Number(a.online) - Number(b.online));

  let headlineZh = "全城安宁 — 所有服务器处于 0 星良民状态";
  let headlineEn = "ALL CLEAR — ALL MONITORED SECTORS NOMINAL";
  if (globalStars === 5) {
    headlineZh = `全城戒严 — ${offlineCount} 台节点同时失联，已升至 5 星最高通缉`;
    headlineEn = `CITY LOCKDOWN — ${offlineCount} UNITS UNRESPONSIVE · 5-STAR ALERT`;
  } else if (globalStars === 4) {
    const first = warrants[0];
    headlineZh = `危急通缉 — ${first?.nodeName ?? "节点"} 信号中断或多项指标爆表`;
    headlineEn = `CRITICAL WARRANT — ${first?.nodeName ?? "UNIT"} SIGNAL LOST / CRITICAL`;
  } else if (globalStars === 3) {
    headlineZh = `重度告警 — ${warrants.length} 台节点触发高危负载或严重丢包`;
    headlineEn = `SERIOUS ALERT — ${warrants.length} UNITS UNDER HIGH-SEVERITY CHARGES`;
  } else if (globalStars >= 1) {
    headlineZh = `警务关注 — ${warrants.length} 台节点存在轻/中度预警`;
    headlineEn = `DISPATCH ADVISORY — ${warrants.length} UNITS FLAGGED FOR REVIEW`;
  }

  return {
    globalStars,
    offlineCount,
    wantedNodeCount: warrants.length,
    byNode,
    warrants,
    headlineZh,
    headlineEn,
  };
}

export function diffWantedEvents(
  prev: Map<string, NodeWantedStatus>,
  next: Map<string, NodeWantedStatus>,
  now: number,
): DispatchEvent[] {
  const events: DispatchEvent[] = [];

  for (const [uuid, curr] of next.entries()) {
    const before = prev.get(uuid);
    if (!before) continue;

    // Went offline
    if (before.online && !curr.online) {
      events.push({
        id: `live-off-${uuid}-${now}`,
        timestamp: now,
        uuid,
        nodeName: curr.nodeName,
        countryCode: curr.countryCode,
        category: "offline",
        titleZh: `${curr.nodeName} 失去卫星信号`,
        titleEn: `${curr.nodeName} SIGNAL LOST`,
        detail: `${curr.cityLabel} · Heartbeat lost`,
        prevStars: before.stars,
        nextStars: curr.stars,
        badge: "WASTED",
        source: "live",
      });
      continue;
    }

    // Came back online
    if (!before.online && curr.online) {
      events.push({
        id: `live-on-${uuid}-${now}`,
        timestamp: now,
        uuid,
        nodeName: curr.nodeName,
        countryCode: curr.countryCode,
        category: "recovery",
        titleZh: `${curr.nodeName} 重新建立链路`,
        titleEn: `${curr.nodeName} UPLINK RESTORED`,
        detail: `${curr.cityLabel} · Back online`,
        prevStars: before.stars,
        nextStars: curr.stars,
        badge: "MISSION PASSED",
        source: "live",
      });
      continue;
    }

    // Stars escalated
    if (curr.stars > before.stars && curr.charges[0]) {
      const top = curr.charges[0];
      events.push({
        id: `live-up-${uuid}-${now}-${top.code}`,
        timestamp: now,
        uuid,
        nodeName: curr.nodeName,
        countryCode: curr.countryCode,
        category: top.category === "billing" ? "resource" : top.category,
        titleZh: `${curr.nodeName} · ${top.labelZh}`,
        titleEn: `${curr.nodeName} · ${top.labelEn}`,
        detail: top.detail,
        prevStars: before.stars,
        nextStars: curr.stars,
        badge: top.code === "REBOOTED" ? "RESPAWNED" : curr.stars >= 5 ? "LOCKDOWN" : undefined,
        source: "live",
      });
    } else if (before.stars >= 2 && curr.stars === 0) {
      // Cleared threat
      events.push({
        id: `live-clr-${uuid}-${now}`,
        timestamp: now,
        uuid,
        nodeName: curr.nodeName,
        countryCode: curr.countryCode,
        category: "recovery",
        titleZh: `${curr.nodeName} 威胁解除`,
        titleEn: `${curr.nodeName} THREAT CLEARED`,
        detail: `${curr.cityLabel} · Returned to 0-star nominal state`,
        prevStars: before.stars,
        nextStars: 0,
        badge: "MISSION PASSED",
        source: "live",
      });
    }
  }

  return events;
}
