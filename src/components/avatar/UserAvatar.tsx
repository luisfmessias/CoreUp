import { backgroundById, initialsOf, type AvatarConfig } from "@/lib/avatar";
import { AvatarArt } from "@/components/avatar/AvatarArt";

const sizes = {
  sm: { box: "size-10", text: "text-base", twoLetters: "text-[13px]" },
  md: { box: "size-14", text: "text-xl", twoLetters: "text-base" },
  lg: { box: "size-24", text: "text-4xl", twoLetters: "text-[28px]" },
  xl: { box: "size-36", text: "text-6xl", twoLetters: "text-5xl" }
} as const;

export type AvatarSize = keyof typeof sizes;

export function avatarLetterFor(name: string, avatar: AvatarConfig | null) {
  return avatar?.letter || initialsOf(name).charAt(0) || "?";
}

/** Bolinha do usuario: letra sobre um fundo, ou o avatar do peito para cima (mesmo recorte em todas as telas). */
export function UserAvatar({ name, avatar, size, className = "" }: { name: string; avatar: AvatarConfig | null; size: AvatarSize; className?: string }) {
  const background = backgroundById(avatar?.background ?? "mint");
  const scale = sizes[size];

  if (avatar?.mode === "character") {
    return (
      <span aria-hidden="true" className={`block shrink-0 overflow-hidden rounded-full ${scale.box} ${className}`}>
        <AvatarArt background={avatar.background} character={avatar.character} className="size-full" framing="portrait" />
      </span>
    );
  }

  const letter = avatarLetterFor(name, avatar);

  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-semibold uppercase leading-none ${scale.box} ${
        Array.from(letter).length > 1 ? scale.twoLetters : scale.text
      } ${className}`}
      style={{ background: `linear-gradient(135deg, ${background.from}, ${background.to})`, color: background.ink }}
    >
      {letter}
    </span>
  );
}
