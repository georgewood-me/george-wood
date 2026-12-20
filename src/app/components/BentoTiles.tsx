"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { createPortal } from "react-dom";
import { SoundWaves, useRecentTrack } from "./NowPlaying";
import { useNottingham, WEATHER_ICONS, WEATHER_LABELS } from "./Weather";
import { projects } from "./projects";
import { testimonials } from "./testimonials";
import { FilmCard, useRecentFilms } from "./Films";
import { PRESETS, centreOf } from "./ControlPanel";
import { WeatherBackdrop, DotGrid, ColourDrift } from "./TileBackdrops";
import { BlinkingEye, ClickingCursor, OnAirLight, Paintbrush, RadarPing, BeatingHeart, WavingHand } from "./LabelIcons";
import { BlurWords, blurDelay } from "./BlurIn";

function Tile({
  label,
  icon,
  aside,
  index,
  className = "",
  children,
}: {
  label?: string;
  icon?: ReactNode;
  aside?: ReactNode;
  index: number;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState<number | null>(null);

  // Marks the tile once it first comes into view, which starts its text blurring in. Tiles on
  // screen at load keep their stagger; ones reached by scrolling start straight away.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(performance.now() < 1500 ? index * 100 : 0);
        observer.disconnect();
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [index]);

  return (
    <section
      ref={ref}
      data-seen={seen !== null || undefined}
      className={`bento-tile relative flex flex-col px-(--tile-px) py-(--tile-py) bg-(--bg-color) ${className}`}
      style={{ "--tile-delay": `${index * 100}ms`, "--seen-delay": `${seen ?? 0}ms` } as CSSProperties}
    >
      {label && (
        <div className="relative flex items-center justify-between min-h-6">
          <span className="flex items-center gap-2">
            {icon}
            <span className="tile-label">
              <BlurWords text={label} />
            </span>
          </span>
          {aside}
        </div>
      )}
      {children}
    </section>
  );
}

function Identity() {
  return (
    // Always marked as seen, so it comes into focus as soon as the page loads
    <div className="flex items-center gap-3" data-seen>
      <div className="blur-in glass-poster image-edge" style={{ borderRadius: 4, overflow: "hidden", boxShadow: "0 2px 8px rgba(0, 0, 0, 0.15)" }}>
        <Image src="/images/avatar.png" alt="George Wood" width={40} height={40} className="block" />
      </div>
      <div>
        <p className="font-medium text-sm leading-snug">
          <BlurWords text="George Wood" start={60} />
        </p>
        <p className="text-sm opacity-80 leading-snug">
          <BlurWords text="Product Designer at Stripe" start={120} />
        </p>
      </div>
    </div>
  );
}

// The intro's identity row, pinned to the top; its background fades in once the page scrolls under it
export function PageHeader() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-40 h-0">
      <div className="absolute inset-x-0 top-0 h-20 flex items-center px-(--tile-px) pointer-events-none">
        <div
          aria-hidden="true"
          className="frost header-frost absolute inset-0 border-b border-r transition-opacity duration-300 ease-out"
          style={{ opacity: scrolled ? 1 : 0 }}
        />
        <div className="relative">
          <Identity />
        </div>
      </div>
    </header>
  );
}

