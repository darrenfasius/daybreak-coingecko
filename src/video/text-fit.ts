import { useSyncExternalStore } from "react";
import { fillTextBox } from "@remotion/layout-utils";

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight?: number;
  letterSpacing?: string;
}

export type LineCounter = (text: string, style: TextStyle, maxWidth: number) => number;

const AVERAGE_GLYPH_EM = 0.52;

export const estimateLines: LineCounter = (text, style, maxWidth) => {
  if (!text.trim() || maxWidth <= 0) return 0;
  return Math.max(1, Math.ceil((text.length * style.fontSize * AVERAGE_GLYPH_EM) / maxWidth));
};

export const measureLines: LineCounter = (text, style, maxWidth) => {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0 || maxWidth <= 0) return 0;
  const box = fillTextBox({ maxBoxWidth: maxWidth, maxLines: 50 });
  let lines = 1;
  words.forEach((word, i) => {
    const { newLine } = box.add({
      text: i < words.length - 1 ? `${word} ` : word,
      fontFamily: style.fontFamily,
      fontSize: style.fontSize,
      fontWeight: style.fontWeight,
      letterSpacing: style.letterSpacing,
      validateFontIsLoaded: false,
    });
    if (newLine && i > 0) lines++;
  });
  return lines;
};

const subscribe = () => () => {};

export function useLineCounter(): LineCounter {
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return hydrated ? measureLines : estimateLines;
}
