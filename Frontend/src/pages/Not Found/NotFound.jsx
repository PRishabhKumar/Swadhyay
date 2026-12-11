import { Component, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import "./styles/NotFoundStyles.css";

/**
 * Swadhyay · 404 (Jigyasa-safe) page — real 3D (three.js + react-three-fiber)
 * ------------------------------------------------------------------
 * Install once:
 *   npm i three @react-three/fiber        (React 18 → @react-three/fiber@^8, React 19 → ^9)
 *
 * A closed vedic book lies on the floor of a real 3D stone-and-wood chamber
 * lit by two diyas. The book settles, the hinged cover swings open around the
 * spine, four leaves BEND as they turn (per-frame curved geometry, real
 * shadows), and a beam of light grows out of the gutter with every leaf.
 * When the last leaf lands the beam flashes once, stabilises, and the
 * "page not found" line types itself in English → Hindi → Sanskrit →
 * Telugu → Marathi → Tamil.
 *
 * Usage in App.jsx:
 *   import SwadhyayNotFound from "./pages/NotFound";
 *   <Route path="*" element={<SwadhyayNotFound />} />
 */

/* ------------------------------------------------------------------ */
/*  COPY                                                               */
/* ------------------------------------------------------------------ */
const MESSAGES = [
  { code: "en", label: "English",  text: "This page could not be found", typeMs: 58, deleteMs: 26 },
  { code: "hi", label: "हिन्दी",    text: "यह पृष्ठ नहीं मिला",             typeMs: 78, deleteMs: 34 },
  { code: "sa", label: "संस्कृतम्", text: "एषः पृष्ठः न लब्धः",             typeMs: 82, deleteMs: 36 },
  { code: "te", label: "తెలుగు",    text: "ఈ పేజీ కనుగొనబడలేదు",            typeMs: 82, deleteMs: 36 },
  { code: "mr", label: "मराठी",    text: "हे पृष्ठ सापडले नाही",            typeMs: 78, deleteMs: 34 },
  { code: "ta", label: "தமிழ்",    text: "இந்தப் பக்கம் கிடைக்கவில்லை",    typeMs: 82, deleteMs: 36 },
];

/* ------------------------------------------------------------------ */
/*  TIMELINE — everything in seconds, measured from scene start        */
/*  (tweak here; START_DELAY must stay ≈ beamFull + a small beat)      */
/* ------------------------------------------------------------------ */
const T = {
  settle: 0.55,                     // book drops onto the floor
  coverStart: 0.65,                 // cover begins to swing
  coverDur: 1.1,                    // cover swing length
  flipStart: 1.35,                  // first leaf lifts
  flipGap: 0.28,                    // delay between leaves
  flipDur: [0.7, 0.78, 0.68, 0.75], // each leaf's own duration (organic)
  beamFull: 3.1,                    // beam complete + flash
};
const START_DELAY = 1800; // ms — typing starts while the book opens
const HOLD_MS = 1500;     // how long a finished line rests on screen
const GAP_MS = 320;       // beat between deleting a line and typing the next
const FLIPS = 4;

/* ------------------------------------------------------------------ */
/*  BOOK DIMENSIONS (world units)                                      */
/* ------------------------------------------------------------------ */
const W = 1.6;               // cover width
const H = 2.2;               // cover depth
const C = 0.035;             // board thickness
const BLOCK_H = 0.25;        // page-block thickness
const GAP = 0.012;           // visual thickness per leaf
const LEAF_L = W - 0.05;     // leaf length (spine → fore-edge)
const LEAF_H = H - 0.08;     // leaf depth
const SEG = 36;              // segments along a leaf (smooth bending)
const Q = BLOCK_H / 2 / FLIPS;                              // thickness moved per flipped leaf
const LEAF_Y1 = (i) => C + Q * (i + 1) + 0.003;            // landed on top of the growing left stack
const COVER_Y0 = 0.292 + FLIPS * GAP + 0.004;              // closed cover height

/* ------------------------------------------------------------------ */
/*  HELPERS                                                            */
/* ------------------------------------------------------------------ */
const REDUCED =
  typeof window !== "undefined" &&
  !!window.matchMedia &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const lerp = THREE.MathUtils.lerp;
const smooth = (p) => p * p * (3 - 2 * p);
const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const easeOutCubic = (p) => 1 - Math.pow(1 - p, 3);

/** scene time in seconds (jumps to the finished state for reduced motion) */
const now = (clock) => (REDUCED ? 99 : clock.elapsedTime);
const wall = (clock) => (REDUCED ? 0 : clock.elapsedTime);

/** 0 → 1 : how complete the beam is (cover + each leaf contribute) */
function beamProgress(t) {
  const cover = ease(clamp01((t - T.coverStart) / T.coverDur));
  let leaves = 0;
  for (let i = 0; i < FLIPS; i += 1) {
    const p = clamp01((t - (T.flipStart + i * T.flipGap)) / T.flipDur[i]);
    leaves += smooth(p);
  }
  return clamp01(0.1 * cover + 0.9 * (leaves / FLIPS));
}

/**
 * Thickness of the two page stacks over time.
 * The right stack gives up Q as each leaf lifts off, the left stack gains Q as
 * each leaf lands — so when the flipping ends both are exactly BLOCK_H / 2.
 */
function stackState(t) {
  let given = 0;
  let gained = 0;
  for (let i = 0; i < FLIPS; i += 1) {
    const p = clamp01((t - (T.flipStart + i * T.flipGap)) / T.flipDur[i]);
    given += Q * smooth(clamp01(p / 0.3));
    gained += Q * smooth(clamp01((p - 0.7) / 0.3));
  }
  return { Rh: BLOCK_H - given, Lh: gained };
}

/** one soft flash when the last leaf lands */
function flashAmount(t) {
  const f = T.beamFull - 0.1;
  if (t < f - 0.12) return 0;
  const rise = smooth(clamp01((t - (f - 0.12)) / 0.12));
  return rise * Math.exp(-Math.max(0, t - f) * 3.2);
}

/* ------------------------------------------------------------------ */
/*  PROCEDURAL TEXTURES (canvas → CanvasTexture, no external images)   */
/* ------------------------------------------------------------------ */
const DEV = '"Noto Serif Devanagari", "Tiro Devanagari Hindi", "Mangal", serif';
const CINZEL = '"Cinzel", "Cormorant Garamond", Georgia, serif';

const rnd = (a, b) => a + Math.random() * (b - a);

function makeCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")];
}

