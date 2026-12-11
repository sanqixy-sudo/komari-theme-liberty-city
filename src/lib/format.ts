import type { NodeBasicInfo, TrafficLimitType } from "@/types/komari";

export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const k = 1024;
  const units = ["B", "KB", "MB", "GB", "TB", "PB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const val = bytes / Math.pow(k, i);
  return `${val.toFixed(i === 0 ? 0 : decimals)} ${units[i]}`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return "0 B/s";
  const k = 1024;
  const units = ["B/s", "KB/s", "MB/s", "GB/s"];
  const i = Math.min(Math.floor(Math.log(bytesPerSec) / Math.log(k)), units.length - 1);
  const val = bytesPerSec / Math.pow(k, i);
  return `${val.toFixed(i <= 1 ? 0 : 1)} ${units[i]}`;
}

export function formatUptime(seconds: number, isZh: boolean): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return isZh ? "离线" : "OFFLINE";
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return isZh ? `${d}天 ${h}时` : `${d}d ${h}h`;
  if (h > 0) return isZh ? `${h}时 ${m}分` : `${h}h ${m}m`;
  return isZh ? `${m}分` : `${m}m`;
}

export function computeTrafficQuotaUsed(
  totalUp: number,
  totalDown: number,
  type?: TrafficLimitType | string,
): number {
  const up = Math.max(0, Number.isFinite(totalUp) ? totalUp : 0);
  const down = Math.max(0, Number.isFinite(totalDown) ? totalDown : 0);
  switch ((type || "sum").toLowerCase()) {
    case "max":
      return Math.max(up, down);
    case "min":
      return Math.min(up, down);
    case "up":
      return up;
    case "down":
      return down;
    case "sum":
    default:
      return up + down;
  }
}

export function computeTrafficQuotaPercent(
  totalUp: number,
  totalDown: number,
  limit: number,
  type?: TrafficLimitType | string,
): number {
  if (!Number.isFinite(limit) || limit <= 0) return 0;
  return (computeTrafficQuotaUsed(totalUp, totalDown, type) / limit) * 100;
}

export function daysUntilExpiry(expiredAt?: string): number | null {
  if (!expiredAt) return null;
  const ts = Date.parse(expiredAt);
  if (Number.isNaN(ts)) return null;
  return Math.ceil((ts - Date.now()) / 86400000);
}

export function computeMonthlyBillingSummary(nodes: NodeBasicInfo[], warnDays: number) {
  const byCurrency = new Map<string, number>();
  let pricedCount = 0;
  let expiringCount = 0;

  for (const node of nodes) {
    const days = daysUntilExpiry(node.expired_at);
    if (days !== null && days <= warnDays) {
      expiringCount++;
    }
    if (typeof node.price === "number" && node.price > 0) {
      pricedCount++;
      const cycleDays = node.billing_cycle && node.billing_cycle > 0 ? node.billing_cycle : 30;
      const monthly = (node.price / cycleDays) * 30;
      const cur = (node.currency || "$").trim() || "$";
      byCurrency.set(cur, (byCurrency.get(cur) ?? 0) + monthly);
    }
  }

  return {
    hasBilling: pricedCount > 0,
    pricedCount,
    expiringCount,
    totals: Array.from(byCurrency.entries()).map(([currency, amount]) => ({
      currency,
      amount,
    })),
  };
}

export function getFlagAssetUrl(countryCode: string): string {
  const base = import.meta.env.BASE_URL || "/";
  const code = /^[A-Z]{2}$/.test(countryCode) ? countryCode : "UN";
  return `${base.replace(/\/$/, "")}/assets/flags/${code}.svg`;
}

export function formatClock(ts: number): string {
  const d = new Date(ts);
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

export function formatCoord(val: number, pos: string, neg: string): string {
  const hemi = val >= 0 ? pos : neg;
  return `${Math.abs(val).toFixed(3)}°${hemi}`;
}

export function getBrandMonogram(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "LC";
  if (/[\p{Script=Han}]/u.test(trimmed)) {
    return Array.from(trimmed)[0] ?? "LC";
  }
  const words = trimmed.split(/[\s\-_/]+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return trimmed.slice(0, 2).toUpperCase();
}
