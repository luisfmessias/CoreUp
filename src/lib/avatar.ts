// Modelo do avatar: compartilhado entre cliente (editor e desenho) e servidor (validacao).
// As opcoes de partes vem do catalogo gerado por `npm run avatar:assets` (src/lib/avatar-manifest.json);
// as paletas de cor ficam aqui. Os ids sao gravados no banco: renomear um arquivo troca o id.

import manifestJson from "@/lib/avatar-manifest.json";

export type AssetItem = { id: string; label: string; src: string; gender?: string; body?: string };
export type BodyType = { id: string; label: string; poses: AssetItem[] };
export type PartKey = "hairFront" | "hairBack" | "eyes" | "brows" | "nose" | "mouth" | "beard";

export type AvatarManifest = {
  canvas: number;
  genders: string[];
  /** genero -> tipos de corpo, cada um com suas poses */
  body: Record<string, BodyType[]>;
  /** genero -> formatos de rosto */
  head: Record<string, AssetItem[]>;
  /** genero -> corpo -> pose -> roupas */
  outfits: Record<string, Record<string, Record<string, AssetItem[]>>>;
  parts: Record<PartKey, AssetItem[]>;
  accessories: Array<{ slot: string; label: string; items: AssetItem[] }>;
};

export const avatarManifest = manifestJson as unknown as AvatarManifest;
export const avatarAvailable = avatarManifest.genders.length > 0;

export type Option = { id: string; label: string };
type Swatch<Id extends string> = { id: Id; label: string; color: string };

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

export const genderLabels: Record<string, string> = { m: "Masculino", f: "Feminino" };

export const skinTones = [
  { id: "s1", label: "Muito clara", color: "#fde3cf" },
  { id: "s2", label: "Clara", color: "#f6cfae" },
  { id: "s3", label: "Clara média", color: "#eab68f" },
  { id: "s4", label: "Média", color: "#d69a6c" },
  { id: "s5", label: "Morena", color: "#bb7c50" },
  { id: "s6", label: "Morena escura", color: "#98613b" },
  { id: "s7", label: "Negra", color: "#75482a" },
  { id: "s8", label: "Negra retinta", color: "#52311d" }
] as const satisfies ReadonlyArray<Swatch<string>>;

export const hairColors = [
  { id: "black", label: "Preto", color: "#2a2422" },
  { id: "darkbrown", label: "Castanho escuro", color: "#4a3326" },
  { id: "brown", label: "Castanho", color: "#7a5238" },
  { id: "auburn", label: "Ruivo", color: "#b0582f" },
  { id: "blonde", label: "Loiro", color: "#e0bd74" },
  { id: "platinum", label: "Platinado", color: "#f0e7cf" },
  { id: "gray", label: "Grisalho", color: "#a8a8a6" },
  { id: "blue", label: "Azul", color: "#4a7ddc" },
  { id: "pink", label: "Rosa", color: "#e889b3" },
  { id: "green", label: "Verde", color: "#6cba95" },
  { id: "purple", label: "Roxo", color: "#8566cc" }
] as const satisfies ReadonlyArray<Swatch<string>>;

export const outfitColors = [
  { id: "black", label: "Preto", color: "#2a2e2d" },
  { id: "graphite", label: "Grafite", color: "#565e5c" },
  { id: "white", label: "Branco", color: "#f4f6f5" },
  { id: "mint", label: "Menta", color: "#7cc6a0" },
  { id: "navy", label: "Marinho", color: "#2c4170" },
  { id: "royal", label: "Azul", color: "#4677dd" },
  { id: "wine", label: "Vinho", color: "#8a2a40" },
  { id: "coral", label: "Coral", color: "#f27b72" },
  { id: "lilac", label: "Lilás", color: "#bba4ea" },
  { id: "olive", label: "Oliva", color: "#6a7843" },
  { id: "sand", label: "Areia", color: "#ddccab" },
  { id: "teal", label: "Petróleo", color: "#26797d" }
] as const satisfies ReadonlyArray<Swatch<string>>;

export type SkinId = (typeof skinTones)[number]["id"];
export type HairColorId = (typeof hairColors)[number]["id"];
export type OutfitColorId = (typeof outfitColors)[number]["id"];

/* --------------------------------- Config ---------------------------------- */