function toTexture(canvas, gl, repeat = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = gl.capabilities.getMaxAnisotropy();
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function speckle(ctx, w, h, n, maxA, light = false, size = 2) {
  for (let i = 0; i < n; i += 1) {
    ctx.fillStyle = light
      ? `rgba(255,240,210,${Math.random() * maxA})`
      : `rgba(0,0,0,${Math.random() * maxA})`;
    ctx.fillRect(Math.random() * w, Math.random() * h, rnd(1, size), rnd(1, size));
  }
}

function fitFont(ctx, text, maxW, size, weight, family) {
  let s = size;
  ctx.font = `${weight} ${s}px ${family}`;
  while (ctx.measureText(text).width > maxW && s > 18) {
    s -= 2;
    ctx.font = `${weight} ${s}px ${family}`;
  }
  return s;
}

const deva = (n) => String(n).replace(/\d/g, (d) => "०१२३४५६७८९"[d]);

/* verses printed on the pages (the originals are kept) */
const VERSES = [
  ["ॐ भूर्भुवः स्वः", "तत्सवितुर्वरेण्यं ।", "भर्गो देवस्य धीमहि ।", "धियो यो नः प्रचोदयात् ॥"],
  ["सह नाववतु । सह नौ भुनक्तु ।", "सह वीर्यं करवावहै ।", "तेजस्वि नावधीतमस्तु ।", "मा विद्विषावहै ॥"],
  ["असतो मा सद्गमय ।", "तमसो मा ज्योतिर्गमय ।", "मृत्योर्मा अमृतं गमय ॥"],
  ["कर्मण्येवाधिकारस्ते", "मा फलेषु कदाचन ।", "मा कर्मफलहेतुर्भूः", "मा ते सङ्गोऽस्त्वकर्मणि ॥"],
  ["ॐ पूर्णमदः पूर्णमिदं", "पूर्णात् पूर्णमुदच्यते ।", "पूर्णस्य पूर्णमादाय", "पूर्णमेवावशिष्यते ॥"],
  ["गुरुर्ब्रह्मा गुरुर्विष्णुः", "गुरुर्देवो महेश्वरः ।", "गुरुः साक्षात् परं ब्रह्म", "तस्मै श्रीगुरवे नमः ॥"],
  ["ॐ त्र्यम्बकं यजामहे", "सुगन्धिं पुष्टिवर्धनम् ।", "उर्वारुकमिव बन्धनान्", "मृत्योर्मुक्षीय मामृतात् ॥"],
  ["योगस्थः कुरु कर्माणि", "सङ्गं त्यक्त्वा धनञ्जय ।", "सिद्ध्यसिद्ध्योः समो भूत्वा", "समत्वं योग उच्यते ॥"],
  ["सह नाववतु । सह नौ भुनक्तु ।", "सह वीर्यं करवावहै ।", "तेजस्वि नावधीतमस्तु ।", "मा विद्विषावहै ॥"],
];

/** parchment page. side = which page of the spread it is drawn as */
function pageCanvas(side, lines, num) {
  const w = 768;
  const h = 1056;
  const [c, ctx] = makeCanvas(w, h);

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "#f3e5c3");
  g.addColorStop(1, "#e7d3a2");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 70; i += 1) {
    const rg = ctx.createRadialGradient(rnd(0, w), rnd(0, h), 0, rnd(0, w), rnd(0, h), rnd(60, 200));
    rg.addColorStop(0, `rgba(160,110,45,${rnd(0.02, 0.06)})`);
    rg.addColorStop(1, "rgba(160,110,45,0)");
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  }
  speckle(ctx, w, h, 5000, 0.1, false, 2);
  speckle(ctx, w, h, 2500, 0.18, true, 2);

  const edge = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75);
  edge.addColorStop(0, "rgba(120,80,30,0)");
  edge.addColorStop(1, "rgba(120,80,30,0.28)");
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);

  /* frame */
  ctx.strokeStyle = "rgba(150,100,35,0.85)";
  ctx.lineWidth = 3;
  ctx.strokeRect(52, 52, w - 104, h - 104);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = "rgba(150,100,35,0.6)";
  ctx.strokeRect(66, 66, w - 132, h - 132);
  ctx.fillStyle = "rgba(170,110,35,0.85)";
  [[52, 52], [w - 52, 52], [52, h - 52], [w - 52, h - 52]].forEach(([x, y]) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
  });

  /* text */
  const cx = w / 2 + (side === "right" ? 20 : -20);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(196,104,32,0.85)";
  ctx.font = `600 76px ${DEV}`;
  ctx.fillText("ॐ", cx, 170);

  ctx.strokeStyle = "rgba(150,100,35,0.6)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 120, 250);
  ctx.lineTo(cx + 120, 250);
  ctx.stroke();

  lines.forEach((line, idx) => {
    const size = fitFont(ctx, line, w - 190, 44, 500, DEV);
    ctx.font = `500 ${size}px ${DEV}`;
    ctx.fillStyle = "rgba(58,34,20,0.88)";
    ctx.fillText(line, cx, 350 + idx * 108);
  });

  ctx.font = `500 30px ${DEV}`;
  ctx.fillStyle = "rgba(125,72,30,0.8)";
  ctx.fillText("ॐ शान्तिः शान्तिः शान्तिः ॥", cx, h - 170);
  ctx.font = `500 32px ${DEV}`;
  ctx.fillText(deva(num), cx, h - 108);

  /* gutter shadow */
  const gx = side === "right" ? 0 : w;
  const dir = side === "right" ? 1 : -1;
  const gg = ctx.createLinearGradient(gx, 0, gx + dir * w * 0.2, 0);
  gg.addColorStop(0, "rgba(60,32,12,0.62)");
  gg.addColorStop(1, "rgba(60,32,12,0)");
  ctx.fillStyle = gg;
  ctx.fillRect(0, 0, w, h);

  return c;
}

