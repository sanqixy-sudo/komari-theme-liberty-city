import React, { useMemo, useState } from "react";
import { Crosshair, ShieldCheck, Terminal } from "lucide-react";
import { useKomari } from "@/contexts/KomariContext";
import { WantedStars } from "@/components/WantedStars";
import { formatClock, getFlagAssetUrl } from "@/lib/format";
import { tacticalSfx } from "@/lib/audioSynth";

interface WantedEventsPageProps {
  onOrbitJump: (uuid: string, label: string) => void;
}

export const WantedEventsPage: React.FC<WantedEventsPageProps> = ({ onOrbitJump }) => {
  const { t, lang, account, themeSettings, wantedReport, events, adminLogs } = useKomari();
  const isZh = lang === "zh-CN";

  const [feedTab, setFeedTab] = useState<"dispatch" | "classified">("dispatch");
  const [categoryFilter, setCategoryFilter] = useState<
    "all" | "offline" | "resource" | "network" | "recovery"
  >("all");

  const filteredEvents = useMemo(() => {
    if (categoryFilter === "all") return events;
    return events.filter((e) => e.category === categoryFilter);
  }, [events, categoryFilter]);

  const inActivePursuit = wantedReport.globalStars >= 4;

  return (
    <div className="km-page-wanted relative min-h-[calc(100vh-5.5rem)] w-full bg-[#08090b]">
      <div className="relative z-10 mx-auto max-w-[1640px] space-y-6 px-4 py-6 md:px-6 md:py-8">
        {/* Authentic GTA V Top Wanted Banner: Pure White Stars + Radar Border Red/Blue Flash */}
        <section className="gta-panel flex flex-col justify-between gap-5 p-5 lg:flex-row lg:items-center">
          <div className="space-y-1.5">
            <div className="font-mono-num text-[10px] uppercase tracking-[0.26em] text-white/45">
              LSPD DISPATCH // LIBERTY CITY
            </div>
            <h1 className="font-gta text-2xl font-bold uppercase tracking-[0.06em] text-white sm:text-3xl">
              {t.wantedTitle}
            </h1>
            <p className="font-mono-num text-xs text-white/65">
              {isZh ? wantedReport.headlineZh : wantedReport.headlineEn}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Authentic GTA V Minimap/Radar Box: Red-Blue border flash while stars remain pure stark white! */}
            <div
              className={`border-2 bg-black/80 px-5 py-3 text-center ${
                inActivePursuit && !themeSettings.reduce_flashing
                  ? "animate-gta-radar-siren"
                  : inActivePursuit
                    ? "border-[#d93832]"
                    : "border-white/15"
              }`}
            >
              <div className="mb-1.5 font-mono-num text-[9px] uppercase tracking-[0.24em] text-white/50">
                {t.wantedLevel} · {wantedReport.globalStars}/5
              </div>
              <WantedStars
                stars={wantedReport.globalStars}
                size="lg"
                flashing={wantedReport.globalStars >= 1 && wantedReport.globalStars <= 2}
                reduceFlashing={themeSettings.reduce_flashing}
              />
            </div>

            <div className="grid grid-cols-3 gap-2 font-mono-num">
              <MetricBox
                label={isZh ? "通缉" : "WARRANTS"}
                value={wantedReport.wantedNodeCount}
              />
              <MetricBox
                label={isZh ? "失联" : "OFFLINE"}
                value={wantedReport.offlineCount}
                critical={wantedReport.offlineCount > 0}
              />
              <MetricBox label={isZh ? "电台" : "EVENTS"} value={events.length} />
            </div>
          </div>
        </section>

        {/* Main 2-Column Layout */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Active Warrants */}
          <section className="space-y-3 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-white/12 pb-2">
              <h2 className="font-gta text-lg font-bold uppercase tracking-[0.1em] text-white">
                {t.activeWarrants}
              </h2>
              <span className="font-mono-num text-xs text-white/45">
                {wantedReport.warrants.length}
              </span>
            </div>

            {wantedReport.warrants.length === 0 ? (
              <div className="gta-panel flex flex-col items-center justify-center gap-2 p-10 text-center">
                <ShieldCheck className="h-9 w-9 text-white/60" />
                <div className="font-gta text-lg font-bold uppercase tracking-wider text-white">
                  {t.allClearTitle}
                </div>
                <p className="max-w-sm text-xs text-white/50">{t.allClearDesc}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {wantedReport.warrants.map((w) => (
                  <div
                    key={w.uuid}
                    className={`gta-panel p-4 ${
                      !w.online ? "border-l-2 border-l-[#d93832]" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <img
                            src={getFlagAssetUrl(w.countryCode)}
                            alt={w.countryCode}
                            className="h-3.5 w-5 shrink-0 border border-white/15 object-cover"
                          />
                          <span className="truncate font-gta text-base font-bold uppercase tracking-wider text-white">
                            {w.nodeName}
                          </span>
                        </div>
                        <div className="mt-0.5 font-mono-num text-[10px] text-white/45">
                          {w.cityLabel} · {w.countryCode}
                        </div>
                      </div>

                      <div className="flex flex-col items-end gap-1.5">
                        <WantedStars
                          stars={w.stars}
                          size="sm"
                          flashing={w.stars <= 2}
                          reduceFlashing={themeSettings.reduce_flashing}
                        />
                        {w.tag === "WASTED" ? (
                          <span className="bg-[#d93832] px-1.5 py-[1px] font-gta text-[10px] font-bold tracking-widest text-white">
                            WASTED
                          </span>
                        ) : (
                          <span className="border border-white/20 px-1.5 py-[1px] font-mono-num text-[9px] uppercase tracking-widest text-white/70">
                            {w.tag}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 space-y-1 border-t border-white/10 pt-2.5">
                      {w.charges.map((ch) => (
                        <div
                          key={ch.code}
                          className="flex items-center justify-between gap-2 bg-black/50 px-2.5 py-1.5 font-mono-num text-[11px]"
                        >
                          <span className="text-white/85">
                            {isZh ? ch.labelZh : ch.labelEn}
                          </span>
                          <span className="text-white/55">{ch.detail}</span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          tacticalSfx.playTargetLock();
                          onOrbitJump(w.uuid, `${w.nodeName} · ${w.cityLabel}`);
                        }}
                        className="inline-flex items-center gap-1.5 border border-white/25 bg-black/60 px-3 py-1.5 font-gta text-xs font-semibold uppercase tracking-[0.14em] text-white transition-colors hover:bg-white hover:text-[#090a0c]"
                      >
                        <Crosshair className="h-3.5 w-3.5" />
                        <span>{t.trackOrbital}</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Right: Dispatch Timeline */}
          <section className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/12 pb-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setFeedTab("dispatch")}
                  className={`font-gta text-lg font-bold uppercase tracking-[0.1em] transition-colors ${
                    feedTab === "dispatch" ? "text-white" : "text-white/35 hover:text-white/75"
                  }`}
                >
                  {t.dispatchFeed}
                </button>

                {account.logged_in && (
                  <button
                    type="button"
                    onClick={() => setFeedTab("classified")}
                    className={`inline-flex items-center gap-1.5 border-l border-white/15 pl-3 font-gta text-sm font-semibold uppercase tracking-wider transition-colors ${
                      feedTab === "classified"
                        ? "text-white"
                        : "text-white/35 hover:text-white/75"
                    }`}
                  >
                    <Terminal className="h-3.5 w-3.5" />
                    <span>
                      {t.classifiedLogs} ({adminLogs.length})
                    </span>
                  </button>
                )}
              </div>

              {feedTab === "dispatch" && (
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ["all", t.filterAll],
                      ["offline", t.filterOffline],
                      ["resource", t.filterResource],
                      ["network", t.filterNetwork],
                      ["recovery", t.filterRecovery],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        tacticalSfx.playMenuTick();
                        setCategoryFilter(id);
                      }}
                      className={`border px-2 py-0.5 font-mono-num text-[10px] uppercase tracking-wider transition-colors ${
                        categoryFilter === id
                          ? "border-white bg-white font-bold text-[#090a0c]"
                          : "border-white/15 bg-transparent text-white/55 hover:text-white"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {feedTab === "dispatch" ? (
              filteredEvents.length === 0 ? (
                <div className="gta-panel p-10 text-center font-mono-num text-xs uppercase tracking-widest text-white/35">
                  NO DISPATCH RECORDS
                </div>
              ) : (
                <div className="gta-panel divide-y divide-white/[0.07]">
                  {filteredEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex flex-col justify-between gap-2.5 p-3.5 transition-colors hover:bg-white/[0.03] sm:flex-row sm:items-center"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 shrink-0 font-mono-num text-[11px] text-white/40">
                          {formatClock(ev.timestamp)}
                        </span>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <img
                              src={getFlagAssetUrl(ev.countryCode)}
                              alt={ev.countryCode}
                              className="h-3 w-4.5 shrink-0 border border-white/15 object-cover"
                            />
                            <span className="font-gta text-sm font-bold uppercase tracking-wider text-white">
                              {isZh ? ev.titleZh : ev.titleEn}
                            </span>

                            {ev.badge && (
                              <span
                                className={`px-1.5 py-[1px] font-gta text-[10px] font-bold tracking-widest ${
                                  ev.badge === "MISSION PASSED"
                                    ? "bg-[#c9b382] text-[#090a0c]"
                                    : ev.badge === "WASTED" || ev.badge === "LOCKDOWN"
                                      ? "bg-[#d93832] text-white"
                                      : "bg-white/15 text-white"
                                }`}
                              >
                                {ev.badge}
                              </span>
                            )}
                          </div>

                          <div className="mt-0.5 font-mono-num text-[11px] text-white/50">
                            {ev.detail}
                            {ev.prevStars !== undefined && (
                              <span className="ml-2 text-white/35">
                                [★{ev.prevStars} → ★{ev.nextStars}]
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-3">
                        <WantedStars
                          stars={ev.nextStars}
                          size="sm"
                          showEmpty={true}
                          reduceFlashing={themeSettings.reduce_flashing}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            tacticalSfx.playTargetLock();
                            onOrbitJump(ev.uuid, ev.nodeName);
                          }}
                          className="border border-white/15 px-2 py-1 font-mono-num text-[10px] text-white/75 transition-colors hover:bg-white hover:text-[#090a0c]"
                        >
                          LOCK
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="gta-panel divide-y divide-white/[0.07]">
                {adminLogs.length === 0 ? (
                  <div className="p-8 text-center font-mono-num text-xs text-white/35">
                    NO AUDIT LOGS
                  </div>
                ) : (
                  adminLogs.map((log, i) => (
                    <div key={log.id ?? i} className="p-3 font-mono-num text-xs">
                      <div className="flex items-center justify-between text-[10px] text-white/40">
                        <span className="uppercase text-white/75">
                          [{log.msg_type || "AUDIT"}]
                        </span>
                        <span>{log.time || "--"}</span>
                      </div>
                      <div className="mt-1 text-white/85">{log.message || "--"}</div>
                      {log.ip && <div className="mt-0.5 text-[10px] text-white/40">IP: {log.ip}</div>}
                    </div>
                  ))
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

const MetricBox: React.FC<{ label: string; value: number; critical?: boolean }> = ({
  label,
  value,
  critical,
}) => (
  <div className="border border-white/12 bg-black/60 px-3.5 py-2.5 text-center">
    <div className="text-[9px] uppercase tracking-[0.18em] text-white/45">{label}</div>
    <div className={`mt-0.5 text-lg font-bold ${critical ? "text-[#d93832]" : "text-white"}`}>
      {value}
    </div>
  </div>
);
