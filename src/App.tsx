import React, { useCallback, useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { KomariProvider, useKomari } from "@/contexts/KomariContext";
import { HudHeader } from "@/components/HudHeader";
import { KeybindBar } from "@/components/KeybindBar";
import { PrivateSiteGate } from "@/components/PrivateSiteGate";
import { OrbitTransition } from "@/components/OrbitTransition";
import { GtaLoadingScreen } from "@/components/GtaLoadingScreen";
import { CeoOverviewPage } from "@/pages/CeoOverviewPage";
import { OrbitalCannonPage } from "@/pages/OrbitalCannonPage";
import { WantedEventsPage } from "@/pages/WantedEventsPage";

const FLEET_STYLE_KEY = "liberty-city-fleet-style";

const Shell: React.FC = () => {
  const { isBooting, requiresAuth, themeSettings } = useKomari();
  const navigate = useNavigate();
  const location = useLocation();
  const [transition, setTransition] = useState<{ active: boolean; label: string }>({
    active: false,
    label: "",
  });

  const isOverview =
    location.pathname === "/" ||
    (!location.pathname.startsWith("/orbital") &&
      !location.pathname.startsWith("/instance") &&
      !location.pathname.startsWith("/wanted"));

  const [fleetStyleOverride, setFleetStyleOverride] = useState<"gta" | "atlas" | null>(() => {
    try {
      const saved = window.localStorage.getItem(FLEET_STYLE_KEY);
      return saved === "gta" || saved === "atlas" ? saved : null;
    } catch {
      return null;
    }
  });

  const activeOverviewStyle = fleetStyleOverride ?? themeSettings.fleet_style;
  const surfaceMode = isOverview && activeOverviewStyle === "atlas" ? "light" : "dark";

  const handleSelectFleetStyle = useCallback((next: "gta" | "atlas") => {
    setFleetStyleOverride(next);
    try {
      window.localStorage.setItem(FLEET_STYLE_KEY, next);
    } catch {
      /* Storage may be disabled. */
    }
  }, []);

  const [showSplash, setShowSplash] = useState(() => {
    try {
      return window.sessionStorage.getItem("liberty-city-intro-seen") !== "1";
    } catch {
      return true;
    }
  });

  const handleSplashDone = useCallback(() => {
    setShowSplash(false);
    try {
      window.sessionStorage.setItem("liberty-city-intro-seen", "1");
    } catch {
      /* Storage may be disabled. */
    }
  }, []);

  useEffect(() => {
    document.documentElement.dataset.surfaceMode = surfaceMode;
  }, [surfaceMode]);

  const handleOrbitJump = useCallback(
    (uuid: string, label: string) => {
      if (themeSettings.reduce_flashing) {
        navigate(`/orbital/${uuid}`);
        return;
      }
      setTransition({ active: true, label });
      window.setTimeout(() => {
        navigate(`/orbital/${uuid}`);
      }, 240);
      window.setTimeout(() => {
        setTransition({ active: false, label: "" });
      }, 480);
    },
    [navigate, themeSettings.reduce_flashing],
  );

  if (requiresAuth && !isBooting) {
    return <PrivateSiteGate />;
  }

  return (
    <div
      className={`km-layout flex min-h-screen flex-col transition-colors duration-200 ${
        surfaceMode === "light"
          ? "bg-[#f6f7f9] text-[#111827]"
          : "bg-[#090b10] text-[#f2f4f8]"
      }`}
      data-surface-mode={surfaceMode}
    >
      {!isBooting && (
        <>
          <HudHeader surfaceMode={surfaceMode} />
          <main className="flex-1">
            <Routes>
              <Route
                path="/"
                element={
                  <CeoOverviewPage
                    onOrbitJump={handleOrbitJump}
                    fleetStyle={activeOverviewStyle}
                    onSelectFleetStyle={handleSelectFleetStyle}
                  />
                }
              />
              <Route path="/orbital" element={<OrbitalCannonPage />} />
              <Route path="/orbital/:uuid" element={<OrbitalCannonPage />} />
              {/* Compatibility alias for standard Komari /instance/:uuid deep links */}
              <Route path="/instance/:uuid" element={<OrbitalCannonPage />} />
              <Route path="/wanted" element={<WantedEventsPage onOrbitJump={handleOrbitJump} />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <KeybindBar surfaceMode={surfaceMode} />
          <OrbitTransition active={transition.active} label={transition.label} />
        </>
      )}
      {(isBooting || showSplash) && (
        <GtaLoadingScreen isBooting={isBooting} onComplete={handleSplashDone} />
      )}
    </div>
  );
};

export const App: React.FC = () => {
  const base = import.meta.env.BASE_URL || "/";
  return (
    <BrowserRouter basename={base === "/" ? undefined : base}>
      <KomariProvider>
        <Shell />
      </KomariProvider>
    </BrowserRouter>
  );
};

export default App;