function coverCanvas() {
  const w = 1024;
  const h = 1408;
  const [c, ctx] = makeCanvas(w, h);

  const base = ctx.createRadialGradient(w * 0.5, h * 0.42, 80, w * 0.5, h * 0.5, h * 0.78);
  base.addColorStop(0, "#7d262b");
  base.addColorStop(0.55, "#561519");
  base.addColorStop(1, "#33090d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  speckle(ctx, w, h, 16000, 0.16, false, 3);
  speckle(ctx, w, h, 9000, 0.09, true, 3);
  ctx.lineWidth = 1;
  for (let i = 0; i < 260; i += 1) {
    ctx.strokeStyle = `rgba(0,0,0,${rnd(0.03, 0.09)})`;
    const x = rnd(0, w);
    const y = rnd(0, h);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rnd(-26, 26), y + rnd(-26, 26));
    ctx.stroke();
  }

  const gold = ctx.createLinearGradient(0, 0, w, h);
  gold.addColorStop(0, "#f8de93");
  gold.addColorStop(0.35, "#c99434");
  gold.addColorStop(0.65, "#f3d27c");
  gold.addColorStop(1, "#9c6a1f");

  const emboss = (draw) => {
    ctx.save();
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 5;
    ctx.shadowBlur = 6;
    ctx.fillStyle = gold;
    ctx.strokeStyle = gold;
    draw();
    ctx.restore();
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = "#fff2c0";
    ctx.strokeStyle = "#fff2c0";
    ctx.translate(-1.5, -1.5);
    draw();
    ctx.restore();
  };

  /* borders */
  emboss(() => {
    ctx.lineWidth = 10;
    ctx.strokeRect(70, 70, w - 140, h - 140);
    ctx.lineWidth = 3;
    ctx.strokeRect(98, 98, w - 196, h - 196);
  });
  [[98, 98], [w - 98, 98], [98, h - 98], [w - 98, h - 98]].forEach(([x, y]) => {
    emboss(() => {
      ctx.beginPath();
      ctx.arc(x, y, 22, 0, Math.PI * 2);
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
    });
  });

  /* medallion with lotus petals */
  const mx = w / 2;
  const my = 520;
  emboss(() => {
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(mx, my, 230, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(mx, my, 208, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i += 1) {
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate((i / 16) * Math.PI * 2);
      ctx.beginPath();
      ctx.ellipse(0, -276, 14, 34, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  });

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  emboss(() => {
    ctx.font = `700 300px ${DEV}`;
    ctx.fillText("ॐ", mx, my + 6);
  });

  emboss(() => {
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(w * 0.24, 880);
    ctx.lineTo(w * 0.46, 880);
    ctx.moveTo(w * 0.54, 880);
    ctx.lineTo(w * 0.76, 880);
    ctx.stroke();
    ctx.save();
    ctx.translate(mx, 880);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-10, -10, 20, 20);
    ctx.restore();
  });

  emboss(() => {
    ctx.font = `700 150px ${DEV}`;
    ctx.fillText("स्वाध्याय", mx, 1030);
  });
  emboss(() => {
    ctx.font = `600 40px ${CINZEL}`;
    try { ctx.letterSpacing = "10px"; } catch { /* older browsers */ }
    ctx.fillText("SHLŌKA · SVĀDHYĀYA", mx, 1170);
    try { ctx.letterSpacing = "0px"; } catch { /* noop */ }
  });

  /* worn edges */
  const wear = ctx.createLinearGradient(0, 0, w, 0);
  wear.addColorStop(0, "rgba(0,0,0,0.35)");
  wear.addColorStop(0.06, "rgba(0,0,0,0)");
  wear.addColorStop(0.94, "rgba(0,0,0,0)");
  wear.addColorStop(1, "rgba(0,0,0,0.3)");
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, w, h);
  return c;
}

function endpaperCanvas() {
  const w = 1024;
  const h = 1408;
  const [c, ctx] = makeCanvas(w, h);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#d99a43");
  g.addColorStop(1, "#b9742a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i += 1) {
    ctx.strokeStyle = `rgba(${Math.random() > 0.5 ? "255,226,160" : "110,50,20"},${rnd(0.05, 0.16)})`;
    ctx.lineWidth = rnd(2, 8);
    ctx.beginPath();
    ctx.arc(rnd(0, w), rnd(0, h), rnd(60, 340), rnd(0, 6), rnd(0, 6) + 2);
    ctx.stroke();
  }
  speckle(ctx, w, h, 8000, 0.14, false, 2);
  ctx.strokeStyle = "rgba(255,226,150,0.8)";
  ctx.lineWidth = 6;
  ctx.strokeRect(60, 60, w - 120, h - 120);
  ctx.lineWidth = 2;
  ctx.strokeRect(84, 84, w - 168, h - 168);
  return c;
}

function pageEdgeCanvas() {
  const [c, ctx] = makeCanvas(32, 256);
  ctx.fillStyle = "#e6d3a6";
  ctx.fillRect(0, 0, 32, 256);
  for (let y = 0; y < 256; y += 2) {
    ctx.fillStyle = `rgba(110,75,30,${rnd(0.08, 0.34)})`;
    ctx.fillRect(0, y, 32, 1);
  }
  return c;
}

function woodCanvas() {
  const s = 1024;
  const [c, ctx] = makeCanvas(s, s);
  const rows = 8;
  const rh = s / rows;
  for (let r = 0; r < rows; r += 1) {
    let x = -rnd(0, 400);
    while (x < s) {
      const len = rnd(380, 760);
      const lum = rnd(0, 1);
      const col = `rgb(${Math.round(rnd(38, 62))},${Math.round(rnd(24, 38))},${Math.round(rnd(18, 28))})`;
      ctx.fillStyle = col;
      ctx.fillRect(x, r * rh, len, rh);
      for (let k = 0; k < 26; k += 1) {
        ctx.strokeStyle = `rgba(${lum > 0.5 ? "120,80,45" : "10,6,4"},${rnd(0.05, 0.14)})`;
        ctx.lineWidth = rnd(0.6, 2);
        const y = r * rh + rnd(3, rh - 3);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + len * 0.3, y + rnd(-4, 4), x + len * 0.6, y + rnd(-4, 4), x + len, y + rnd(-3, 3));
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(0,0,0,0.65)";
      ctx.fillRect(x, r * rh, 2.5, rh);
      x += len;
    }
    ctx.fillStyle = "rgba(0,0,0,0.7)";
    ctx.fillRect(0, r * rh, s, 2.5);
    ctx.fillStyle = "rgba(255,210,150,0.06)";
    ctx.fillRect(0, r * rh + 3, s, 1.5);
  }
  return c;
}

function wallCanvas() {
  const s = 1024;
  const [c, ctx] = makeCanvas(s, s);
  const g = ctx.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, "#1b1632");
  g.addColorStop(1, "#110e22");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  speckle(ctx, s, s, 14000, 0.12, false, 3);
  speckle(ctx, s, s, 6000, 0.06, true, 3);
  ctx.strokeStyle = "rgba(255,225,160,0.05)";
  ctx.lineWidth = 2;
  for (let y = 0; y <= s; y += 256) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(s, y);
    ctx.stroke();
    for (let x = (y / 256) % 2 ? 0 : 256; x < s; x += 512) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 256);
      ctx.stroke();
    }
  }
  return c;
}

