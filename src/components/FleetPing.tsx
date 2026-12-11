import { useEffect, useRef, useState } from "react";
import { useKomari } from "@/contexts/KomariContext";
import { komariApi } from "@/lib/komariApi";
import { createMockHistorySeries } from "@/lib/mockSimulator";
import type { MetricSeries } from "@/types/komari";

type History = { series: MetricSeries[]; raw: boolean };
const cache = new Map<string, { at: number; data: History }>();
const pending = new Map<string, Promise<History>>();
let running = 0;
const queue: (() => void)[] = [];
async function history(uuid: string): Promise<History> {
  const old = cache.get(uuid);
  if (old && Date.now() - old.at < 60000) return old.data;
  const inflight = pending.get(uuid);
  if (inflight) return inflight;
  const job = (async () => {
    await new Promise<void>(resolve => {
      const start = () => { running++; resolve(); };
      if (running < 4) start(); else queue.push(start);
    });
    try {
      const data = await komariApi.getFleetPingHistory(uuid);
      cache.set(uuid, { at: Date.now(), data });
      return data;
    } finally { running--; queue.shift()?.(); pending.delete(uuid); }
  })();
  pending.set(uuid, job);
  return job;
}

export function FleetPing({ uuid }: { uuid: string }) {
  const { pingTasks, pingStats, isMockMode, lang } = useKomari();
  const zh = lang === "zh-CN";
  const ref = useRef<HTMLDivElement>(null);
  const [data, setData] = useState<History | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let disposed = false;
    let visible = false;
    let busy = false;
    const load = async () => {
      if (!visible || document.hidden || busy) return;
      busy = true;
      try {
        const result = isMockMode ? { series: createMockHistorySeries(uuid, 4).ping, raw: false } : await history(uuid);
        if (!disposed) { setData(result); setFailed(false); }
      } catch { if (!disposed) setFailed(true); }
      finally { busy = false; }
    };
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible) void load(); }, { rootMargin: "100px" });
    if (ref.current) observer.observe(ref.current);
    const timer = window.setInterval(() => void load(), 60000);
    return () => { disposed = true; observer.disconnect(); window.clearInterval(timer); };
  }, [uuid, isMockMode]);
  const stats = pingStats.filter(s => s.entity_id === uuid);
  const ids = [...new Set([
    ...pingTasks.filter(t => t.clients?.includes(uuid)).map(t => String(t.id)),
    ...stats.map(s => String(s.task_id)),
    ...(data?.series ?? []).map(s => s.tags?.task_id ?? "0"),
  ])];
  return <div ref={ref} className="fleet-ping" title={zh ? "最近 4 小时线路延迟（左）与丢包（右），左旧右新" : "Last 4h latency (left) and packet loss (right), old to new"}>
    {!ids.length && <p className="fleet-empty-line">{failed ? (zh ? "线路数据加载失败" : "Network data unavailable") : (zh ? "暂无线路监测数据" : "No network monitoring data")}</p>}
    {ids.map(id => {
      const stat = stats.find(s => String(s.task_id) === id);
      const task = pingTasks.find(t => String(t.id) === id);
      const series = data?.series.find(s => s.tags?.task_id === id);
      const points = [...(series?.points ?? [])].sort((a, b) => Date.parse(a.time) - Date.parse(b.time));
      const samples = points.filter(p => p.value !== null && Number.isFinite(p.value));
      const latest = stat?.latest ?? samples.at(-1)?.value;
      const loss = stat && stat.total > 0 ? stat.loss : data?.raw && samples.length
        ? samples.filter(p => p.value! < 0).length / samples.length * 100 : null;
      const now = Date.now();
      const buckets = Array.from({ length: 24 }, (_, i) => {
        const start = now - 14400000 + i * 14400000 / 24;
        const values = points.filter(p => Date.parse(p.time) >= start && Date.parse(p.time) < start + 14400000 / 24).map(p => p.value).filter((v): v is number => v !== null && Number.isFinite(v));
        const valid = values.filter(v => v >= 0);
        return { avg: valid.length ? valid.reduce((a, b) => a + b, 0) / valid.length : null,
          loss: data?.raw && values.length ? (values.length - valid.length) / values.length * 100 : null };
      });
      const name = task?.name ?? stat?.name ?? series?.tags?.name ?? `Task #${id}`;
      return <div className="fleet-ping-row" key={id}>
        <div className="fleet-ping-title">
          <span title={name}>{name}</span>
          <div className="fleet-ping-metrics">
            <b>{latest != null && latest >= 0 ? `${latest.toFixed(0)}ms` : "—"}</b>
            <b className={loss !== null && loss > 5 ? "fleet-danger" : "fleet-ping-loss"}>{loss !== null ? `${loss.toFixed(1)}%` : "—"}</b>
          </div>
        </div>
        <div className="fleet-ping-columns">
          <div className="fleet-segments" aria-label={zh ? "延迟历史" : "Latency history"}>{buckets.map((b, i) => <i key={i} style={{ background: b.avg === null ? undefined : b.avg > 250 ? "#d4845f" : b.avg > 120 ? "#cca95e" : "#5e97cc" }}
            title={`${zh ? "时段平均延迟" : "Interval average"}: ${b.avg === null ? "—" : `${b.avg.toFixed(0)} ms`}`} />)}</div>
          <div className="fleet-segments" aria-label={zh ? "丢包历史" : "Packet loss history"}>{buckets.map((b, i) => <i key={i} style={{ background: b.loss === null ? undefined : b.loss > 10 ? "#d96660" : b.loss > 0 ? "#cca95e" : "#5e97cc" }}
            title={`${zh ? "时段丢包" : "Interval loss"}: ${b.loss === null ? (zh ? "无原始采样数据" : "No raw samples") : `${b.loss.toFixed(1)}%`}`} />)}</div>
        </div>
      </div>;
    })}
  </div>;
}
