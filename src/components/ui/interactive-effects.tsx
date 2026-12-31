"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { FaArrowRight, FaCheck, FaChevronDown } from "react-icons/fa6";
import { cn } from "@/lib/utils";

/* ──────────────────────────────────────────────────────────
   1. Letter Roll — per-character vertical roll on hover
   ────────────────────────────────────────────────────────── */
export function LetterRoll({
  text,
  className,
}: {
  text: string;
  className?: string;
}) {
  return (
    <span className={cn("fx-letter-roll", className)} aria-label={text}>
      {Array.from(text).map((char, idx) => (
        <span
          key={`${char}-${idx}`}
          className="fx-letter-roll__char"
          style={{ "--char-index": idx } as React.CSSProperties}
          aria-hidden="true"
        >
          <span>{char === " " ? "\u00A0" : char}</span>
          <span>{char === " " ? "\u00A0" : char}</span>
        </span>
      ))}
    </span>
  );
}

/* ──────────────────────────────────────────────────────────
   2. Arrow Relay — exit arrow right, enter arrow from left
   ────────────────────────────────────────────────────────── */
export function ArrowRelay({
  className,
  iconClassName,
}: {
  className?: string;
  iconClassName?: string;
}) {
  return (
    <span className={cn("fx-arrow-relay", className)} aria-hidden="true">
      <FaArrowRight className={cn("fx-arrow-relay__a h-3.5 w-3.5", iconClassName)} />
      <FaArrowRight className={cn("fx-arrow-relay__b h-3.5 w-3.5", iconClassName)} />
    </span>
  );
}

/* ──────────────────────────────────────────────────────────
   3. Direction Fill — pointer-aware directional sweep fill
   ────────────────────────────────────────────────────────── */
function detectDirection(
  e: React.PointerEvent<HTMLElement>,
  el: HTMLElement,
): "left" | "right" | "top" | "bottom" {
  const rect = el.getBoundingClientRect();
  const x = (e.clientX - rect.left - rect.width / 2) * (rect.width > rect.height ? rect.height / rect.width : 1);
  const y = (e.clientY - rect.top - rect.height / 2) * (rect.height > rect.width ? rect.width / rect.height : 1);
  const angle = Math.atan2(y, x);
  if (angle >= -Math.PI * 0.25 && angle <= Math.PI * 0.25) return "right";
  if (angle > Math.PI * 0.25 && angle < Math.PI * 0.75) return "bottom";
  if (angle < -Math.PI * 0.25 && angle > -Math.PI * 0.75) return "top";
  return "left";
}

export function DirectionFillButton({
  children,
  className,
  onClick,
  type = "button",
  defaultDir = "left",
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  type?: "button" | "submit" | "reset";
  defaultDir?: "left" | "right" | "top" | "bottom";
}) {
  const [dir, setDir] = useState(defaultDir);

  return (
    <button
      type={type}
      data-dir={dir}
      onClick={onClick}
      onPointerEnter={(e) => setDir(detectDirection(e, e.currentTarget))}
      onPointerLeave={(e) => setDir(detectDirection(e, e.currentTarget))}
      className={cn("fx-direction-fill", className)}
    >
      <span className="fx-direction-fill__content">{children}</span>
    </button>
  );
}

export function DirectionFillLink({
  href,
  children,
  className,
  defaultDir = "left",
}: {
  href: string;
  children: React.ReactNode;
  className?: string;
  defaultDir?: "left" | "right" | "top" | "bottom";
}) {
  const [dir, setDir] = useState(defaultDir);

  return (
    <Link
      href={href}
      data-dir={dir}
      onPointerEnter={(e) => setDir(detectDirection(e, e.currentTarget))}
      onPointerLeave={(e) => setDir(detectDirection(e, e.currentTarget))}
      className={cn("fx-direction-fill", className)}
    >
      <span className="fx-direction-fill__content">{children}</span>
    </Link>
  );
}

/* ──────────────────────────────────────────────────────────
   4. Split Button — primary action + attached quick menu
   ────────────────────────────────────────────────────────── */
export interface SplitButtonOption {
  label: string;
  description?: string;
  onSelect: () => void;
}