function nicheCanvas() {
  const w = 512;
  const h = 768;
  const [c, ctx] = makeCanvas(w, h);
  const path = () => {
    ctx.beginPath();
    ctx.moveTo(40, h);
    ctx.lineTo(40, 300);
    ctx.arc(w / 2, 300, w / 2 - 40, Math.PI, 0);
    ctx.lineTo(w - 40, h);
    ctx.closePath();
  };
  path();
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "rgba(4,3,10,0.7)");
  g.addColorStop(1, "rgba(4,3,10,0.35)");
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = "rgba(245,199,107,0.4)";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.translate(0, 0);
  ctx.save();
  ctx.scale(0.92, 0.95);
  ctx.translate(20, 22);
  path();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(245,199,107,0.25)";
  ctx.stroke();
  ctx.restore();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 90px ${DEV}`;
  ctx.fillStyle = "rgba(245,199,107,0.2)";
  ctx.fillText("ॐ", w / 2, 250);
  return c;
}

function dotTexture(gl) {
  const [c, ctx] = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,244,214,1)");
  g.addColorStop(0.35, "rgba(255,214,140,0.55)");
  g.addColorStop(1, "rgba(255,200,110,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return toTexture(c, gl);
}

/* ------------------------------------------------------------------ */
/*  3D: THE ROOM                                                       */
/* ------------------------------------------------------------------ */
function Diya({ position, seed }) {
  const flame = useRef();
  const glow = useRef();
  const light = useRef();
  const gl = useThree((s) => s.gl);
  const dot = useMemo(() => dotTexture(gl), [gl]);

  useFrame(({ clock }) => {
    const t = now(clock);
    const rt = wall(clock);
    const f = 1 + 0.08 * Math.sin(rt * 9 + seed) + 0.05 * Math.sin(rt * 23 + seed * 2);
    const warm = smooth(clamp01(t / 1.2));
    if (flame.current) flame.current.scale.set(0.55 / f, 1.35 * f, 0.55 / f);
    if (glow.current) glow.current.material.opacity = 0.75 * warm * (0.9 + 0.1 * f);
    if (light.current) light.current.intensity = 7.5 * f * warm;
  });

  return (
    <group position={position}>
      <mesh position={[0, 0.13, 0]} scale={[1, 0.5, 1]} castShadow receiveShadow>
        <sphereGeometry args={[0.2, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2]} />
        <meshStandardMaterial color="#8a4a22" roughness={0.8} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 0.132, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.17, 28]} />
        <meshStandardMaterial color="#d79a3a" emissive="#a8601a" emissiveIntensity={0.6} roughness={0.3} />
      </mesh>
      <mesh ref={flame} position={[0, 0.25, 0]}>
        <sphereGeometry args={[0.07, 16, 16]} />
        <meshBasicMaterial color="#ffd27a" toneMapped={false} />
      </mesh>
      <sprite ref={glow} position={[0, 0.26, 0]} scale={[1.3, 1.3, 1]}>
        <spriteMaterial map={dot} color="#ffb04a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
      <pointLight ref={light} position={[0, 0.4, 0]} color="#ff9a3c" intensity={0} distance={11} decay={2} />
    </group>
  );
}

function Room() {
  const gl = useThree((s) => s.gl);
  const tex = useMemo(() => {
    const floor = toTexture(woodCanvas(), gl, true);
    floor.repeat.set(3.2, 2.7);
    const wallT = toTexture(wallCanvas(), gl, true);
    wallT.repeat.set(3, 1.5);
    const niche = toTexture(nicheCanvas(), gl);
    return { floor, wallT, niche };
  }, [gl]);

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 1.25]} receiveShadow>
        <planeGeometry args={[16, 13.5]} />
        <meshStandardMaterial map={tex.floor} roughness={0.42} metalness={0.14} />
      </mesh>
      <mesh position={[0, 4, -5.5]} receiveShadow>
        <planeGeometry args={[16, 8]} />
        <meshStandardMaterial map={tex.wallT} roughness={0.95} />
      </mesh>
      <mesh position={[0, 2.5, -5.46]}>
        <planeGeometry args={[3.6, 5.4]} />
        <meshBasicMaterial map={tex.niche} transparent toneMapped={false} />
      </mesh>
      <mesh position={[-8, 4, 1.25]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[13.5, 8]} />
        <meshStandardMaterial map={tex.wallT} roughness={0.95} />
      </mesh>
      <mesh position={[8, 4, 1.25]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[13.5, 8]} />
        <meshStandardMaterial map={tex.wallT} roughness={0.95} />
      </mesh>

      <Diya position={[-3.1, 0, -1.7]} seed={1.3} />
      <Diya position={[3.2, 0, -2.1]} seed={4.1} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  3D: THE BOOK                                                       */
/* ------------------------------------------------------------------ */
function Leaf({ i, front, back }) {
  const grp = useRef();
  const meshRef = useRef();
  const geo = useMemo(() => new THREE.PlaneGeometry(LEAF_L, LEAF_H, SEG, 1), []);
  const cfg = useMemo(
    () => ({
      start: T.flipStart + i * T.flipGap,
      dur: T.flipDur[i],
      y1: LEAF_Y1(i),
      b: 0.72 + i * 0.03,   // trailing-edge lag
      a: 0.95 - i * 0.05,   // mid-turn arch
    }),
    [i]
  );
  const workRef = useRef(null);

  useFrame(({ clock }) => {
    if (!workRef.current) {
      workRef.current = {
        xs: new Float32Array(SEG + 1),
        ys: new Float32Array(SEG + 1),
      };
    }
    const { xs, ys } = workRef.current;
    const activeGeo = meshRef.current?.geometry;
    if (!activeGeo) return;

    const t = now(clock);
    const p = clamp01((t - cfg.start) / cfg.dur);
    const th = ease(p) * Math.PI;
    const s = Math.sin(th);
    const c = Math.cos(th);
    const ds = LEAF_L / SEG;

    let x = 0;
    let y = 0;
    xs[0] = 0;
    ys[0] = 0;
    for (let k = 1; k <= SEG; k += 1) {
      const u = (k - 0.5) / SEG;
      /* direction of the paper along its length: lags/leads + arches mid-turn */
      const phi = th - cfg.b * c * s * u - cfg.a * s * u * (1 - u);
      x += Math.cos(phi) * ds;
      y += Math.sin(phi) * ds;
      xs[k] = x;
      ys[k] = y;
    }
    const pos = activeGeo.attributes.position;
    for (let k = 0; k <= SEG; k += 1) {
      pos.setXYZ(k, xs[k], ys[k], -LEAF_H / 2);
      pos.setXYZ(SEG + 1 + k, xs[k], ys[k], LEAF_H / 2);
    }
    pos.needsUpdate = true;
    activeGeo.computeVertexNormals();
    if (p > 0 && p < 1) {
      activeGeo.computeBoundingSphere();
    }
    const { Rh } = stackState(t);
    const yR = C + Rh + 0.004 + (FLIPS - 1 - i) * GAP;   // sits on the right stack as it shrinks
    grp.current.position.y = lerp(yR, cfg.y1, smooth(th / Math.PI));
  });

  return (
    <group ref={grp} position={[0, C + BLOCK_H + 0.004 + (FLIPS - 1 - i) * GAP, 0]}>
      <mesh ref={meshRef} geometry={geo} castShadow receiveShadow frustumCulled={false}>
        <meshStandardMaterial map={front} roughness={0.92} side={THREE.FrontSide} shadowSide={THREE.DoubleSide} />
      </mesh>
      <mesh geometry={geo} castShadow receiveShadow frustumCulled={false}>
        <meshStandardMaterial map={back} roughness={0.92} side={THREE.BackSide} shadowSide={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}

function Cover({ outer, lining }) {
  const piv = useRef();
  const mats = useMemo(() => {
    const leather = () => new THREE.MeshStandardMaterial({ color: "#4a1217", roughness: 0.7 });
    return [
      leather(), // +x
      leather(), // -x (spine edge)
      new THREE.MeshStandardMaterial({ map: outer, bumpMap: outer, bumpScale: 2, roughness: 0.55, metalness: 0.06 }),
      new THREE.MeshStandardMaterial({ map: lining, roughness: 0.75 }),
      leather(), // +z
      leather(), // -z
    ];
  }, [outer, lining]);

  useFrame(({ clock }) => {
    const t = now(clock);
    const p = clamp01((t - T.coverStart) / T.coverDur);
    let th = Math.PI * ease(p);
    const tau = t - (T.coverStart + T.coverDur);
    if (tau > 0) th -= 0.07 * Math.exp(-4.5 * tau) * Math.abs(Math.sin(9 * tau)); // soft bounce on the floor
    piv.current.rotation.z = th;
    piv.current.position.y = lerp(COVER_Y0, C, smooth(clamp01(th / Math.PI)));
  });

  return (
    <group ref={piv} position={[0, COVER_Y0, 0]}>
      <mesh position={[(W + 0.04) / 2 - 0.02, C / 2, 0]} material={mats} castShadow receiveShadow>
        <boxGeometry args={[W + 0.04, C, H + 0.06]} />
      </mesh>
    </group>
  );
}

function Book() {
  const gl = useThree((s) => s.gl);
  const rig = useRef();

  const tex = useMemo(() => {
    const pages = VERSES.map((lines, n) => {
      /* even index = right-hand side of a leaf, odd = left-hand (back of leaf) */
      const side = n % 2 === 0 ? "right" : "left";
      const tx = toTexture(pageCanvas(side, lines, n + 1), gl);
      if (side === "left") {
        /* the back face is sampled mirrored so the print reads correctly */
        tx.wrapS = THREE.RepeatWrapping;
        tx.repeat.x = -1;
        tx.offset.x = 1;
      }
      return tx;
    });
    const outer = toTexture(coverCanvas(), gl);
    const lining = toTexture(endpaperCanvas(), gl);
    const edge = toTexture(pageEdgeCanvas(), gl, true);
    return { pages, outer, lining, edge };
  }, [gl]);

  const blockMats = useMemo(() => {
    const side = () => new THREE.MeshStandardMaterial({ map: tex.edge, roughness: 0.95 });
    return [
      side(), side(),
      new THREE.MeshStandardMaterial({ map: tex.pages[8], roughness: 0.92 }),
      new THREE.MeshStandardMaterial({ color: "#d9c593" }),
      side(), side(),
    ];
  }, [tex]);

  const leftMats = useMemo(() => {
    const side = () => new THREE.MeshStandardMaterial({ map: tex.edge, roughness: 0.95 });
    return [
      side(), side(),
      new THREE.MeshStandardMaterial({ color: "#e6d3a6", roughness: 0.92 }),
      new THREE.MeshStandardMaterial({ color: "#d9c593" }),
      side(), side(),
    ];
  }, [tex]);

  const rightBlock = useRef();
  const leftBlock = useRef();
  const spine = useRef();

  useFrame(({ clock }) => {
    const t = now(clock);

    /* balanced stacks: right shrinks, left grows, both end at BLOCK_H / 2 */
    const { Rh, Lh } = stackState(t);
    if (rightBlock.current) {
      rightBlock.current.scale.y = Rh / BLOCK_H;
      rightBlock.current.position.y = C + Rh / 2;
    }
    if (leftBlock.current) {
      const lh = Math.max(Lh, 0.0001);
      leftBlock.current.scale.y = lh / BLOCK_H;
      leftBlock.current.position.y = C + lh / 2;
      leftBlock.current.visible = Lh > 0.0005;
    }
    if (spine.current) {
      const sh = C + Math.max(Rh, Lh) + 0.015;
      spine.current.scale.y = sh / 0.3;
      spine.current.position.y = sh / 2;
    }

    const cp = ease(clamp01((t - T.coverStart) / T.coverDur));
    const drop = clamp01(t / T.settle);
    const bounce = t > T.settle ? 0.03 * Math.exp(-7 * (t - T.settle)) * Math.abs(Math.sin(14 * (t - T.settle))) : 0;
    rig.current.position.x = -(W / 2) * (1 - cp);       // keeps the spread centred as it opens
    rig.current.position.y = 0.42 * (1 - easeOutCubic(drop)) + bounce;
  });

  return (
    <group ref={rig}>
      {/* back board */}
      <mesh position={[W / 2, C / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[W + 0.04, C, H + 0.06]} />
        <meshStandardMaterial color="#45121a" roughness={0.7} />
      </mesh>
      {/* spine */}
      <mesh ref={spine} position={[-0.03, 0.15, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.06, 0.3, H + 0.06]} />
        <meshStandardMaterial color="#5a1a1f" roughness={0.6} />
      </mesh>
      {/* right page block (its top is the final right-hand page) — shrinks as leaves lift off */}
      <mesh ref={rightBlock} position={[LEAF_L / 2 + 0.005, C + BLOCK_H / 2, 0]} material={blockMats} castShadow receiveShadow>
        <boxGeometry args={[LEAF_L, BLOCK_H, LEAF_H]} />
      </mesh>
      {/* left page block — grows as leaves land, ends the same thickness as the right */}
      <mesh ref={leftBlock} position={[-(LEAF_L / 2 + 0.005), C, 0]} material={leftMats} castShadow receiveShadow visible={false}>
        <boxGeometry args={[LEAF_L, BLOCK_H, LEAF_H]} />
      </mesh>

      {Array.from({ length: FLIPS }).map((_, i) => (
        <Leaf key={i} i={i} front={tex.pages[i * 2]} back={tex.pages[i * 2 + 1]} />
      ))}

      <Cover outer={tex.outer} lining={tex.lining} />
    </group>
  );
}

/* ------------------------------------------------------------------ */
/*  3D: BEAM, DUST, LIGHTS, CAMERA                                     */
/* ------------------------------------------------------------------ */
const BEAM_H = 3.9;
const BEAM_LAYERS = [
  { rt: 1.3, rb: 0.14, edge: 2.4, color: "#ffc86b", base: 0.32 },
  { rt: 0.82, rb: 0.1, edge: 1.7, color: "#ffdf9b", base: 0.5 },
  { rt: 0.34, rb: 0.05, edge: 1.0, color: "#fff1cf", base: 0.7 },
];

const beamVert = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  void main(){
    vUv = uv;
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vV = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }`;
const beamFrag = /* glsl */ `
  varying vec2 vUv; varying vec3 vN; varying vec3 vV;
  uniform float uInt; uniform float uTime; uniform float uEdge; uniform vec3 uColor;
  void main(){
    float f = abs(dot(normalize(vN), normalize(vV)));
    float edge = pow(f, uEdge);
    float h = vUv.y;
    float fade = pow(1.0 - h, 1.5) * smoothstep(0.0, 0.05, h);
    float flick = 0.93 + 0.07 * sin(uTime * 1.7 + h * 6.0);
    float a = edge * fade * uInt * flick;
    gl_FragColor = vec4(uColor, a);
  }`;

