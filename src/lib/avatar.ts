// Modelo do avatar: compartilhado entre cliente (editor e desenho) e servidor (validacao).
// As opcoes de partes vem do catalogo gerado por `npm run avatar:assets` (src/lib/avatar-manifest.json),
// que por sua vez sai do catalogo.json do kit de arte. Nenhuma lista de pecas fica fixa no codigo.
// Os ids e as cores (#RRGGBB) sao gravados no banco: renomear um id no kit faz o avatar salvo voltar ao padrao.

import manifestJson from "@/lib/avatar-manifest.json";

export type AssetItem = { id: string; label: string; src: string };
export type HairItem = { id: string; label: string; front: string; back?: string };

export type GenderBase = {
  label: string;
  body: string;
  /** Se o genero tem barba no kit. */
  beard: boolean;
  heads: AssetItem[];
  hair: HairItem[];
  outfits: AssetItem[];
  /** Escolha inicial do kit para este genero. */
  defaults: {
    skin: string;
    hairColor: string;
    outfitColor: string;
    head: string;
    hair: string;
    eyes: string;
    brows: string;
    nose: string;
    mouth: string;
    beard: string;
    outfit: string;
  };
};

export type AvatarManifest = {
  canvas: number;
  version: string;
  genders: string[];
  bases: Record<string, GenderBase>;
  eyes: AssetItem[];
  brows: AssetItem[];
  nose: AssetItem[];
  mouth: AssetItem[];
  beards: AssetItem[];
  /** rosto -> barba -> camada ajustada a esse formato de mandibula */
  beardFits: Record<string, Record<string, string>>;
};

export const avatarManifest = manifestJson as unknown as AvatarManifest;
export const avatarAvailable = avatarManifest.genders.length > 0;

export type Option = { id: string; label: string };

export const NONE = "none";

/* ---------------------------------- Fundos --------------------------------- */

export const backgrounds = [
  { id: "mint", label: "Menta", from: "#7cc6a0", to: "#5fae8a", ink: "#0a1a12" },
  { id: "forest", label: "Floresta", from: "#1f3a2e", to: "#12241c", ink: "#e9f5ee" },
  { id: "ocean", label: "Oceano", from: "#5aa9e6", to: "#3a6fc4", ink: "#071526" },
  { id: "night", label: "Noite", from: "#2b3350", to: "#171c2e", ink: "#e6ebff" },
  { id: "violet", label: "Violeta", from: "#a58bf0", to: "#7259d1", ink: "#140b2e" },
  { id: "sunset", label: "Pôr do sol", from: "#ffb36b", to: "#f0736a", ink: "#2b0f08" },
  { id: "coral", label: "Coral", from: "#ff8f8f", to: "#e0607e", ink: "#2b0710" },
  { id: "sand", label: "Areia", from: "#eadbc0", to: "#cdb894", ink: "#2b2214" },
  { id: "lime", label: "Lima", from: "#d6ef7a", to: "#a6d04a", ink: "#1a2306" },
  { id: "graphite", label: "Grafite", from: "#3a403d", to: "#232826", ink: "#eef1ef" }
] as const;

export type BackgroundId = (typeof backgrounds)[number]["id"];

export function backgroundById(id: BackgroundId) {
  return backgrounds.find((item) => item.id === id) ?? backgrounds[0];
}

/* --------------------------------- Paletas --------------------------------- */

export type Swatch = { color: string; label: string };

// Tons sugeridos (os do provador do kit e mais alguns). Qualquer outra cor entra pelo seletor livre.
export const skinTones: Swatch[] = [
  { color: "#FFE1CA", label: "Muito clara" },
  { color: "#F4C49B", label: "Clara" },
  { color: "#ECA36A", label: "Clara dourada" },
  { color: "#D99565", label: "Média" },
  { color: "#CB8056", label: "Morena clara" },
  { color: "#AB623E", label: "Morena" },
  { color: "#84492F", label: "Morena escura" },
  { color: "#643A2A", label: "Negra" },
  { color: "#492E25", label: "Negra retinta" }
];

export const hairColors: Swatch[] = [
  { color: "#27212A", label: "Preto" },
  { color: "#372521", label: "Castanho muito escuro" },
  { color: "#58392F", label: "Castanho escuro" },
  { color: "#53332D", label: "Castanho" },
  { color: "#864227", label: "Ruivo escuro" },
  { color: "#CB874D", label: "Ruivo claro" },
  { color: "#E8C074", label: "Loiro" },
  { color: "#F0E7CF", label: "Platinado" },
  { color: "#A2A4B4", label: "Grisalho" },
  { color: "#704FAB", label: "Roxo" },
  { color: "#4A7DDC", label: "Azul" },
  { color: "#E889B3", label: "Rosa" },
  { color: "#3FA37C", label: "Verde" }
];

/** Quantos tons de hairColors sao naturais (o sorteio prefere esses). */
const naturalHairColors = 9;

