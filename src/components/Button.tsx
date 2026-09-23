"use client";

import { ButtonHTMLAttributes, ReactNode } from "react";
import clsx from "clsx";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  children: ReactNode;
}

export function Button({ variant = "primary", className, children, ...props }: ButtonProps) {
  return (
    <button
      className={clsx(
        "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-all active:scale-95 disabled:opacity-40 disabled:pointer-events-none",
        variant === "primary" && "gradient-btn text-white shadow-lg shadow-[#ff3d77]/20 hover:brightness-110",
        variant === "secondary" &&
          "bg-surface-raised border border-border text-foreground hover:border-white/30",
        variant === "ghost" && "text-muted hover:text-foreground",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}