function Beam() {
  const group = useRef();
  const gl = useThree((s) => s.gl);
  const glow = useRef();
  const dot = useMemo(() => dotTexture(gl), [gl]);

  const layers = useMemo(
    () =>
      BEAM_LAYERS.map((l) => {
        const g = new THREE.CylinderGeometry(l.rt, l.rb, BEAM_H, 64, 1, true);
        g.translate(0, BEAM_H / 2, 0);
        const m = new THREE.ShaderMaterial({
          uniforms: {
            uInt: { value: 0 },
            uTime: { value: 0 },
            uEdge: { value: l.edge },
            uColor: { value: new THREE.Color(l.color) },
          },
          vertexShader: beamVert,
          fragmentShader: beamFrag,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        });
        return { g, m, base: l.base };
      }),
    []
  );

  useFrame(({ clock }) => {
    const t = now(clock);
    const rt = wall(clock);
    const P = beamProgress(t);
    const fl = flashAmount(t);
    const breath = t > T.beamFull ? 0.93 + 0.07 * Math.sin(rt * 1.8) : 1;
    const k = smooth(P) * (1 + fl * 0.9) * breath;
    const sx = lerp(0.28, 1, smooth(P));
    const sy = lerp(0.3, 1, smooth(P));
    group.current.scale.set(sx, sy, sx);
    layers.forEach((l) => {
      l.m.uniforms.uInt.value = l.base * k;
      l.m.uniforms.uTime.value = rt;
    });
    if (glow.current) {
      glow.current.material.opacity = clamp01(P * 0.8 + fl * 0.5);
      const gs = lerp(0.8, 2.6, smooth(P)) * (1 + fl * 0.25);
      glow.current.scale.set(gs, gs, 1);
    }
  });

  return (
    <group position={[0, 0.27, 0]}>
      <group ref={group}>
        {layers.map((l, idx) => (
          <mesh key={idx} geometry={l.g} material={l.m} renderOrder={10 + idx} frustumCulled={false} />
        ))}
      </group>
      <sprite ref={glow} position={[0, 0.12, 0]}>
        <spriteMaterial map={dot} color="#ffd88a" transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
    </group>
  );
}

