"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";

/** Only pages that exist are listed. */
const LINKS = [
  { href: "/", label: "Today" },
  { href: "/briefing", label: "Briefing" },
  { href: "/wallet", label: "Wallet" },
  { href: "/methodology", label: "Methodology" },
] as const;

export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="flex items-center text-[13px] sm:gap-1 sm:text-sm">
      {LINKS.map((l) => {
        const active = l.href === "/" ? path === "/" : path.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`relative whitespace-nowrap rounded-md px-1.5 py-1.5 transition-colors sm:px-3 ${active ? "text-text" : "text-text-3 hover:text-text"}`}
          >
            {active && (
              <motion.span
                layoutId="nav-pill"
                className="absolute inset-0 rounded-md bg-surface-3"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <span className="relative">{l.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
