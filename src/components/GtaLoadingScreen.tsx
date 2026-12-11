import React, { useEffect, useMemo, useState } from "react";
import { useKomari } from "@/contexts/KomariContext";
import { getBrandMonogram } from "@/lib/format";

interface GtaLoadingScreenProps {
  /** Whether the app is still fetching initial backend data */
  isBooting: boolean;
  /** Called once the splash transition completes */
  onComplete: () => void;
}

const BRIEFINGS_ZH = [
  {
    kicker: "SECUROSERV // 资产简报",
    title: "自由城 CEO 终端已上线",
    body: "实时掌控全球节点负载、上下行吞吐与线路延迟波动，按 1 / 2 / 3 快速切换天基炮瞄准模式。",
  },
  {
    kicker: "ORBITAL CANNON // 轨道侦察",
    title: "高空卫星精准坐标锁定",
    body: "公网 IP 城市定位已默认开启并持久化缓存。在天基炮地图按住 Alt 点击任意位置即可提取经纬度。",
  },
  {
    kicker: "LSPD DISPATCH // 事件追踪",
    title: "全网异常与通缉星级联动",
    body: "离线、高负载或临期节点将自动触发事件记录与星级预警，支持一键轨道锁定故障目标。",
  },
];

const BRIEFINGS_EN = [
  {
    kicker: "SECUROSERV // EXECUTIVE BRIEF",
    title: "LIBERTY CITY TERMINAL ONLINE",
    body: "Monitor global fleet telemetry, live throughput, and latency history. Press 1 / 2 / 3 in Orbital Cannon to switch modes.",
  },
  {
    kicker: "ORBITAL CANNON // RECON",
    title: "PRECISION SATELLITE TARGETING",
    body: "IP-based city geolocation is active with local caching. Hold Alt and click the Orbital map to copy coordinates.",
  },
  {
    kicker: "LSPD DISPATCH // INCIDENTS",
    title: "LIVE WANTED LEVEL TRACKING",
    body: "Offline, overloaded, or expiring servers trigger dispatch alerts with instant orbital lock-on.",
  },
];