export function SplitButton({
  label,
  icon,
  options,
  onPrimaryClick,
  className,
}: {
  label: string;
  icon?: React.ReactNode;
  options: SplitButtonOption[];
  onPrimaryClick?: () => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(label);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelected(label);
  }, [label]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  return (
    <div ref={ref} className={cn("relative inline-flex", className)}>
      <div className="fx-split-btn">
        <button
          type="button"
          onClick={() => {
            if (onPrimaryClick) onPrimaryClick();
            else setOpen((v) => !v);
          }}
          className="fx-split-btn__main fx-direction-fill"
          data-dir="left"
        >
          <span className="fx-direction-fill__content inline-flex items-center gap-2">
            {icon}
            <LetterRoll text={selected} />
          </span>
        </button>
        <span className="fx-split-btn__divider" aria-hidden="true" />
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label="Open options"
          onClick={() => setOpen((v) => !v)}
          className="fx-split-btn__toggle fx-direction-fill"
          data-dir="top"
        >
          <span className="fx-direction-fill__content inline-flex items-center justify-center">
            <FaChevronDown
              className={cn(
                "h-3.5 w-3.5 transition-transform duration-200",
                open && "rotate-180",
              )}
            />
          </span>
        </button>
      </div>

      {open && (
        <div
          role="menu"
          className="fx-split-btn__menu absolute right-0 top-[calc(100%+8px)] z-50 min-w-[210px] rounded-xl border border-[var(--border)] bg-white p-1.5 shadow-xl"
        >
          {options.map((opt) => (
            <button
              key={opt.label}
              type="button"
              role="menuitem"
              onClick={() => {
                setSelected(opt.label);
                setOpen(false);
                opt.onSelect();
              }}
              className={cn(
                "group flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors hover:bg-[var(--fx-accent-soft)]",
                selected === opt.label
                  ? "font-semibold text-[var(--fx-accent)]"
                  : "text-slate-700",
              )}
            >
              <div>
                <div className="leading-snug">{opt.label}</div>
                {opt.description && (
                  <div className="text-[11px] font-normal text-slate-400">
                    {opt.description}
                  </div>
                )}
              </div>
              {selected === opt.label ? (
                <FaCheck className="h-3.5 w-3.5 shrink-0 text-[var(--fx-accent)]" />
              ) : (
                <ArrowRelay className="opacity-0 transition-opacity group-hover:opacity-100" iconClassName="h-3 w-3 text-[var(--fx-accent)]" />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────
   5. Color Select — live accent theme selector for dashboard
   ────────────────────────────────────────────────────────── */
const ACCENT_PRESETS = [
  { id: "blue", label: "Apple Blue", hex: "#0066cc", hover: "#0055b3" },
  { id: "emerald", label: "Emerald", hex: "#059669", hover: "#047857" },
  { id: "violet", label: "Violet", hex: "#7c3aed", hover: "#6d28d9" },
  { id: "amber", label: "Amber", hex: "#d97706", hover: "#b45309" },
  { id: "rose", label: "Rose", hex: "#e11d48", hover: "#be123c" },
] as const;

const STORAGE_KEY = "ftz-crm-accent-color";

export function ColorSelect({ className }: { className?: string }) {
  const [activeId, setActiveId] = useState<string>("blue");

  const applyAccent = (preset: (typeof ACCENT_PRESETS)[number]) => {
    const root = document.documentElement;
    root.style.setProperty("--primary", preset.hex);
    root.style.setProperty("--primary-hover", preset.hover);
    root.style.setProperty("--primary-focus", preset.hex);
    root.style.setProperty("--fx-accent", preset.hex);
    root.style.setProperty(
      "--fx-accent-soft",
      `color-mix(in srgb, ${preset.hex} 12%, transparent)`,
    );
  };

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      const found = ACCENT_PRESETS.find((p) => p.id === saved);
      if (found) {
        setActiveId(found.id);
        applyAccent(found);
      }
    } catch {}
  }, []);

  return (
    <div
      className={cn("fx-color-select", className)}
      role="radiogroup"
      aria-label="Dashboard accent color"
    >
      {ACCENT_PRESETS.map((preset) => {
        const active = preset.id === activeId;
        return (
          <button
            key={preset.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={preset.label}
            title={preset.label}
            onClick={() => {
              setActiveId(preset.id);
              applyAccent(preset);
              try {
                window.localStorage.setItem(STORAGE_KEY, preset.id);
              } catch {}
            }}
            className={cn("fx-color-select__dot", active && "is-active")}
            style={{ "--swatch": preset.hex } as React.CSSProperties}
          >
            {active && <FaCheck className="h-2.5 w-2.5 text-white" />}
          </button>
        );
      })}
    </div>
  );
}

/* ──────────────────────────────────────────────────────────
   6. Selection Hop — elastic hopping pill indicator
   ────────────────────────────────────────────────────────── */
export interface HopTabItem {
  id: string;
  label: string;
}

export function SelectionHopTabs({
  items,
  value,
  onChange,
  className,
}: {
  items: HopTabItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number }>({
    left: 4,
    width: 0,
  });
  const [hopping, setHopping] = useState(false);

  const updateIndicator = (id: string, animateHop: boolean) => {
    const btn = btnRefs.current[id];
    const container = containerRef.current;
    if (!btn || !container) return;
    const cRect = container.getBoundingClientRect();
    const bRect = btn.getBoundingClientRect();
    setIndicator({
      left: bRect.left - cRect.left,
      width: bRect.width,
    });
    if (animateHop) {
      setHopping(false);
      requestAnimationFrame(() => setHopping(true));
    }
  };

  useLayoutEffect(() => {
    updateIndicator(value, false);
    const onResize = () => updateIndicator(value, false);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [value, items.length]);

  return (
    <div ref={containerRef} className={cn("fx-selection-hop", className)} role="tablist">
      <span
        aria-hidden="true"
        className={cn("fx-selection-hop__pill", hopping && "is-hopping")}
        style={{
          transform: `translateX(${indicator.left}px)`,
          width: `${indicator.width}px`,
        }}
        onAnimationEnd={() => setHopping(false)}
      />
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              btnRefs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => {
              if (item.id !== value) {
                updateIndicator(item.id, true);
                onChange(item.id);
              }
            }}
            className={cn("fx-selection-hop__btn", active && "is-active")}
          >
            <LetterRoll text={item.label} />
          </button>
        );
      })}
    </div>
  );
}