// Stripe's wordmark set inline in the intro, in the text colour so it follows the panel.
// Sized in ems so its lowercase letters match Inter's x-height, with its baseline (y 20 of 25) on the text's.
// The hidden word keeps it readable to screen readers and in copied text.
function StripeWordmark() {
  return (
    <span className="whitespace-nowrap">
      <svg
        viewBox="0 0 60 25"
        aria-hidden="true"
        className="inline-block h-[0.94em] w-auto fill-current"
        style={{ verticalAlign: "-0.19em" }}
      >
        <path d="M59.64 14.28h-8.06c.19 1.93 1.6 2.55 3.2 2.55 1.64 0 2.96-.37 4.05-.95v3.32a8.33 8.33 0 0 1-4.56 1.1c-4.01 0-6.83-2.5-6.83-7.48 0-4.19 2.39-7.52 6.3-7.52 3.92 0 5.96 3.28 5.96 7.5 0 .4-.04 1.26-.06 1.48zm-5.92-5.62c-1.03 0-2.17.73-2.17 2.58h4.25c0-1.85-1.07-2.58-2.08-2.58zM40.95 20.3c-1.44 0-2.32-.6-2.9-1.04l-.02 4.63-4.12.87V5.57h3.76l.08 1.02a4.7 4.7 0 0 1 3.23-1.29c2.9 0 5.62 2.6 5.62 7.4 0 5.23-2.7 7.6-5.65 7.6zM40 8.95c-.95 0-1.54.34-1.97.81l.02 6.12c.4.44.98.78 1.95.78 1.52 0 2.54-1.65 2.54-3.87 0-2.15-1.04-3.84-2.54-3.84zM28.24 5.57h4.13v14.44h-4.13V5.57zm0-4.7L32.37 0v3.36l-4.13.88V.88zm-4.32 9.35v9.79H19.8V5.57h3.7l.12 1.22c1-1.77 3.07-1.41 3.62-1.22v3.79c-.52-.17-2.29-.43-3.32.86zm-8.55 4.72c0 2.43 2.6 1.68 3.12 1.46v3.36c-.55.3-1.54.54-2.89.54a4.15 4.15 0 0 1-4.27-4.24l.01-13.17 4.02-.86v3.54h3.14V9.1h-3.13v5.85zm-4.91.7c0 2.97-2.31 4.66-5.73 4.66a11.2 11.2 0 0 1-4.46-.93v-3.93c1.38.75 3.1 1.31 4.46 1.31.92 0 1.53-.24 1.53-1C6.26 13.77 0 14.51 0 9.95 0 7.04 2.28 5.3 5.62 5.3c1.36 0 2.72.2 4.09.75v3.88a9.23 9.23 0 0 0-4.1-1.06c-.86 0-1.44.25-1.44.9 0 1.85 6.29.97 6.29 5.88z" />
      </svg>
      <span className="sr-only">Stripe</span>
    </span>
  );
}

export function IntroTile({ index }: { index: number }) {
  return (
    <Tile index={index} className="col-span-2 lg:row-span-2">
      <div className="h-10" aria-hidden="true" />
      <div className="mt-auto pt-16 sm:pt-20 xl:pt-28">
        <p className="text-2xl sm:text-[28px] xl:text-[32px] font-medium leading-[1.2] text-balance" style={{ letterSpacing: "-0.02em" }}>
          <BlurWords text="I work in Extensibility at" />{" "}
          <span className="blur-in inline-block" style={blurDelay(5 * 28)}>
            <StripeWordmark />,
          </span>{" "}
          <BlurWords text="helping to shape how developers and users extend our platform with apps and extensions." start={6 * 28} />
        </p>
        <div className="mt-10 grid sm:grid-cols-2 gap-6 sm:gap-8 text-sm leading-relaxed opacity-80">
          <p>
            <BlurWords text="I previously spent over 15 years working in agencies, specialising in designing ecommerce platforms and the tools that let brands build and curate campaigns their own way." start={400} />
          </p>
          <p>
            <BlurWords text="Across all of that, what’s stayed consistent is a focus on the people actually using the thing – and a habit of noticing the small stuff that’s easy to overlook but ends up mattering." start={550} />
          </p>
        </div>
      </div>
    </Tile>
  );
}

