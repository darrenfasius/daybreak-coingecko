"use client";

import { motion, useReducedMotion } from "motion/react";
import { tokens } from "@/lib/design/tokens";

export function RevealNumber({ value, format, className = "" }: { value: number; format: (v: number) => string; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.span
      key={value}
      className={`inline-block ${className}`}
      initial={reduce ? false : { opacity: 0, y: 10, filter: "blur(4px)" }}
      animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
      transition={{ duration: 0.7, ease: tokens.easeOut }}
    >
      {format(value)}
    </motion.span>
  );
}
