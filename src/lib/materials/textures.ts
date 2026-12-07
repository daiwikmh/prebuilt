import * as THREE from "three";
import type { Material } from "@/lib/scene/types";

const SIZE = 256;

const rng = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

const gray = (v: number, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;

type Painter = (ctx: CanvasRenderingContext2D, r: () => number) => void;

const speckle = (ctx: CanvasRenderingContext2D, r: () => number, count: number, lo: number, hi: number) => {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = gray(lo + r() * (hi - lo), 0.35);
    ctx.fillRect(r() * SIZE, r() * SIZE, 1 + r() * 2, 1 + r() * 2);
  }
};

const blocks = (ctx: CanvasRenderingContext2D, r: () => number, rows: number, minW: number, maxW: number, gap: number) => {
  ctx.fillStyle = gray(120);
  ctx.fillRect(0, 0, SIZE, SIZE);
  const h = SIZE / rows;
  for (let row = 0; row < rows; row++) {
    let x = -r() * minW;
    while (x < SIZE) {
      const w = minW + r() * (maxW - minW);
      ctx.fillStyle = gray(190 + r() * 60);
      ctx.fillRect(x + gap, row * h + gap, w - gap, h - gap);
      x += w;
    }
  }
};

const painters: Partial<Record<Material["category"], Painter>> = {
  brick: (ctx, r) => blocks(ctx, r, 12, SIZE / 4, SIZE / 4, 2),
  stone: (ctx, r) => {
    blocks(ctx, r, 5, 40, 110, 3);
    speckle(ctx, r, 1500, 120, 230);
  },
  timber: (ctx, r) => {
    const planks = 5;
    const w = SIZE / planks;
    for (let p = 0; p < planks; p++) {
      ctx.fillStyle = gray(190 + r() * 40);
      ctx.fillRect(p * w + 1, 0, w - 2, SIZE);
      for (let i = 0; i < 40; i++) {
        ctx.fillStyle = gray(120 + r() * 80, 0.25);
        ctx.fillRect(p * w + r() * w, 0, 1, SIZE);
      }
    }
  },
  concrete: (ctx, r) => {
    ctx.fillStyle = gray(200);
    ctx.fillRect(0, 0, SIZE, SIZE);
    speckle(ctx, r, 5000, 140, 235);
  },
  plaster: (ctx, r) => {
    ctx.fillStyle = gray(235);
    ctx.fillRect(0, 0, SIZE, SIZE);
    speckle(ctx, r, 3000, 215, 250);
  },
  metal: (ctx, r) => {
    ctx.fillStyle = gray(200);
    ctx.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 400; i++) {
      ctx.fillStyle = gray(140 + r() * 115, 0.15);
      ctx.fillRect(0, r() * SIZE, SIZE, 1);
    }
  },
};

const canvasFor = (category: Material["category"]): HTMLCanvasElement | null => {
  const paint = painters[category];
  if (!paint || typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  paint(ctx, rng(category.length * 7919));
  return canvas;
};

export const swatchUrl = (material: Material): string | null =>
  canvasFor(material.category)?.toDataURL() ?? null;

const baseTextures = new Map<string, THREE.CanvasTexture | null>();
const textures = new Map<string, THREE.CanvasTexture | null>();
const materials = new Map<string, THREE.MeshStandardMaterial>();

const textureFor = (m: Material) => {
  if (textures.has(m.id)) return textures.get(m.id) ?? null;
  if (!baseTextures.has(m.category)) {
    const canvas = canvasFor(m.category);
    const tex = canvas ? new THREE.CanvasTexture(canvas) : null;
    if (tex) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
    }
    baseTextures.set(m.category, tex);
  }
  const base = baseTextures.get(m.category) ?? null;
  const own = base ? base.clone() : null;
  if (own) own.needsUpdate = true;
  textures.set(m.id, own);
  return own;
};

export const applyMaterialParams = (mat: THREE.MeshStandardMaterial, m: Material) => {
  const p = m.params;
  mat.color.set(p.color);
  mat.roughness = p.roughness;
  mat.metalness = p.metalness;
  mat.opacity = p.opacity;
  mat.transparent = p.opacity < 1;
  mat.depthWrite = p.opacity >= 1;
  const tex = textureFor(m);
  if (tex) {
    tex.repeat.set(p.tiling, p.tiling);
    if (mat.map !== tex) {
      mat.map = tex;
      mat.bumpMap = tex;
      mat.needsUpdate = true;
    }
    mat.bumpScale = p.normalStrength;
  }
  return mat;
};

export const getThreeMaterial = (m: Material) => {
  let mat = materials.get(m.id);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial();
    materials.set(m.id, mat);
  }
  return applyMaterialParams(mat, m);
};
