// Montagem do avatar: adapta o montador.mjs do kit (avatar-assets/montador.mjs) ao app.
// Funcoes puras (sem React e sem rede): recebem o texto de cada camada e devolvem o SVG completo.
//
// Regras do kit respeitadas aqui:
// - todas as camadas compartilham viewBox 0 0 1024 1024 e sao empilhadas sem escala, deslocamento ou recorte;
// - o enquadramento (zoom) e aplicado so ao SVG completo, trocando o viewBox externo;
// - defs, clipPath, transform, opacidades e contornos ficam intactos;
// - cada cor escolhida gera base, sombra e sombra profunda (mesmos fatores do kit), preservando o volume.

import {
  avatarManifest,
  genderBase,
  hasBeard,
  NONE,
  type CharacterConfig
} from "@/lib/avatar";

/* ------------------------------- Enquadramentos ----------------------------- */

/**
 * Janelas de visualizacao sobre o quadro de 1024. O kit posiciona o boneco com centro em x = 512,
 * cabeca de y ~55 a ~411 (cabelo a partir de y ~5) e corte do tronco em y = 963.
 */
export const framings = {
  /** Cintura para cima, boneco inteiro (previa principal). */
  full: "105 0 814 963",
  /** Rosto ampliado na previa principal. */
  face: "195 0 634 569",
  /** Foto de perfil circular. */
  portrait: "216 -30 592 592",
  /** Cabeca inteira com o cabelo, sem cortar o topo (cortes de cabelo). */
  hair: "192 -14 640 640",
  /** Cabeca inteira (formatos de rosto). */
  head: "277 22 470 470",
  /** Ombros, bracos e tronco (roupas). */
  outfit: "128 300 768 663",
  /** Regiao dos olhos. */
  eyes: "382 92 260 260",
  /** Testa e olhos (sobrancelhas). */
  brows: "377 68 270 270",
  /** Centro do rosto (nariz). */
  nose: "397 148 230 230",
  /** Parte de baixo do rosto (boca). */
  mouth: "397 216 230 230",
  /** Mandibula e queixo (barba). */
  beard: "327 178 370 370"
} as const;

export type AvatarFraming = keyof typeof framings;

/* ----------------------------------- Cores ---------------------------------- */

export type Palette = Record<string, string>;

