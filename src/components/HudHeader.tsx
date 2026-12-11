import React, { useMemo } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Globe, Volume2, VolumeX, Wrench } from "lucide-react";
import { useKomari } from "@/contexts/KomariContext";
import { formatSpeed, getBrandMonogram } from "@/lib/format";
import { WantedStars } from "./WantedStars";
import { tacticalSfx } from "@/lib/audioSynth";

interface HudHeaderProps {
  surfaceMode?: "dark" | "light";
}

export const HudHeader: React.FC<HudHeaderProps> = ({ surfaceMode = "dark" }) => {
  const light = surfaceMode === "light";
  const {
    t,
    lang,
    setLang,
    soundEnabled,
    toggleSound,
    isMockMode,
    uplinkOk,
    publicInfo,
    themeSettings,
    account,
    nodes,
    liveData,
    wantedReport,
  } = useKomari();

  const location = useLocation();
  const navigate = useNavigate();

  const activeTab = useMemo(() => {
    if (location.pathname.startsWith("/orbital") || location.pathname.startsWith("/instance")) {
      return "orbital";
    }
    if (location.pathname.startsWith("/wanted")) {
      return "wanted";
    }
    return "overview";
  }, [location.pathname]);

  const totalThroughput = useMemo(() => {
    if (!liveData) return 0;
    const onlineSet = new Set(liveData.online);
    let sum = 0;
    for (const node of nodes) {
      if (!onlineSet.has(node.uuid)) continue;
      const rec = liveData.data[node.uuid];
      if (rec) sum += (rec.network.up || 0) + (rec.network.down || 0);
    }
    return sum;
  }, [liveData, nodes]);

  const onlineCount = liveData?.online.length ?? 0;
  const brandTitle =
    themeSettings.org_name.trim() || publicInfo.sitename?.trim() || t.themeName;

  const go = (path: string) => {
    tacticalSfx.playMenuTick();
    navigate(path);
  };

  const tabs = [
    { id: "overview", path: "/", label: lang === "zh-CN" ? "资产总览" : "Overview" },
    { id: "orbital", path: "/orbital", label: t.navOrbital },
    {
      id: "wanted",
      path: "/wanted",
      label: lang === "zh-CN" ? "事件记录" : "Events",
    },
  ] as const;

  return (
    <header
      className={`km-navbar sticky top-0 z-40 w-full border-b backdrop-blur-xl transition-colors duration-150 ${
        light
          ? "border-slate-200/90 bg-white/90 text-slate-900"
          : "border-white/12 bg-[#06070a]/92 text-white"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-[1560px] items-center justify-between gap-2 px-3 sm:grid sm:grid-cols-[1fr_auto_1fr] sm:gap-4 sm:px-7">
        {/* Left: Authentic GTA V Executive Brand Block */}
        <div className="flex min-w-0 items-center justify-start">
          <button
            type="button"
            onClick={() => go("/")}
            className="group flex min-w-0 items-center gap-0 text-left focus:outline-none sm:gap-3"
          >
            <div
              className={`hidden h-7 min-w-7 shrink-0 items-center justify-center px-2 font-gta text-[12px] font-bold uppercase tracking-[0.12em] transition-transform duration-100 group-hover:scale-[1.03] min-[360px]:flex ${
                light
                  ? "bg-slate-900 text-white"
                  : "bg-[#f4f5f7] text-[#06070a]"
              }`}
            >
              {getBrandMonogram(brandTitle)}
            </div>
            <div className="hidden min-w-0 sm:block">
              <div
                className={`truncate font-gta text-[16px] font-bold uppercase leading-none tracking-[0.08em] ${
                  light ? "text-slate-900" : "text-white"
                }`}
              >
                {brandTitle}
              </div>
              <div
                className={`mt-1 flex items-center gap-1.5 font-mono-num text-[9px] uppercase tracking-[0.18em] ${
                  light ? "text-slate-500" : "text-[#c8a96e]"
                }`}
              >
                <span
                  className={`inline-block h-1.5 w-1.5 shrink-0 ${
                    !uplinkOk
                      ? "bg-[#d93832]"
                      : light
                        ? "bg-[#2563eb]"
                        : "bg-[#5d96cc]"
                  }`}
                />
                <span className="truncate">{isMockMode ? t.simMode : t.liveUplink}</span>
              </div>
            </div>
          </button>
        </div>

        {/* Center: Pixel-Centered GTA V Pause Menu Tabs */}
        <nav
          className="flex h-full min-w-0 flex-1 items-stretch justify-center sm:flex-none"
          aria-label="Main navigation"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => go(tab.path)}
                className={`relative flex items-center justify-center whitespace-nowrap px-2.5 font-gta text-[12px] font-bold uppercase tracking-[0.06em] transition-colors duration-75 sm:min-w-[116px] sm:px-5 sm:text-[13.5px] sm:tracking-[0.14em] ${
                  active
                    ? light
                      ? "bg-slate-900 text-white"
                      : "bg-[#f4f5f7] text-[#07080b]"
                    : light
                      ? "text-slate-500 hover:bg-slate-100/80 hover:text-slate-950"
                      : "text-white/60 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                {active && (
                  <span
                    className={`absolute inset-x-0 top-0 h-[3px] ${
                      light ? "bg-[#2563eb]" : "bg-[#5d96cc]"
                    }`}
                  />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Clean Telemetry Readout + Joined Tactical Controls */}
        <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-3.5">
          <div className="hidden text-right lg:block">
            <div className={`font-mono-num text-[12.5px] font-bold leading-tight ${light ? "text-[#2563eb]" : "text-[#9ec5ea]"}`}>
              {formatSpeed(totalThroughput)}
            </div>
            <div className={`font-mono-num text-[9.5px] uppercase tracking-wider leading-tight ${light ? "text-slate-500" : "text-white/45"}`}>
              {onlineCount} / {nodes.length} {t.online}
            </div>
          </div>

          {activeTab === "wanted" && (
            <button
              type="button"
              onClick={() => go("/wanted")}
              title={lang === "zh-CN" ? wantedReport.headlineZh : wantedReport.headlineEn}
              className="hidden items-center px-1 py-1 opacity-90 transition-opacity hover:opacity-100 md:flex"
            >
              <WantedStars
                stars={wantedReport.globalStars}
                size="sm"
                flashing={wantedReport.globalStars >= 1 && wantedReport.globalStars <= 2}
                reduceFlashing={themeSettings.reduce_flashing}
              />
            </button>
          )}

          <div
            className={`flex items-center divide-x border ${
              light
                ? "divide-slate-200 border-slate-300 bg-white"
                : "divide-white/15 border-white/18 bg-white/[0.02]"
            }`}
          >
            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? t.soundOn : t.soundOff}
              className={`hidden h-7 w-7 items-center justify-center transition-colors duration-75 min-[360px]:flex ${
                soundEnabled
                  ? light
                    ? "bg-slate-900 text-white"
                    : "bg-[#f4f5f7] text-[#07080b]"
                  : light
                    ? "text-slate-600 hover:bg-slate-900 hover:text-white"
                    : "text-white/65 hover:bg-[#f4f5f7] hover:text-[#07080b]"
              }`}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === "zh-CN" ? "en" : "zh-CN")}
              className={`flex h-7 items-center gap-1 px-2 font-mono-num text-[11px] font-semibold transition-colors duration-75 ${
                light
                  ? "text-slate-700 hover:bg-slate-900 hover:text-white"
                  : "text-white/80 hover:bg-[#f4f5f7] hover:text-[#07080b]"
              }`}
            >
              <Globe className="h-3 w-3 opacity-75" />
              <span>{lang === "zh-CN" ? "中" : "EN"}</span>
            </button>

            {account.logged_in && (
              <a
                href="/admin"
                className={`hidden h-7 items-center gap-1 px-2.5 font-gta text-[11px] font-semibold uppercase tracking-wider transition-colors duration-75 sm:inline-flex ${
                  light
                    ? "text-slate-700 hover:bg-slate-900 hover:text-white"
                    : "text-white/85 hover:bg-[#f4f5f7] hover:text-[#07080b]"
                }`}
              >
                <Wrench className="h-3 w-3" />
                <span>{t.adminPanel}</span>
              </a>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