const DUST_COUNT = 130;
const DUST_SEEDS = (() => {
  const a = new Float32Array(DUST_COUNT * 4);
  for (let i = 0; i < DUST_COUNT; i += 1) {
    a[i * 4] = Math.random();
    a[i * 4 + 1] = Math.random() * Math.PI * 2;
    a[i * 4 + 2] = Math.sqrt(Math.random());
    a[i * 4 + 3] = 0.03 + Math.random() * 0.07;
  }
  return a;
})();

function Dust() {
  const N = DUST_COUNT;
  const pts = useRef();
  const mat = useRef();
  const gl = useThree((s) => s.gl);
  const dot = useMemo(() => dotTexture(gl), [gl]);
  const positions = useMemo(() => new Float32Array(N * 3), [N]);
  const seeds = DUST_SEEDS;

  useFrame(({ clock }) => {
    const t = now(clock);
    const rt = wall(clock);
    const P = beamProgress(t);
    const pa = pts.current.geometry.attributes.position;
    for (let i = 0; i < N; i += 1) {
      const h = (seeds[i * 4] + rt * seeds[i * 4 + 3]) % 1;
      const spread = (0.16 + 1.0 * h) * (0.4 + 0.6 * P) * seeds[i * 4 + 2];
      const ang = seeds[i * 4 + 1] + rt * 0.12;
      pa.setXYZ(
        i,
        Math.cos(ang) * spread + Math.sin(rt * 0.7 + i) * 0.03,
        0.3 + h * 3.5,
        Math.sin(ang) * spread * 0.7
      );
    }
    pa.needsUpdate = true;
    mat.current.opacity = clamp01(P) * 0.9;
  });

  return (
    <points ref={pts} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial ref={mat} map={dot} size={0.085} sizeAttenuation transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} color="#ffe2a0" />
    </points>
  );
}