export function NowPlayingTile({ index }: { index: number }) {
  const track = useRecentTrack();
  return (
    <Tile index={index} label={track?.nowPlaying ? "Listening to" : "Last played"} icon={<OnAirLight live={!!track?.nowPlaying} />} className="col-span-1 min-h-60 xl:min-h-72">
      <div className="relative z-10 mt-auto pt-4">
        <div className="pop-in relative w-14 h-14" style={blurDelay(100)}>
          {/* A record that slides out of the sleeve once the track loads, and spins while it's playing */}
          {track?.imageLarge && (
            <div className={`vinyl ${track.nowPlaying ? "vinyl-spin" : ""}`} aria-hidden="true">
              <div className="vinyl-disc">
                <span className="vinyl-label" style={{ backgroundImage: `url(${track.imageLarge})` }} />
              </div>
              <span className="vinyl-sheen" />
            </div>
          )}
          {/* The sleeve opens the track on Spotify, when there's a link */}
          <a
            href={track?.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={track?.url ? `Open ${track.title} on Spotify` : undefined}
            className={`image-edge relative w-14 h-14 rounded-[4px] overflow-hidden flex items-center justify-center ${track?.url ? "transition-transform duration-300 hover:-rotate-3 hover:scale-105" : "pointer-events-none"}`}
            // Opaque while the art loads, so the record and sound waves don't show through
            style={{ boxShadow: "2px 0 6px rgba(0, 0, 0, 0.25)", background: "color-mix(in srgb, var(--text-color) 10%, var(--bg-color))" }}
          >
            {track?.imageLarge ? (
              <img src={track.imageLarge} alt="" className="w-full h-full object-cover" />
            ) : (
              <svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: 0.4 }}>
                <circle cx="8" cy="18" r="4" />
                <path d="M12 18V2l7 4" />
              </svg>
            )}
          </a>
        </div>
        <div className="blur-in" style={blurDelay(150)}>
          <p className="mt-3 text-base font-medium leading-snug line-clamp-2">{track?.title ?? "\u00a0"}</p>
          <p className="text-sm leading-snug opacity-80 truncate">{track?.artist ?? "\u00a0"}</p>
        </div>
      </div>
      <div className="tile-backdrop absolute inset-0" style={{ maskImage: "linear-gradient(to top, black, transparent 90%)" }}>
        <SoundWaves />
      </div>
    </Tile>
  );
}

export function ClockTile({ index }: { index: number }) {
  const { time, weather } = useNottingham();
  const Icon = weather ? WEATHER_ICONS[weather.type] : null;
  return (
    <Tile index={index} label="Nottingham, UK" icon={<RadarPing />} className="col-span-1 min-h-60 xl:min-h-72 overflow-hidden">
      <div className="tile-backdrop absolute inset-0">
        <WeatherBackdrop type={weather?.type ?? null} />
      </div>
      <div className="blur-in relative mt-auto" style={blurDelay(150)}>
        <p className="text-[40px] min-[375px]:text-[44px] sm:text-5xl font-medium leading-none tabular-nums" style={{ letterSpacing: "-0.03em" }}>
          {time || " "}
        </p>
        <p className="mt-3 flex items-center gap-1.5 text-sm leading-snug opacity-80 tabular-nums min-h-5">
          {weather && Icon && (
            <>
              <Icon />
              <span>{weather.temp}°C</span>
              <span className="hidden sm:inline">· {WEATHER_LABELS[weather.type]}</span>
            </>
          )}
        </p>
      </div>
    </Tile>
  );
}

