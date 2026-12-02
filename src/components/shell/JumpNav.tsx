"use client";

import { motion } from "motion/react";
import { useEffect, useState } from "react";

export interface JumpItem {
  id: string;
  label: string;
}

/**
 * Sticky in-page navigation. Highlights the section currently in view
 * (the last one whose top has passed the bar) and scrolls smoothly on click.
 */
export function JumpNav({ items }: { items: JumpItem[] }) {
  const [active, setActive] = useState(items[0]?.id);

  useEffect(() => {
    const onScroll = () => {
      let current = items[0]?.id;
      for (const it of items) {
        const el = document.getElementById(it.id);
        if (el && el.getBoundingClientRect().top <= 140) current = it.id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [items]);

  return (
    <nav aria-label="Sections" className="sticky top-14 z-20 -mx-4 border-b border-line bg-bg/80 px-4 backdrop-blur-xl sm:-mx-6 sm:px-6">
      <ul className="flex gap-1 overflow-x-auto py-2 text-xs [scrollbar-width:none]">
        {items.map((it) => (
          <li key={it.id}>
            <a
              href={`#${it.id}`}
              aria-current={active === it.id ? "true" : undefined}
              className={`relative block whitespace-nowrap rounded-md px-2.5 py-1 transition-colors ${active === it.id ? "text-text" : "text-text-3 hover:text-text-2"}`}
              onClick={(e) => {
                e.preventDefault();
                document.getElementById(it.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                history.replaceState(null, "", `#${it.id}`);
              }}
            >
              {active === it.id && <motion.span layoutId="jump-pill" className="absolute inset-0 rounded-md bg-surface-3" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
              <span className="relative">{it.label}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
