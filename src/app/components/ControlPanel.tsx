"use client";

import { useState, useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import ColourPicker from "./ColourPicker";

export const PRESETS = ["#0038FF", "#000000", "#FFFFFF", "#E50000", "#E28C00", "#06CA1D", "#06BDCA", "#CA06CA"];

const FONTS = [
  { label: "Inter", cssVar: "--font-inter", name: "inter", features: '"cv05", "ss03"' },
  { label: "Geist", cssVar: "--font-geist", name: "geist", features: "normal" },
  { label: "Switzer", cssVar: "--font-switzer", name: "switzer", features: "normal" },
  { label: "Bricolage", cssVar: "--font-bricolage", name: "bricolage", features: "normal" },
  { label: "Archivo Narrow", cssVar: "--font-archivo", name: "archivo", features: "normal" },
  { label: "Inconsolata", cssVar: "--font-inconsolata", name: "inconsolata", features: "normal" },
] as const;

type Finish = "flat" | "glass";

const FINISHES: { name: Finish; label: string; param: string }[] = [
  { name: "flat", label: "Flat", param: "0" },
  { name: "glass", label: "Frosted", param: "1" },
];

const DEFAULTS = {
  bg: "#0038FF",
  noise: 20,
  noiseSpeed: 0,
  waves: 100,
  borders: 20,
  scanlines: 0,
  cursorTrail: 0,
};

function luminance(hex: string) {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function textColorForBg(bg: string) {
  return luminance(bg) > 0.179 ? "#000000" : "#ffffff";
}

// Blends two hex colours, a share of the way from the first to the second
function mixHex(a: string, b: string, amount: number) {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  return `#${[0, 1, 2]
    .map((i) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * amount).toString(16).padStart(2, "0"))
    .join("")}`;
}

// A key in a small square, showing a button's keyboard shortcut (hidden on touch screens)
function Keycap({ children }: { children: ReactNode }) {
  return <kbd className="keycap">{children}</kbd>;
}

function Slider({
  label,
  value,
  onChange,
  min,
  max,
  suffix = "",
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  min: number;
  max: number;
  suffix?: string;
}) {
  // One line per slider: the label, the track filling the middle, then the value
  return (
    <div className="flex items-center gap-3">
      <span className="w-[84px] shrink-0">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="control-slider min-w-0 flex-1"
        aria-label={label}
      />
      <span className="panel-value w-10 shrink-0 text-right">
        {value}
        {suffix}
      </span>
    </div>
  );
}

// Where a colour wipe starts: the middle of the swatch, which also works for keyboard clicks
// The drawer's width, and how it (and the button riding beside it) slides in
const DRAWER_WIDTH = 360;
const DRAWER_MS = 450;
const DRAWER_EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

type Wipe = { ready: Promise<void>; finished: Promise<void>; skipTransition: () => void };

export function centreOf(el: Element) {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

export default function ControlPanel({ containerWidth = 640 }: { containerWidth?: number }) {
  const [open, setOpen] = useState(false);
  const [panelVisible, setPanelVisible] = useState(false);
  const [bg, setBg] = useState(DEFAULTS.bg);
  const textColor = textColorForBg(bg);
  const [noise, setNoise] = useState(DEFAULTS.noise);
  const [noiseSpeed, setNoiseSpeed] = useState(DEFAULTS.noiseSpeed);
  const [waves, setWaves] = useState(DEFAULTS.waves);
  const [borders, setBorders] = useState(DEFAULTS.borders);
  const [scanlines, setScanlines] = useState(DEFAULTS.scanlines);
  const [cursorTrail, setCursorTrail] = useState(DEFAULTS.cursorTrail);
  const [font, setFont] = useState("inter");
  const [align, setAlign] = useState<"left" | "center" | "right">("left");
  const [finish, setFinish] = useState<Finish>("flat");
  const [pickerOpen, setPickerOpen] = useState(false);
  const gloss = finish === "glass";
  const flat = finish === "flat";
  const [toastMounted, setToastMounted] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState("");
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isMobile, setIsMobile] = useState(true);
  const panelRef = useRef<HTMLDivElement>(null);
  // On phones the sheet is anchored to the bottom, so growing would push its top edge up. Its height
  // is fixed when it opens, and the colour picker then opens downward inside it, scrolling the rest.
  const [sheetHeight, setSheetHeight] = useState<number | null>(null);
  useEffect(() => {
    setSheetHeight(open && isMobile ? panelRef.current?.offsetHeight ?? null : null);
  }, [open, isMobile]);
  const btnRef = useRef<HTMLButtonElement>(null);
  // Tablets and desktops get the panel as a drawer down the right-hand side; phones get a bottom sheet
  const drawer = !isMobile;
  // The drawer sits a shade off the page colour, so it reads as its own surface beside the content
  const drawerBg = mixHex(bg.length === 7 ? bg : DEFAULTS.bg, textColor, 0.07);

  useEffect(() => {
    const mqMobile = window.matchMedia("(max-width: 767px)");
    setIsMobile(mqMobile.matches);
    const onMobile = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mqMobile.addEventListener("change", onMobile);
    return () => mqMobile.removeEventListener("change", onMobile);
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("bg")) setBg(params.get("bg")!);
    if (params.has("n")) setNoise(Number(params.get("n")));
    if (params.has("ns")) setNoiseSpeed(Number(params.get("ns")));
    if (params.has("w")) setWaves(Number(params.get("w")));
    if (params.has("b")) setBorders(Number(params.get("b")));
    if (params.has("sl")) setScanlines(Number(params.get("sl")));
    if (params.has("ct")) setCursorTrail(Number(params.get("ct")));
    if (params.has("f")) setFont(params.get("f")!);
    if (params.has("a")) setAlign(params.get("a") as "left" | "center" | "right");
    if (params.has("g")) setFinish(FINISHES.find((f) => f.param === params.get("g"))?.name ?? "flat");
  }, []);

  function openPanel() {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setOpen(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setPanelVisible(true)));
  }

  function togglePanel() {
    if (open) {
      closePanel();
    } else {
      openPanel();
    }
  }

  // Lets other parts of the page (like the bento's "Make it yours" tile) drive the panel
  useEffect(() => {
    // Detail is a colour, or { color, x, y } to wash it in from where it was clicked
    const onSetBg = (e: Event) => {
      const detail = (e as CustomEvent<string | { color: string; x: number; y: number }>).detail;
      if (typeof detail === "string") changeBgRef.current(detail);
      else changeBgRef.current(detail.color, { x: detail.x, y: detail.y });
    };
    window.addEventListener("controls:set-bg", onSetBg);
    window.addEventListener("controls:open", openPanel);
    return () => {
      window.removeEventListener("controls:set-bg", onSetBg);
      window.removeEventListener("controls:open", openPanel);
    };
  }, []);

  function closePanel() {
    setPanelVisible(false);
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setOpen(false), DRAWER_MS);
  }

  // A new background washes across the page from the swatch that was clicked, where the
  // browser supports view transitions; elsewhere, or with reduced motion, it simply changes
  function changeBg(color: string, origin?: { x: number; y: number }) {
    const doc = document as Document & { startViewTransition?: (update: () => void) => Wipe };
    if (!origin || !doc.startViewTransition || color.toLowerCase() === bg.toLowerCase() || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setBg(color);
      return;
    }
    const { x, y } = origin;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    const transition = doc.startViewTransition(() => flushSync(() => setBg(color)));
    wipeRef.current = transition;
    transition.finished.finally(() => {
      if (wipeRef.current === transition) wipeRef.current = null;
    });
    transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 550, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    });
  }
  // While a wipe runs, presses land on the page as a whole rather than on what's under the pointer.
  // So a press finishes the running wipe at once and, if it was on a swatch, picks that swatch,
  // letting people run through the colours as fast as they like.
  const wipeRef = useRef<Wipe | null>(null);
  const pressedDuringWipe = useRef(false);
  useEffect(() => {
    function onPress(e: PointerEvent) {
      const wipe = wipeRef.current;
      if (!wipe) return;
      pressedDuringWipe.current = true;
      wipe.skipTransition();
      const swatch = [...document.querySelectorAll<HTMLElement>("[data-swatch]")].find((el) => {
        const r = el.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      });
      swatch?.click();
    }
    window.addEventListener("pointerdown", onPress, true);
    return () => window.removeEventListener("pointerdown", onPress, true);
  }, []);
  const changeBgRef = useRef(changeBg);
  changeBgRef.current = changeBg;

  // Keyboard shortcuts: C opens and closes the panel, R randomises, Esc closes; while it's open,
  // X resets, S saves and L copies the share link
  const shortcutsRef = useRef({ togglePanel, closePanel, randomize, reset, save, share, open });
  shortcutsRef.current = { togglePanel, closePanel, randomize, reset, save, share, open };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable]")) return;
      const { togglePanel, closePanel, randomize, reset, save, share, open } = shortcutsRef.current;
      const key = e.key.toLowerCase();
      if (key === "escape" && open) closePanel();
      else if (key === "c") togglePanel();
      else if (key === "r") randomize();
      // The rest act on the panel, so only while it's open
      else if (open && key === "x") reset();
      else if (open && key === "s") save();
      else if (open && key === "l") share();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      // A press during a wipe lands on the page as a whole, not on the panel, so don't close for it
      if (pressedDuringWipe.current) {
        pressedDuringWipe.current = false;
        return;
      }
      if (
        panelRef.current?.contains(e.target as Node) ||
        btnRef.current?.contains(e.target as Node)
      ) return;
      closePanel();
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  useEffect(() => {
    if (open && isMobile) {
      document.body.style.overflow = "hidden";
      return () => { document.body.style.overflow = ""; };
    }
  }, [open, isMobile]);

  // A layout effect, so the new colours are on the page before a view transition captures it
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--bg-color", bg);
    root.style.setProperty("--bg-color-translucent", `${bg}B3`);
    root.style.setProperty("--text-color", textColor);
    root.style.setProperty("--svg-invert", textColor === "#000000" ? "1" : "0");
    root.style.setProperty("--noise-opacity", String(noise / 100));
    root.style.setProperty("--noise-speed", String(noiseSpeed));
    root.style.setProperty("--wave-intensity", String(waves / 100));
    root.style.setProperty("--scanlines", String(scanlines));
    root.style.setProperty("--cursor-trail", String(cursorTrail));
    root.setAttribute("data-cursor-trail", String(cursorTrail > 0));
    const activeFont = FONTS.find((f) => f.name === font);
    if (activeFont) {
      const fontValue = getComputedStyle(document.body).getPropertyValue(activeFont.cssVar).trim();
      root.style.setProperty("--active-font", fontValue);
      root.style.setProperty("--active-features", activeFont.features);
    }
    const bgLum = luminance(bg);
    const textLum = luminance(textColor);
    root.style.setProperty("--duotone-highlight", bgLum > textLum ? bg : textColor);
    root.style.setProperty("--duotone-shadow", bgLum > textLum ? textColor : bg);
    const borderRgb = textColor === "#ffffff" ? "255, 255, 255" : "0, 0, 0";
    root.style.setProperty("--border-color", `rgba(${borderRgb}, ${borders / 100})`);
    const borderVal = `1px solid rgba(${borderRgb}, ${borders / 100})`;
    const half = containerWidth / 2;
    const ml = align === "left" ? "0px" : align === "center" ? `max(0px, calc(50vw - ${half}px))` : `max(0px, calc(100vw - ${containerWidth}px))`;
    root.style.setProperty("--container-ml", ml);
    root.style.setProperty("--container-mr", "0");
    root.style.setProperty("--container-bl", align === "left" ? "none" : borderVal);
    root.setAttribute("data-align", align);
    root.setAttribute("data-gloss", String(gloss));
    document.body.style.background = bg;
    document.body.style.color = textColor;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", bg);
    window.dispatchEvent(new CustomEvent("controls:change", { detail: { bg } }));
  }, [bg, noise, noiseSpeed, waves, borders, scanlines, cursorTrail, font, align, finish, containerWidth]);

  function randomize() {
    setBg(
      `#${Math.floor(Math.random() * 16777215)
        .toString(16)
        .padStart(6, "0")}`
    );
    setNoise(Math.floor(Math.random() * 50));
    setNoiseSpeed(1 + Math.floor(Math.random() * 24));
    setWaves(Math.floor(Math.random() * 200));
    setBorders(5 + Math.floor(Math.random() * 45));
    setScanlines(Math.random() > 0.5 ? Math.floor(Math.random() * 80) : 0);
    setFont(FONTS[Math.floor(Math.random() * FONTS.length)].name);
    setFinish(FINISHES[Math.floor(Math.random() * FINISHES.length)].name);
  }

  // Keeps the settings and closes the panel, so you can browse the site with them
  function save() {
    closePanel();
    showToast("Settings saved");
  }

  function share() {
    const params = new URLSearchParams({
      bg, n: String(noise), ns: String(noiseSpeed), w: String(waves),
      b: String(borders), sl: String(scanlines), ct: String(cursorTrail),
      f: font, a: align, g: FINISHES.find((f) => f.name === finish)!.param,
    });
    const url = `${window.location.origin}${window.location.pathname}?${params}`;
    const copyPromise = navigator.clipboard?.writeText(url) ?? new Promise<void>((resolve) => {
      const textarea = document.createElement("textarea");
      textarea.value = url;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      resolve();
    });
    copyPromise.then(() => showToast("Link copied to clipboard"));
  }

  function showToast(message: string) {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToastMessage(message);
    setToastMounted(true);
    requestAnimationFrame(() => requestAnimationFrame(() => setToastVisible(true)));
    toastTimer.current = setTimeout(() => {
      setToastVisible(false);
      toastTimer.current = setTimeout(() => setToastMounted(false), 350);
    }, 2000);
  }

  function reset() {
    setBg(DEFAULTS.bg);
    setNoise(DEFAULTS.noise);
    setNoiseSpeed(DEFAULTS.noiseSpeed);
    setWaves(DEFAULTS.waves);
    setBorders(DEFAULTS.borders);
    setScanlines(DEFAULTS.scanlines);
    setCursorTrail(DEFAULTS.cursorTrail);
    setFont("inter");
    setAlign("left");
    setFinish("flat");
  }

  const panelContent = (
    <>
      <div className={drawer ? "mb-6" : "mb-5"}>
        <div className="tile-label mb-2">Background</div>
        <div className={`grid ${drawer ? "grid-cols-8" : "grid-cols-9"} gap-2`}>
          {PRESETS.map((color) => (
            <button
              key={color}
              data-swatch
              onClick={(e) => changeBg(color, centreOf(e.currentTarget))}
              aria-pressed={bg === color}
              className="glass-swatch aspect-square transition-opacity hover:opacity-80"
              style={{
                background: color,
                borderRadius: 4,
                border: "1px solid var(--border-color)",
                boxShadow: `0 0 0 2px var(--bg-color), 0 0 0 3px ${bg === color ? `color-mix(in srgb, ${textColor} 60%, transparent)` : "var(--border-color)"}`,
              }}
            />
          ))}
          {/* The drawer has room to keep the picker open, so only the sheet has a button for it */}
          {!drawer && (
          <button
            onClick={() => setPickerOpen((o) => !o)}
            aria-expanded={pickerOpen}
            aria-label={pickerOpen ? "Close the colour picker" : "Pick a custom colour"}
            className="aspect-square flex items-center justify-center transition-opacity hover:opacity-80"
            style={{
              borderRadius: 4,
              border: "1px solid var(--border-color)",
              // Ringed like a selected swatch while the picker is open or a custom colour is in use
              boxShadow: pickerOpen || !PRESETS.includes(bg) ? `0 0 0 2px var(--bg-color), 0 0 0 3px color-mix(in srgb, ${textColor} 60%, transparent)` : undefined,
            }}
          >
            {/* The plus turns into a cross while the picker is open */}
            <svg
              width="12"
              height="12"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="opacity-80 transition-transform duration-300 ease-out motion-reduce:transition-none"
              style={{ transform: pickerOpen ? "rotate(45deg)" : "none" }}
              aria-hidden="true"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
          </button>
          )}
        </div>
        {/* Grows open from nothing to its full height and fades in, rather than appearing at once.
            The inner padding leaves room for the field's thumb at the edges while it's clipped. */}
        <div
          className="grid transition-[grid-template-rows,opacity] duration-300 ease-out motion-reduce:transition-none"
          style={{ gridTemplateRows: pickerOpen || drawer ? "1fr" : "0fr", opacity: pickerOpen || drawer ? 1 : 0 }}
          inert={!pickerOpen && !drawer}
        >
          <div className="min-h-0 overflow-hidden -mx-2 px-2">
            <ColourPicker value={bg} onChange={setBg} />
          </div>
        </div>
      </div>

      <div className={drawer ? "mb-6" : "mb-5"}>
        <div className="tile-label mb-2">Typeface</div>
        <div className="grid grid-cols-3 gap-2">
          {FONTS.map((f) => (
            <button
              key={f.name}
              onClick={() => setFont(f.name)}
              aria-pressed={font === f.name}
              className={`glass-btn flex-1 h-9 flex items-center justify-center ${font === f.name ? "" : "opacity-80"} hover:opacity-100`}
              style={{
                borderRadius: 4,
                fontFamily: `var(${f.cssVar})`,
                fontSize: 12,
                ...(font === f.name ? { border: "1px solid color-mix(in srgb, var(--text-color) 60%, transparent)" } : {}),
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Finish and Container are short rows of options, so on desktop they share a line */}
      <div className={`${drawer ? "mb-6" : "mb-5"} grid lg:grid-cols-2 gap-x-4 gap-y-5`}>
      <div>
        <div className="tile-label mb-2">Finish</div>
        <div className="flex gap-2">
          {FINISHES.map((f) => (
            <button
              key={f.name}
              onClick={() => setFinish(f.name)}
              aria-pressed={finish === f.name}
              className={`glass-btn flex-1 h-9 flex items-center justify-center ${finish === f.name ? "" : "opacity-80"} hover:opacity-100`}
              style={{ borderRadius: 4, ...(finish === f.name ? { border: "1px solid color-mix(in srgb, var(--text-color) 60%, transparent)" } : {}) }}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="hidden lg:block">
        <div className="tile-label mb-2">Container</div>
        <div className="flex gap-2">
          {(["left", "center", "right"] as const).map((option) => {
            const highlight = option === "left" ? 0 : option === "center" ? 1 : 2;
            return (
              <button
                key={option}
                onClick={() => setAlign(option)}
                aria-pressed={align === option}
                className={`glass-btn flex-1 h-9 flex items-center justify-center gap-[1.5px] ${align === option ? "" : "opacity-80"} hover:opacity-100`}
                style={{ borderRadius: 4, ...(align === option ? { border: "1px solid color-mix(in srgb, var(--text-color) 60%, transparent)" } : {}) }}
              >
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    style={{
                      display: "block",
                      width: 3,
                      height: 10,
                      borderRadius: 1,
                      background: "currentColor",
                      opacity: i === highlight ? 1 : 0.25,
                    }}
                  />
                ))}
              </button>
            );
          })}
        </div>
      </div>
      </div>

      {/* Texture first, then motion, then the grid lines */}
      <div className="mb-5">
        <div className="tile-label">Effects</div>
        <div className="flex flex-col">
          <Slider label="Noise" value={noise} onChange={setNoise} min={0} max={80} suffix="%" />
          <Slider label="Noise speed" value={noiseSpeed} onChange={setNoiseSpeed} min={0} max={25} suffix="fps" />
          <Slider label="Scanlines" value={scanlines} onChange={setScanlines} min={0} max={100} suffix="%" />
          <Slider label="Motion" value={waves} onChange={setWaves} min={0} max={200} suffix="%" />
          <Slider label="Borders" value={borders} onChange={setBorders} min={0} max={100} suffix="%" />
        </div>
      </div>
    </>
  );

  // The drawer's actions: full-size buttons, each showing its shortcut
  const drawerButton = "glass-btn h-11 flex items-center gap-2 pl-3 pr-2.5 rounded-[4px] hover:opacity-100";
  const drawerFooter = (
    <div className="shrink-0 grid grid-cols-2 gap-2 p-5" style={{ borderTop: "1px solid var(--border-color)" }}>
      <button onClick={randomize} className={`${drawerButton} opacity-80`} style={{ borderRadius: 4 }}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M16 3h5v5" />
          <path d="M4 20L21 3" />
          <path d="M21 16v5h-5" />
          <path d="M15 15l6 6" />
          <path d="M4 4l5 5" />
        </svg>
        <span className="mr-auto">Random</span>
        <Keycap>R</Keycap>
      </button>
      <button onClick={reset} className={`${drawerButton} opacity-80`} style={{ borderRadius: 4 }}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
          <path d="M3 3v5h5" />
        </svg>
        <span className="mr-auto">Reset</span>
        <Keycap>X</Keycap>
      </button>
      <button onClick={save} className={`${drawerButton} opacity-80`} style={{ borderRadius: 4 }}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
          <polyline points="17 21 17 13 7 13 7 21" />
          <polyline points="7 3 7 8 15 8" />
        </svg>
        <span className="mr-auto">Save</span>
        <Keycap>S</Keycap>
      </button>
      {/* The primary action: sharing your version is what the panel builds up to */}
      <button
        onClick={share}
        className="h-11 flex items-center gap-2 pl-3 pr-2.5 rounded-[4px] font-medium hover:opacity-85 transition-opacity"
        style={{ borderRadius: 4, background: "var(--text-color)", color: "var(--bg-color)" }}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
          <polyline points="16 6 12 2 8 6" />
          <line x1="12" y1="2" x2="12" y2="15" />
        </svg>
        <span className="mr-auto">Share</span>
        <Keycap>L</Keycap>
      </button>
    </div>
  );

  // The sheet's action bar stays pinned to its bottom; only the settings above it scroll
  const sheetFooter = (
    <>
      <div className={`shrink-0 flex gap-2 px-5 pt-5 ${isMobile ? "pb-8" : "pb-5"}`} style={{ borderTop: "1px solid var(--border-color)" }}>
        <button
          onClick={randomize}
          className="glass-btn w-9 h-9 shrink-0 flex items-center justify-center rounded-[4px] opacity-60 hover:opacity-100"
          aria-label="Randomise settings"
          style={{ borderRadius: 4 }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M16 3h5v5" />
            <path d="M4 20L21 3" />
            <path d="M21 16v5h-5" />
            <path d="M15 15l6 6" />
            <path d="M4 4l5 5" />
          </svg>
        </button>
        <button
          onClick={reset}
          className="glass-btn w-9 h-9 shrink-0 flex items-center justify-center rounded-[4px] opacity-60 hover:opacity-100"
          aria-label="Reset settings"
          style={{ borderRadius: 4 }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>
        <button
          onClick={save}
          className="glass-btn flex-1 h-9 flex items-center justify-center gap-1.5 rounded-[4px] opacity-80 hover:opacity-100"
          style={{ borderRadius: 4 }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
            <polyline points="17 21 17 13 7 13 7 21" />
            <polyline points="7 3 7 8 15 8" />
          </svg>
          <span>Save</span>
        </button>
        {/* The primary action: sharing your version is what the panel builds up to */}
        <button
          onClick={share}
          className="flex-1 h-9 flex items-center justify-center gap-1.5 rounded-[4px] font-medium hover:opacity-85 transition-opacity"
          style={{ borderRadius: 4, background: "var(--text-color)", color: "var(--bg-color)" }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <polyline points="16 6 12 2 8 6" />
            <line x1="12" y1="2" x2="12" y2="15" />
          </svg>
          <span>Share</span>
        </button>
      </div>
    </>
  );

  return (
    <>
      {toastMounted && (
        <div
          className="fixed bottom-6 z-100 text-xs pl-3 pr-4 py-2 rounded-[4px] flex items-center justify-center gap-2 whitespace-nowrap"
          style={{
            left: "50%",
            background: "var(--text-color)",
            color: "var(--bg-color)",
            boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
            transition: "opacity 0.35s, transform 0.35s",
            opacity: toastVisible ? 1 : 0,
            transform: toastVisible ? "translateX(-50%)" : "translateX(-50%) translateY(20px)",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M20 6L9 17l-5-5" />
          </svg>
          {toastMessage}
        </div>
      )}

      <button
        ref={btnRef}
        onClick={togglePanel}
        className="glass-surface fixed top-[20px] right-[16px] w-[40px] h-[40px] rounded-[4px] z-70 flex items-center justify-center"
        style={{
          color: "var(--text-color)",
          ...(!flat ? {} : {
            border: "1px solid var(--border-color)",
            background: "var(--bg-color)",
          }),
          // Pinned to the right edge; beside the drawer it rides along its left edge, in step with it
          ...(drawer ? {
            transition: `transform ${DRAWER_MS}ms ${DRAWER_EASE}`,
            transform: panelVisible ? `translateX(-${DRAWER_WIDTH}px)` : "none",
          } : {}),
        }}
        aria-label="Toggle control panel"
      >
        {/* The sliders turn into a cross as the panel opens, and back as it closes */}
        <svg
          width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
          className="absolute transition-[opacity,transform] duration-300 ease-out"
          style={{ opacity: panelVisible ? 0 : 1, transform: panelVisible ? "rotate(-90deg) scale(0.6)" : "none" }}
          aria-hidden="true"
        >
          <line x1="4" y1="21" x2="4" y2="3" />
          <line x1="12" y1="21" x2="12" y2="3" />
          <line x1="20" y1="21" x2="20" y2="3" />
          <line x1="1" y1="14" x2="7" y2="14" />
          <line x1="9" y1="8" x2="15" y2="8" />
          <line x1="17" y1="16" x2="23" y2="16" />
        </svg>
        <svg
          width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
          className="absolute transition-[opacity,transform] duration-300 ease-out"
          style={{ opacity: panelVisible ? 1 : 0, transform: panelVisible ? "none" : "rotate(90deg) scale(0.6)" }}
          aria-hidden="true"
        >
          <line x1="4" y1="4" x2="20" y2="20" />
          <line x1="20" y1="4" x2="4" y2="20" />
        </svg>
      </button>

      {open && (
        <>
          {isMobile && (
            <div
              className="fixed inset-0 z-50"
              style={{
                background: gloss ? "rgba(0, 0, 0, 0.15)" : "rgba(0, 0, 0, 0.5)",
                transition: "opacity 0.35s",
                opacity: panelVisible ? 1 : 0,
              }}
              onClick={closePanel}
            />
          )}

          <div
            ref={panelRef}
            className={
              isMobile
                ? "glass-surface fixed bottom-0 left-0 right-0 z-60 flex flex-col overflow-hidden text-xs"
                : "glass-surface fixed z-60 top-0 right-0 bottom-0 flex flex-col overflow-hidden text-xs"
            }
            style={{
              color: "var(--text-color)",
              ...(!flat ? {} : { backgroundColor: "var(--bg-color)" }),
              // In Flat, the drawer takes its own shade, and everything inside it that cuts out
              // the page colour (like the gap round a selected swatch) uses that shade instead
              ...(drawer && flat ? ({ "--bg-color": drawerBg, backgroundColor: drawerBg, width: DRAWER_WIDTH } as CSSProperties) : {}),
              ...(drawer && !flat ? { width: DRAWER_WIDTH } : {}),
              ...(isMobile
                ? {
                    transition: "opacity 0.35s, transform 0.35s",
                    opacity: panelVisible ? 1 : 0,
                    transform: panelVisible ? "translateY(0)" : "translateY(100%)",
                  }
                : {
                    // A drawer the full height of the screen, sliding in from the right edge
                    transition: `transform ${DRAWER_MS}ms ${DRAWER_EASE}`,
                    transform: panelVisible ? "translateX(0)" : "translateX(100%)",
                  }),
              ...(isMobile
                ? {
                    ...(!flat ? {} : { borderTop: "1px solid var(--border-color)" }),
                    borderRadius: "12px 12px 0 0",
                    maxHeight: "85vh",
                    ...(sheetHeight ? { height: sheetHeight } : {}),
                  }
                : {
                    // Only its inner edge shows; Frosted keeps its glass edge colour
                    borderWidth: "0 0 0 1px",
                    borderStyle: "solid",
                    ...(flat ? { borderColor: "var(--border-color)" } : {}),
                  }),
            }}
          >
            {/* A slim title bar; the button outside the drawer's edge closes it, as does Esc */}
            {drawer && (
              <div className="shrink-0 h-12 flex items-center justify-between px-5" style={{ borderBottom: "1px solid var(--border-color)" }}>
                <span className="tile-label">Make it yours</span>
                <span className="keycap-hint flex items-center gap-1.5 text-[11px] opacity-60">
                  Close <Keycap>Esc</Keycap>
                </span>
              </div>
            )}

            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pt-5">
            {panelContent}
            </div>

            {drawer ? drawerFooter : sheetFooter}
          </div>
        </>
      )}
    </>
  );
}
