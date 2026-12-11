import React, { useEffect, useMemo, useRef, useState } from "react";
import { feature, mesh } from "topojson-client";
import worldAtlas from "world-atlas/countries-110m.json";
import usAtlas from "us-atlas/states-10m.json";
import { Crosshair, Maximize2, Minus, Plus } from "lucide-react";
import type {
  LiveDataSnapshot,
  NodeBasicInfo,
  NodeWantedStatus,
  PingMetricStat,
  ResolvedNodeGeo,
} from "@/types/komari";
import { formatCoord, getFlagAssetUrl } from "@/lib/format";
import { tacticalSfx } from "@/lib/audioSynth";
import { COPY, type AppLang } from "@/lib/i18n";

export type OrbitalMode = "surveillance" | "manual" | "auto";
export type OpticsMode = "satellite" | "thermal" | "link";

interface OrbitalMapViewportProps {
  nodes: NodeBasicInfo[];
  liveData: LiveDataSnapshot | null;
  geoMap: Map<string, ResolvedNodeGeo>;
  wantedByNode: Map<string, NodeWantedStatus>;
  pingStats: PingMetricStat[];
  selectedUuid: string | null;
  onSelectNode: (uuid: string | null) => void;
  mode: OrbitalMode;
  optics: OpticsMode;
  scanlines: boolean;
  reduceFlashing: boolean;
  scanToken: number;
  isScanning: boolean;
  onTriggerScan: () => void;
  lang: AppLang;
}

interface WorldVectorCache {
  countryRings: number[][][];
  usStateLines: number[][][];
}

function extractPolygons(geojson: any): number[][][] {
  const rings: number[][][] = [];
  const features = geojson?.features ?? [];
  for (const f of features) {
    const geom = f?.geometry;
    if (!geom) continue;
    if (geom.type === "Polygon") {
      for (const ring of geom.coordinates) rings.push(ring);
    } else if (geom.type === "MultiPolygon") {
      for (const poly of geom.coordinates) {
        for (const ring of poly) rings.push(ring);
      }
    }
  }
  return rings;
}

function extractLines(geojson: any): number[][][] {
  if (!geojson) return [];
  if (geojson.type === "MultiLineString") return geojson.coordinates;
  if (geojson.type === "LineString") return [geojson.coordinates];
  return [];
}

let cachedVectors: WorldVectorCache | null = null;
function getVectorCache(): WorldVectorCache {
  if (cachedVectors) return cachedVectors;
  const countries = feature(worldAtlas as any, (worldAtlas as any).objects.countries);
  const usStates = mesh(usAtlas as any, (usAtlas as any).objects.states, (a: any, b: any) => a !== b);
  cachedVectors = {
    countryRings: extractPolygons(countries),
    usStateLines: extractLines(usStates),
  };
  return cachedVectors;
}

