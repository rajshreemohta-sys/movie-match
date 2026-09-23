"use client";

import clsx from "clsx";
import { ReactNode } from "react";

export function Chip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "rounded-full border px-4 py-2 text-sm font-medium transition-all active:scale-95",
        selected
          ? "border-transparent gradient-btn text-white shadow-md shadow-[#ff3d77]/20"
          : "border-border bg-surface text-muted hover:border-white/25 hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}