export type CharacterConfig = {
  gender: string;
  body: string;
  pose: string;
  head: string;
  skin: SkinId;
  hair: string;
  hairColor: HairColorId;
  eyes: string;
  brows: string;
  nose: string;
  mouth: string;
  beard: string;
  outfit: string;
  outfitColor: OutfitColorId;
  /** grupo de acessorio -> id (ou "none") */
  accessories: Record<string, string>;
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

/**
 * Pecas podem valer para todos, so para um genero ou so para um genero + tipo de corpo.
 * Para cada id fica a versao mais especifica que serve ao boneco.
 */
function scoped(items: AssetItem[], gender: string, body: string): AssetItem[] {
  const best = new Map<string, AssetItem>();
  const rank = (item: AssetItem) => (item.body ? 2 : item.gender ? 1 : 0);
  for (const item of items) {
    if ((item.gender && item.gender !== gender) || (item.body && item.body !== body)) continue;
    const current = best.get(item.id);
    if (!current || rank(item) > rank(current)) best.set(item.id, item);
  }
  return [...best.values()];
}

export function bodyOptions(gender: string): BodyType[] {
  return avatarManifest.body[gender] ?? [];
}

export function poseOptions(gender: string, body: string): AssetItem[] {
  return bodyOptions(gender).find((item) => item.id === body)?.poses ?? [];
}

export function headOptions(gender: string): AssetItem[] {
  return avatarManifest.head[gender] ?? [];
}

export function outfitOptions(gender: string, body: string, pose: string): AssetItem[] {
  return avatarManifest.outfits[gender]?.[body]?.[pose] ?? [];
}

export function partOptions(part: PartKey, gender: string, body: string): AssetItem[] {
  return scoped(avatarManifest.parts[part] ?? [], gender, body);
}

/** Um corte pode ter so a frente, so a parte de tras, ou as duas. */
export function hairOptions(gender: string, body: string): Option[] {
  const seen = new Map<string, Option>();
  for (const item of [...partOptions("hairFront", gender, body), ...partOptions("hairBack", gender, body)]) {
    if (!seen.has(item.id)) seen.set(item.id, { id: item.id, label: item.label });
  }
  return [...seen.values()];
}

export function accessoryGroups(gender: string, body: string) {
  return avatarManifest.accessories
    .map((group) => ({ ...group, items: scoped(group.items, gender, body) }))
    .filter((group) => group.items.length);
}

export function findPart(part: PartKey, id: string, gender: string, body: string) {
  return partOptions(part, gender, body).find((item) => item.id === id) ?? null;
}

/* ------------------------------- Normalizacao ------------------------------ */

function pick(options: ReadonlyArray<{ id: string }>, value: unknown, fallback: string = options[0]?.id ?? NONE) {
  return typeof value === "string" && options.some((option) => option.id === value) ? value : fallback;
}

/** Primeiro id da lista de preferidos que existir nas opcoes (ou a primeira opcao). */
function preferred(options: ReadonlyArray<{ id: string }>, ...ids: string[]) {
  return ids.find((id) => options.some((option) => option.id === id)) ?? options[0]?.id ?? NONE;
}

/** Ajusta qualquer configuracao ao catalogo atual: ids desconhecidos voltam ao padrao, sem quebrar a tela. */
export function normalizeCharacter(raw: Partial<Record<keyof CharacterConfig, unknown>>): CharacterConfig {
  const gender = pick(avatarManifest.genders.map((id) => ({ id })), raw.gender);
  const body = pick(bodyOptions(gender), raw.body);
  const pose = pick(poseOptions(gender, body), raw.pose);
  const rawAccessories = (raw.accessories && typeof raw.accessories === "object" ? raw.accessories : {}) as Record<string, unknown>;

  return {
    gender,
    body,
    pose,
    head: pick(headOptions(gender), raw.head),
    skin: pick(skinTones, raw.skin, "s3") as SkinId,
    hair: raw.hair === NONE ? NONE : pick(hairOptions(gender, body), raw.hair, preferred(hairOptions(gender, body), "padrao", "curto")),
    hairColor: pick(hairColors, raw.hairColor, "darkbrown") as HairColorId,
    eyes: pick(partOptions("eyes", gender, body), raw.eyes),
    brows: pick(partOptions("brows", gender, body), raw.brows),
    nose: pick(partOptions("nose", gender, body), raw.nose),
    mouth: pick(partOptions("mouth", gender, body), raw.mouth),
    beard: pick(partOptions("beard", gender, body), raw.beard, NONE),
    outfit: pick(outfitOptions(gender, body, pose), raw.outfit),
    outfitColor: pick(outfitColors, raw.outfitColor, "black") as OutfitColorId,
    accessories: Object.fromEntries(
      accessoryGroups(gender, body).map((group) => [group.slot, pick(group.items, rawAccessories[group.slot], NONE)])
    )
  };
}

export function defaultAvatar(): AvatarConfig {
  return { mode: "initial", letter: "", background: "mint", character: normalizeCharacter({}) };
}

/** Troca o genero mantendo o que existe no outro e substituindo o resto. */
export function switchGender(current: CharacterConfig, gender: string): CharacterConfig {
  return current.gender === gender ? current : normalizeCharacter({ ...current, gender });
}

function random<T>(list: readonly T[]): T | undefined {
  return list[Math.floor(Math.random() * list.length)];
}

export function randomCharacter(gender: string): CharacterConfig {
  const body = random(bodyOptions(gender))?.id ?? "";
  const pose = random(poseOptions(gender, body))?.id ?? "";
  const part = (key: PartKey) => random(partOptions(key, gender, body))?.id;
  return normalizeCharacter({
    gender,
    body,
    pose,
    head: random(headOptions(gender))?.id,
    skin: random(skinTones)?.id,
    hair: random([...hairOptions(gender, body), { id: NONE }])?.id,
    hairColor: random(hairColors.slice(0, Math.random() < 0.8 ? 7 : hairColors.length))?.id,
    eyes: part("eyes"),
    brows: part("brows"),
    nose: part("nose"),
    mouth: part("mouth"),
    beard: Math.random() < 0.5 ? part("beard") : NONE,
    outfit: random(outfitOptions(gender, body, pose))?.id,
    outfitColor: random(outfitColors)?.id,
    accessories: Object.fromEntries(
      accessoryGroups(gender, body).map((group) => [group.slot, Math.random() < 0.3 ? random(group.items)?.id : NONE])
    )
  });
}

/** Le um avatar vindo do banco ou da API e o ajusta ao catalogo atual. */
export function readAvatar(value: unknown): AvatarConfig | null {
  if (!value || typeof value !== "object") return null;
  const raw = value as Record<string, unknown>;
  const rawCharacter = (raw.character && typeof raw.character === "object" ? raw.character : {}) as Record<string, unknown>;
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
