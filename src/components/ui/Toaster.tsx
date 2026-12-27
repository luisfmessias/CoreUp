"use client";

import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { useEffect, useState } from "react";

type ToastTone = "success" | "error";
type ToastItem = { id: number; message: string; tone: ToastTone };

let nextId = 0;
let current: ToastItem | null = null;
const listeners = new Set<(item: ToastItem | null) => void>();

function publish(item: ToastItem | null) {
  current = item;
  listeners.forEach((listener) => listener(item));
}

// Mostra um aviso rápido no topo da tela. Só um por vez: o novo substitui o anterior.
export function toast(message: string, tone: ToastTone = "success") {
  nextId += 1;
  publish({ id: nextId, message, tone });
}

export function Toaster() {
  const [item, setItem] = useState<ToastItem | null>(null);

  useEffect(() => {
    listeners.add(setItem);
    setItem(current);
    return () => {
      listeners.delete(setItem);
    };
  }, []);

  useEffect(() => {
    if (!item) {
      return;
    }

    const timeout = window.setTimeout(() => publish(null), item.tone === "error" ? 6000 : 3000);
    return () => window.clearTimeout(timeout);
  }, [item]);

  const error = item?.tone === "error";

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-[70] mx-auto w-full max-w-[430px] px-4">
      {/* As duas regiões ficam sempre na página para o leitor de tela anunciar o texto quando ele muda. */}
      <p aria-live="polite" className="sr-only" role="status">
        {item && !error ? item.message : ""}
      </p>
      <p className="sr-only" role="alert">
        {item && error ? item.message : ""}
      </p>
      {item && (
        <div
          key={item.id}
          className={`pointer-events-auto flex animate-fade-up items-start gap-3 rounded-2xl border p-4 text-sm shadow-[0_16px_40px_rgba(0,0,0,0.55)] ${
            error ? "border-red-400/30 bg-[#2a1414] text-red-50" : "border-accent/35 bg-[#13241b] text-white"
          }`}
        >
          {error ? (
            <AlertCircle aria-hidden="true" className="mt-0.5 shrink-0 text-red-300" size={18} />
          ) : (
            <CheckCircle2 aria-hidden="true" className="mt-0.5 shrink-0 text-accent" size={18} />
          )}
          <span aria-hidden="true" className="min-w-0 flex-1 leading-relaxed">
            {item.message}
          </span>
          <button
            aria-label="Fechar aviso"
            className="-m-1.5 grid size-8 shrink-0 place-items-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white"
            onClick={() => publish(null)}
            type="button"
          >
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