/** Base, sombra e sombra profunda de uma cor, com os fatores por canal do kit (pele tem fatores proprios). */
export function shades(color: string, kind: "skin" | "hair" | "clothing") {
  const channel = (index: number) => Number.parseInt(color.slice(1 + 2 * index, 3 + 2 * index), 16);
  const tone = (factors: [number, number, number]) =>
    `#${factors.map((factor, index) => Math.round(channel(index) * factor).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
  return kind === "skin"
    ? { base: color, shadow: tone([0.84, 0.701, 0.654]), deep: tone([0.611, 0.456, 0.44]) }
    : { base: color, shadow: tone([0.71, 0.694, 0.73]), deep: tone([0.47, 0.45, 0.51]) };
}

function family(prefix: string, color: string, kind: "skin" | "hair" | "clothing"): Palette {
  const { base, shadow, deep } = shades(color, kind);
  return { [`${prefix}-base`]: base, [`${prefix}-shadow`]: shadow, [`${prefix}-deep`]: deep };
}

/** Cor efetiva dos pelos: sobrancelha e barba acompanham o cabelo quando nao tem cor propria. */
export function browColorOf(character: CharacterConfig) {
  return character.browColor ?? character.hairColor;
}

export function beardColorOf(character: CharacterConfig) {
  return character.beardColor ?? character.hairColor;
}

/* ---------------------------------- Camadas --------------------------------- */

/** Qual cor de pelos a camada usa nas variaveis --hair-*. */
type HairTint = "hair" | "brow" | "beard";
export type Layer = { slot: string; src: string; tint: HairTint };

/**
 * Camadas em ordem de pintura (de baixo para cima): cabelo de tras, corpo, roupa, cabeca, barba,
 * olhos, sobrancelhas, nariz, boca e cabelo da frente. A barba usa o encaixe do formato de rosto, quando houver.
 */
export function layersFor(character: CharacterConfig): Layer[] {
  const { gender } = character;
  const base = genderBase(gender);
  if (!base) return [];
  const find = <T extends { id: string }>(list: T[], id: string) => list.find((item) => item.id === id);
  const layers: Layer[] = [];
  const push = (slot: string, src: string | undefined, tint: HairTint = "hair") => {
    if (src) layers.push({ slot, src, tint });
  };

  const cut = character.hair === NONE ? undefined : find(base.hair, character.hair);
  const beard =
    hasBeard(gender) && character.beard !== NONE
      ? (avatarManifest.beardFits[character.head]?.[character.beard] ?? find(avatarManifest.beards, character.beard)?.src)
      : undefined;

  push("hair-back", cut?.back);
  push("body", base.body);
  push("outfit", find(base.outfits, character.outfit)?.src);
  push("head", find(base.heads, character.head)?.src);
  push("beard", beard, "beard");
  push("eyes", find(avatarManifest.eyes, character.eyes)?.src);
  push("brows", find(avatarManifest.brows, character.brows)?.src, "brow");
  push("nose", find(avatarManifest.nose, character.nose)?.src);
  push("mouth", find(avatarManifest.mouth, character.mouth)?.src);
  push("hair-front", cut?.front);
  return layers;
}

function paletteFor(character: CharacterConfig, tint: HairTint): Palette {
  const hair = tint === "brow" ? browColorOf(character) : tint === "beard" ? beardColorOf(character) : character.hairColor;
  return {
    ...family("skin", character.skin, "skin"),
    ...family("hair", hair, "hair"),
    ...family("clothing", character.outfitColor, "clothing")
  };
}

/** Chave estavel da aparencia (para cache de imagens montadas). */
export function characterKey(character: CharacterConfig) {
  return [
    character.gender,
    character.head,
    character.skin,
    character.hair,
    character.hairColor,
    browColorOf(character),
    character.eyes,
    character.brows,
    character.nose,
    character.mouth,
    character.beard,
    beardColorOf(character),
    character.outfit,
    character.outfitColor
  ].join("|");
}

/* ---------------------------------- Montagem -------------------------------- */

const varPattern = /var\(--([a-z-]+)\s*,\s*(#[0-9a-fA-F]{3,8})\s*\)/g;

/**
 * Conteudo interno de uma camada com as cores resolvidas e os ids prefixados por camada
 * (evita conflito entre recortes de camadas diferentes e entre varios avatares na mesma pagina).
 */
function layerBody(text: string, palette: Palette, prefix: string) {
  return text
    .trim()
    .replace(/^[\s\S]*?<svg\b[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "")
    .replace(varPattern, (_, name: string, fallback: string) => palette[name] ?? fallback)
    .replace(/\bid="([^"]+)"/g, `id="${prefix}-$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}-$1)`);
}

/**
 * SVG completo do avatar. `read` devolve o texto ja carregado de cada camada (ou undefined para pular).
 * O viewBox externo aplica o enquadramento; as camadas continuam no quadro original de 1024.
 */
export function composeAvatar(
  character: CharacterConfig,
  framing: AvatarFraming,
  read: (src: string) => string | undefined,
  idPrefix = "cu"
) {
  const palettes = new Map<HairTint, Palette>();
  const body = layersFor(character)
    .map((layer, index) => {
      const text = read(layer.src);
      if (!text) return "";
      let palette = palettes.get(layer.tint);
      if (!palette) {
        palette = paletteFor(character, layer.tint);
        palettes.set(layer.tint, palette);
      }
      return layerBody(text, palette, `${idPrefix}${index}`);
    })
    .join("");
  const anchor = framing === "full" || framing === "face" ? "xMidYMax meet" : "xMidYMid meet";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${framings[framing]}" preserveAspectRatio="${anchor}">${body}</svg>`;
}

export function svgDataUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
