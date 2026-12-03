"use client";

import { domToCanvas } from "modern-screenshot";
import { tokens } from "../design/tokens";

/**
 * Turns a section card into a share-ready PNG: the card captured at 2x, placed in a
 * Daybreak frame (dark canvas, first-light glow, faint grid) with a footer carrying the
 * brand, the date and the CoinGecko attribution, so every shared image is attributed.
 */

const SCALE = 2;
const PAD = 56 * SCALE;
const FOOTER = 72 * SCALE;
/** Elements marked with this attribute (e.g. the share buttons) are left out of captures. */
export const SHARE_IGNORE_ATTR = "data-share-ignore";

/** Loads a remote image through our same-origin proxy and returns it as a data URL. */
async function viaProxy(url: string): Promise<string | false> {
  let u: URL;
  try {
    u = new URL(url, window.location.href);
  } catch {
    return false;
  }
  if (u.origin === window.location.origin || u.protocol === "data:") return false; // let the library handle it
  const res = await fetch(`/api/img?url=${encodeURIComponent(u.href)}`);
  if (!res.ok) return false;
  const blob = await res.blob();
  return new Promise((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(typeof r.result === "string" ? r.result : false);
    r.onerror = () => resolve(false);
    r.readAsDataURL(blob);
  });
}

export async function captureCard(el: HTMLElement): Promise<HTMLCanvasElement> {
  return domToCanvas(el, {
    scale: SCALE,
    backgroundColor: tokens.surface,
    filter: (node) => !(node instanceof Element && node.hasAttribute(SHARE_IGNORE_ATTR)),
    // Remote images go through /api/img so images without CORS headers still embed.
    fetchFn: viaProxy,
    timeout: 15_000,
  });
}

function drawSun(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const k = size / 24;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  const g = ctx.createLinearGradient(0, 9.5, 0, 16.5);
  g.addColorStop(0, "#ffd27a");
  g.addColorStop(1, "#ff8a4c");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(5, 16.5);
  ctx.arc(12, 16.5, 7, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.lineCap = "round";
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = tokens.text;
  ctx.beginPath();
  ctx.moveTo(2, 16.5);
  ctx.lineTo(22, 16.5);
  ctx.stroke();
  ctx.strokeStyle = tokens.text3;
  ctx.beginPath();
  ctx.moveTo(7.5, 19.75);
  ctx.lineTo(16.5, 19.75);
  ctx.stroke();
  ctx.strokeStyle = "#ffb35c";
  ctx.beginPath();
  ctx.moveTo(12, 4.25);
  ctx.lineTo(12, 6);
  ctx.moveTo(5.9, 6.9);
  ctx.lineTo(7.1, 8.1);
  ctx.moveTo(18.1, 6.9);
  ctx.lineTo(16.9, 8.1);
  ctx.stroke();
  ctx.restore();
}

export function composeShareImage(card: HTMLCanvasElement, opts: { date: string; fontFamily: string }): HTMLCanvasElement {
  const W = card.width + PAD * 2;
  const H = card.height + PAD + PAD * 0.6 + FOOTER;
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser");

  // Canvas + first light.
  ctx.fillStyle = tokens.bg;
  ctx.fillRect(0, 0, W, H);
  const warm = ctx.createRadialGradient(W * 0.08, -H * 0.05, 0, W * 0.08, -H * 0.05, Math.max(W, H) * 0.7);
  warm.addColorStop(0, "rgba(255,150,80,0.20)");
  warm.addColorStop(1, "rgba(255,150,80,0)");
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, W, H);
  const cool = ctx.createRadialGradient(W * 0.92, H * 0.05, 0, W * 0.92, H * 0.05, Math.max(W, H) * 0.5);
  cool.addColorStop(0, "rgba(77,163,255,0.12)");
  cool.addColorStop(1, "rgba(77,163,255,0)");
  ctx.fillStyle = cool;
  ctx.fillRect(0, 0, W, H);

  // Faint grid fading downward.
  const step = 48 * SCALE;
  for (let x = 0; x <= W; x += step) {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "rgba(255,255,255,0.04)");
    grad.addColorStop(0.85, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 1, H);
  }
  for (let y = 0; y <= H; y += step) {
    ctx.fillStyle = `rgba(255,255,255,${0.04 * Math.max(0, 1 - y / (H * 0.85))})`;
    ctx.fillRect(0, y, W, 1);
  }

  // The card, with rounded corners.
  const r = 16 * SCALE;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(PAD, PAD, card.width, card.height, r);
  ctx.clip();
  ctx.drawImage(card, PAD, PAD);
  ctx.restore();
  ctx.strokeStyle = tokens.line;
  ctx.lineWidth = SCALE;
  ctx.beginPath();
  ctx.roundRect(PAD, PAD, card.width, card.height, r);
  ctx.stroke();

  // Footer: brand + date on the left, attribution on the right.
  const fy = PAD + card.height + PAD * 0.6 + FOOTER / 2;
  drawSun(ctx, PAD, fy - 15 * SCALE, 28 * SCALE);
  ctx.textBaseline = "middle";
  ctx.fillStyle = tokens.text;
  ctx.font = `600 ${17 * SCALE}px ${opts.fontFamily}`;
  ctx.fillText("Daybreak", PAD + 36 * SCALE, fy);
  const brandW = ctx.measureText("Daybreak").width;
  ctx.fillStyle = tokens.text3;
  ctx.font = `400 ${14 * SCALE}px ${opts.fontFamily}`;
  ctx.fillText(`· ${opts.date}`, PAD + 36 * SCALE + brandW + 8 * SCALE, fy);
  ctx.textAlign = "right";
  ctx.fillText("Data: CoinGecko API", W - PAD, fy);
  return out;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode image"))), "image/png"));
}

/** Captures `el` into a framed PNG blob. */
export async function renderShareImage(el: HTMLElement, date: string): Promise<Blob> {
  const fontFamily = getComputedStyle(document.body).fontFamily;
  const card = await captureCard(el);
  return canvasToBlob(composeShareImage(card, { date, fontFamily }));
}

export function canCopyImages(): boolean {
  return typeof window !== "undefined" && typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;
}
