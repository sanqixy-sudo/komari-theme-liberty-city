import React from "react";
import { useLocation } from "react-router-dom";
import { useKomari } from "@/contexts/KomariContext";

interface KeybindBarProps {
  surfaceMode?: "dark" | "light";
}

export const KeybindBar: React.FC<KeybindBarProps> = ({ surfaceMode = "dark" }) => {
  const light = surfaceMode === "light";
  const { t, lang, themeSettings, publicInfo } = useKomari();
  const brandTitle = themeSettings.org_name.trim() || publicInfo.sitename?.trim() || t.themeName;
  const location = useLocation();
  const isOrbital =
    location.pathname.startsWith("/orbital") || location.pathname.startsWith("/instance");

  const prompts = isOrbital
    ? [
        { key: "WASD", label: t.kbMove },
        { key: "1·2·3", label: t.kbMode },
        { key: "TAB", label: t.kbOptics },
        { key: "SPACE", label: t.kbScan },
        { key: "↑↓", label: t.kbCycle },
        { key: "ESC", label: t.kbRelease },
      ]
    : [
        { key: "CLICK", label: lang === "zh-CN" ? "锁定目标" : "LOCK TARGET" },
      ];

  return (
    <footer
      className={`km-footer relative z-30 border-t px-4 py-2 text-[11px] transition-colors duration-200 md:px-7 ${
        light
          ? "border-slate-200/80 bg-[#f6f7f9] text-slate-400"
          : "border-white/[0.07] bg-[#090b10] text-white/40"
      }`}
    >
      <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono-num">
          <span className={light ? "text-slate-500" : "text-white/55"}>Powered by Komari Monitor</span>
          <span className="hidden opacity-30 sm:inline">/</span>
          <span className="hidden opacity-70 sm:inline">
            {brandTitle}
          </span>
        </div>

        {/* Authentic GTA V bottom-right keybind bar */}
        <div className="hidden flex-wrap items-center gap-3.5 font-mono-num text-[10px] uppercase tracking-wider md:flex">
          {prompts.map((p) => (
            <span key={p.key} className="inline-flex items-center gap-1.5">
              <span className={light ? "text-slate-500" : "text-white/50"}>{p.label}</span>
              <kbd
                className={`px-1.5 py-[1px] text-[10px] font-bold ${
                  light
                    ? "bg-slate-900 text-white"
                    : "bg-[#f4f5f7] text-[#07080b]"
                }`}
              >
                {p.key}
              </kbd>
            </span>
          ))}
        </div>
      </div>
    </footer>
  );
};
