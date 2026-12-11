import { useMemo, useState } from "react";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import { ArrowUpRight, Crosshair } from "lucide-react";
import { useKomari } from "@/contexts/KomariContext";
import type { NodeBasicInfo, ResolvedNodeGeo } from "@/types/komari";

// Tightly framed equirectangular projection (-166°..+174° lng, -54°..+75° lat)
// fills the 960x380 viewport cleanly without dead ocean margins.
const LNG_MIN = -166;
const LNG_SPAN = 340;
const LAT_MAX = 75;
const LAT_SPAN = 129;
const VIEW_W = 960;
const VIEW_H = 380;

const project = (lng: number, lat: number) => [
  ((lng - LNG_MIN) / LNG_SPAN) * VIEW_W,
  ((LAT_MAX - lat) / LAT_SPAN) * VIEW_H,
] as const;

const countries = (feature(world as any, world.objects.countries as any) as any).features;
const landPath = countries
  .filter((f: any) => String(f.id) !== "010")
  .flatMap((f: any) => {
    const polygons = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.coordinates;
    return polygons.map((poly: number[][][]) =>
      poly
        .map((ring) =>
          ring
            .map(([lng, lat], i) => {
              const [x, y] = project(lng, lat);
              return `${i && Math.abs(lng - ring[i - 1][0]) < 180 ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(""),
        )
        .join(""),
    );
  })
  .join("");

type FleetCluster = {
  key: string;
  members: NodeBasicInfo[];
  geo: ResolvedNodeGeo;
};

function distanceInDegrees(a: ResolvedNodeGeo, b: ResolvedNodeGeo) {
  const lat = (a.lat + b.lat) / 2;
  const dx = (a.lng - b.lng) * Math.cos((lat * Math.PI) / 180);
  const dy = a.lat - b.lat;
  return Math.hypot(dx, dy);
}

export function FleetMap({ onJump }: { onJump: (uuid: string, label: string) => void }) {
  const { nodes, geoMap, liveData, lang } = useKomari();
  const zh = lang === "zh-CN";
  const [selected, setSelected] = useState<string | null>(null);
  const online = new Set(liveData?.online ?? []);
  const clusters = useMemo(() => {
    const result: FleetCluster[] = [];
    for (const node of nodes) {
      const geo = geoMap.get(node.uuid);
      if (!geo) continue;
      const existing = result.find((cluster) => distanceInDegrees(cluster.geo, geo) <= 0.28);
      if (existing) existing.members.push(node);
      else result.push({ key: node.uuid, members: [node], geo });
    }
    return result;
  }, [nodes, geoMap]);
  const active = clusters.find((cluster) => cluster.key === selected);

  return (
    <section className="fleet-map" aria-label={zh ? "全球部署地图" : "Global deployment map"}>
      <div className="fleet-map-stage">
        <span className="fleet-corner tl" aria-hidden="true" />
        <span className="fleet-corner tr" aria-hidden="true" />
        <span className="fleet-corner bl" aria-hidden="true" />
        <span className="fleet-corner br" aria-hidden="true" />
        <div className="fleet-map-overlay-head">
          <div className="fleet-map-title-wrap">
            <span className="fleet-map-kicker">
              <Crosshair size={11} />
              SECUROSERV // GLOBAL RADAR
            </span>
            <span className="fleet-map-title">{zh ? "全球节点部署态势" : "GLOBAL DEPLOYMENT"}</span>
          </div>
          <span className="fleet-map-legend">
            <i />
            {zh ? "在线" : "ONLINE"}
            <i className="offline" />
            {zh ? "离线" : "OFFLINE"}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="xMidYMid meet"
          role="group"
          aria-label={zh ? "全球服务器分布，点击标记查看节点" : "Global server locations; select a marker"}
        >
          <defs>
            <pattern id="fleet-dot-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <circle cx="1" cy="1" r="0.8" fill="currentColor" fillOpacity="0.12" />
            </pattern>
            <radialGradient id="fleet-vignette" cx="50%" cy="48%" r="62%">
              <stop offset="0%" stopColor="currentColor" stopOpacity="0.06" />
              <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width={VIEW_W} height={VIEW_H} fill="url(#fleet-dot-grid)" className="fleet-map-grid" />
          <rect width={VIEW_W} height={VIEW_H} fill="url(#fleet-vignette)" className="fleet-map-glow" />
          <path d={landPath} className="fleet-map-land" />
          {clusters.map((cluster) => {
            const { key, members, geo } = cluster;
            const [x, y] = project(geo.lng, geo.lat);
            const onlineCount = members.filter((node) => online.has(node.uuid)).length;
            const isOffline = liveData !== null && onlineCount === 0;
            const isSelected = key === selected;
            return (
              <g
                key={key}
                transform={`translate(${x},${y})`}
                role="button"
                tabIndex={0}
                aria-label={`${geo.cityLabel}: ${members.length}`}
                aria-pressed={isSelected}
                onClick={() => setSelected(isSelected ? null : key)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setSelected(isSelected ? null : key);
                  }
                }}
                className={`fleet-map-pin ${isOffline ? "is-offline" : ""} ${geo.source === "country" ? "is-approximate" : ""} ${isSelected ? "selected" : ""}`}
              >
                <title>
                  {geo.cityLabel} · {members.map((node) => node.name).join(", ")}
                </title>
                <circle r="15" className="pin-hit" />
                <circle r="11" className="pin-pulse" />
                <circle r="7.5" className="pin-halo" />
                <circle r="3.6" className="pin-core" />
                {members.length > 1 && (
                  <>
                    <rect
                      className="pin-count-bg"
                      x="6"
                      y="-17"
                      width={members.length > 9 ? 21 : 16}
                      height="14"
                      rx="3"
                    />
                    <text className="pin-count" x={members.length > 9 ? 16.5 : 14} y="-7">
                      {members.length}
                    </text>
                  </>
                )}
                {isSelected && (
                  <text className="pin-label" x="14" y="16">
                    {geo.cityLabel}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {active && (
          <div className="fleet-map-popup">
            <div className="fleet-map-popup-head">
              <div>
                <b>{active.geo.cityLabel}</b>
                <span className="fleet-map-popup-badge">{active.members.length}</span>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label={zh ? "关闭" : "Close"}>
                ×
              </button>
            </div>
            {active.geo.source === "country" && (
              <small>{zh ? "仅国家级定位 · 非真实机房位置" : "Country-level location · not a datacenter position"}</small>
            )}
            {active.members.map((node) => (
              <button type="button" key={node.uuid} onClick={() => onJump(node.uuid, node.name)}>
                <span>
                  <i className={`fleet-live-dot ${online.has(node.uuid) ? "" : "offline"}`} />
                  {node.name}
                </span>
                <ArrowUpRight size={14} />
              </button>
            ))}
          </div>
        )}

        <div className="fleet-map-footer">
          <span>{zh ? "点击部署点查看节点" : "Click a node to inspect"}</span>
          <span>
            {geoMap.size} / {nodes.length} {zh ? "已定位" : "located"}
            {nodes.length > geoMap.size ? ` · ${nodes.length - geoMap.size} ${zh ? "未知" : "unknown"}` : ""}
          </span>
        </div>
        {!clusters.length && <div className="fleet-map-empty">{zh ? "暂无可定位的节点" : "No located nodes"}</div>}
      </div>
    </section>
  );
}
