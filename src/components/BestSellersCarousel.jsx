import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Image } from "@/components/ui/image";
import { Package, TrendingUp } from "lucide-react";
import { cn } from "@/lib/utils";

const ACCENTS = [
  "bg-amber-400",
  "bg-violet-500",
  "bg-sky-500",
  "bg-emerald-500",
  "bg-rose-500",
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
        const active = i === idx;
        return (
          <Link
            key={p.id || i}
            to={`/product/${p.id}`}
            aria-hidden={!active}
            className={cn(
              "absolute inset-0 block transition-opacity duration-700",
              active ? "opacity-100" : "pointer-events-none opacity-0",
            )}
          >
            <div
              className="h-full w-full"
              style={{ backgroundColor: "#BA1C1C" }}
            >
              <div className="flex h-full w-full">
                <div className="flex min-w-0 flex-1 flex-col justify-between p-4 sm:p-8">
                  <span
                    className={cn(
                      "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-medium text-white sm:text-xs",
                      ACCENTS[i % ACCENTS.length],
                    )}
                  >
                    <TrendingUp className="h-3 w-3" />
                    BEST SELLER · #{item.rank}
                  </span>

                  <div>
                    <p className="text-[10px] uppercase tracking-widest text-white/70 sm:text-xs">
                      {sold} sold{unit ? ` × ${unit}` : ""}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xl font-bold leading-tight text-white sm:text-2xl lg:text-3xl">
                      {p.name}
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

                <div className="flex w-[44%] min-w-0 items-center justify-center border-l border-white/10 p-2 sm:w-[40%] sm:p-4">
                  <div className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-xl bg-white">
                    {p.image_url ? (
                      <Image
                        src={p.image_url}
                        alt={p.name}
                        fittingType="contain"
                        className="max-h-full w-full px-2"
                      />
                    ) : (
                      <Package className="h-12 w-12 text-slate-300 sm:h-20 sm:w-20" />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}