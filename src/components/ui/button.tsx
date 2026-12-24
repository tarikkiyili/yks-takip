import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const VARIANTS = {
  primary: "bg-accent text-on-accent",
  tinted: "bg-accent-soft text-accent-ink",
  gray: "bg-fill text-ink",
  plain: "text-accent-ink",
  danger: "bg-bad-soft text-bad",
};
const SIZES = {
  sm: "min-h-9 px-3.5 t-foot touch:min-h-11",
  md: "min-h-11 px-4.5 t-sub",
  lg: "min-h-13 px-6 t-headline",
  icon: "size-9 touch:size-11",
};

interface Look {
  variant?: keyof typeof VARIANTS;
  size?: keyof typeof SIZES;
}

export const buttonClass = ({ variant = "primary", size = "md" }: Look = {}, className?: string) =>
  cn(
    "press inline-flex shrink-0 select-none items-center justify-center gap-1.5 rounded-full font-semibold",
    "disabled:cursor-not-allowed disabled:opacity-40",
    VARIANTS[variant], SIZES[size], className,
  );

export function Button({ variant, size, className, type = "button", ...props }: ComponentProps<"button"> & Look) {
  return <button type={type} className={buttonClass({ variant, size }, className)} {...props} />;
}

export function LinkButton({ variant, size, className, ...props }: ComponentProps<typeof Link> & Look) {
  return <Link className={buttonClass({ variant, size }, className)} {...props} />;
}

/** Yalnızca ikon içeren düğme; ekran okuyucu için etiketi zorunludur. */
export function IconButton({
  label, variant = "gray", className, ...props
}: ComponentProps<"button"> & { label: string; variant?: keyof typeof VARIANTS }) {
  return (
    <button
      type="button" aria-label={label} title={label}
      className={buttonClass({ variant, size: "icon" }, cn("[&_svg]:size-[1.125rem]", className))}
      {...props}
    />
  );
}
