"use client";

import { useState } from "react";
import clsx from "clsx";

export function Poster({
  src,
  title,
  className,
}: {
  src: string | null;
  title: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={clsx(
          "flex items-center justify-center bg-surface-raised text-muted text-center px-3",
          className
        )}
      >
        {title}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={title}
      className={clsx("object-cover", className)}
      draggable={false}
      onError={() => setFailed(true)}
    />
  );
}
