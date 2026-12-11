import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Search } from "lucide-react";
import { useKomari } from "@/contexts/KomariContext";
import {
  OrbitalMapViewport,
  type OpticsMode,
  type OrbitalMode,
} from "@/components/orbital/OrbitalMapViewport";
import { OrbitalTelemetryDrawer } from "@/components/orbital/OrbitalTelemetryDrawer";
import { getFlagAssetUrl } from "@/lib/format";
import { tacticalSfx } from "@/lib/audioSynth";

export const OrbitalCannonPage: React.FC = () => {
  const { uuid: routeUuid } = useParams<{ uuid?: string }>();
  const navigate = useNavigate();
  const {
    t,
    lang,
    nodes,
    liveData,
    geoMap,
    pingStats,
    wantedReport,
    themeSettings,
    refreshLiveNow,
  } = useKomari();

  const [mode, setMode] = useState<OrbitalMode>("auto");
  const [optics, setOptics] = useState<OpticsMode>(themeSettings.orbital_default_optics);
  const [selectedUuid, setSelectedUuid] = useState<string | null>(routeUuid ?? null);
  const [listOpen, setListOpen] = useState<boolean>(true);
  const [search, setSearch] = useState("");
  const [scanToken, setScanToken] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  const [telemetryOpen, setTelemetryOpen] = useState(true);

  useEffect(() => {
    if (routeUuid) setSelectedUuid(routeUuid);
  }, [routeUuid]);

  useEffect(() => {
    if (selectedUuid) setTelemetryOpen(true);
  }, [selectedUuid]);

  const handleSelectNode = useCallback(
    (uuid: string | null) => {
      setSelectedUuid(uuid);
      if (uuid) {
        navigate(`/orbital/${uuid}`, { replace: true });
      } else {
        navigate("/orbital", { replace: true });
      }
    },
    [navigate],
  );

  const onlineSet = useMemo(() => new Set(liveData?.online ?? []), [liveData]);

  const filteredNodes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...nodes]
      .filter((n) => {
        if (!q) return true;
        const geo = geoMap.get(n.uuid);
        return (
          n.name.toLowerCase().includes(q) ||
          n.group.toLowerCase().includes(q) ||
          (geo?.cityLabel.toLowerCase().includes(q) ?? false) ||
          (geo?.countryCode.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => {
        const aOn = onlineSet.has(a.uuid) ? 1 : 0;
        const bOn = onlineSet.has(b.uuid) ? 1 : 0;
        if (aOn !== bOn) return bOn - aOn;
        return (b.weight ?? 0) - (a.weight ?? 0);
      });
  }, [nodes, search, geoMap, onlineSet]);

  const triggerOrbitalScan = useCallback(() => {
    if (!selectedUuid || isScanning) return;
    tacticalSfx.playOrbitalScan();
    setIsScanning(true);
    setScanToken((prev) => prev + 1);
    void refreshLiveNow();
    window.setTimeout(() => setIsScanning(false), 1150);
  }, [selectedUuid, isScanning, refreshLiveNow]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.key === "1") {
        tacticalSfx.playMenuTick();
        setMode("surveillance");
      } else if (e.key === "2") {
        tacticalSfx.playMenuTick();
        setMode("manual");
      } else if (e.key === "3") {
        tacticalSfx.playMenuTick();
        setMode("auto");
        setListOpen(true);
      } else if (e.key === "Tab") {
        e.preventDefault();
        tacticalSfx.playMenuTick();
        setOptics((prev) =>
          prev === "satellite" ? "thermal" : prev === "thermal" ? "link" : "satellite",
        );
      } else if (e.key === " " && selectedUuid) {
        e.preventDefault();
        triggerOrbitalScan();
      } else if (e.key === "Escape") {
        tacticalSfx.playMenuTick();
        handleSelectNode(null);
      } else if ((e.key === "ArrowDown" || e.key === "ArrowUp") && filteredNodes.length > 0) {
        e.preventDefault();
        const currIdx = filteredNodes.findIndex((n) => n.uuid === selectedUuid);
        const delta = e.key === "ArrowDown" ? 1 : -1;
        const nextIdx =
          currIdx === -1 ? 0 : (currIdx + delta + filteredNodes.length) % filteredNodes.length;
        tacticalSfx.playTargetLock();
        handleSelectNode(filteredNodes[nextIdx].uuid);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [filteredNodes, selectedUuid, triggerOrbitalScan, handleSelectNode]);

  const selectedNode = useMemo(
    () => (selectedUuid ? nodes.find((n) => n.uuid === selectedUuid) ?? null : null),
    [nodes, selectedUuid],
  );

  return (
    <div className="km-page-instance relative flex h-[calc(100dvh-5.5rem)] min-h-[520px] w-full flex-col overflow-hidden bg-[#080b10] md:min-h-[560px]">
      {/* Monochrome GTA Orbital Control Bar */}
      <div className="z-20 flex shrink-0 flex-col gap-1.5 border-b border-white/12 bg-[#0a0b0e] px-3 py-1.5 md:flex-row md:flex-nowrap md:items-center md:justify-between md:gap-3 md:px-4">
        <div className="grid shrink-0 grid-cols-3 items-center gap-1 md:flex">
          {(
            [
              ["surveillance", t.modeSurveillance],
              ["manual", t.modeManual],
              ["auto", t.modeAuto],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                tacticalSfx.playMenuTick();
                setMode(id);
                if (id === "auto") setListOpen(true);
              }}
              className={`whitespace-nowrap border px-2.5 py-1 font-gta text-[11px] uppercase tracking-[0.08em] transition-colors sm:px-3 sm:text-xs sm:tracking-[0.12em] ${
                mode === id
                  ? "border-white bg-white font-bold text-[#090a0c]"
                  : "border-white/12 bg-transparent text-white/60 hover:border-white/35 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="grid shrink-0 grid-cols-3 items-center gap-1 md:flex">
          {(
            [
              ["satellite", t.opticsSatellite],
              ["thermal", t.opticsThermal],
              ["link", t.opticsLink],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                tacticalSfx.playMenuTick();
                setOptics(id);
              }}
              className={`whitespace-nowrap border px-2.5 py-1 font-gta text-[11px] uppercase tracking-[0.08em] transition-colors sm:px-3 sm:text-xs sm:tracking-[0.12em] ${
                optics === id
                  ? "border-white bg-white font-bold text-[#090a0c]"
                  : "border-white/12 bg-transparent text-white/55 hover:border-white/35 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Split Stage */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Left: Authentic GTA Online Interaction Menu Target List */}
        <div
          className={`km-instance-server-list absolute bottom-0 left-0 top-0 z-20 flex transition-transform duration-200 md:static ${
            listOpen ? "translate-x-0" : "-translate-x-full md:hidden"
          }`}
        >
          <div className="gta-panel flex h-full w-64 flex-col border-r border-white/15 sm:w-72">
            {/* Classic GTA Interaction Menu Muted Steel-Blue Header Banner */}
            <div className="flex items-center justify-between bg-[#1e3550] px-3 py-2.5">
              <span className="font-gta text-sm font-bold uppercase tracking-[0.14em] text-white">
                {t.targetsTitle}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-[11px] text-white/75">
                  {filteredNodes.length}
                </span>
                <button
                  type="button"
                  onClick={() => setListOpen(false)}
                  className="flex h-5 w-5 items-center justify-center text-white/75 hover:text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="border-b border-white/10 bg-black/75 p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-white/35" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t.searchNode}
                  className="km-ui-input w-full border border-white/15 bg-black/80 py-1.5 pl-8 pr-2 font-mono-num text-xs text-white outline-none focus:border-white/50"
                />
              </div>
            </div>

            <div className="flex-1 divide-y divide-white/[0.06] overflow-y-auto bg-black/70">
              {filteredNodes.map((node) => {
                const geo = geoMap.get(node.uuid);
                const isOnline = liveData ? onlineSet.has(node.uuid) : true;
                const rec = liveData?.data[node.uuid];
                const isActive = node.uuid === selectedUuid;

                return (
                  <button
                    key={node.uuid}
                    type="button"
                    onClick={() => {
                      tacticalSfx.playTargetLock();
                      handleSelectNode(node.uuid);
                      if (window.innerWidth < 768) setListOpen(false);
                    }}
                    className={`km-instance-server-item gta-menu-row flex w-full items-center justify-between gap-2 px-3 py-2 text-left ${
                      isActive ? "gta-menu-row-active" : ""
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <img
                          src={getFlagAssetUrl(geo?.countryCode ?? "UN")}
                          alt={geo?.countryCode ?? "UN"}
                          className="h-3 w-4.5 shrink-0 border border-black/30 object-cover"
                        />
                        <span className="truncate font-gta text-xs font-semibold uppercase tracking-wider">
                          {node.name}
                        </span>
                      </div>
                      <div className="gta-invert-muted mt-0.5 flex items-center gap-2 font-mono-num text-[10px] text-white/45">
                        <span>
                          {geo?.cityLabel ?? t.locationUnknown}
                          {geo?.source === "country" && ` · ${t.countryOnly}`}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0 text-right font-mono-num text-[11px]">
                      {isOnline ? (
                        <span className={isActive ? "font-bold text-[#090a0c]" : "text-white/75"}>
                          {(rec?.cpu.usage ?? 0).toFixed(0)}%
                        </span>
                      ) : (
                        <span className="font-bold text-[#d93832]">OFF</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {!listOpen && (
          <button
            type="button"
            onClick={() => setListOpen(true)}
            className="absolute left-6 top-24 z-20 flex items-center gap-1 border border-white/25 bg-black/82 px-2.5 py-1.5 font-gta text-xs uppercase tracking-wider text-white hover:bg-white hover:text-[#090a0c]"
          >
            <ChevronRight className="h-3.5 w-3.5" />
            <span>{t.targetsTitle}</span>
          </button>
        )}

        {/* Center: Monochrome Satellite Viewport */}
        <div className="relative min-w-0 flex-1">
          <OrbitalMapViewport
            nodes={nodes}
            liveData={liveData}
            geoMap={geoMap}
            wantedByNode={wantedReport.byNode}
            pingStats={pingStats}
            selectedUuid={selectedUuid}
            onSelectNode={handleSelectNode}
            mode={mode}
            optics={optics}
            scanlines={themeSettings.orbital_scanlines}
            reduceFlashing={themeSettings.reduce_flashing}
            scanToken={scanToken}
            isScanning={isScanning}
            onTriggerScan={triggerOrbitalScan}
            lang={lang}
          />
        </div>

        {/* Right: Telemetry Drawer */}
        {selectedNode && (
          <div className={`absolute inset-x-0 bottom-0 z-30 flex flex-col border-t border-white/20 bg-[#0a0b0e] shadow-[0_-12px_36px_rgba(0,0,0,0.35)] md:static md:h-full md:w-[390px] md:border-l md:border-t-0 md:shadow-none xl:w-[410px] ${telemetryOpen ? "h-[72%]" : "h-11"}`}>
            <button
              type="button"
              className="km-telemetry-toggle flex h-11 shrink-0 items-center justify-between px-4 font-gta text-xs uppercase tracking-wider text-white md:hidden"
              aria-expanded={telemetryOpen}
              onClick={() => setTelemetryOpen(open => !open)}
            >
              <span className="truncate">{selectedNode.name} · {lang === "zh-CN" ? "遥测面板" : "Telemetry"}</span>
              {telemetryOpen ? <ChevronDown className="h-4 w-4 shrink-0" /> : <ChevronUp className="h-4 w-4 shrink-0" />}
            </button>
            <div className={`${telemetryOpen ? "flex" : "hidden"} min-h-0 flex-1 md:flex`}>
              <OrbitalTelemetryDrawer
                node={selectedNode}
                record={liveData?.data[selectedNode.uuid]}
                online={liveData ? onlineSet.has(selectedNode.uuid) : true}
                geo={geoMap.get(selectedNode.uuid)}
                wanted={wantedReport.byNode.get(selectedNode.uuid)}
                pingStats={pingStats}
                scanToken={scanToken}
                onClose={() => handleSelectNode(null)}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
