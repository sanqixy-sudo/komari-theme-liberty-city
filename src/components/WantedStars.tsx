import React from "react";

interface WantedStarsProps {
  stars: number;
  size?: "sm" | "md" | "lg";
  /** Authentic GTA V behavior: stars are ALWAYS stark white; flashing = white <-> dim when searching/evading */
  flashing?: boolean;
  reduceFlashing?: boolean;
  showEmpty?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: 14,
  md: 18,
  lg: 28,
};

export const WantedStars: React.FC<WantedStarsProps> = ({
  stars,
  size = "md",
  flashing = false,
  reduceFlashing = false,
  showEmpty = true,
  className = "",
}) => {
  const px = SIZE_MAP[size];
  const clamped = Math.max(0, Math.min(5, Math.round(stars)));
  const shouldBlink = flashing && clamped > 0 && !reduceFlashing;

  return (
    <div
      className={`inline-flex items-center gap-[3px] select-none ${className}`}
      aria-label={`Wanted level ${clamped} of 5`}
    >
      {[1, 2, 3, 4, 5].map((n) => {
        const active = n <= clamped;
        if (!active && !showEmpty) return null;

        return (
          <svg
            key={n}
            width={px}
            height={px}
            viewBox="0 0 24 24"
            className={
              active
                ? `text-white ${shouldBlink ? "animate-gta-star-blink" : ""}`
                : "text-white/15"
            }
            style={{
              filter: active
                ? "drop-shadow(0 1px 2px rgba(0, 0, 0, 0.95))"
                : "drop-shadow(0 1px 1px rgba(0, 0, 0, 0.75))",
            }}
          >
            {/* Authentic bold GTA V 5-point sheriff star with crisp black outline */}
            <path
              d="M12 2.1l3.08 6.46 7.12.92-5.22 4.94 1.32 7.08L12 18.02 5.7 21.5l1.32-7.08L1.8 9.48l7.12-.92L12 2.1z"
              fill="currentColor"
              stroke={active ? "rgba(0,0,0,0.85)" : "rgba(0,0,0,0.55)"}
              strokeWidth="1.2"
              strokeLinejoin="miter"
            />
          </svg>
        );
      })}
    </div>
  );
};
