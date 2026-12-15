"use client";

import { useEffect, useState } from "react";
import Icon from "./Icons";

type Theme = "auto" | "light" | "dark";
const ORDER: Theme[] = ["auto", "light", "dark"];
const KEY = "habit-theme";

/** Cycles Auto, Light, Dark. Auto follows the phone; the choice is remembered on this device. */
export default function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>("auto");

  useEffect(() => {
    try {
      const t = localStorage.getItem(KEY);
      if (t === "light" || t === "dark") setTheme(t);
    } catch { /* storage blocked */ }
  }, []);

  function next() {
    const t = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
    setTheme(t);
    const root = document.documentElement;
    try {
      if (t === "auto") { root.removeAttribute("data-theme"); localStorage.removeItem(KEY); }
      else { root.setAttribute("data-theme", t); localStorage.setItem(KEY, t); }
    } catch { /* storage blocked */ }
  }

  return (
    <button type="button" className="iconbtn" onClick={next} aria-label={`Theme: ${theme}. Tap to change.`} title={`Theme: ${theme}`}>
      <Icon name={theme === "auto" ? "auto" : theme === "light" ? "sun" : "moon"} size={20} />
    </button>
  );
}