export const OrbitalMapViewport: React.FC<OrbitalMapViewportProps> = ({
  nodes,
  liveData,
  geoMap,
  wantedByNode,
  pingStats,
  selectedUuid,
  onSelectNode,
  mode,
  optics,
  scanlines,
  reduceFlashing,
  scanToken,
  isScanning,
  onTriggerScan,
  lang,
}) => {
  const t = COPY[lang];
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [hudCoords, setHudCoords] = useState({ lat: 22.0, lng: 15.0, altKm: 18500, zoom: 1.0 });
  const [hoveredUuid, setHoveredUuid] = useState<string | null>(null);
  const [expandedCluster, setExpandedCluster] = useState<string | null>(null);
  const [copiedToast, setCopiedToast] = useState<string | null>(null);
  const selectedGeo = selectedUuid ? geoMap.get(selectedUuid) : undefined;
  const selectedLat = selectedGeo?.lat;
  const selectedLng = selectedGeo?.lng;

  const camRef = useRef({
    lng: 15,
    lat: 22,
    zoom: 0.96,
    targetLng: 15,
    targetLat: 22,
    targetZoom: 0.96,
    reticleAngle: 0,
    reticleRadius: 54,
    velLng: 0,
    velLat: 0,
  });

  const dragRef = useRef({
    active: false,
    moved: false,
    lastX: 0,
    lastY: 0,
  });

  const keysRef = useRef<Set<string>>(new Set());
  const hoveredRef = useRef<string | null>(null);
  const scanStartRef = useRef<number>(0);
  const earthImgRef = useRef<HTMLImageElement | null>(null);
  const flagCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const screenPositionsRef = useRef<
    Array<{
      uuid: string;
      x: number;
      y: number;
      anchorX: number;
      anchorY: number;
      online: boolean;
      stars: number;
    }>
  >([]);

  useEffect(() => {
    const img = new Image();
    img.src = `${import.meta.env.BASE_URL}assets/earth-satellite.jpg`;
    img.onload = () => {
      earthImgRef.current = img;
    };
  }, []);

  useEffect(() => {
    for (const geo of geoMap.values()) {
      const code = geo.countryCode || "UN";
      if (!flagCacheRef.current.has(code)) {
        const img = new Image();
        img.src = getFlagAssetUrl(code);
        flagCacheRef.current.set(code, img);
      }
    }
  }, [geoMap]);

  const clusterMeta = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const node of nodes) {
      const geo = geoMap.get(node.uuid);
      if (!geo) continue;
      const arr = groups.get(geo.clusterKey) ?? [];
      arr.push(node.uuid);
      groups.set(geo.clusterKey, arr);
    }
    return groups;
  }, [nodes, geoMap]);

  useEffect(() => {
    if (scanToken > 0) {
      scanStartRef.current = performance.now();
    }
  }, [scanToken]);

  useEffect(() => {
    if (selectedLat === undefined || selectedLng === undefined) return;
    const cam = camRef.current;
    cam.targetLng = selectedLng;
    cam.targetLat = selectedLat;
    // Country-level fallback is deliberately kept at a regional scale.
    const targetZoom = selectedGeo?.source === "country" ? 1.8 : 4.6;
    cam.targetZoom = Math.max(cam.targetZoom, targetZoom);
  }, [selectedUuid, selectedLat, selectedLng, selectedGeo?.source]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const k = e.key.toLowerCase();
      if (["w", "a", "s", "d"].includes(k)) keysRef.current.add(k);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const vectors = getVectorCache();
    let rafId = 0;
    let lastHudSync = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = container.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    const draw = (now: number) => {
      if (document.hidden) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = canvas.width / dpr;
      const H = canvas.height / dpr;
      const cam = camRef.current;

      const panSpeed = 1.65 / Math.max(0.8, cam.zoom);
      if (keysRef.current.has("a")) cam.targetLng -= panSpeed;
      if (keysRef.current.has("d")) cam.targetLng += panSpeed;
      if (keysRef.current.has("w")) cam.targetLat += panSpeed * 0.75;
      if (keysRef.current.has("s")) cam.targetLat -= panSpeed * 0.75;

      cam.targetLng = Math.max(-175, Math.min(175, cam.targetLng));
      cam.targetLat = Math.max(-68, Math.min(76, cam.targetLat));
      cam.targetZoom = Math.max(0.85, Math.min(13.5, cam.targetZoom));

      const prevLng = cam.lng;
      const prevLat = cam.lat;
      cam.lng += (cam.targetLng - cam.lng) * 0.14;
      cam.lat += (cam.targetLat - cam.lat) * 0.14;
      cam.zoom += (cam.targetZoom - cam.zoom) * 0.14;
      cam.velLng = cam.lng - prevLng;
      cam.velLat = cam.lat - prevLat;
      cam.reticleAngle += cam.velLng * 0.02 + 0.0012;

      const baseW = Math.max(W, H * 2);
      const mapW = baseW * cam.zoom;
      const mapH = mapW / 2;

      const project = (lng: number, lat: number): [number, number] => {
        const x = W / 2 + ((lng - cam.lng) / 360) * mapW;
        const y = H / 2 - ((lat - cam.lat) / 180) * mapH;
        return [x, y];
      };

      const worldOriginX = W / 2 - ((cam.lng + 180) / 360) * mapW;
      const worldOriginY = H / 2 - ((90 - cam.lat) / 180) * mapH;

      ctx.save();
      ctx.scale(dpr, dpr);

      // 1. Deep matte charcoal-navy ocean void
      ctx.fillStyle = optics === "thermal" ? "#050608" : "#080b10";
      ctx.fillRect(0, 0, W, H);

      // 2. Desaturated Realistic Dark Satellite Earth Imagery (GTA Military Feed aesthetic)
      const earthImg = earthImgRef.current;
      if (earthImg && earthImg.complete) {
        ctx.save();
        if (optics === "thermal") {
          // Authentic monochrome FLIR military thermal
          ctx.filter = "grayscale(100%) brightness(0.28) contrast(1.4)";
        } else if (optics === "link") {
          ctx.filter = "brightness(0.40) contrast(1.18) saturate(0.32)";
        } else {
          // Clean dark desaturated satellite terrain (realistic, never neon)
          ctx.filter = "brightness(0.55) contrast(1.14) saturate(0.45)";
        }
        ctx.drawImage(earthImg, worldOriginX, worldOriginY, mapW, mapH);
        ctx.restore();

        ctx.fillStyle =
          optics === "thermal"
            ? "rgba(4, 5, 7, 0.42)"
            : "rgba(6, 9, 14, 0.28)";
        ctx.fillRect(0, 0, W, H);
      }

      // 3. Crisp Fine White Vector Country & US State Borders
      ctx.save();
      ctx.beginPath();
      for (const ring of vectors.countryRings) {
        for (let i = 0; i < ring.length; i++) {
          const [lng, lat] = ring[i];
          const [px, py] = project(lng, lat);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
      }
      ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
      ctx.lineWidth = Math.min(1.15, 0.6 + cam.zoom * 0.06);
      ctx.stroke();

      if (cam.zoom >= 1.8) {
        ctx.beginPath();
        for (const line of vectors.usStateLines) {
          for (let i = 0; i < line.length; i++) {
            const [lng, lat] = line[i];
            const [px, py] = project(lng, lat);
            if (i === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        }
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(0.22, (cam.zoom - 1.5) * 0.07)})`;
        ctx.lineWidth = 0.65;
        ctx.stroke();
      }
      ctx.restore();

      // 4. Subtle Military Monochrome Lat/Lng Grid
      const step = cam.zoom >= 5 ? 5 : cam.zoom >= 2.2 ? 15 : 30;
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.055)";
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      for (let lng = -180; lng <= 180; lng += step) {
        const [x] = project(lng, 0);
        if (x < -10 || x > W + 10) continue;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, H);
      }
      for (let lat = -60; lat <= 75; lat += step) {
        const [, y] = project(0, lat);
        if (y < -10 || y > H + 10) continue;
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
      }
      ctx.stroke();
      ctx.restore();

      // One marker per shared location; the member list preserves individual selection.
      const onlineSet = new Set(liveData?.online ?? []);
      const positions: typeof screenPositionsRef.current = [];

      for (const node of nodes) {
        const geo = geoMap.get(node.uuid);
        if (!geo) continue;
        const [anchorX, anchorY] = project(geo.lng, geo.lat);
        const siblings = clusterMeta.get(geo.clusterKey) ?? [node.uuid];
        const representative = selectedUuid && siblings.includes(selectedUuid) ? selectedUuid : siblings[0];
        if (node.uuid !== representative) continue;
        const x = anchorX;
        const y = anchorY;

        const wanted = wantedByNode.get(node.uuid);
        positions.push({
          uuid: node.uuid,
          x,
          y,
          anchorX,
          anchorY,
          online: liveData ? onlineSet.has(node.uuid) : true,
          stars: wanted?.stars ?? 0,
        });
      }
      screenPositionsRef.current = positions;

      // 5. THERMAL Optics: Authentic White-Hot Military FLIR Heat Blooms
      if (optics === "thermal") {
        for (const p of positions) {
          if (!p.online) continue;
          const rec = liveData?.data[p.uuid];
          const cpu = rec?.cpu.usage ?? 20;
          const intensity = Math.max(0.2, Math.min(1, cpu / 95));
          const rad = (22 + intensity * 44) * Math.min(1.5, 0.75 + cam.zoom * 0.13);
          const grad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, rad);
          if (cpu >= 88) {
            grad.addColorStop(0, "rgba(255, 255, 255, 0.95)");
            grad.addColorStop(0.35, "rgba(217, 56, 50, 0.65)");
            grad.addColorStop(1, "rgba(0, 0, 0, 0)");
          } else {
            grad.addColorStop(0, `rgba(255, 255, 255, ${0.42 + intensity * 0.45})`);
            grad.addColorStop(0.5, `rgba(180, 190, 205, ${0.18 + intensity * 0.18})`);
            grad.addColorStop(1, "rgba(0, 0, 0, 0)");
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 6. LINK Optics (Precise node-to-node real trajectories, deduplicated)
      const drawArc = (
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        color: string,
        alpha: number,
        phaseOffset: number,
      ) => {
        const mx = (x1 + x2) / 2;
        const dist = Math.hypot(x2 - x1, y2 - y1);
        if (dist < 18 || dist > W * 0.92) return;
        const arcLift = Math.min(95, Math.max(18, dist * 0.2));
        const my = (y1 + y2) / 2 - arcLift;

        ctx.save();
        const grad = ctx.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, color);
        grad.addColorStop(0.5, "#dceeff");
        grad.addColorStop(1, color);

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.quadraticCurveTo(mx, my, x2, y2);
        ctx.strokeStyle = grad;
        ctx.globalAlpha = alpha;
        ctx.lineWidth = optics === "link" ? 1.4 : 1.05;
        ctx.stroke();

        const u = ((now * 0.00032 + phaseOffset) % 1 + 1) % 1;
        const inv = 1 - u;
        const bx = inv * inv * x1 + 2 * inv * u * mx + u * u * x2;
        const by = inv * inv * y1 + 2 * inv * u * my + u * u * y2;
        ctx.globalAlpha = Math.min(0.95, alpha * 2.1);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(bx, by, optics === "link" ? 2.2 : 1.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      };

      if (optics === "link" || selectedUuid) {
        const statsByNode = new Map<string, PingMetricStat>();
        for (const s of pingStats) {
          const prev = statsByNode.get(s.entity_id);
          if (!prev || (s.loss ?? 0) > (prev.loss ?? 0)) {
            statsByNode.set(s.entity_id, s);
          }
        }

        const onlinePositions = positions.filter((p) => p.online);
        const targetsToLink =
          optics === "link"
            ? onlinePositions
            : onlinePositions.filter((p) => p.uuid === selectedUuid);

        const drawnEdges = new Set<string>();
        const maxNeighbors = optics === "link" ? 2 : 3;

        targetsToLink.forEach((p, idx) => {
          const stat = statsByNode.get(p.uuid);
          const loss = stat?.loss ?? 0;
          const arcColor = loss >= 10 ? "#d93832" : "#5d96cc";

          const neighbors = onlinePositions
            .filter((other) => other.uuid !== p.uuid)
            .map((other) => ({
              other,
              d: Math.hypot(other.x - p.x, other.y - p.y),
            }))
            .filter((item) => item.d >= 18 && item.d <= W * 0.92)
            .sort((a, b) => a.d - b.d)
            .slice(0, maxNeighbors);

          neighbors.forEach(({ other }, nIdx) => {
            const edgeKey = p.uuid < other.uuid ? `${p.uuid}:${other.uuid}` : `${other.uuid}:${p.uuid}`;
            if (drawnEdges.has(edgeKey)) return;
            drawnEdges.add(edgeKey);

            drawArc(
              p.x,
              p.y,
              other.x,
              other.y,
              arcColor,
              optics === "link" ? 0.58 : 0.44,
              idx * 0.19 + nIdx * 0.31,
            );
          });
        });
      }

      // 7. Render Nodes (Clean Flag Markers + Monochrome White/Red Frame)
      let magneticUuid: string | null = null;
      let magneticDist = 52;

      for (const p of positions) {
        const geo = geoMap.get(p.uuid);
        const node = nodes.find((n) => n.uuid === p.uuid);
        if (!geo || !node) continue;

        const isSelected = p.uuid === selectedUuid;
        const isHovered = p.uuid === hoveredRef.current;

        if (mode === "manual") {
          const dCenter = Math.hypot(p.x - W / 2, p.y - H / 2);
          if (dCenter < magneticDist) {
            magneticDist = dCenter;
            magneticUuid = p.uuid;
          }
        }

        // Dashed tether to city center when fanned out
        if (Math.hypot(p.x - p.anchorX, p.y - p.anchorY) > 4) {
          ctx.save();
          ctx.strokeStyle = isSelected ? "rgba(217, 56, 50, 0.8)" : "rgba(255, 255, 255, 0.35)";
          ctx.setLineDash([2, 2]);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.anchorX, p.anchorY);
          ctx.lineTo(p.x, p.y);
          ctx.stroke();
          ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
          ctx.beginPath();
          ctx.arc(p.anchorX, p.anchorY, 2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Subtle pulse ring ONLY on locked target or offline node
        const pulse = (Math.sin(now * 0.005 + p.x * 0.02) + 1) * 0.5;
        if (isSelected || !p.online) {
          ctx.save();
          ctx.strokeStyle = "#d93832";
          ctx.globalAlpha = 0.25 + pulse * 0.45;
          ctx.lineWidth = isSelected ? 1.5 : 1.1;
          ctx.beginPath();
          ctx.arc(p.x, p.y, (isSelected ? 22 : 16) + pulse * 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const badgeW = isSelected || isHovered ? 26 : 21;
        const badgeH = isSelected || isHovered ? 18 : 14;
        const bx = p.x - badgeW / 2;
        const by = p.y - badgeH / 2;

        ctx.save();
        ctx.fillStyle = "rgba(8, 9, 11, 0.94)";
        ctx.fillRect(bx - 1.5, by - 1.5, badgeW + 3, badgeH + 3);

        const flagImg = flagCacheRef.current.get(geo.countryCode);
        if (flagImg && flagImg.complete && flagImg.naturalWidth > 0) {
          ctx.globalAlpha = p.online ? 0.92 : 0.35;
          ctx.drawImage(flagImg, bx, by, badgeW, badgeH);
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = "#1a1d22";
          ctx.fillRect(bx, by, badgeW, badgeH);
        }

        // Disciplined border: White normally, Red when locked or offline
        ctx.strokeStyle =
          isSelected || !p.online
            ? "#d93832"
            : isHovered
              ? "#ffffff"
              : "rgba(255, 255, 255, 0.42)";
        ctx.lineWidth = isSelected || isHovered ? 1.6 : 1;
        ctx.strokeRect(bx - 1, by - 1, badgeW + 2, badgeH + 2);
        const memberCount = clusterMeta.get(geo.clusterKey)?.length ?? 1;
        if (memberCount > 1) {
          ctx.font = 'bold 11px monospace';
          const text = String(memberCount);
          const width = ctx.measureText(text).width + 10;
          ctx.fillStyle = "#f4f5f7";
          ctx.fillRect(bx + badgeW - 1, by - 8, width, 16);
          ctx.fillStyle = "#090a0c";
          ctx.fillText(text, bx + badgeW + 4, by + 4);
        }

        // City / telemetry micro-label
        if (isSelected || isHovered || cam.zoom >= 3.4) {
          const rec = liveData?.data[p.uuid];
          const locationLabel = (geo.source === "country" ? `≈ ${geo.cityLabel}` : geo.cityLabel) +
            (memberCount > 1 ? ` · ${memberCount} ${lang === "zh-CN" ? "台" : "nodes"}` : "");
          const labelText =
            isSelected || isHovered
              ? `${locationLabel} · ${p.online ? `${(rec?.cpu.usage ?? 0).toFixed(0)}%` : "OFFLINE"}`
              : locationLabel;

          ctx.font = '600 10px "JetBrains Mono", monospace';
          const tw = ctx.measureText(labelText).width;
          const lx = p.x - tw / 2 - 5;
          const ly = by + badgeH + (isSelected ? 16 : 5);
          ctx.fillStyle = "rgba(8, 9, 11, 0.88)";
          ctx.fillRect(lx, ly, tw + 10, 15);
          ctx.strokeStyle = isSelected ? "rgba(217, 56, 50, 0.75)" : "rgba(255,255,255,0.2)";
          ctx.lineWidth = 0.8;
          ctx.strokeRect(lx, ly, tw + 10, 15);
          ctx.fillStyle = !p.online ? "#d93832" : "#f4f5f7";
          ctx.fillText(labelText, lx + 5, ly + 11);
        }
        ctx.restore();
      }

      // 8. Authentic GTA Online Orbital Cannon Reticle: Stark White -> Target Red when Locked!
      const lockedPos = selectedUuid
        ? positions.find((p) => p.uuid === selectedUuid) ?? null
        : null;
      const rx = mode === "manual" ? W / 2 : lockedPos ? lockedPos.x : W / 2;
      const ry = mode === "manual" ? H / 2 : lockedPos ? lockedPos.y : H / 2;

      const isLockedState = Boolean(lockedPos);
      const isMagnetic = Boolean(mode === "manual" && magneticUuid);
      const targetRadius = isLockedState ? 28 : isMagnetic ? 36 : 56;
      cam.reticleRadius += (targetRadius - cam.reticleRadius) * 0.18;
      const R = cam.reticleRadius;

      // Authentic GTA Orbital Cannon color discipline: White idle, Matte Red when Target Locked!
      const reticleColor = isLockedState || isMagnetic ? "#d93832" : "rgba(255, 255, 255, 0.88)";

      ctx.save();
      ctx.translate(rx, ry);

      // Outer 360° compass ring
      ctx.save();
      ctx.rotate(cam.reticleAngle);
      ctx.strokeStyle = isLockedState ? "rgba(217, 56, 50, 0.45)" : "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, R + 22, 0, Math.PI * 2);
      ctx.stroke();

      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        const len = i % 9 === 0 ? 7 : i % 3 === 0 ? 4 : 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (R + 22), Math.sin(a) * (R + 22));
        ctx.lineTo(Math.cos(a) * (R + 22 + len), Math.sin(a) * (R + 22 + len));
        ctx.stroke();
      }
      ctx.restore();

      // 4 Quadrant Targeting Brackets
      ctx.strokeStyle = reticleColor;
      ctx.globalAlpha = 0.95;
      ctx.lineWidth = 1.8;
      const claw = 10;
      const offsets: [number, number][] = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ];
      for (const [sx, sy] of offsets) {
        const cx = sx * R * 0.72;
        const cy = sy * R * 0.72;
        ctx.beginPath();
        ctx.moveTo(cx, cy - sy * claw);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx - sx * claw, cy);
        ctx.stroke();
      }

      // Precision Hairline Crosshair
      ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
      ctx.lineWidth = 1;
      const armIn = isLockedState ? 18 : 10;
      const armOut = R + 46;
      ctx.beginPath();
      ctx.moveTo(-armOut, 0);
      ctx.lineTo(-armIn, 0);
      ctx.moveTo(armIn, 0);
      ctx.lineTo(armOut, 0);
      ctx.moveTo(0, -armOut);
      ctx.lineTo(0, -armIn);
      ctx.moveTo(0, armIn);
      ctx.lineTo(0, armOut);
      ctx.stroke();

      // Orbital Deep Scan Charge & Shockwave (Stark White + Tactical Red!)
      const scanElapsed = now - scanStartRef.current;
      if (scanStartRef.current > 0 && scanElapsed >= 0 && scanElapsed < 1450) {
        const chargeEnd = 760;
        if (scanElapsed < chargeEnd) {
          const p = scanElapsed / chargeEnd;
          ctx.globalAlpha = 0.95;
          ctx.strokeStyle = "#d93832";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, R + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
          ctx.stroke();

          ctx.globalAlpha = 0.55 * p;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(0, 0, (1 - p) * 140 + 12, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          const q = (scanElapsed - chargeEnd) / (1450 - chargeEnd);
          const waveR = 16 + q * 240;
          ctx.globalAlpha = (1 - q) * 0.85;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2.5 * (1 - q) + 0.5;
          ctx.beginPath();
          ctx.arc(0, 0, waveR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.globalAlpha = (1 - q) * 0.5;
          ctx.strokeStyle = "#d93832";
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(0, 0, waveR * 0.65, 0, Math.PI * 2);
          ctx.stroke();

          if (q < 0.22) {
            ctx.globalAlpha = (0.22 - q) * 2.5;
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.arc(0, 0, 24, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      ctx.restore();

      // 9. Camera Optics Corner Framing Marks (Authentic GTA Orbital Cannon)
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.lineWidth = 1;
      const m = 18;
      const l = 16;
      // Top-left, Top-right, Bottom-left, Bottom-right optical frame ticks
      ctx.beginPath();
      ctx.moveTo(m, m + l); ctx.lineTo(m, m); ctx.lineTo(m + l, m);
      ctx.moveTo(W - m - l, m); ctx.lineTo(W - m, m); ctx.lineTo(W - m, m + l);
      ctx.moveTo(m, H - m - l); ctx.lineTo(m, H - m); ctx.lineTo(m + l, H - m);
      ctx.moveTo(W - m - l, H - m); ctx.lineTo(W - m, H - m); ctx.lineTo(W - m, H - m - l);
      ctx.stroke();
      ctx.restore();

      // 10. Vignette
      const vig = ctx.createRadialGradient(
        W / 2,
        H / 2,
        Math.min(W, H) * 0.34,
        W / 2,
        H / 2,
        Math.max(W, H) * 0.74,
      );
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(4,5,7,0.68)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, W, H);

      ctx.restore();

      if (now - lastHudSync > 100) {
        lastHudSync = now;
        const altKm = Math.round(18000 / Math.pow(cam.zoom, 1.35));
        setHudCoords({ lat: cam.lat, lng: cam.lng, altKm, zoom: cam.zoom });
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [nodes, liveData, geoMap, wantedByNode, pingStats, selectedUuid, mode, optics, clusterMeta, lang]);

  const screenToLatLng = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    const W = rect.width;
    const H = rect.height;
    const cam = camRef.current;
    const baseW = Math.max(W, H * 2);
    const mapW = baseW * cam.zoom;
    const mapH = mapW / 2;
    const lng = cam.lng + ((x - W / 2) / mapW) * 360;
    const lat = cam.lat - ((y - H / 2) / mapH) * 180;
    return { x, y, lat, lng };
  };

  const findNearestNode = (x: number, y: number, threshold = 24): string | null => {
    let best: string | null = null;
    let bestD = threshold;
    for (const p of screenPositionsRef.current) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = p.uuid;
      }
    }
    return best;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.altKey) {
      const hit = screenToLatLng(e.clientX, e.clientY);
      if (hit) {
        const text = `[${hit.lat.toFixed(4)}, ${hit.lng.toFixed(4)}]`;
        void navigator.clipboard?.writeText(text);
        setCopiedToast(text);
        tacticalSfx.playMenuTick();
        window.setTimeout(() => setCopiedToast(null), 2400);
      }
      return;
    }

    (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      moved: false,
      lastX: e.clientX,
      lastY: e.clientY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (dragRef.current.active) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragRef.current.moved = true;
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;

      const cam = camRef.current;
      const baseW = Math.max(rect.width, rect.height * 2);
      const mapW = baseW * cam.zoom;
      const mapH = mapW / 2;
      cam.targetLng -= (dx / mapW) * 360;
      cam.targetLat += (dy / mapH) * 180;
      return;
    }

    const hit = findNearestNode(x, y, 22);
    if (hit !== hoveredRef.current) {
      hoveredRef.current = hit;
      setHoveredUuid(hit);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current.active) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;

    if (!wasMoved) {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const hit = findNearestNode(x, y, 26);
      if (hit) {
        tacticalSfx.playTargetLock();
        const cluster = geoMap.get(hit)?.clusterKey;
        setExpandedCluster(cluster && (clusterMeta.get(cluster)?.length ?? 0) > 1 ? cluster : null);
        onSelectNode(hit);
      } else if (mode === "manual") {
        const centerHit = findNearestNode(rect.width / 2, rect.height / 2, 46);
        if (centerHit) {
          tacticalSfx.playTargetLock();
          onSelectNode(centerHit);
        }
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.22 : 0.82;
    camRef.current.targetZoom = Math.max(0.85, Math.min(13.5, camRef.current.targetZoom * factor));
  };

  const adjustZoom = (mult: number) => {
    tacticalSfx.playMenuTick();
    camRef.current.targetZoom = Math.max(0.85, Math.min(13.5, camRef.current.targetZoom * mult));
  };

  const resetGlobalView = () => {
    tacticalSfx.playMenuTick();
    camRef.current.targetLng = 15;
    camRef.current.targetLat = 22;
    camRef.current.targetZoom = 0.96;
    onSelectNode(null);
  };

  const selectedNode = selectedUuid ? nodes.find((n) => n.uuid === selectedUuid) : null;

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden bg-[#080b10] select-none ${
        isScanning && !reduceFlashing ? "animate-orbital-shake" : ""
      }`}
    >
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        className={`h-full w-full touch-none ${hoveredUuid ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`}
      />

      {scanlines && <div className="orbital-scanlines pointer-events-none absolute inset-0" />}
      {expandedCluster && (clusterMeta.get(expandedCluster)?.length ?? 0) > 1 && (
        <div className="absolute right-4 top-24 z-20 max-h-[55%] w-64 max-w-[calc(100%-2rem)] overflow-auto border border-white/25 bg-[#101114]/95 p-3 text-xs text-white shadow-2xl">
          <div className="mb-2 flex items-center justify-between"><b>{lang === "zh-CN" ? "同位置节点" : "Nodes at this location"}</b><button aria-label="Close" onClick={() => setExpandedCluster(null)}>×</button></div>
          <p className="mb-2 text-[10px] text-white/50">{lang === "zh-CN" ? "国家级坐标仅表示所属国家，不代表真实机房位置。" : "Country-level coordinates do not identify a datacenter."}</p>
          {clusterMeta.get(expandedCluster)?.map(uuid => <button key={uuid} onClick={() => onSelectNode(uuid)}
            className={`block w-full truncate border-t border-white/10 px-1 py-2 text-left hover:bg-white hover:text-[#090a0c] ${uuid === selectedUuid ? "bg-white font-semibold text-[#090a0c]" : ""}`}>
            {nodes.find(n => n.uuid === uuid)?.name}
          </button>)}
        </div>
      )}

      {/* Top-Left Minimal Monochrome Military Diagnostic Overlay */}
      <div className="pointer-events-none absolute left-3 top-3 z-10 font-mono-num text-[8px] leading-relaxed text-white/80 drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)] sm:left-6 sm:top-6 sm:text-[10px]">
        <div className="font-gta text-xs uppercase tracking-[0.22em] text-white">
          ORBITAL CANNON // {optics.toUpperCase()}
        </div>
        <div className="mt-0.5 flex max-w-[calc(100vw-1.5rem)] flex-wrap gap-x-3 text-white/65">
          <span>LAT {formatCoord(hudCoords.lat, "N", "S")}</span>
          <span>LNG {formatCoord(hudCoords.lng, "E", "W")}</span>
          <span>ALT {hudCoords.altKm.toLocaleString()} KM</span>
          <span>ZOOM {hudCoords.zoom.toFixed(1)}X</span>
        </div>
        <div className="mt-0.5 hidden text-[9px] text-white/40 md:block">{t.pickCoordsHint}</div>
      </div>

      {/* Top-Right Lock Status */}
      <div className="pointer-events-none absolute right-6 top-6 z-10 hidden text-right font-mono-num drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)] lg:block">
        <div
          className={`font-gta text-xs uppercase tracking-[0.22em] ${
            selectedGeo ? "text-[#d93832]" : "text-white/60"
          }`}
        >
          {selectedGeo ? `● ${t.targetLocked}` : t.noTarget}
        </div>
        {selectedNode && (
          <div className="mt-0.5 text-[11px] text-white/90">
            {selectedNode.name} · {selectedGeo?.cityLabel ?? t.locationUnknown}
            {selectedGeo?.source === "country" && ` · ${t.countryOnly}`}
          </div>
        )}
      </div>

      {/* Bottom-Left Zoom Controls */}
      <div className="absolute bottom-16 left-3 z-10 flex flex-col gap-1 sm:left-6 md:bottom-6">
        <button
          type="button"
          onClick={() => adjustZoom(1.45)}
          title="Zoom In"
          className="flex h-7 w-7 items-center justify-center border border-white/20 bg-black/75 text-white/80 transition-colors hover:bg-white hover:text-[#090a0c]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => adjustZoom(0.68)}
          title="Zoom Out"
          className="flex h-7 w-7 items-center justify-center border border-white/20 bg-black/75 text-white/80 transition-colors hover:bg-white hover:text-[#090a0c]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={resetGlobalView}
          title="Global View"
          className="flex h-7 w-7 items-center justify-center border border-white/20 bg-black/75 text-white/80 transition-colors hover:bg-white hover:text-[#090a0c]"
        >
          <Maximize2 className="h-3 w-3" />
        </button>
      </div>

      {/* Bottom-Center Authentic GTA Orbital Cannon Fire/Scan Prompt */}
      {selectedNode && (
        <div className="absolute bottom-16 left-1/2 z-10 flex max-w-[calc(100%-5rem)] -translate-x-1/2 items-center gap-2 md:bottom-6">
          <button
            type="button"
            disabled={isScanning}
            onClick={onTriggerScan}
            className={`flex items-center gap-2.5 border px-5 py-2 font-gta text-xs font-bold uppercase tracking-[0.2em] transition-colors sm:text-sm ${
              isScanning
                ? "border-[#d93832] bg-[#d93832] text-white"
                : "border-[#d93832] bg-[#0b0c0f]/92 text-white hover:bg-[#d93832]"
            }`}
          >
            <span>{isScanning ? t.scanning : t.orbitalScan}</span>
            <kbd className="hidden bg-white px-1.5 py-0.5 font-mono-num text-[10px] font-bold text-[#090a0c] sm:inline">
              SPACE
            </kbd>
          </button>

          <button
            type="button"
            onClick={() => onSelectNode(null)}
            className="flex items-center gap-1.5 border border-white/20 bg-black/82 px-3 py-2 font-gta text-xs uppercase tracking-wider text-white/75 transition-colors hover:bg-white hover:text-[#090a0c]"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t.releaseLock}</span>
          </button>
        </div>
      )}

      {copiedToast && (
        <div className="pointer-events-none absolute bottom-16 left-1/2 z-20 -translate-x-1/2 border border-white/40 bg-black/92 px-3 py-1 font-mono-num text-xs text-white">
          {t.copiedCoords}: {copiedToast}
        </div>
      )}
    </div>
  );
};
