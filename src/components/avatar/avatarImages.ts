"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import type { CharacterConfig } from "@/lib/avatar";
import { characterKey, composeAvatar, layersFor, svgDataUrl, type AvatarFraming } from "@/lib/avatar-render";

/*
 * Carregamento sob demanda das camadas do avatar.
 * - Cada SVG e buscado uma vez (URL versionada pelo hash, com cache longo no navegador) e fica em memoria.
 * - So as camadas do avatar pedido sao buscadas; miniaturas fora da tela nao pedem nada (ver AvatarArt lazy).
 * - O avatar montado vira uma imagem (data URL): o navegador desenha um <img> por miniatura em vez de
 *   milhares de nos SVG, e os ids internos de cada avatar ficam isolados no proprio documento da imagem.
 * - As imagens montadas ficam num cache LRU, entao voltar a uma etapa nao remonta nada.
 */

const texts = new Map<string, string>();
const failed = new Set<string>();
const inflight = new Map<string, Promise<void>>();
const listeners = new Set<() => void>();
let version = 0;
let notifyQueued = false;

function notify() {
  if (notifyQueued) return;
  notifyQueued = true;
  // Agrupa varias camadas que chegam juntas numa unica atualizacao.
  queueMicrotask(() => {
    notifyQueued = false;
    version += 1;
    listeners.forEach((listener) => listener());
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const getVersion = () => version;
const getServerVersion = () => 0;

function loadLayer(src: string): Promise<void> {
  if (texts.has(src) || failed.has(src)) return Promise.resolve();
  const pending = inflight.get(src);
  if (pending) return pending;
  const request = fetch(src)
    .then(async (response) => {
      const text = response.ok ? await response.text() : "";
      if (!text.trimStart().startsWith("<svg")) throw new Error(`HTTP ${response.status}`);
      texts.set(src, text);
    })
    .catch((error: unknown) => {
      failed.add(src);
      console.warn(`Camada do avatar indisponível: ${src}`, error);
    })
    .finally(() => {
      inflight.delete(src);
      notify();
    });
  inflight.set(src, request);
  return request;
}

/** Busca (sem esperar) as camadas de varios avatares, por exemplo as opcoes da proxima etapa. */
export function preloadAvatars(characters: CharacterConfig[]) {
  for (const character of characters) for (const layer of layersFor(character)) void loadLayer(layer.src);
}

const urlCache = new Map<string, string>();
const urlCacheLimit = 240;

function cachedUrl(key: string, build: () => string) {
  const hit = urlCache.get(key);
  if (hit) {
    urlCache.delete(key);
    urlCache.set(key, hit);
    return hit;
  }
  const url = build();
  urlCache.set(key, url);
  if (urlCache.size > urlCacheLimit) urlCache.delete(urlCache.keys().next().value as string);
  return url;
}

/**
 * Imagem do avatar no enquadramento pedido. Devolve null enquanto as camadas carregam (ou com enabled = false).
 * Ao trocar uma peca, mantem a imagem anterior ate a nova ficar pronta, sem piscar.
 */
export function useAvatarImage(character: CharacterConfig, framing: AvatarFraming, enabled = true): string | null {
  useSyncExternalStore(subscribe, getVersion, getServerVersion);
  const layers = layersFor(character);
  const missing = layers.filter((layer) => !texts.has(layer.src) && !failed.has(layer.src));
  const missingKey = missing.map((layer) => layer.src).join(" ");
  const ready = layers.length > 0 && missing.length === 0;

  useEffect(() => {
    if (!enabled || !missingKey) return;
    for (const src of missingKey.split(" ")) void loadLayer(src);
  }, [enabled, missingKey]);

  const url =
    enabled && ready
      ? cachedUrl(`${characterKey(character)}#${framing}`, () => svgDataUrl(composeAvatar(character, framing, (src) => texts.get(src))))
      : null;

  const [shown, setShown] = useState(url);
  if (url && url !== shown) setShown(url);
  return url ?? (enabled ? shown : null);
}