export const outfitColors: Swatch[] = [
  { color: "#354049", label: "Grafite" },
  { color: "#22272B", label: "Preto" },
  { color: "#F4F1E7", label: "Off-white" },
  { color: "#317361", label: "Verde" },
  { color: "#67DFB0", label: "Menta" },
  { color: "#55A4CB", label: "Azul-claro" },
  { color: "#2C4170", label: "Marinho" },
  { color: "#636BCE", label: "Índigo" },
  { color: "#C5A7E8", label: "Lilás" },
  { color: "#C34154", label: "Vermelho" },
  { color: "#8A2A40", label: "Vinho" },
  { color: "#E49445", label: "Laranja" },
  { color: "#6A7843", label: "Oliva" }
];

// Ids de cor da versao anterior do editor (gravados em avatares antigos) -> mesma cor em hexadecimal.
const legacySkin: Record<string, string> = {
  s1: "#FDE3CF",
  s2: "#F6CFAE",
  s3: "#EAB68F",
  s4: "#D69A6C",
  s5: "#BB7C50",
  s6: "#98613B",
  s7: "#75482A",
  s8: "#52311D"
};
const legacyHair: Record<string, string> = {
  black: "#2A2422",
  darkbrown: "#4A3326",
  brown: "#7A5238",
  auburn: "#B0582F",
  blonde: "#E0BD74",
  platinum: "#F0E7CF",
  gray: "#A8A8A6",
  blue: "#4A7DDC",
  pink: "#E889B3",
  green: "#6CBA95",
  purple: "#8566CC"
};
const legacyOutfit: Record<string, string> = {
  black: "#2A2E2D",
  graphite: "#565E5C",
  white: "#F4F6F5",
  mint: "#7CC6A0",
  navy: "#2C4170",
  royal: "#4677DD",
  wine: "#8A2A40",
  coral: "#F27B72",
  lilac: "#BBA4EA",
  olive: "#6A7843",
  sand: "#DDCCAB",
  teal: "#26797D"
};

const hexPattern = /^#[0-9a-f]{6}$/i;

/** Cor valida em #RRGGBB (maiusculas), aceitando tambem os ids antigos. */
export function readColor(value: unknown, legacy: Record<string, string> = {}): string | null {
  if (typeof value !== "string") return null;
  if (hexPattern.test(value)) return value.toUpperCase();
  return legacy[value] ?? null;
}

/* --------------------------------- Config ---------------------------------- */

export type CharacterConfig = {
  gender: string;
  head: string;
  /** Cores em #RRGGBB. */
  skin: string;
  hair: string;
  hairColor: string;
  /** null: acompanha a cor do cabelo. */
  browColor: string | null;
  eyes: string;
  brows: string;
  nose: string;
  mouth: string;
  beard: string;
  /** null: acompanha a cor do cabelo. */
  beardColor: string | null;
  outfit: string;
  outfitColor: string;
};

export type AvatarConfig = {
  mode: "initial" | "character";
  /** Uma ou duas letras. Vazio: usa a inicial do nome. */
  letter: string;
  background: BackgroundId;
  character: CharacterConfig;
};

export const avatarLetterMax = 2;

/* ------------------------------ Opcoes por parte --------------------------- */

export type FacePart = "head" | "eyes" | "brows" | "nose" | "mouth" | "beard";

export function genderBase(gender: string): GenderBase {
  return avatarManifest.bases[gender] ?? avatarManifest.bases[avatarManifest.genders[0]];
}

export function hasBeard(gender: string) {
  return Boolean(avatarManifest.bases[gender]?.beard);
}

export function hairOptions(gender: string): HairItem[] {
  return avatarManifest.bases[gender]?.hair ?? [];
}

export function outfitOptions(gender: string): AssetItem[] {
  return avatarManifest.bases[gender]?.outfits ?? [];
}

export function faceOptions(part: FacePart, gender: string): AssetItem[] {
  switch (part) {
    case "head":
      return avatarManifest.bases[gender]?.heads ?? [];
    case "beard":
      return hasBeard(gender) ? avatarManifest.beards : [];
    default:
      return avatarManifest[part];
  }
}

/* ------------------------------- Normalizacao ------------------------------ */

function pick(options: ReadonlyArray<{ id: string }>, value: unknown, fallback: string) {
  return typeof value === "string" && options.some((option) => option.id === value) ? value : fallback;
}

type RawCharacter = Partial<Record<keyof CharacterConfig, unknown>>;

/**
 * Ajusta qualquer configuracao ao catalogo atual: ids desconhecidos ou de pecas que nao existem mais voltam ao
 * padrao do kit para o genero, sem quebrar a tela. Aceita os avatares gravados pela versao anterior.
 */
