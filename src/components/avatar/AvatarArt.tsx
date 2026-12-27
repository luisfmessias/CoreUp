"use client";

import { useEffect, useRef, useState } from "react";
import { backgroundById, type BackgroundId, type CharacterConfig } from "@/lib/avatar";
import type { AvatarFraming } from "@/lib/avatar-render";
import { useAvatarImage } from "@/components/avatar/avatarImages";

export type { AvatarFraming } from "@/lib/avatar-render";

/**
 * Avatar montado com as camadas SVG do kit (todas no mesmo quadro de 1024 x 1024, alinhadas entre si).
 * O enquadramento vale para o avatar inteiro; nenhuma peca e recortada ou escalada sozinha.
 * Com `lazy`, so carrega e monta quando chega perto da area visivel (miniaturas).
 */
export function AvatarArt({
  character,
  background,
  framing = "full",
  lazy = false,
  className = "",
  label
}: {
  character: CharacterConfig;
  background?: BackgroundId | null;
  framing?: AvatarFraming;
  lazy?: boolean;
  className?: string;
  label?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(!lazy);

  useEffect(() => {
    if (!lazy || visible) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px 0px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [lazy, visible]);

  const src = useAvatarImage(character, framing, visible);
  const bg = background ? backgroundById(background) : null;
  const anchorBottom = framing === "full" || framing === "face";

  return (
    <span
      ref={ref}
      aria-label={label}
      className={`relative block overflow-hidden ${className}`}
      role={label ? "img" : undefined}
      style={bg ? { background: `linear-gradient(135deg, ${bg.from}, ${bg.to})` } : undefined}
    >
      {bg && <span aria-hidden="true" className="absolute inset-[12%] rounded-full bg-white/[0.13]" />}
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element -- SVG montado no cliente (data URL), sem otimizacao de imagem
        <img
          alt=""
          aria-hidden="true"
          className={`relative block size-full select-none object-contain ${anchorBottom ? "object-bottom" : "object-center"}`}
          decoding="async"
          draggable={false}
          src={src}
        />
      ) : (
        <span aria-hidden="true" className="absolute inset-0 grid place-items-center">
          <span className="size-1/3 animate-pulse rounded-full bg-white/[0.06]" />
        </span>
      )}
    </span>
  );
}
