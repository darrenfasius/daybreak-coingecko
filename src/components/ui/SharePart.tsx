import type { ReactNode } from "react";
import { SHARE_IGNORE_ATTR, SHARE_PART_ATTR } from "@/lib/share/attrs";
import { ShareButtons } from "./ShareButtons";

export function SharePart({ label, note, name, className = "", children }: { label: string; note?: string; name?: string; className?: string; children: ReactNode }) {
  return (
    <div {...{ [SHARE_PART_ATTR]: "" }} className={`group/part relative min-w-0 ${className}`}>
      <div
        {...{ [SHARE_IGNORE_ATTR]: "" }}
        className="absolute right-0 top-0 z-10 opacity-0 transition-opacity group-hover/part:opacity-100 focus-within:opacity-100 [@media(hover:none)]:static [@media(hover:none)]:mb-2 [@media(hover:none)]:flex [@media(hover:none)]:justify-end [@media(hover:none)]:opacity-100"
      >
        <ShareButtons name={name ?? label.split(" · ")[0]} part={{ label, note }} compact />
      </div>
      {children}
    </div>
  );
}
