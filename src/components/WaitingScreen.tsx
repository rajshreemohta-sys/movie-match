"use client";

import { ReactNode } from "react";

export function WaitingScreen({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center animate-float-in">
      <div className="relative h-14 w-14">
        <div className="absolute inset-0 rounded-full border-2 border-border" />
        <div className="absolute inset-0 rounded-full border-2 border-t-transparent border-l-transparent animate-spin"
          style={{ borderRightColor: "var(--accent-from)", borderBottomColor: "var(--accent-to)" }}
        />
      </div>
      <h2 className="text-xl font-semibold">{title}</h2>
      {subtitle && <p className="text-muted text-sm max-w-xs">{subtitle}</p>}
      {children}
    </div>
  );
}
