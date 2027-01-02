import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

import { cn } from "@/lib/cn";

export type ButtonVariant = "primary" | "default" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

const BASE =
  "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border font-medium " +
  "whitespace-nowrap transition-colors duration-100 " +
  "disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40";

const VARIANTS: Record<ButtonVariant, string> = {
  // Accent is interaction only: the one primary action in a region.
  primary: "border-transparent bg-accent text-on-accent hover:bg-accent-hover",
  default: "border-line-strong bg-overlay text-fg hover:border-fg-subtle/60",
  ghost: "border-transparent bg-transparent text-fg-muted hover:bg-overlay hover:text-fg",
  // A destructive action is in the critical state; its label stays ink.
  danger: "border-critical-line bg-critical-soft text-fg hover:border-critical",
};

const SIZES: Record<ButtonSize, string> = {
  // Every button is a 44px target on a phone.
  sm: "h-7 px-2.5 text-xs max-sm:h-11 max-sm:px-3",
  md: "h-8 px-3 text-sm max-sm:h-11 max-sm:px-4",
};

export function buttonClass(
  variant: ButtonVariant = "default",
  size: ButtonSize = "md",
  className?: string,
): string {
  return cn(BASE, VARIANTS[variant], SIZES[size], className);
}

export function Button({
  variant = "default",
  size = "md",
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button type="button" className={buttonClass(variant, size, className)} {...rest}>
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "default",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

/** Segmented control — used for speed, filters and layer toggles. One shared
 * implementation so those three never diverge visually. */
export function SegmentedControl<T extends string | number>({
  value,
  options,
  onChange,
  disabled,
  ariaLabel,
  className,
}: {
  value: T;
  options: ReadonlyArray<{ value: T; label: string; title?: string }>;
  onChange: (value: T) => void;
  disabled?: boolean;
  ariaLabel: string;
  className?: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex h-7 max-sm:h-11 items-center gap-0.5 rounded-md border border-line bg-surface p-0.5",
        disabled && "pointer-events-none opacity-40",
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            role="radio"
            aria-checked={active}
            title={option.title}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-full rounded-sm px-2 text-xs max-sm:px-2.5 font-medium transition-colors duration-100",
              active
                ? "bg-overlay text-fg shadow-panel"
                : "text-fg-subtle hover:text-fg-muted",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
