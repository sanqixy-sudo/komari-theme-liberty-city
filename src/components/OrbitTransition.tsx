import React from "react";

interface OrbitTransitionProps {
  active: boolean;
  label?: string;
}

export const OrbitTransition: React.FC<OrbitTransitionProps> = ({ active, label }) => {
  if (!active) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-[#060709]/92 backdrop-blur-sm">
      <div className="orbital-scanlines absolute inset-0" />
      <div className="relative flex flex-col items-center gap-3">
        <div className="relative h-20 w-20">
          <div className="absolute inset-0 animate-ping border border-white/25" />
          <div className="absolute inset-2 animate-spin border border-dashed border-white/75" />
          <div className="absolute inset-6 border border-white" />
        </div>
        <div className="font-gta text-xs uppercase tracking-[0.3em] text-white">
          ESTABLISHING SATELLITE LINK
        </div>
        {label && (
          <div className="font-mono-num text-[11px] text-white/55">{label}</div>
        )}
      </div>
    </div>
  );
};