export function normalizeCharacter(raw: RawCharacter): CharacterConfig {
  const gender = pick(avatarManifest.genders.map((id) => ({ id })), raw.gender, avatarManifest.genders[0] ?? "m");
  const base = genderBase(gender);
  const start = base?.defaults;
  if (!base || !start) {
    // Sem catalogo (kit ausente): mantem um objeto valido para o modo letra.
    return {
      gender,
      head: "",
      skin: "#ECA36A",
      hair: NONE,
      hairColor: "#58392F",
      browColor: null,
      eyes: "",
      brows: "",
      nose: "",
      mouth: "",
      beard: NONE,
      beardColor: null,
      outfit: "",
      outfitColor: "#317361"
    };
  }

  const beard = !base.beard || raw.beard === NONE ? NONE : pick(avatarManifest.beards, raw.beard, start.beard);

  return {
    gender,
    head: pick(base.heads, raw.head, start.head),
    skin: readColor(raw.skin, legacySkin) ?? start.skin,
    hair: raw.hair === NONE ? NONE : pick(base.hair, raw.hair, start.hair),
    hairColor: readColor(raw.hairColor, legacyHair) ?? start.hairColor,
    browColor: readColor(raw.browColor),
    eyes: pick(avatarManifest.eyes, raw.eyes, start.eyes),
    brows: pick(avatarManifest.brows, raw.brows, start.brows),
    nose: pick(avatarManifest.nose, raw.nose, start.nose),
    mouth: pick(avatarManifest.mouth, raw.mouth, start.mouth),
    beard,
    beardColor: readColor(raw.beardColor),
    outfit: pick(base.outfits, raw.outfit, start.outfit),
    outfitColor: readColor(raw.outfitColor, legacyOutfit) ?? start.outfitColor
  };
}

/** Escolha inicial do kit para o genero. */
export function defaultCharacter(gender: string = avatarManifest.genders[0] ?? "m"): CharacterConfig {
  return normalizeCharacter({ gender });
}

export function defaultAvatar(): AvatarConfig {
  return { mode: "initial", letter: "", background: "mint", character: defaultCharacter() };
}

/**
 * Troca o genero partindo da escolha inicial do novo genero e mantendo o que tambem existe na nova lista
 * (pele, cores, partes do rosto e os cortes e roupas que os dois generos compartilham).
 */
export function switchGender(current: CharacterConfig, gender: string): CharacterConfig {
  if (current.gender === gender) return current;
  const start = defaultCharacter(gender);
  const keep = <K extends keyof CharacterConfig>(key: K, valid: boolean) => (valid ? current[key] : start[key]);
  const base = genderBase(gender);
  return normalizeCharacter({
    ...start,
    skin: current.skin,
    hairColor: current.hairColor,
    browColor: current.browColor,
    outfitColor: current.outfitColor,
    hair: keep("hair", current.hair === NONE || base.hair.some((item) => item.id === current.hair)),
    head: keep("head", base.heads.some((item) => item.id === current.head)),
    outfit: keep("outfit", base.outfits.some((item) => item.id === current.outfit)),
    beard: base.beard ? (current.beard !== NONE ? current.beard : start.beard) : NONE,
    beardColor: current.beardColor
  });
}

function random<T>(list: readonly T[]): T | undefined {
  return list[Math.floor(Math.random() * list.length)];
}

export function randomCharacter(gender: string): CharacterConfig {
  const base = genderBase(gender);
  const id = (list: ReadonlyArray<{ id: string }>) => random(list)?.id;
  const hairColor = random(hairColors.slice(0, Math.random() < 0.85 ? naturalHairColors : hairColors.length))?.color;
  return normalizeCharacter({
    gender,
    head: id(base.heads),
    skin: random(skinTones)?.color,
    hair: Math.random() < 0.06 ? NONE : id(base.hair),
    hairColor,
    browColor: null,
    eyes: id(avatarManifest.eyes),
    brows: id(avatarManifest.brows),
    nose: id(avatarManifest.nose),
    mouth: id(avatarManifest.mouth),
    beard: base.beard && Math.random() < 0.65 ? id(avatarManifest.beards) : NONE,
    beardColor: null,
    outfit: id(base.outfits),
    outfitColor: random(outfitColors)?.color
  });
}

/** Le um avatar vindo do banco ou da API e o ajusta ao catalogo atual. */
export function readAvatar(value: unknown): AvatarConfig | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const rawCharacter = (raw.character && typeof raw.character === "object" ? raw.character : {}) as RawCharacter;
  const background = backgrounds.some((item) => item.id === raw.background) ? (raw.background as BackgroundId) : "mint";

  return {
    mode: raw.mode === "character" && avatarAvailable ? "character" : "initial",
    letter: typeof raw.letter === "string" ? cleanLetter(raw.letter) : "",
    background,
    character: normalizeCharacter(rawCharacter)
  };
}

export function cleanLetter(value: string) {
  return Array.from(value.replace(/[^\p{L}\p{N}]/gu, ""))
    .slice(0, avatarLetterMax)
    .join("")
    .toUpperCase();
}

export function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const first = Array.from(parts[0])[0] ?? "";
  const last = parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] ?? "") : "";
  return (first + last).toUpperCase();
}
