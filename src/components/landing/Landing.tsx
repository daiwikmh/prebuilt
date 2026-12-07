"use client";

import Link from "next/link";
import { Inter_Tight, Newsreader } from "next/font/google";
import { useEffect, useRef, useState } from "react";
import { drawBlueprint } from "./blueprint";
import { startTear } from "./tear";
import "./landing.css";

const sans = Inter_Tight({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--lp-sans" });
const serif = Newsreader({ subsets: ["latin"], axes: ["opsz"], variable: "--lp-serif" });

const SKY_FULL =
  "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261130_093712_934889a1-5507-486a-85e0-31c87bb725b2.png&w=2400&q=88";
const SKY_SMALL =
  "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261130_093712_934889a1-5507-486a-85e0-31c87bb725b2.png&w=640&q=70";
const NIGHT =
  "https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261130_094037_b5fcf34f-3245-4e3e-9e1d-9d2a2d441bf9.png&w=2400&q=88";

interface Bar {
  label: string;
  value: string;
  h: number;
}

interface Tab {
  name: string;
  heading: string;
  body: string;
  items: string[];
  image: string;
  tag: string;
  bars: Bar[];
  highlight: number;
  line: number;
}

const TABS: Tab[] = [
  {
    name: "Prompt",
    heading: "Describe it. Edit what comes back.",
    body: "A language model returns a validated room spec, and a deterministic solver turns it into walls, floors, roofs, doors and windows you can still move one by one.",
    items: ["Schema-checked", "Stated defaults", "Retry on bad JSON", "Region regenerate"],
    image: "/landing/prompt.png",
    tag: "Nodes",
    bars: [
      { label: "Wall", value: "53", h: 100 },
      { label: "Floor", value: "7", h: 13 },
      { label: "Roof", value: "6", h: 11 },
      { label: "Door", value: "7", h: 13 },
      { label: "Window", value: "6", h: 11 },
    ],
    highlight: 0,
    line: 60,
  },
  {
    name: "Floor plan",
    heading: "Turn a drawing into geometry",
    body: "Upload a PNG, JPG or PDF plan, mark one known dimension, and OpenCV extracts walls, openings and rooms at real scale, extruded to 3D.",
    items: ["Canny and Hough", "Scale calibration", "Door and window gaps", "Room polygons"],
    image: "/landing/plan.png",
    tag: "Plan nodes",
    bars: [
      { label: "Wall", value: "7", h: 100 },
      { label: "Floor", value: "2", h: 29 },
      { label: "Door", value: "1", h: 14 },
    ],
    highlight: 0,
    line: 55,
  },
  {
    name: "Materials",
    heading: "Procedural finishes you can tune",
    body: "Brick, timber, glass, concrete, stone, plaster and metal are parametric PBR materials. Colour, roughness, normal strength and tiling update live.",
    items: ["Live sliders", "Per-node material", "PBR metal-rough", "No texture files"],
    image: "/landing/materials.png",
    tag: "Roughness",
    bars: [
      { label: "Brick", value: "0.85", h: 85 },
      { label: "Timber", value: "0.60", h: 60 },
      { label: "Glass", value: "0.05", h: 5 },
      { label: "Concrete", value: "0.90", h: 90 },
      { label: "Stone", value: "0.80", h: 80 },
      { label: "Plaster", value: "0.95", h: 95 },
      { label: "Metal", value: "0.35", h: 35 },
    ],
    highlight: 5,
    line: 50,
  },
  {
    name: "Export",
    heading: "Take the scene anywhere",
    body: "Present with saved camera views and a first-person walkthrough, then export GLB, OBJ or FBX from the same scene graph.",
    items: ["GLB validated", "OBJ", "ASCII FBX", "Walkthrough mode"],
    image: "/landing/export.png",
    tag: "KB",
    bars: [
      { label: "GLB", value: "19.4", h: 73 },
      { label: "OBJ", value: "26.7", h: 100 },
      { label: "FBX", value: "24.7", h: 93 },
    ],
    highlight: 0,
    line: 45,
  },
];

const STACK = ["three.js", "R3F", "OpenCV", "Supabase", "glTF 2.0", "Next.js", "PostgreSQL"];

const AUTO_MS = 4200;

export function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const heroCanvas = useRef<HTMLCanvasElement>(null);
  const nightCanvas = useRef<HTMLCanvasElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(0);
  const [swapping, setSwapping] = useState(false);
  const [auto, setAuto] = useState(true);
  const [paused, setPaused] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [webgl, setWebgl] = useState(true);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const stops: Array<() => void> = [];
    let gone = false;
    const hero = heroCanvas.current;
    const night = nightCanvas.current;
    const boot = async () => {
      if (hero) {
        const stop = await startTear({
          canvas: hero,
          mode: "hero",
          skyUrl: SKY_FULL,
          underCanvas: drawBlueprint(),
          tearLife: 2.8,
          reduced,
        });
        if (gone) stop?.();
        else if (stop) stops.push(stop);
        else setWebgl(false);
      }
      if (night) {
        const stop = await startTear({
          canvas: night,
          mode: "band",
          skyUrl: SKY_FULL,
          underUrl: NIGHT,
          tearLife: 3.6,
          reduced,
        });
        if (gone) stop?.();
        else if (stop) stops.push(stop);
      }
    };
    boot();
    const onFirstMove = () => {
      hint.current?.classList.add("lp-hint-off");
    };
    hero?.addEventListener("pointermove", onFirstMove, { once: true });
    return () => {
      gone = true;
      stops.forEach((s) => s());
    };
  }, []);

  useEffect(() => {
    const els = root.current?.querySelectorAll<HTMLElement>("[data-reveal]");
    if (!els) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("lp-in");
            io.unobserve(e.target);
          }
        });
      },
      { threshold: 0.15 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (active === shown) return;
    setSwapping(true);
    const t = setTimeout(() => {
      setShown(active);
      setSwapping(false);
    }, 260);
    return () => clearTimeout(t);
  }, [active, shown]);

  const pick = (i: number) => {
    setAuto(false);
    setActive(i);
  };

  const tab = TABS[shown];

  return (
    <div ref={root} className={`lp-root ${sans.variable} ${serif.variable}`}>
      <div className="lp-sheet">
        <section className="lp-hero" style={webgl ? undefined : { backgroundImage: `url(${SKY_SMALL})` }}>
          <canvas ref={heroCanvas} className="lp-canvas" aria-hidden />
          <nav className="lp-nav">
            <div className="lp-brand">
              <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
                <path d="M2 20V10A8 8 0 0 1 10 2h10" fill="none" stroke="#14161c" strokeWidth="2.2" />
              </svg>
              <span>prebuild</span>
              <button className="lp-menu" aria-label="Menu">
                <i />
                <i />
              </button>
            </div>
            <div className="lp-nav-right">
              <Link href="/login" className="lp-signin">
                Guest login
              </Link>
              <Link href="/dashboard" className="lp-cta">
                Open Studio
              </Link>
            </div>
          </nav>
          <div ref={hint} className="lp-hint">
            Move to tear the sky
          </div>
        </section>

        <section className="lp-intro">
          <div className="lp-proof" data-reveal>
            <span className="lp-rule" />
            <span className="lp-proof-text">Prompt, floor plan or manual: one editable scene graph</span>
            <span className="lp-rule lp-rule-r" />
          </div>
          <h1 className="lp-h1">
            <span className="lp-line" data-reveal>
              <span>From Idea to</span>
            </span>
            <span className="lp-line" data-reveal>
              <span style={{ transitionDelay: "90ms" }}>3D Scene</span>
            </span>
          </h1>
        </section>

        <section className="lp-strip" aria-label="Built on">
          <div className="lp-track">
            {[0, 1, 2].flatMap((c) =>
              STACK.map((name, i) => (
                <div key={`${c}-${i}`} className={`lp-cell lp-w${i}`}>
                  {name}
                </div>
              )),
            )}
          </div>
        </section>

        <section className="lp-features">
          <div className="lp-col">
            <div
              className="lp-tabs"
              data-reveal
              onMouseEnter={() => setPaused(true)}
              onMouseLeave={() => setPaused(false)}
            >
              <span className="lp-slab" style={{ transform: `translateX(${active * 100}%)` }} />
              {TABS.map((t, i) => (
                <button key={t.name} className={i === active ? "lp-tab lp-tab-on" : "lp-tab"} onClick={() => pick(i)}>
                  {t.name}
                  {i === active && auto && (
                    <span
                      key={`${active}-${paused}`}
                      className="lp-progress"
                      style={{ animationPlayState: paused ? "paused" : "running", animationDuration: `${AUTO_MS}ms` }}
                      onAnimationEnd={() => setActive((a) => (a + 1) % TABS.length)}
                    />
                  )}
                </button>
              ))}
            </div>
            <div className={swapping ? "lp-swap lp-swap-out" : "lp-swap"}>
              <h2 className="lp-h2" data-reveal>
                {tab.heading}
              </h2>
              <p className="lp-p" data-reveal style={{ transitionDelay: "60ms" }}>
                {tab.body}
              </p>
            </div>
            <ul className="lp-items">
              {tab.items.map((label, i) => (
                <li key={label} data-reveal style={{ transitionDelay: `${i * 70}ms` }}>
                  <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
                    <path d="M3 11h16M11 3v16" fill="none" stroke="#2b8bf2" strokeWidth="1.6" />
                    <circle cx="11" cy="11" r="8" fill="none" stroke="#2b8bf2" strokeWidth="1.6" />
                  </svg>
                  <div>
                    <b>{label}</b>
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div
            className="lp-card"
            data-reveal
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setTilt({ x: ((e.clientX - r.left) / r.width - 0.5) * 2, y: ((e.clientY - r.top) / r.height - 0.5) * 2 });
            }}
            onMouseLeave={() => setTilt({ x: 0, y: 0 })}
          >
            {TABS.map((t, i) => (
              <img
                key={t.name}
                src={t.image}
                alt={`${t.name} in the studio`}
                className={i === shown ? "lp-shot lp-shot-on" : "lp-shot"}
                style={{ transform: `translate(${-tilt.x * 10}px, ${-tilt.y * 10}px) scale(1.04)` }}
              />
            ))}
            <div
              className="lp-glass"
              style={{ transform: `translate(${tilt.x * 14}px, ${tilt.y * 14}px) perspective(800px) rotateY(${tilt.x * 4}deg) rotateX(${-tilt.y * 4}deg)` }}
            >
              <div className="lp-chart">
                <div className="lp-bars">
                  <span className="lp-guide" style={{ bottom: `${tab.line}%` }}>
                    <em>{tab.tag}</em>
                  </span>
                  {tab.bars.map((b, i) => (
                    <div key={b.label} className="lp-bar-wrap">
                      <div
                        className={i === tab.highlight ? "lp-bar lp-bar-hl" : "lp-bar"}
                        style={{ height: `${b.h}%`, transitionDelay: `${i * 45}ms` }}
                        title={`${b.label} ${b.value}`}
                      />
                    </div>
                  ))}
                </div>
                <div className="lp-days">
                  {tab.bars.map((b) => (
                    <span key={b.label}>{b.label}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-night">
          <canvas ref={nightCanvas} className="lp-canvas" aria-hidden />
          <h2 className="lp-night-h">
            <span className="lp-line" data-reveal>
              <span>Present It</span>
            </span>
            <span className="lp-line" data-reveal>
              <span style={{ transitionDelay: "90ms" }}>Before It&apos;s Built</span>
            </span>
          </h2>
          <p className="lp-night-p">Save camera views, walk through the scene, and export it when the design is settled.</p>
          <Link href="/dashboard" className="lp-night-cta">
            Open Studio
          </Link>
        </section>

        <footer className="lp-foot">
          <span>© 2026 prebuild</span>
          <span>Minor project · Poornima University</span>
        </footer>
      </div>
    </div>
  );
}
