"use client";

import { motion, useMotionValue, useTransform, PanInfo } from "framer-motion";
import { Poster } from "./Poster";
import type { TitleData } from "@/lib/types";

const SWIPE_THRESHOLD = 110;

export function SwipeCard({
  title,
  isTop,
  onSwiped,
  stackIndex,
}: {
  title: TitleData;
  isTop: boolean;
  onSwiped: (direction: "like" | "pass") => void;
  stackIndex: number;
}) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-260, 260], [-18, 18]);
  const likeOpacity = useTransform(x, [20, 120], [0, 1]);
  const passOpacity = useTransform(x, [-120, -20], [1, 0]);

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > SWIPE_THRESHOLD || info.velocity.x > 700) {
      onSwiped("like");
    } else if (info.offset.x < -SWIPE_THRESHOLD || info.velocity.x < -700) {
      onSwiped("pass");
    }
  };

  return (
    <motion.div
      className="absolute inset-0"
      style={
        isTop
          ? { x, rotate, zIndex: 100 }
          : {
              scale: 1 - stackIndex * 0.04,
              y: stackIndex * 12,
              opacity: stackIndex < 2 ? 1 : 0,
              zIndex: 100 - stackIndex,
            }
      }
      drag={isTop ? "x" : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={1}
      onDragEnd={isTop ? handleDragEnd : undefined}
      animate={isTop ? undefined : { scale: 1 - stackIndex * 0.04, y: stackIndex * 12 }}
      exit={{
        x: x.get() > 0 ? 400 : x.get() < 0 ? -400 : 0,
        opacity: 0,
        rotate: x.get() > 0 ? 20 : -20,
        transition: { duration: 0.35 },
      }}
      transition={{ type: "spring", stiffness: 300, damping: 28 }}
    >
      <div className="relative h-full w-full overflow-hidden rounded-3xl border border-border bg-surface shadow-2xl">
        <Poster src={title.posterPath} title={title.title} className="absolute inset-0 h-full w-full" />

        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/30 to-black/10" />

        {isTop && (
          <>
            <motion.div
              style={{ opacity: likeOpacity }}
              className="absolute top-8 left-6 rotate-[-12deg] rounded-lg border-4 border-like px-3 py-1 text-2xl font-black tracking-wider text-like"
            >
              LIKE
            </motion.div>
            <motion.div
              style={{ opacity: passOpacity }}
              className="absolute top-8 right-6 rotate-[12deg] rounded-lg border-4 border-pass px-3 py-1 text-2xl font-black tracking-wider text-pass"
            >
              PASS
            </motion.div>
          </>
        )}

        <div className="absolute bottom-0 left-0 right-0 flex flex-col gap-2 p-5 text-white">
          <div className="flex items-baseline gap-2 flex-wrap">
            <h3 className="text-2xl font-bold leading-tight">{title.title}</h3>
            {title.year && <span className="text-white/70 text-lg">{title.year}</span>}
          </div>
          <div className="flex items-center gap-3 text-sm text-white/85">
            {title.imdbRating !== null && (
              <span className="inline-flex items-center gap-1 rounded-full bg-gold/20 px-2.5 py-1 font-semibold text-gold">
                ★ {title.imdbRating.toFixed(1)}
              </span>
            )}
            {title.runtime && <span>{title.runtime} min</span>}
            {title.genres.slice(0, 2).length > 0 && <span>{title.genres.slice(0, 2).join(" · ")}</span>}
          </div>
          <p className="text-sm text-white/80 line-clamp-2">{title.overview}</p>
        </div>
      </div>
    </motion.div>
  );
}
