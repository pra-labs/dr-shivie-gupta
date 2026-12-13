"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { BotanicalLeafMotif } from "@/components/motifs/SanctuaryMotifs";

// The dotLottie player (and its WASM) is only fetched once the badge is near the viewport or the browser is idle.
const DotLottieReact = dynamic(
  () => import("@lottiefiles/dotlottie-react").then((m) => m.DotLottieReact),
  { ssr: false }
);

interface CalmLottieProps {
  src: string;
  loop?: boolean;
  speed?: number;
  className?: string;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia(REDUCED_MOTION_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

const getReducedMotion = () => window.matchMedia(REDUCED_MOTION_QUERY).matches;
const getServerReducedMotion = () => false;

export function CalmLottie({
  src,
  loop = true,
  speed = 0.65,
  className = "w-28 h-28",
}: CalmLottieProps) {
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotion,
    getServerReducedMotion
  );
  const [shouldLoad, setShouldLoad] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const load = () => setShouldLoad(true);

    let observer: IntersectionObserver | undefined;
    if (typeof IntersectionObserver !== "undefined" && hostRef.current) {
      observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) load();
        },
        { rootMargin: "200px" }
      );
      observer.observe(hostRef.current);
    }

    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (w.requestIdleCallback) {
      idleId = w.requestIdleCallback(load, { timeout: 4000 });
    } else {
      timeoutId = setTimeout(load, 2500);
    }

    return () => {
      observer?.disconnect();
      if (idleId !== undefined) w.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    };
  }, []);

  return (
    <div ref={hostRef} className={`relative ${className}`} aria-hidden="true">
      {/* Static placeholder: same box as the player, so there is no layout shift */}
      <div
        className={`absolute inset-0 flex items-center justify-center text-sage transition-opacity duration-300 ${
          playerReady ? "opacity-0" : "opacity-60"
        }`}
      >
        <BotanicalLeafMotif size={40} />
      </div>
      {shouldLoad && (
        <div className="absolute inset-0">
          <DotLottieReact
            src={src}
            loop={loop && !reducedMotion}
            autoplay={!reducedMotion}
            speed={speed}
            dotLottieRefCallback={(dl) => {
              if (dl) dl.addEventListener("load", () => setPlayerReady(true));
            }}
          />
        </div>
      )}
    </div>
  );
}
