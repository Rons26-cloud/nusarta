import type { ReactNode } from "react";
import { Wifi } from "lucide-react";

export function SmartphoneFrame({
  children,
  screenClassName = "bg-[#061F17] text-white",
  statusTone = "light",
  className = "",
}: {
  children: ReactNode;
  screenClassName?: string;
  statusTone?: "light" | "dark";
  className?: string;
}) {
  const isLightText = statusTone === "light";

  return (
    <div className={`relative mx-auto w-full max-w-[312px] sm:max-w-[332px] select-none ${className}`}>
      {/* Subtle studio ambient glow under device */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-4 -bottom-6 top-8 rounded-[4rem] bg-black/35 blur-2xl"
      />

      {/* Physical Hardware Side Buttons — Left Rail (Action + Volume Up/Down) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-[3.5px] top-[78px] z-10 h-6 w-[3.5px] rounded-l-[2px] bg-gradient-to-b from-[#69737c] via-[#343b42] to-[#1b1f23] shadow-[-1px_0_2px_rgba(0,0,0,0.45)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-[3.5px] top-[118px] z-10 h-11 w-[3.5px] rounded-l-[2px] bg-gradient-to-b from-[#69737c] via-[#343b42] to-[#1b1f23] shadow-[-1px_0_2px_rgba(0,0,0,0.45)]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -left-[3.5px] top-[172px] z-10 h-11 w-[3.5px] rounded-l-[2px] bg-gradient-to-b from-[#69737c] via-[#343b42] to-[#1b1f23] shadow-[-1px_0_2px_rgba(0,0,0,0.45)]"
      />

      {/* Physical Hardware Side Button — Right Rail (Power / Lock) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-[3.5px] top-[134px] z-10 h-[66px] w-[3.5px] rounded-r-[2px] bg-gradient-to-b from-[#69737c] via-[#343b42] to-[#1b1f23] shadow-[1px_0_2px_rgba(0,0,0,0.45)]"
      />

      {/* Outer Brushed Titanium Metallic Chassis */}
      <div
        className="relative rounded-[3.2rem] p-[3.5px] shadow-[0_30px_65px_-14px_rgba(0,0,0,0.65),0_12px_26px_-8px_rgba(0,0,0,0.42),inset_0_1px_1px_rgba(255,255,255,0.42),inset_0_-1px_1px_rgba(0,0,0,0.75)]"
        style={{
          background:
            "linear-gradient(145deg, #677078 0%, #262c31 18%, #414951 46%, #181c20 76%, #5c656d 100%)",
        }}
      >
        {/* Subtle titanium antenna band lines */}
        <span aria-hidden="true" className="pointer-events-none absolute left-0 top-[54px] h-[2px] w-[3.5px] bg-white/25" />
        <span aria-hidden="true" className="pointer-events-none absolute right-0 top-[54px] h-[2px] w-[3.5px] bg-white/25" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-[54px] left-0 h-[2px] w-[3.5px] bg-white/25" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-[54px] right-0 h-[2px] w-[3.5px] bg-white/25" />

        {/* Inner Pure-Black Glass Bezel */}
        <div className="relative rounded-[2.95rem] bg-[#07090b] p-[8.5px] ring-1 ring-black/90">
          {/* OLED Curved Display Screen */}
          <div className={`relative overflow-hidden rounded-[2.4rem] ${screenClassName}`}>
            {/* Subtle top-left glass specular sheen */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-20 rounded-[2.4rem]"
              style={{
                background:
                  "linear-gradient(132deg, rgba(255,255,255,0.09) 0%, rgba(255,255,255,0.02) 26%, transparent 48%)",
              }}
            />

            {/* Status Bar + Dynamic Island + Optical Front Camera */}
            <div
              aria-hidden="true"
              className={`relative z-10 flex items-center justify-between px-5 pb-2 pt-2.5 text-[11px] font-semibold tracking-tight ${
                isLightText ? "text-white" : "text-[#082E27]"
              }`}
            >
              <span className="w-11 text-left tabular-nums">09:41</span>

              {/* Dynamic Island Capsule */}
              <div className="flex h-[22px] w-[86px] items-center justify-between rounded-full bg-[#050608] px-2.5 shadow-inner ring-1 ring-white/10">
                <span className="h-[2.5px] w-7 rounded-full bg-[#1a2026]" />
                <span
                  className="relative flex h-2.5 w-2.5 items-center justify-center rounded-full bg-[#0c1322] ring-1 ring-[#1e2d47]"
                  style={{
                    background:
                      "radial-gradient(circle at 35% 35%, #3b6ea5 0%, #0f1b33 48%, #04070d 100%)",
                  }}
                >
                  <span className="h-[2.5px] w-[2.5px] translate-x-[-1px] translate-y-[-1px] rounded-full bg-sky-200/70" />
                </span>
              </div>

              {/* Cellular + Wi-Fi + Realistic Battery */}
              <div className="flex w-11 items-center justify-end gap-1">
                <span className="inline-flex items-end gap-[1.5px]">
                  <span className="h-[4px] w-[2px] rounded-[0.5px] bg-current opacity-90" />
                  <span className="h-[6px] w-[2px] rounded-[0.5px] bg-current opacity-90" />
                  <span className="h-[8px] w-[2px] rounded-[0.5px] bg-current opacity-95" />
                  <span className="h-[10px] w-[2px] rounded-[0.5px] bg-current" />
                </span>
                <Wifi className="h-3 w-3 stroke-[2.4]" />
                <span className="inline-flex items-center">
                  <span className="flex h-[10px] w-[18px] items-center rounded-[3px] border border-current/75 p-[1.5px]">
                    <span className="h-full w-[82%] rounded-[1.5px] bg-current" />
                  </span>
                  <span className="ml-[1px] h-[4px] w-[1.5px] rounded-r-[1px] bg-current/75" />
                </span>
              </div>
            </div>

            {/* App Screen Viewport */}
            <div className="relative z-10">{children}</div>

            {/* Bottom Gesture Home Indicator */}
            <div aria-hidden="true" className="relative z-10 flex justify-center pb-2 pt-1.5">
              <span
                className={`h-[4px] w-24 rounded-full ${
                  isLightText ? "bg-white/35" : "bg-[#082E27]/25"
                }`}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
