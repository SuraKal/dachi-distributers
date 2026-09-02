import React, { useState, useEffect } from "react";
import { Image } from "@/components/ui/image";
import { Package, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const PALETTES = [
  "from-sky-500 via-blue-600 to-indigo-800",
  "from-amber-500 via-orange-600 to-rose-800",
  "from-emerald-500 via-teal-600 to-cyan-800",
  "from-rose-500 via-pink-600 to-fuchsia-800",
  "from-violet-500 via-purple-600 to-indigo-800",
];

const unitLabel = (p) =>
  `${p.unit_size && p.unit_size !== 1 ? `${p.unit_size} ` : ""}${p.unit_type || "piece"}`;

export default function BestSellersCarousel({ items = [] }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (!items.length) return;
    setIdx(0);
    const t = setInterval(
      () => setIdx((i) => (i + 1) % items.length),
      3000,
    );
    return () => clearInterval(t);
  }, [items.length]);

  if (!items.length) return null;

  return (
    <div
      role="region"
      aria-label="Best sellable products"
      className="relative mb-6 h-44 overflow-hidden rounded-2xl border sm:h-56 lg:h-64"
    >
      {items.map((item, i) => {
        const p = item.product || item.p || {};
        const unit = unitLabel(p);
        const sold = item.sold || 0;
        const reason =
          item.rank === 1
            ? `Best seller — ${sold}${unit ? ` × ${unit}` : ""} sold`
            : `Top ${item.rank} — ${sold}${unit ? ` × ${unit}` : ""} sold`;
        const active = i === idx;
        return (
          <div
            key={p.id || i}
            aria-hidden={!active}
            className={cn(
              "absolute inset-0 transition-opacity duration-700",
              active ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <div
              className={cn(
                "h-full w-full bg-gradient-to-br",
                PALETTES[i % PALETTES.length],
              )}
            >
              <div className="flex h-full w-full">
                <div className="flex min-w-0 flex-1 flex-col justify-between p-4 sm:p-8">
                  <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur sm:text-xs">
                    <TrendingUp className="h-3 w-3" />
                    BEST SELLER · #{item.rank}
                  </span>

                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/70 sm:text-xs">
                      Why this product
                    </p>
                    <p className="mt-1 text-base font-semibold leading-snug text-white sm:text-xl lg:text-2xl">
                      {reason}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {items.map((_, d) => (
                      <button
                        key={d}
                        onClick={() => setIdx(d)}
                        aria-label={`Slide ${d + 1}`}
                        className={cn(
                          "rounded-full transition-all",
                          d === idx
                            ? "h-2 w-5 bg-white"
                            : "h-2 w-2 bg-white/40 hover:bg-white/70",
                        )}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex w-[50%] min-w-0 flex-col border-l border-white/10 p-2 sm:p-3">
                  <div className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden rounded-xl bg-white">
                    {p.image_url ? (
                      <Image
                        src={p.image_url}
                        alt={p.name}
                        fittingType="contain"
                        className="max-h-full max-w-full px-2"
                      />
                    ) : (
                      <Package className="h-12 w-12 text-slate-300 sm:h-20 sm:w-20" />
                    )}
                  </div>
                  <h3 className="mt-2 w-full truncate text-center text-sm font-semibold text-white sm:text-base lg:text-lg">
                    {p.name}
                  </h3>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}