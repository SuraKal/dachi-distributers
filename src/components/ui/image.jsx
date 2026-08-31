import * as React from "react";
import { cn } from "@/lib/utils";

const fitMap = {
  fill: "object-fill",
  cover: "object-cover",
  contain: "object-contain",
  none: "object-none",
  scaleDown: "object-scale-down",
};

/**
 * Lightweight image component that mirrors the Base44-provided <Image> used by
 * the app. Renders a plain <img> with an object-fit based on `fittingType`.
 *
 * @type {React.ForwardRefExoticComponent<React.ImgHTMLAttributes<HTMLImageElement> & {
 *   src?: string;
 *   alt?: string;
 *   fittingType?: string;
 *   className?: string;
 * } & React.RefAttributes<HTMLImageElement>>}
 */
const Image = React.forwardRef(
  (
    {
      className,
      src,
      alt = "",
      fittingType = "cover",
      ...props
    },
    ref,
  ) => {
    return (
      <img
        ref={ref}
        src={src}
        alt={alt}
        className={cn(
          "block size-full",
          fittingType in fitMap ? fitMap[fittingType] : "object-cover",
          className,
        )}
        {...props}
      />
    );
  },
);
Image.displayName = "Image";

export { Image };
