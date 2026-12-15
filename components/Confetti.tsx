"use client";

import { useState } from "react";

const COLORS = ["#1f9d63", "#0f766e", "#f2b01e", "#e5624d", "#6c8cf5"];

/** One-shot burst of CSS confetti. Remount (change `key`) to fire again. Disabled by prefers-reduced-motion in CSS. */
export default function Confetti() {
  const [bits] = useState(() =>
    Array.from({ length: 36 }, (_, i) => ({
      x: Math.round((Math.random() - 0.5) * 360),
      y: -Math.round(120 + Math.random() * 220),
      r: Math.round(Math.random() * 720 - 360),
      d: Math.round(Math.random() * 120),
      c: COLORS[i % COLORS.length],
    })),
  );
  return (
    <div className="confetti" aria-hidden="true">
      {bits.map((b, i) => (
        <i key={i} style={{ "--x": `${b.x}px`, "--y": `${b.y}px`, "--r": `${b.r}deg`, background: b.c, animationDelay: `${b.d}ms` } as React.CSSProperties} />
      ))}
    </div>
  );
}