const contactLinks = [
  { label: "Email", href: "mailto:georgewood.me@gmail.com" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/georgewood-me/" },
  { label: "X", href: "https://x.com/georgewood_me" },
];

export function ContactTile({ index }: { index: number }) {
  return (
    <Tile index={index} label="Say hello" icon={<WavingHand />} className="col-span-2 sm:col-span-1">
      <div className="tile-backdrop absolute inset-0">
        <DotGrid />
      </div>
      <ul className="relative mt-auto pt-4">
        {contactLinks.map((link, i) => (
          <li key={link.label} className="blur-in" style={blurDelay(150 + i * 60)}>
            <a
              href={link.href}
              {...(link.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="block py-2.5 sm:py-1 text-xl font-medium leading-[1.2] opacity-80 hover:opacity-100 transition-opacity"
            >
              {link.label} ↗
            </a>
          </li>
        ))}
      </ul>
    </Tile>
  );
}

export function MakeItYoursTile({ index }: { index: number }) {
  const [bg, setBg] = useState(PRESETS[0]);

  useEffect(() => {
    const onChange = (e: Event) => setBg((e as CustomEvent<{ bg: string }>).detail.bg);
    window.addEventListener("controls:change", onChange);
    return () => window.removeEventListener("controls:change", onChange);
  }, []);

  return (
    <Tile index={index} label="Make it yours" icon={<Paintbrush />} className="col-span-2 sm:col-span-1 overflow-hidden">
      <div className="tile-backdrop absolute inset-0">
        <ColourDrift />
      </div>
      <p className="relative mt-4 text-sm leading-normal opacity-80">
        <BlurWords text="Redesign my site. I won’t take it personally." start={150} />
      </p>
      <div className="relative mt-auto pt-6 grid grid-cols-8 gap-2">
        {PRESETS.map((color, i) => (
          <button
            key={color}
            data-swatch
            onClick={(e) => window.dispatchEvent(new CustomEvent("controls:set-bg", { detail: { color, ...centreOf(e.currentTarget) } }))}
            className="glass-swatch pop-in aspect-square"
            aria-label={`Set background to ${color}`}
            aria-pressed={bg.toLowerCase() === color.toLowerCase()}
            style={{
              ...blurDelay(300 + i * 40),
              background: color,
              borderRadius: 3,
              border: "1px solid var(--border-color)",
              boxShadow: `0 0 0 2px var(--bg-color), 0 0 0 3px ${bg.toLowerCase() === color.toLowerCase() ? "color-mix(in srgb, var(--text-color) 60%, transparent)" : "transparent"}`,
            }}
          />
        ))}
      </div>
      <button
        onClick={() => window.dispatchEvent(new Event("controls:open"))}
        className="glass-btn glass-surface relative mt-4 h-11 sm:h-9 flex items-center justify-center gap-1.5 rounded-[4px] text-xs opacity-80 hover:opacity-100 transition-opacity"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <line x1="4" y1="21" x2="4" y2="3" />
          <line x1="12" y1="21" x2="12" y2="3" />
          <line x1="20" y1="21" x2="20" y2="3" />
          <line x1="1" y1="14" x2="7" y2="14" />
          <line x1="9" y1="8" x2="15" y2="8" />
          <line x1="17" y1="16" x2="23" y2="16" />
        </svg>
        More controls
      </button>
    </Tile>
  );
}

// A screenshot that trails the cursor while it's over a project row, on devices with a mouse.
// It lives on <body>: the tiles animate with transforms, which would trap a fixed element.
function WorkPreview({ active }: { active: number | null }) {
  const ref = useRef<HTMLDivElement>(null);
  // Images load on the first hover, so visitors who never hover don't download them
  const [armed, setArmed] = useState(false);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (active !== null) setArmed(true);
  }, [active]);

  // Eases towards the pointer rather than snapping to it
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const target = { x: -999, y: -999 };
    const pos = { x: -999, y: -999 };
    let frame = 0;
    // Runs only until it has caught up with the pointer
    const tick = () => {
      pos.x += (target.x - pos.x) * 0.18;
      pos.y += (target.y - pos.y) * 0.18;
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      frame = Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) > 0.5 ? requestAnimationFrame(tick) : 0;
    };
    const onMove = (e: PointerEvent) => {
      // Beside the cursor, flipping to its left near the right edge of the screen
      const w = el.offsetWidth;
      target.x = e.clientX + 24 + w > window.innerWidth ? e.clientX - 24 - w : e.clientX + 24;
      target.y = Math.min(Math.max(e.clientY - el.offsetHeight / 2, 12), window.innerHeight - el.offsetHeight - 12);
      if (pos.x === -999) Object.assign(pos, target);
      if (!frame) frame = requestAnimationFrame(tick);
    };
    window.addEventListener("pointermove", onMove);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(frame);
    };
  }, [mounted]);

  if (!mounted) return null;
  return createPortal(
    <div ref={ref} className="work-preview fixed left-0 top-0 z-30 pointer-events-none" aria-hidden="true">
      {armed &&
        projects.map((project, i) =>
          project.preview ? (
            <div key={project.name} className="work-preview-card image-edge" data-active={active === i || undefined}>
              <Image src={project.preview} alt="" fill sizes="360px" className="object-cover" />
            </div>
          ) : null,
        )}
    </div>,
    document.body,
  );
}

