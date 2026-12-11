import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { feature } from "topojson-client";
import world from "world-atlas/countries-110m.json";
import { ArrowUpRight, Crosshair, Minus, Plus, RotateCcw } from "lucide-react";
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
const MIN_ZOOM = 1;
const MAX_ZOOM = 6;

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

type Camera = {
  zoom: number;
  tx: number;
  ty: number;
};

function clampCamera(zoom: number, tx: number, ty: number): Camera {
  const z = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
  const minTx = VIEW_W * (1 - z);
  const minTy = VIEW_H * (1 - z);
  return {
    zoom: z,
    tx: Math.min(0, Math.max(minTx, tx)),
    ty: Math.min(0, Math.max(minTy, ty)),
  };
}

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
  const [camera, setCamera] = useState<Camera>({ zoom: 1, tx: 0, ty: 0 });
  const [dragging, setDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startTx: number;
    startTy: number;
    scale: number;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = useRef(false);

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

  const clientToSvg = useCallback((clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: VIEW_W / 2, y: VIEW_H / 2, scale: 1 };
    const rect = svg.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW_W, rect.height / VIEW_H) || 1;
    const renderW = VIEW_W * scale;
    const renderH = VIEW_H * scale;
    const offsetX = rect.left + (rect.width - renderW) / 2;
    const offsetY = rect.top + (rect.height - renderH) / 2;
    return {
      x: (clientX - offsetX) / scale,
      y: (clientY - offsetY) / scale,
      scale,
    };
  }, []);

  const zoomAt = useCallback((factor: number, anchorX: number, anchorY: number) => {
    setCamera((prev) => {
      const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, prev.zoom * factor));
      if (Math.abs(nextZoom - prev.zoom) < 0.001) return prev;
      const worldX = (anchorX - prev.tx) / prev.zoom;
      const worldY = (anchorY - prev.ty) / prev.zoom;
      return clampCamera(nextZoom, anchorX - worldX * nextZoom, anchorY - worldY * nextZoom);
    });
  }, []);

  // Non-passive wheel listener so scrolling over the map zooms smoothly instead of scrolling the page.
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (event: WheelEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest(".fleet-map-popup")) return;
      event.preventDefault();
      const { x, y } = clientToSvg(event.clientX, event.clientY);
      const factor = event.deltaY < 0 ? 1.18 : 1 / 1.18;
      zoomAt(factor, x, y);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [clientToSvg, zoomAt]);

  const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    if (event.button !== 0) return;
    const { scale } = clientToSvg(event.clientX, event.clientY);
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      startTx: camera.tx,
      startTy: camera.ty,
      scale,
      moved: false,
    };
    suppressClickRef.current = false;
  };

  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 4) return;
      drag.moved = true;
      suppressClickRef.current = true;
      setDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    setCamera((prev) => clampCamera(prev.zoom, drag.startTx + dx / drag.scale, drag.startTy + dy / drag.scale));
  };

  const endDrag = (event: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (drag.moved && event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;
    setDragging(false);
  };

  const resetView = () => setCamera({ zoom: 1, tx: 0, ty: 0 });
  const pinScale = 1 / Math.pow(camera.zoom, 0.72);

  return (
    <section className="fleet-map" aria-label={zh ? "全球部署地图" : "Global deployment map"}>
      <div
        ref={stageRef}
        className={`fleet-map-stage ${dragging ? "is-dragging" : ""} ${camera.zoom > 1 ? "is-zoomed" : ""}`}
      >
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
          ref={svgRef}
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          preserveAspectRatio="xMidYMid meet"
          role="group"
          aria-label={zh ? "全球服务器分布，支持滚轮缩放、拖拽平移与点击查看节点" : "Global server map; scroll to zoom, drag to pan, select a marker"}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={(event) => {
            if ((event.target as Element)?.closest(".fleet-map-pin")) return;
            if (camera.zoom > 1.05) resetView();
            else {
              const { x, y } = clientToSvg(event.clientX, event.clientY);
              zoomAt(2.2, x, y);
            }
          }}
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
          <g transform={`translate(${camera.tx.toFixed(2)},${camera.ty.toFixed(2)}) scale(${camera.zoom.toFixed(4)})`}>
            <path d={landPath} className="fleet-map-land" style={{ strokeWidth: (0.7 / Math.pow(camera.zoom, 0.55)).toFixed(3) }} />
            {clusters.map((cluster) => {
              const { key, members, geo } = cluster;
              const [x, y] = project(geo.lng, geo.lat);
              const onlineCount = members.filter((node) => online.has(node.uuid)).length;
              const isOffline = liveData !== null && onlineCount === 0;
              const isSelected = key === selected;
              return (
                <g
                  key={key}
                  transform={`translate(${x.toFixed(2)},${y.toFixed(2)}) scale(${pinScale.toFixed(3)})`}
                  role="button"
                  tabIndex={0}
                  aria-label={`${geo.cityLabel}: ${members.length}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (suppressClickRef.current) return;
                    setSelected(isSelected ? null : key);
                  }}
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
          </g>
        </svg>

        {/* Compact Map Zoom & Reset Controls */}
        <div className="fleet-map-controls" aria-label={zh ? "地图缩放控制" : "Map zoom controls"}>
          <button
            type="button"
            onClick={() => zoomAt(1.35, VIEW_W / 2, VIEW_H / 2)}
            disabled={camera.zoom >= MAX_ZOOM - 0.01}
            title={zh ? "放大" : "Zoom in"}
            aria-label={zh ? "放大" : "Zoom in"}
          >
            <Plus size={12} />
          </button>
          <button
            type="button"
            onClick={() => zoomAt(1 / 1.35, VIEW_W / 2, VIEW_H / 2)}
            disabled={camera.zoom <= MIN_ZOOM + 0.01}
            title={zh ? "缩小" : "Zoom out"}
            aria-label={zh ? "缩小" : "Zoom out"}
          >
            <Minus size={12} />
          </button>
          {camera.zoom > 1.02 && (
            <button
              type="button"
              onClick={resetView}
              title={zh ? "复位视图" : "Reset view"}
              aria-label={zh ? "复位视图" : "Reset view"}
            >
              <RotateCcw size={11} />
            </button>
          )}
        </div>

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
          <span>
            {zh ? "滚轮缩放 · 拖拽平移 · 点击节点" : "SCROLL ZOOM · DRAG PAN · CLICK NODE"}
            {camera.zoom > 1.02 ? ` · ${camera.zoom.toFixed(1)}×` : ""}
          </span>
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
