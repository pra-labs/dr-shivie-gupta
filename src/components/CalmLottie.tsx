"use client";

import { useEffect, useState } from "react";
import { DotLottieReact } from "@lottiefiles/dotlottie-react";

interface CalmLottieProps {
  src: string;
  loop?: boolean;
  speed?: number;
  className?: string;
}

export function CalmLottie({
  src,
  loop = true,
  speed = 0.65,
  className = "w-28 h-28",
}: CalmLottieProps) {
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  return (
    <div className={className} aria-hidden="true">
      <DotLottieReact
        src={src}
        loop={loop && !reducedMotion}
        autoplay={!reducedMotion}
        speed={speed}
      />
    </div>
  );
}