export const GtaLoadingScreen: React.FC<GtaLoadingScreenProps> = ({ isBooting, onComplete }) => {
  const { lang, themeSettings, publicInfo, nodes, geoMap } = useKomari();
  const zh = lang === "zh-CN";
  const [progress, setProgress] = useState(8);
  const [slide, setSlide] = useState(0);
  const [exiting, setExiting] = useState(false);

  const briefing = useMemo(() => {
    const list = zh ? BRIEFINGS_ZH : BRIEFINGS_EN;
    return list[Math.floor(Math.random() * list.length)];
  }, [zh]);

  const officeImage =
    themeSettings.ceo_bg_url.trim() || `${import.meta.env.BASE_URL}assets/ceo-office-bg.jpg`;
  const satelliteImage = `${import.meta.env.BASE_URL}assets/earth-satellite.jpg`;
  const brandTitle =
    themeSettings.org_name.trim() || publicInfo.sitename?.trim() || "LIBERTY CITY";
  const reduceMotion = themeSettings.reduce_flashing;

  // Smoothly advance progress and crossfade from skyline (slide 0) to orbital recon (slide 1)
  useEffect(() => {
    const start = Date.now();
    const minDuration = reduceMotion ? 700 : 2100;

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - start;
      if (elapsed >= 1050) setSlide(1);

      setProgress((prev) => {
        if (isBooting) {
          const target = Math.min(92, 8 + (elapsed / 1600) * 82);
          return Math.max(prev, Math.round(target));
        }
        if (elapsed < minDuration) {
          const target = Math.min(97, 8 + (elapsed / minDuration) * 90);
          return Math.max(prev, Math.round(target));
        }
        return 100;
      });
    }, 40);

    return () => window.clearInterval(timer);
  }, [isBooting, reduceMotion]);

  // Trigger GTA V zoom-dive exit when progress hits 100%
  useEffect(() => {
    if (progress >= 100 && !exiting) {
      setExiting(true);
    }
  }, [progress, exiting]);

  useEffect(() => {
    if (!exiting) return;
    const doneTimer = window.setTimeout(onComplete, reduceMotion ? 220 : 480);
    return () => window.clearTimeout(doneTimer);
  }, [exiting, onComplete, reduceMotion]);

  // Instant skip via Space / Escape / Enter once initial data is ready
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isBooting) return;
      if (e.key === " " || e.key === "Escape" || e.key === "Enter") {
        e.preventDefault();
        setProgress(100);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isBooting]);

  const litStars = Math.min(5, Math.floor(progress / 20));
  const regionCount = new Set([...geoMap.values()].map((g) => g.countryCode)).size;

  const stageLabel = useMemo(() => {
    if (progress < 32) return zh ? "正在建立加密链路" : "ESTABLISHING SECURE UPLINK";
    if (progress < 64) return zh ? "正在同步全球节点档案" : "SYNCING GLOBAL NODE DOSSIERS";
    if (progress < 94) return zh ? "正在进入自由城在线模式" : "LOADING LIBERTY CITY ONLINE";
    return zh ? "接入自由城终端" : "ENTERING LIBERTY CITY";
  }, [progress, zh]);

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden bg-[#040507] text-[#f4f5f7] ${
        exiting ? (reduceMotion ? "opacity-0 transition-opacity duration-200" : "gta-splash-exit") : ""
      }`}
      onClick={() => {
        if (!isBooting) setProgress(100);
      }}
      role="status"
      aria-live="polite"
    >
      {/* ==================== CINEMATIC DUAL-SLIDE PARALLAX STAGE ==================== */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* Slide 0: Liberty City Executive Skyline (brighter contrast + Ken Burns slow pan) */}
        <div
          className={`absolute inset-0 transition-opacity duration-1000 ${
            slide === 0 ? "opacity-100" : "opacity-0"
          }`}
        >
          <img
            src={officeImage}
            alt=""
            className={`h-full w-full object-cover object-center brightness-[0.82] contrast-[1.12] saturate-[0.88] ${
              reduceMotion ? "" : "gta-ken-burns"
            }`}
            onError={(e) => {
              const fallback = `${import.meta.env.BASE_URL}assets/ceo-office-bg.jpg`;
              if (e.currentTarget.src !== new URL(fallback, window.location.href).href) {
                e.currentTarget.src = fallback;
              }
            }}
          />
        </div>

        {/* Slide 1: High-Altitude Orbital Satellite Recon (classic GTA V cloud-dive feel) */}
        <div
          className={`absolute inset-0 transition-opacity duration-1000 ${
            slide === 1 ? "opacity-100" : "opacity-0"
          }`}
        >
          <img
            src={satelliteImage}
            alt=""
            className={`h-full w-full object-cover object-center brightness-[0.72] contrast-[1.18] saturate-[0.65] ${
              reduceMotion ? "" : "gta-orbital-dive"
            }`}
          />
          {/* Subtle tactical orbital reticle overlay on Slide 1 */}
          <svg
            className="absolute inset-0 h-full w-full opacity-25"
            viewBox="0 0 1440 900"
            preserveAspectRatio="xMidYMid slice"
            aria-hidden="true"
          >
            <line x1="720" y1="0" x2="720" y2="900" stroke="#9ec5ea" strokeWidth="0.8" strokeDasharray="4 8" />
            <line x1="0" y1="450" x2="1440" y2="450" stroke="#9ec5ea" strokeWidth="0.8" strokeDasharray="4 8" />
            <circle cx="720" cy="450" r="190" fill="none" stroke="#c8a96e" strokeWidth="1" strokeDasharray="10 6" />
            <circle cx="720" cy="450" r="320" fill="none" stroke="#9ec5ea" strokeWidth="0.7" strokeOpacity="0.55" />
          </svg>
        </div>

        {/* Iconic GTA Pursuit Subtle Red/Blue Edge Ambient Glow */}
        {!reduceMotion && <div className="gta-siren-wash absolute inset-0" />}

        {/* Cinematic Vignette + Diagonal Drama Shadow */}
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 75% 65% at 58% 45%, transparent 15%, rgba(4,5,8,0.78) 100%), linear-gradient(100deg, rgba(4,5,8,0.88) 0%, rgba(4,5,8,0.42) 48%, rgba(4,5,8,0.25) 100%), linear-gradient(180deg, rgba(4,5,8,0.75) 0%, transparent 22%, transparent 68%, rgba(4,5,8,0.95) 100%)",
          }}
        />

        {/* Subtle Film Grain + Scanlines */}
        <div className="orbital-scanlines absolute inset-0 opacity-50" />
      </div>

      {/* ==================== TOP CINEMA LETTERBOX BAR ==================== */}
      <div className="relative z-10 flex items-center justify-between border-b border-white/10 bg-black/75 px-5 py-3 backdrop-blur-sm sm:px-10 sm:py-3.5">
        <div className="flex items-center gap-3">
          <div className="flex h-6 min-w-6 items-center justify-center bg-[#f4f5f7] px-2 font-gta text-xs font-bold uppercase tracking-[0.12em] text-[#050608]">
            {getBrandMonogram(brandTitle)}
          </div>
          <span className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.24em] text-[#c8a96e]">
            SECUROSERV // NETWORK
          </span>
        </div>

        {/* Iconic GTA V 5-Star Wanted Progression (lights up 1..5 with progress) */}
        <div className="flex items-center gap-4">
          <div className="hidden items-center gap-1 sm:flex" aria-label={`Loading stage ${litStars} of 5`}>
            {[1, 2, 3, 4, 5].map((n) => {
              const active = n <= litStars;
              return (
                <svg
                  key={n}
                  viewBox="0 0 24 24"
                  className={`h-4 w-4 transition-all duration-200 ${
                    active
                      ? "scale-105 text-white drop-shadow-[0_0_8px_rgba(255,255,255,0.8)]"
                      : "text-white/20"
                  }`}
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2.2l2.9 6.2 6.8.7-5.1 4.6 1.5 6.7L12 17l-6.1 3.4 1.5-6.7-5.1-4.6 6.8-.7L12 2.2z" />
                </svg>
              );
            })}
          </div>

          {!isBooting && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setProgress(100);
              }}
              className="shrink-0 whitespace-nowrap border border-white/25 bg-white/5 px-2.5 py-1 font-mono-num text-[10px] font-semibold uppercase tracking-[0.14em] text-white/80 transition-colors hover:border-white hover:bg-white hover:text-[#050608]"
            >
              {zh ? "跳过" : "SKIP"}
              <span className="hidden sm:inline"> [SPACE]</span>
            </button>
          )}
        </div>
      </div>

      {/* ==================== HERO EMBLEM & GTA ONLINE BRIEFING CARD ==================== */}
      <div className="relative z-10 flex flex-1 flex-col justify-between px-5 py-7 sm:px-10 sm:py-10">
        {/* Upper-left bold GTA Poster Title */}
        <div className="mt-2 max-w-3xl sm:mt-6">
          <div className="inline-flex items-center gap-2 bg-[#5d96cc] px-2.5 py-0.5 font-gta text-[11px] font-bold uppercase tracking-[0.2em] text-[#04060a]">
            <span>{slide === 0 ? "LIBERTY CITY // HQ" : "ORBITAL RECON // LIVE"}</span>
          </div>
          <h1 className="mt-3 font-gta text-[48px] font-bold uppercase leading-[0.92] tracking-[0.04em] text-white drop-shadow-[0_8px_32px_rgba(0,0,0,0.95)] sm:text-[78px]">
            {brandTitle}
          </h1>
          <div className="mt-3 flex items-center gap-3">
            <span className="h-[2px] w-14 bg-[#c8a96e]" />
            <span className="font-gta text-xs uppercase tracking-[0.24em] text-white/75 sm:text-sm">
              {zh ? "全球资产遥测与天基炮指挥终端" : "GLOBAL ASSETS & ORBITAL COMMAND"}
            </span>
          </div>
        </div>

        {/* Lower-left Classic GTA Online Magazine-Style Briefing Card */}
        <div className="mt-auto grid max-w-2xl grid-cols-1 border border-white/15 bg-black/78 shadow-[0_20px_50px_rgba(0,0,0,0.85)] backdrop-blur-md sm:grid-cols-[1fr_auto]">
          <div className="border-t-2 border-[#c8a96e] p-4 sm:p-5">
            <div className="font-mono-num text-[10px] font-semibold uppercase tracking-[0.22em] text-[#c8a96e]">
              {briefing.kicker}
            </div>
            <div className="mt-1.5 font-gta text-[20px] font-bold uppercase tracking-[0.05em] text-white sm:text-[22px]">
              {briefing.title}
            </div>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-white/78">{briefing.body}</p>
          </div>

          <div className="flex items-center justify-around gap-4 border-t border-white/10 bg-white/[0.03] px-5 py-3 sm:flex-col sm:justify-center sm:border-l sm:border-t-0 sm:py-4">
            <div className="text-center">
              <div className="font-mono-num text-[20px] font-bold leading-none text-white">
                {nodes.length || "—"}
              </div>
              <div className="mt-1 font-mono-num text-[9px] uppercase tracking-[0.18em] text-white/45">
                {zh ? "监测节点" : "NODES"}
              </div>
            </div>
            <div className="h-6 w-px bg-white/12 sm:h-px sm:w-10" />
            <div className="text-center">
              <div className="font-mono-num text-[20px] font-bold leading-none text-[#8ec0ee]">
                {regionCount || "—"}
              </div>
              <div className="mt-1 font-mono-num text-[9px] uppercase tracking-[0.18em] text-white/45">
                {zh ? "覆盖地区" : "REGIONS"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== BOTTOM CINEMA LETTERBOX & AUTHENTIC GTA V SPINNER ==================== */}
      <div className="relative z-10 border-t border-white/10 bg-black/82 px-5 py-3.5 backdrop-blur-sm sm:px-10 sm:py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="hidden items-center gap-2 font-mono-num text-[10px] uppercase tracking-[0.18em] text-white/40 sm:flex">
            <span className={`inline-block h-1.5 w-1.5 ${slide === 0 ? "bg-[#c8a96e]" : "bg-[#5d96cc]"}`} />
            <span>{slide === 0 ? "SCENE 01 // EXECUTIVE TOWER" : "SCENE 02 // ORBITAL UPLINK"}</span>
          </div>

          {/* Authentic GTA V Bottom-Right Loading Status + Segmented Spinner */}
          <div className="ml-auto flex items-center gap-3.5">
            <div className="font-gta text-[14px] font-bold uppercase tracking-[0.1em] text-white sm:text-[16px]">
              {stageLabel}{" "}
              <span className="font-mono-num text-[#c8a96e]">({progress}%)</span>
            </div>

            <svg
              className="gta-loader-spin h-7 w-7 shrink-0 sm:h-8 sm:w-8"
              viewBox="0 0 40 40"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="20" cy="20" r="15.5" stroke="rgba(255,255,255,0.14)" strokeWidth="3" />
              <path
                d="M20 4.5 A15.5 15.5 0 0 1 35.5 20"
                stroke="#ffffff"
                strokeWidth="3.2"
                strokeLinecap="butt"
              />
              <path
                d="M20 35.5 A15.5 15.5 0 0 1 6.6 27.8"
                stroke="#c8a96e"
                strokeWidth="3.2"
                strokeLinecap="butt"
              />
            </svg>
          </div>
        </div>

        {/* Full-bleed bottom razor progress track */}
        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#5d96cc] via-[#ffffff] to-[#c8a96e] transition-[width] duration-150 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>
    </div>
  );
};