export function WorkTile({ index }: { index: number }) {
  const [active, setActive] = useState<number | null>(null);
  return (
    <Tile index={index} label="Selected work" icon={<ClickingCursor />} className="col-span-2">
      <WorkPreview active={active} />
      {/* Rows share any spare height evenly, so the list lines up with the tile beside it */}
      <ul id="work-list" className="flex flex-col flex-1 mt-6 -mx-(--tile-px) -mb-(--tile-py)" onPointerLeave={() => setActive(null)}>
        {projects.map((project, i) => (
          <li
            key={project.name}
            className="flex flex-1 items-center justify-between gap-3 px-(--tile-px) py-4"
            style={{ borderTop: "1px solid var(--border-color)" }}
            onPointerEnter={(e) => setActive(e.pointerType === "mouse" && project.preview ? i : null)}
          >
            <div
              className="blur-in flex flex-1 items-center gap-2 min-w-0 overflow-hidden"
              style={{ ...blurDelay(150 + i * 50), maskImage: "linear-gradient(to right, black calc(100% - 24px), transparent)" }}
            >
              <span className="text-sm font-medium leading-snug shrink-0">{project.name}</span>
              {project.awards.map((award) => (
                <span key={award} className="text-xs opacity-50 shrink-0 whitespace-nowrap">
                  {award}
                </span>
              ))}
            </div>
            {project.disabled ? (
              <span className="blur-in text-sm opacity-50 shrink-0" style={blurDelay(150 + i * 50)}>Archived</span>
            ) : (
              <a
                href={project.url}
                target="_blank"
                rel="noopener noreferrer"
                className="blur-in -my-4 py-4 text-sm opacity-80 hover:opacity-100 transition-opacity shrink-0"
                style={blurDelay(150 + i * 50)}
              >
                View site ↗
              </a>
            )}
          </li>
        ))}
      </ul>
    </Tile>
  );
}