function Lights() {
  const key = useRef();
  const book = useRef();

  useFrame(({ clock }) => {
    const t = now(clock);
    const P = beamProgress(t);
    const fl = flashAmount(t);
    if (key.current) key.current.intensity = 150 * smooth(clamp01(t / 1.0));
    if (book.current) book.current.intensity = 2.6 * smooth(P) + fl * 7;
  });

  return (
    <>
      <hemisphereLight args={["#3a3262", "#1a0f0a", 0.55]} />
      <ambientLight intensity={0.12} color="#8c7fc0" />
      <spotLight
        ref={key}
        position={[-3.6, 5.6, 3.2]}
        color="#ffd9a0"
        angle={0.6}
        penumbra={1}
        distance={0}
        decay={2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.03}
      />
      <pointLight ref={book} position={[0, 0.8, 0]} color="#ffd48a" distance={9} decay={2} />
    </>
  );
}

function CameraRig() {
  useFrame(({ camera, size, clock }) => {
    const t = now(clock);
    const aspect = size.width / size.height;
    const narrow = aspect < 1 ? 1 + (1 / aspect - 1) * 0.62 : 1;
    const dolly = 1 + 0.18 * (1 - ease(clamp01(t / 5)));
    const k = REDUCED ? 0 : clamp01((t - 4) / 2);
    const swing = Math.sin(Math.max(0, t - 4) * 0.12) * 0.17 * k;
    const bx = 0;
    const by = 4.2;
    const bz = 5.8;
    const d = narrow * dolly;
    camera.position.set(
      (bx * Math.cos(swing) + bz * Math.sin(swing)) * d,
      by * d * (aspect < 1 ? 0.96 : 1) + (REDUCED ? 0 : Math.sin(Math.max(0, t - 4) * 0.09) * 0.12 * k),
      (bz * Math.cos(swing) - bx * Math.sin(swing)) * d
    );
    camera.lookAt(0, aspect < 1 ? 1.1 : 1.35, 0);
  });
  return null;
}

function ClockReset() {
  // Reset elapsedTime for the first 2 frames so texture/shader compilation
  // never eats into the book-drop & page-flip animation timeline.
  const framesLeft = useRef(2);
  useFrame(({ clock }) => {
    if (framesLeft.current > 0) {
      framesLeft.current -= 1;
      clock.elapsedTime = 0;
    }
  });
  return null;
}

function Scene() {
  return (
    <>
      <ClockReset />
      <color attach="background" args={["#0b0a14"]} />
      <fog attach="fog" args={["#0b0a14", 10, 22]} />
      <Lights />
      <Room />
      <Book />
      <Beam />
      <Dust />
      <CameraRig />
    </>
  );
}

