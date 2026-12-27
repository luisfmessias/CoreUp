"use client";

import { Check, Link2, Plus, type LucideIcon } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";

/* Controles proprios do editor de avatar. Seguem o visual do app (vidro escuro + destaque menta). */

export function StudioSection({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[13px] font-semibold uppercase tracking-[0.08em] text-white/50">{title}</h3>
        {hint && <span className="text-xs text-white/35">{hint}</span>}
      </div>
      {children}
    </section>
  );
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange
}: {
  label: string;
  value: T;
  options: Array<{ id: T; label: string; icon?: LucideIcon }>;
  onChange: (value: T) => void;
}) {
  return (
    <div
      aria-label={label}
      className="glass-inset grid gap-1 rounded-xl p-1"
      role="radiogroup"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
    >
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            aria-checked={active}
            className={`flex h-10 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition ${
              active ? "bg-white/90 text-[#06100b]" : "text-white/65 hover:text-white"
            }`}
            onClick={() => onChange(option.id)}
            role="radio"
            type="button"
          >
            {option.icon && <option.icon size={16} strokeWidth={2.2} />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

/** Abas em pilula com rolagem horizontal; a ativa e trazida para a vista. */
export function PillTabs<T extends string>({
  label,
  value,
  options,
  onChange,
  numbered = false
}: {
  label: string;
  value: T;
  options: Array<{ id: T; label: string; icon?: LucideIcon; done?: boolean }>;
  onChange: (value: T) => void;
  numbered?: boolean;
}) {
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [value]);

  return (
    <div aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist">
      {options.map((option, index) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            ref={active ? activeRef : undefined}
            aria-selected={active}
            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition ${
              active ? "chip-active" : "border-white/[0.08] bg-white/[0.03] text-white/60 hover:text-white"
            }`}
            onClick={() => onChange(option.id)}
            role="tab"
            type="button"
          >
            {numbered && (
              <span
                className={`grid size-[18px] place-items-center rounded-full text-[10px] font-semibold ${
                  active ? "bg-accent text-on-accent" : option.done ? "bg-accent/25 text-accent" : "bg-white/10 text-white/60"
                }`}
              >
                {option.done && !active ? <Check size={11} strokeWidth={3} /> : index + 1}
              </span>
            )}
            {!numbered && option.icon && <option.icon size={15} />}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function SelectedBadge() {
  return (
    <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-accent text-on-accent shadow-[0_2px_8px_rgba(0,0,0,0.35)]">
      <Check size={12} strokeWidth={3} />
    </span>
  );
}

export function OptionGrid({ label, columns = 3, children }: { label: string; columns?: 2 | 3 | 4; children: ReactNode }) {
  const grid = { 2: "grid-cols-2", 3: "grid-cols-3", 4: "grid-cols-4" }[columns];
  return (
    <div aria-label={label} className={`grid gap-2.5 ${grid}`} role="radiogroup">
      {children}
    </div>
  );
}

/** Opcao com miniatura (desenho do avatar) e legenda. */
export function OptionTile({
  label,
  selected,
  onSelect,
  aspect = "square",
  children
}: {
  label: string;
  selected: boolean;
  onSelect: () => void;
  aspect?: "square" | "tall";
  children: ReactNode;
}) {
  return (
    <button
      aria-checked={selected}
      aria-label={label}
      className={`group relative flex flex-col overflow-hidden rounded-2xl border text-left transition active:scale-[0.97] ${
        selected
          ? "border-accent/70 bg-accent/[0.1] shadow-[0_0_0_1px_rgba(124,198,160,0.45),0_8px_24px_-12px_rgba(124,198,160,0.6)]"
          : "border-white/[0.07] bg-white/[0.035] hover:border-white/15 hover:bg-white/[0.06]"
      }`}
      onClick={onSelect}
      role="radio"
      type="button"
    >
      <span className={`block w-full ${aspect === "tall" ? "aspect-[10/11]" : "aspect-square"}`}>{children}</span>
      <span
        className={`line-clamp-2 flex h-[34px] items-center justify-center px-1.5 pb-1.5 text-center text-[11.5px] font-medium leading-[1.2] ${
          selected ? "text-white" : "text-white/65"
        }`}
      >
        {label}
      </span>
      {selected && <SelectedBadge />}
    </button>
  );
}

/** Opcao so com texto, para escolhas sem desenho (ex.: "Nenhum"). */
export function ChipOption({ label, selected, onSelect }: { label: string; selected: boolean; onSelect: () => void }) {
  return (
    <button
      aria-checked={selected}
      className={`h-9 rounded-full border px-4 text-[13px] font-medium transition ${
        selected ? "chip-active" : "border-white/[0.08] bg-white/[0.03] text-white/60 hover:text-white"
      }`}
      onClick={onSelect}
      role="radio"
      type="button"
    >
      {label}
    </button>
  );
}

/** Amostra de cor redonda. Com `to`, vira um degrade. */
export function ColorSwatch({
  label,
  color,
  to,
  selected,
  onSelect,
  size = "md"
}: {
  label: string;
  color: string;
  to?: string;
  selected: boolean;
  onSelect: () => void;
  size?: "md" | "lg";
}) {
  const light = isLight(color);
  return (
    <button
      aria-checked={selected}
      aria-label={label}
      className={`relative grid shrink-0 place-items-center rounded-full transition active:scale-95 ${size === "lg" ? "size-14" : "size-11"} ${
        selected ? "ring-2 ring-accent ring-offset-[3px] ring-offset-[#0b0d0c]" : "ring-1 ring-white/10 hover:ring-white/30"
      }`}
      onClick={onSelect}
      role="radio"
      style={{ background: to ? `linear-gradient(135deg, ${color}, ${to})` : color }}
      title={label}
      type="button"
    >
      {selected && <Check className={light ? "text-black/70" : "text-white"} size={size === "lg" ? 20 : 17} strokeWidth={3} />}
    </button>
  );
}

export function SwatchRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div aria-label={label} className="flex flex-wrap gap-3" role="radiogroup">
      {children}
    </div>
  );
}

/**
 * Cor com tons sugeridos e seletor livre. As sombras sao calculadas na montagem a partir da cor escolhida.
 * Com `follow`, a primeira opcao faz a cor acompanhar outra (ex.: sobrancelha igual ao cabelo) e value = null.
 */
export function ColorPicker({
  title,
  value,
  swatches,
  onChange,
  follow
}: {
  title: string;
  value: string | null;
  swatches: ReadonlyArray<{ color: string; label: string }>;
  onChange: (color: string | null) => void;
  follow?: { label: string; color: string };
}) {
  const current = value ?? follow?.color ?? "#000000";
  const custom = value !== null && !swatches.some((swatch) => swatch.color === value);
  const currentLabel =
    value === null && follow ? follow.label : (swatches.find((swatch) => swatch.color === value)?.label ?? "Personalizada");

  return (
    <StudioSection hint={currentLabel} title={title}>
      <div aria-label={title} className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 pt-1" role="radiogroup">
        {follow && (
          <button
            aria-checked={value === null}
            aria-label={follow.label}
            className={`relative grid size-11 shrink-0 place-items-center rounded-full transition active:scale-95 ${
              value === null ? "ring-2 ring-accent ring-offset-[3px] ring-offset-[#0b0d0c]" : "ring-1 ring-white/10 hover:ring-white/30"
            }`}
            onClick={() => onChange(null)}
            role="radio"
            style={{ background: `conic-gradient(from 200deg, ${follow.color} 0 50%, ${follow.color}aa 50% 100%)` }}
            title={follow.label}
            type="button"
          >
            <Link2 className={isLight(follow.color) ? "text-black/70" : "text-white"} size={17} strokeWidth={2.6} />
          </button>
        )}
        <label
          className={`relative grid size-11 shrink-0 cursor-pointer place-items-center rounded-full transition active:scale-95 ${
            custom ? "ring-2 ring-accent ring-offset-[3px] ring-offset-[#0b0d0c]" : "ring-1 ring-white/15 hover:ring-white/30"
          }`}
          style={{
            background: custom ? current : "conic-gradient(#f87171, #fbbf24, #a3e635, #34d399, #38bdf8, #818cf8, #e879f9, #f87171)"
          }}
          title="Escolher outra cor"
        >
          <span className="grid size-6 place-items-center rounded-full bg-black/45 text-white">
            {custom ? <Check size={14} strokeWidth={3} /> : <Plus size={15} strokeWidth={2.6} />}
          </span>
          <input
            aria-label={`${title}: escolher outra cor`}
            className="absolute inset-0 size-full cursor-pointer opacity-0"
            onChange={(event) => onChange(event.target.value.toUpperCase())}
            type="color"
            value={current.toLowerCase()}
          />
        </label>
        {swatches.map((swatch) => (
          <ColorSwatch
            key={swatch.color}
            color={swatch.color}
            label={swatch.label}
            onSelect={() => onChange(swatch.color)}
            selected={value === swatch.color}
          />
        ))}
      </div>
    </StudioSection>
  );
}

function isLight(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 165;
}
