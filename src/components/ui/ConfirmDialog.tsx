"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { useModalFocus } from "@/lib/use-modal-focus";

export function ConfirmDialog({
  title,
  description,
  confirmLabel,
  busy = false,
  onCancel,
  onConfirm
}: {
  title: string;
  description: string;
  confirmLabel: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const latest = useRef({ busy, onCancel });
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    latest.current = { busy, onCancel };
  });

  useModalFocus(dialogRef);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    cancelRef.current?.focus();
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !latest.current.busy) latest.current.onCancel();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  return createPortal(
    <div className="fixed inset-0 z-50 grid place-items-center p-5">
      <button aria-label="Fechar" className="absolute inset-0 bg-black/65" disabled={busy} onClick={onCancel} tabIndex={-1} type="button" />
      <div
        ref={dialogRef}
        aria-describedby={descriptionId}
        aria-labelledby={titleId}
        aria-modal="true"
        className="animate-fade-up relative w-full max-w-[360px] rounded-2xl border border-white/10 bg-[#141816] p-5 shadow-[0_24px_60px_rgba(0,0,0,0.6)]"
        role="alertdialog"
      >
        <h2 className="text-lg font-semibold" id={titleId}>
          {title}
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-white/60" id={descriptionId}>
          {description}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            ref={cancelRef}
            className="h-11 rounded-xl border border-white/10 text-sm font-medium text-white/85 transition hover:bg-white/[0.05]"
            disabled={busy}
            onClick={onCancel}
            type="button"
          >
            Cancelar
          </button>
          <button
            className="flex h-11 items-center justify-center gap-2 rounded-xl bg-red-500/85 text-sm font-medium text-white transition hover:bg-red-500 disabled:opacity-50"
            disabled={busy}
            onClick={onConfirm}
            type="button"
          >
            {busy && <Loader2 className="animate-spin" size={16} />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