/* keeps the text experience alive if WebGL is unavailable */
class SceneBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/* ------------------------------------------------------------------ */
/*  PAGE                                                               */
/* ------------------------------------------------------------------ */
const FONT_PROBES = [
  ['600 48px "Noto Serif Devanagari"', "स्वाध्याय ॐ"],
  ['500 40px "Noto Serif Devanagari"', "सह नाववतु"],
  ['600 40px "Cinzel"', "SHLOKA"],
  ['500 32px "Cormorant Garamond"', "This page"],
  ['500 32px "Noto Serif Telugu"', "ఈ పేజీ"],
  ['500 32px "Noto Serif Tamil"', "இந்தப்"],
];

export default function SwadhyayNotFound() {
  const [text, setText] = useState("");
  const [active, setActive] = useState(0);
  const [done, setDone] = useState(false);
  const [ready, setReady] = useState(false);   // fonts loaded → mount the 3D scene
  const [started, setStarted] = useState(false);
  const timers = useRef([]);

  /* wait briefly for Indic fonts so canvas textures don't stall initial render */
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        if (document.fonts && document.fonts.load) {
          await Promise.race([
            Promise.all(FONT_PROBES.map(([spec, sample]) => document.fonts.load(spec, sample))),
            new Promise((r) => setTimeout(r, 450)),
          ]);
        }
      } catch {
        /* fall through with fallback fonts */
      }
      if (alive) setReady(true);
    };
    load();
    return () => {
      alive = false;
    };
  }, []);

  /* ----------------------------------------------------------------
     Typewriter loop: type → hold → delete → next language → repeat
     ---------------------------------------------------------------- */
  useEffect(() => {
    if (!ready) return undefined;

    let cancelled = false;
    const sleep = (ms) =>
      new Promise((resolve) => {
        const id = setTimeout(resolve, ms);
        timers.current.push(id);
      });

    const run = async () => {
      // Reveal the 404 eyebrow immediately so the page never looks blank
      await sleep(REDUCED ? 0 : 120);
      if (cancelled) return;
      setStarted(true);

      await sleep(REDUCED ? 0 : Math.max(0, START_DELAY - 120));
      if (cancelled) return;

      let i = 0;
      while (!cancelled) {
        const { text: full, typeMs, deleteMs } = MESSAGES[i];
        const chars = Array.from(full); // safe for Devanagari / Telugu / Tamil
        setActive(i);
        setDone(false);

        if (REDUCED) {
          setText(full);
          setDone(true);
          await sleep(2600);
          if (cancelled) return;
          setText("");
          await sleep(240);
          i = (i + 1) % MESSAGES.length;
          continue;
        }

        for (let c = 1; c <= chars.length; c += 1) {
          if (cancelled) return;
          setText(chars.slice(0, c).join(""));
          await sleep(typeMs);
        }

        if (cancelled) return;
        setDone(true);
        await sleep(HOLD_MS);

        for (let c = chars.length - 1; c >= 0; c -= 1) {
          if (cancelled) return;
          setText(chars.slice(0, c).join(""));
          await sleep(deleteMs);
        }

        if (cancelled) return;
        setDone(false);
        await sleep(GAP_MS);
        i = (i + 1) % MESSAGES.length;
      }
    };

    run();

    return () => {
      cancelled = true;
      timers.current.forEach(clearTimeout);
      timers.current = [];
    };
  }, [ready]);

  /* Keep the browser tab honest & match navbar to 404 background, then restore on unmount */
  useEffect(() => {
    const previous = document.title;
    document.title = "पृष्ठं न लब्धम् · 404 — Swadhyay";
    document.body.classList.add("is-404-page");
    return () => {
      document.title = previous;
      document.body.classList.remove("is-404-page");
    };
  }, []);

  return (
    <main className="veda404">
      {/* ---------------- the 3D chamber ---------------- */}
      <div className="veda404__canvas" aria-hidden="true">
        {ready && (
          <SceneBoundary>
            <Canvas
              shadows
              dpr={[1, 1.75]}
              camera={{ fov: 36, near: 0.1, far: 60, position: [0, 4.2, 5.8] }}
              gl={{ antialias: true, powerPreference: "high-performance" }}
              onCreated={({ gl }) => {
                gl.toneMapping = THREE.ACESFilmicToneMapping;
                gl.toneMappingExposure = 1.05;
              }}
            >
              <Scene />
            </Canvas>
          </SceneBoundary>
        )}
      </div>

      <div className="veda404__vignette" aria-hidden="true" />
      <div className="veda404__curtain" aria-hidden="true" />

      {/* ---------------- the message, standing in the beam ---------- */}
      <div className={`veda404__copy ${started ? "is-visible" : ""}`}>
        <div className="veda404__eyebrow" aria-hidden="true">
          <span className="veda404__eyebrowRule" />
          <span className="veda404__eyebrowText">४०४ · NOT FOUND</span>
          <span className="veda404__eyebrowRule" />
        </div>

        <p className="veda404__message" lang={MESSAGES[active].code} aria-hidden="true">
          <span className="veda404__typed">{text}</span>
          <span
            className={`veda404__caret ${done ? "is-resting" : ""}`}
            aria-hidden="true"
          />
        </p>

        <ul className="veda404__dots" aria-hidden="true">
          {MESSAGES.map((m, i) => (
            <li
              key={m.code}
              className={`veda404__dot ${i === active ? "is-active" : ""}`}
              title={m.label}
            />
          ))}
        </ul>
      </div>

      <span className="veda404__srOnly" role="status" aria-live="polite">
        Error 404 — this page could not be found. यह पृष्ठ नहीं मिला। एषः पृष्ठः न
        लब्धः। ఈ పేజీ కనుగొనబడలేదు। हे पृष्ठ सापडले नाही। இந்தப் பக்கம்
        கிடைக்கவில்லை।
      </span>
    </main>
  );
}
