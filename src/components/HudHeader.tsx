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
      className={`km-navbar sticky top-0 z-40 w-full border-b backdrop-blur-md transition-colors duration-150 ${
        light
          ? "border-slate-200/90 bg-white/90 text-slate-900"
          : "border-white/15 bg-[#06070a]/92 text-white"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-[1560px] items-center justify-between gap-2 px-4 md:gap-4 md:px-7">
        {/* Left: Authentic GTA V Pause Menu Brand Block */}
        <button
          type="button"
          onClick={() => go("/")}
          className="group flex shrink-0 items-center gap-0 text-left focus:outline-none sm:gap-3"
        >
          <div
            className={`hidden h-7 min-w-7 items-center justify-center px-2 font-gta text-[12px] font-bold uppercase tracking-[0.12em] min-[360px]:flex ${
              light
                ? "bg-slate-900 text-white"
                : "bg-[#f4f5f7] text-[#06070a]"
            }`}
          >
            {getBrandMonogram(brandTitle)}
          </div>
          <div className="hidden sm:block">
            <div
              className={`font-gta text-[17px] font-bold uppercase leading-none tracking-[0.09em] ${
                light ? "text-slate-900" : "text-white"
              }`}
            >
              {brandTitle}
            </div>
            <div
              className={`mt-1 flex items-center gap-1.5 font-mono-num text-[9.5px] uppercase tracking-[0.2em] ${
                light ? "text-slate-500" : "text-[#c8a96e]"
              }`}
            >
              <span
                className={`inline-block h-1.5 w-1.5 ${
                  !uplinkOk
                    ? "bg-[#d93832]"
                    : light
                      ? "bg-[#2563eb]"
                      : "bg-[#5d96cc]"
                }`}
              />
              <span>{isMockMode ? t.simMode : t.liveUplink}</span>
            </div>
          </div>
        </button>

        {/* Center: Authentic GTA V Pause Menu Tabs (0px sharp, pure white invert + steel-blue top bar) */}
        <nav className="flex h-full min-w-0 flex-1 items-stretch justify-center gap-0.5 sm:flex-none sm:gap-1" aria-label="Main navigation">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => go(tab.path)}
                className={`relative flex items-center whitespace-nowrap px-2.5 font-gta text-[12px] font-bold uppercase tracking-[0.08em] transition-colors duration-75 sm:px-6 sm:text-[14px] sm:tracking-[0.14em] ${
                  active
                    ? light
                      ? "bg-slate-900 text-white"
                      : "bg-[#f4f5f7] text-[#07080b]"
                    : light
                      ? "text-slate-600 hover:bg-slate-100 hover:text-slate-950"
                      : "bg-white/[0.03] text-white/70 hover:bg-white/15 hover:text-white"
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

        {/* Right: Tactical Telemetry & Sharp Controls */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <div className="hidden text-right lg:block">
            <div className={`font-mono-num text-[13px] font-bold leading-tight ${light ? "text-[#2563eb]" : "text-[#9ec5ea]"}`}>
              {formatSpeed(totalThroughput)}
            </div>
            <div className={`font-mono-num text-[10px] uppercase tracking-wider leading-tight ${light ? "text-slate-500" : "text-white/45"}`}>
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
            className={`flex items-center gap-1 border-l pl-2 sm:pl-3 ${
              light ? "border-slate-200" : "border-white/15"
            }`}
          >
            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? t.soundOn : t.soundOff}
              className={`hidden h-7 w-7 items-center justify-center border transition-colors duration-75 min-[360px]:flex ${
                soundEnabled
                  ? light
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-white bg-white text-[#07080b]"
                  : light
                    ? "border-slate-300 text-slate-600 hover:bg-slate-900 hover:text-white"
                    : "border-white/20 text-white/65 hover:border-white hover:bg-white hover:text-[#07080b]"
              }`}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === "zh-CN" ? "en" : "zh-CN")}
              className={`flex h-7 items-center gap-1.5 border px-2 font-mono-num text-[11px] font-semibold transition-colors duration-75 ${
                light
                  ? "border-slate-300 text-slate-700 hover:bg-slate-900 hover:text-white"
                  : "border-white/20 text-white/80 hover:border-white hover:bg-white hover:text-[#07080b]"
              }`}
            >
              <Globe className="h-3 w-3" />
              <span>{lang === "zh-CN" ? "中" : "EN"}</span>
            </button>

            {account.logged_in && (
              <a
                href="/admin"
                className={`hidden h-7 items-center gap-1 border px-2 font-gta text-[11px] font-semibold uppercase tracking-wider transition-colors duration-75 sm:inline-flex ${
                  light
                    ? "border-slate-300 text-slate-700 hover:bg-slate-900 hover:text-white"
                    : "border-white/25 text-white/85 hover:border-white hover:bg-white hover:text-[#07080b]"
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