export function KindWordsTile({ index }: { index: number }) {
  const [current, setCurrent] = useState(0);
  const count = testimonials.length;
  const step = (delta: number) => setCurrent((c) => (c + delta + count) % count);

  // Quotes move on by themselves: a line fills along the control strip and the next quote shows
  // when it's full. It waits while the tile is off screen, hovered or focused.
  const tileRef = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(false);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    // The wrapper has no box of its own, so watch the tile around it
    const el = tileRef.current?.closest(".bento-tile");
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.4 });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const pad = (n: number) => String(n).padStart(2, "0");
  const arrow = "relative w-14 flex items-center justify-center border-l opacity-80 hover:opacity-100 transition-opacity";
  const rule = { borderColor: "var(--border-color)" };

  // On desktop this tile sits beside Selected work, so its control strip takes the height of a
  // work row. The rows stretch with this tile, which includes the strip, so the measurement is
  // rounded to whole pixels; the two settle within a frame or two rather than chasing each other.
  const [stripHeight, setStripHeight] = useState<number | null>(null);
  useEffect(() => {
    const list = document.getElementById("work-list");
    if (!list) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const sync = () => {
      const row = list.firstElementChild?.getBoundingClientRect().height;
      setStripHeight(desktop.matches && row ? Math.round(row) : null);
    };
    const observer = new ResizeObserver(sync);
    observer.observe(list);
    desktop.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      desktop.removeEventListener("change", sync);
    };
  }, []);

  return (
    <Tile index={index} label="Kind words" icon={<BeatingHeart />} className="col-span-2">
      <div
        ref={tileRef}
        className="contents"
        onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
        onPointerLeave={() => setHeld(false)}
        onFocus={() => setHeld(true)}
        onBlur={() => setHeld(false)}
      >
      {/* Every quote sits in the same cell so the tile is always as tall as the longest one */}
      <div className="relative grid flex-1 mt-8">
        {testimonials.map((t, i) => (
          <figure
            key={t.name}
            aria-hidden={i !== current}
            className="flex flex-col justify-between transition-opacity duration-300"
            style={{ gridArea: "1 / 1", opacity: i === current ? 1 : 0, pointerEvents: i === current ? "auto" : "none" }}
          >
            <blockquote className="text-[15px] sm:text-base leading-relaxed max-w-[60ch]">
              <BlurWords text={t.quote} start={150} />
            </blockquote>
            <figcaption className="blur-in flex items-end justify-between gap-4 mt-10" style={blurDelay(900)}>
              <div>
                <p className="text-sm font-medium leading-snug">{t.name}</p>
                <p className="text-xs opacity-50 mt-0.5">{t.role}</p>
              </div>
              {t.logo && (
                <Image src={t.logo} alt="" width={100} height={24} className="opacity-70" style={{ filter: "invert(var(--svg-invert))" }} />
              )}
            </figcaption>
          </figure>
        ))}
      </div>

      {/* Controls sit in a ruled strip along the foot of the tile, like the grid around it */}
      <div className="relative flex h-14 -mx-(--tile-px) -mb-(--tile-py) mt-10 border-t" style={{ ...rule, ...(stripHeight ? { height: stripHeight } : {}) }}>
        <span
          key={current}
          className="quote-timer"
          aria-hidden="true"
          style={{ animationPlayState: inView && !held ? "running" : "paused" }}
          onAnimationEnd={() => step(1)}
        />
        <span className="tile-label flex items-center px-(--tile-px) mr-auto tabular-nums" aria-live="polite">
          {pad(current + 1)} / {pad(count)}
        </span>
        <button onClick={() => step(-1)} className={arrow} style={rule} aria-label="Previous quote">
          <img src="/images/left.svg" alt="" width={16} height={10} style={{ filter: "invert(var(--svg-invert))" }} />
        </button>
        <button onClick={() => step(1)} className={arrow} style={rule} aria-label="Next quote">
          <img src="/images/right.svg" alt="" width={16} height={10} style={{ filter: "invert(var(--svg-invert))" }} />
        </button>
      </div>
      </div>
    </Tile>
  );
}

export function FilmsTile({ index }: { index: number }) {
  const films = useRecentFilms();
  if (films.length === 0) return null;

  return (
    <Tile
      index={index}
      label="Recently watched"
      icon={<BlinkingEye />}
      className="col-span-2 lg:col-span-4"
      aside={
        <a
          href="https://letterboxd.com/Woody7Figure/"
          target="_blank"
          rel="noopener noreferrer"
          className="-my-3 py-3 text-sm opacity-80 hover:opacity-100 transition-opacity"
        >
          Letterboxd ↗
        </a>
      }
    >
      <div className="relative mt-6 grid grid-cols-3 sm:grid-cols-6 gap-3 xl:gap-4">
        {films.map((film, i) => (
          <div key={film.url} className="blur-in" style={blurDelay(150 + i * 60)}>
            <FilmCard film={film} />
          </div>
        ))}
      </div>
    </Tile>
  );
}
