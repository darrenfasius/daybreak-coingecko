"use client";

import { domToCanvas } from "modern-screenshot";
import { tokens } from "../design/tokens";
import { SHARE_CARD_ATTR, SHARE_IGNORE_ATTR, SHARE_REVEAL_ATTR } from "./attrs";

const SCALE = 2;
const PAD = 56 * SCALE;
const FOOTER = 72 * SCALE;

async function viaProxy(url: string): Promise<string | false> {
  let u: URL;
  try {
    u = new URL(url, window.location.href);
  } catch {
    return false;
  }
  if (u.origin === window.location.origin || u.protocol === "data:") return false;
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
    fetchFn: viaProxy,
    onCloneEachNode: (node) => {
      if (node instanceof HTMLElement && node.hasAttribute(SHARE_REVEAL_ATTR)) node.style.setProperty("transform", "none", "important");
    },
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

export const SHARE_SOURCE = "Powered by CoinGecko API";

export function composeShareImage(card: HTMLCanvasElement, opts: { date: string; fontFamily: string }): HTMLCanvasElement {
  const brandFont = `600 ${17 * SCALE}px ${opts.fontFamily}`;
  const smallFont = `400 ${14 * SCALE}px ${opts.fontFamily}`;
  const measure = document.createElement("canvas").getContext("2d");
  if (!measure) throw new Error("Canvas is not available in this browser");
  measure.font = brandFont;
  const brandW = measure.measureText("Daybreak").width;
  measure.font = smallFont;
  const dateText = `· ${opts.date}`;
  const brandBlockW = 36 * SCALE + brandW + 8 * SCALE + measure.measureText(dateText).width;
  const stacked = brandBlockW + 24 * SCALE + measure.measureText(SHARE_SOURCE).width > card.width;
  const LINE = 28 * SCALE;
  const W = card.width + PAD * 2;
  const H = card.height + PAD + PAD * 0.6 + FOOTER + (stacked ? LINE : 0);
  const out = document.createElement("canvas");
  out.width = W;
  out.height = H;
  const ctx = out.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available in this browser");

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

  const fy = PAD + card.height + PAD * 0.6 + FOOTER / 2;
  drawSun(ctx, PAD, fy - 15 * SCALE, 28 * SCALE);
  ctx.textBaseline = "middle";
  ctx.fillStyle = tokens.text;
  ctx.font = brandFont;
  ctx.fillText("Daybreak", PAD + 36 * SCALE, fy);
  ctx.fillStyle = tokens.text3;
  ctx.font = smallFont;
  ctx.fillText(dateText, PAD + 36 * SCALE + brandW + 8 * SCALE, fy);
  if (stacked) {
    ctx.fillText(SHARE_SOURCE, PAD + 36 * SCALE, fy + LINE);
  } else {
    ctx.textAlign = "right";
    ctx.fillText(SHARE_SOURCE, W - PAD, fy);
  }
  return out;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode image"))), "image/png"));
}

export function freezeControls(root: HTMLElement): void {
  for (const group of Array.from(root.querySelectorAll<HTMLElement>('[role="group"]'))) {
    const buttons = Array.from(group.querySelectorAll<HTMLButtonElement>("button"));
    if (buttons.length === 0) continue;
    const chosen = buttons
      .filter((b) => b.getAttribute("aria-pressed") === "true")
      .map((b) => b.textContent?.trim())
      .filter((t): t is string => !!t);
    if (chosen.length === 0) {
      group.remove();
      continue;
    }
    const label = document.createElement("span");
    const name = group.getAttribute("aria-label");
    label.textContent = `${name ? `${name}: ` : ""}${chosen.join(", ")}`;
    Object.assign(label.style, {
      display: "inline-block",
      alignSelf: "flex-start",
      padding: "3px 9px",
      border: `1px solid ${tokens.line}`,
      borderRadius: "6px",
      fontSize: "12px",
      lineHeight: "18px",
      color: tokens.text2,
      whiteSpace: "nowrap",
    });
    group.replaceWith(label);
  }
}

export async function renderShareImage(el: HTMLElement, date: string): Promise<Blob> {
  const fontFamily = getComputedStyle(document.body).fontFamily;
  const clone = el.cloneNode(true) as HTMLElement;
  clone.removeAttribute("id");
  freezeControls(clone);
  Object.assign(clone.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    width: `${el.getBoundingClientRect().width}px`,
    height: "auto",
    minHeight: "0",
    maxHeight: "none",
    margin: "0",
  });
  document.body.append(clone);
  try {
    const card = await captureCard(clone);
    return await canvasToBlob(composeShareImage(card, { date, fontFamily }));
  } finally {
    clone.remove();
  }
}

export interface PartContext {
  eyebrow: string | null;
  title: string | null;
  label: string;
  note?: string;
}

const PART_PAD = 28;

export function partContext(part: HTMLElement, label: string, note?: string): PartContext {
  const host = part.closest<HTMLElement>(`[${SHARE_CARD_ATTR}], section`);
  const text = (sel: string) => host?.querySelector(sel)?.textContent?.trim() || null;
  return { eyebrow: text(".eyebrow"), title: text("h2"), label, note };
}

function line(text: string, style: Partial<CSSStyleDeclaration>): HTMLElement {
  const el = document.createElement("div");
  el.textContent = text;
  Object.assign(el.style, style);
  return el;
}

export async function renderPartImage(part: HTMLElement, context: PartContext, date: string): Promise<Blob> {
  const fontFamily = getComputedStyle(document.body).fontFamily;
  const width = part.getBoundingClientRect().width;
  const frame = document.createElement("div");
  Object.assign(frame.style, {
    position: "fixed",
    left: "-100000px",
    top: "0",
    width: `${width + PART_PAD * 2}px`,
    padding: `${PART_PAD}px`,
    boxSizing: "border-box",
    background: tokens.surface,
    color: tokens.text,
    fontFamily,
  });
  const header = document.createElement("div");
  Object.assign(header.style, { marginBottom: "20px", display: "flex", flexDirection: "column", gap: "6px" });
  if (context.eyebrow) header.append(line(context.eyebrow, { fontSize: "11px", fontWeight: "500", letterSpacing: "0.12em", textTransform: "uppercase", color: tokens.text3 }));
  if (context.title) header.append(line(context.title, { fontSize: "18px", fontWeight: "500", letterSpacing: "-0.01em", color: tokens.text }));
  header.append(line(context.label, { fontSize: "13px", color: tokens.text2 }));
  frame.append(header);
  const clone = part.cloneNode(true) as HTMLElement;
  clone.style.width = `${width}px`;
  freezeControls(clone);
  frame.append(clone);
  if (context.note) frame.append(line(context.note, { marginTop: "16px", fontSize: "11px", lineHeight: "1.5", color: tokens.text3 }));
  document.body.append(frame);
  try {
    const card = await captureCard(frame);
    return await canvasToBlob(composeShareImage(card, { date, fontFamily }));
  } finally {
    frame.remove();
  }
}

export function canCopyImages(): boolean {
  return typeof window !== "undefined" && typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;
}
