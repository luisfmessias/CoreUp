import { useId, type CSSProperties } from "react";
import {
  accessoryGroups,
  avatarManifest,
  backgroundById,
  findPart,
  hairColors,
  headOptions,
  NONE,
  outfitColors,
  outfitOptions,
  poseOptions,
  skinTones,
  type AssetItem,
  type BackgroundId,
  type CharacterConfig
} from "@/lib/avatar";

/*
 * Avatar montado com as camadas SVG do catalogo (todas no mesmo quadro de 1024 x 1024, alinhadas entre si).
 * Cada camada entra com <use href="arquivo.svg#l">; as partes pintaveis usam var(--skin-*), var(--hair-*) e
 * var(--clothing-*), que sao definidas aqui a partir da cor escolhida (base, sombra e sombra profunda).
 */

export type AvatarFraming = "full" | "bust" | "face" | "head";

const viewBoxes: Record<AvatarFraming, string> = {
  full: "0 0 1024 964",
  bust: "212 0 600 600",
  face: "352 100 320 320",
  head: "282 -10 460 460"
};

// Acessorios destes grupos ficam logo acima da roupa (por baixo da barba e do cabelo).
const neckSlots = new Set(["colar", "colares", "corrente", "correntes", "pescoco"]);

/** Base, sombra e sombra profunda na mesma proporcao do cinza da arte (#C8C8C8, #9A9A9A, #7A7A7A). */
function shades(color: string) {
  const value = Number.parseInt(color.replace("#", ""), 16);
  const channels = [(value >> 16) & 255, (value >> 8) & 255, value & 255];
  const darken = (factor: number) => `#${channels.map((channel) => Math.round(channel * factor).toString(16).padStart(2, "0")).join("")}`;
  return { base: color, shadow: darken(0x9a / 0xc8), deep: darken(0x7a / 0xc8) };
}

function paletteVars(character: CharacterConfig): CSSProperties {
  const skin = shades(skinTones.find((tone) => tone.id === character.skin)?.color ?? skinTones[2].color);
  const hair = shades(hairColors.find((color) => color.id === character.hairColor)?.color ?? hairColors[0].color);
  const cloth = shades(outfitColors.find((color) => color.id === character.outfitColor)?.color ?? outfitColors[0].color);
  return {
    "--skin-base": skin.base,
    "--skin-shadow": skin.shadow,
    "--skin-deep": skin.deep,
    "--hair-base": hair.base,
    "--hair-shadow": hair.shadow,
    "--hair-deep": hair.deep,
    "--clothing-base": cloth.base,
    "--clothing-shadow": cloth.shadow,
    "--clothing-deep": cloth.deep
  } as CSSProperties;
}

type Layer = { key: string; item: AssetItem };

function layersFor(character: CharacterConfig): Layer[] {
  const { gender, body } = character;
  const layers: Layer[] = [];
  const push = (key: string, item: AssetItem | null | undefined) => {
    if (item) layers.push({ key, item });
  };
  const accessories = accessoryGroups(gender, body)
    .map((group) => ({ slot: group.slot, item: group.items.find((item) => item.id === character.accessories[group.slot]) }))
    .filter((entry) => entry.item);
  const hasHair = character.hair !== NONE;

  if (hasHair) push("hair-back", findPart("hairBack", character.hair, gender, body));
  push("body", poseOptions(gender, body).find((pose) => pose.id === character.pose));
  push("head", headOptions(gender).find((head) => head.id === character.head));
  push("outfit", outfitOptions(gender, body, character.pose).find((outfit) => outfit.id === character.outfit));
  accessories.filter((entry) => neckSlots.has(entry.slot)).forEach((entry) => push(`acc-${entry.slot}`, entry.item));
  push("eyes", findPart("eyes", character.eyes, gender, body));
  push("brows", findPart("brows", character.brows, gender, body));
  push("nose", findPart("nose", character.nose, gender, body));
  push("mouth", findPart("mouth", character.mouth, gender, body));
  if (character.beard !== NONE) push("beard", findPart("beard", character.beard, gender, body));
  if (hasHair) push("hair-front", findPart("hairFront", character.hair, gender, body));
  accessories.filter((entry) => !neckSlots.has(entry.slot)).forEach((entry) => push(`acc-${entry.slot}`, entry.item));

  return layers;
}

export function AvatarArt({
  character,
  background,
  framing = "full",
  fit = "slice",
  className,
  label
}: {
  character: CharacterConfig;
  background?: BackgroundId | null;
  framing?: AvatarFraming;
  /** slice: preenche o quadro cortando as sobras; meet: mostra o quadro inteiro, ancorado embaixo (cintura). */
  fit?: "slice" | "meet";
  className?: string;
  label?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const size = avatarManifest.canvas;
  const bg = background ? backgroundById(background) : null;

  return (
    <svg
      aria-hidden={label ? undefined : true}
      aria-label={label}
      className={className}
      preserveAspectRatio={fit === "meet" ? "xMidYMax meet" : "xMidYMid slice"}
      role={label ? "img" : undefined}
      style={paletteVars(character)}
      viewBox={viewBoxes[framing]}
      xmlns="http://www.w3.org/2000/svg"
    >
      {bg && (
        <>
          <defs>
            <linearGradient id={`${uid}-bg`} x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor={bg.from} />
              <stop offset="1" stopColor={bg.to} />
            </linearGradient>
          </defs>
          <rect fill={`url(#${uid}-bg)`} height={size * 2.4} width={size * 3} x={-size} y={-size * 0.6} />
          <circle cx={size / 2} cy={size * 0.46} fill="#ffffff" opacity={0.13} r={size * 0.38} />
        </>
      )}

      {layersFor(character).map((layer) => (
        <use key={layer.key} href={`${layer.item.src}#l`} />
      ))}
    </svg>
  );
}
