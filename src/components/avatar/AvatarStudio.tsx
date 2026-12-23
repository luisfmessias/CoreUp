"use client";

import { ChevronLeft, ChevronRight, Dices, Loader2, Smile, Type, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  accessoryGroups,
  avatarAvailable,
  bodyOptions,
  avatarLetterMax,
  avatarManifest,
  backgrounds,
  cleanLetter,
  defaultAvatar,
  genderLabels,
  hairColors,
  hairOptions,
  headOptions,
  initialsOf,
  NONE,
  normalizeCharacter,
  outfitColors,
  outfitOptions,
  partOptions,
  poseOptions,
  randomCharacter,
  skinTones,
  switchGender,
  type AvatarConfig,
  type CharacterConfig,
  type Option
} from "@/lib/avatar";
import { AvatarArt, type AvatarFraming } from "@/components/avatar/AvatarArt";
import { UserAvatar } from "@/components/avatar/UserAvatar";
import {
  ColorSwatch,
  OptionGrid,
  OptionTile,
  PillTabs,
  SegmentedControl,
  StudioSection,
  SwatchRow
} from "@/components/avatar/StudioControls";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

type StepId = "gender" | "body" | "skin" | "hair" | "face" | "details" | "outfit" | "pose" | "background";

const allSteps: Array<{ id: StepId; label: string }> = [
  { id: "gender", label: "Gênero" },
  { id: "body", label: "Corpo" },
  { id: "skin", label: "Pele" },
  { id: "hair", label: "Cabelo" },
  { id: "face", label: "Rosto" },
  { id: "details", label: "Detalhes" },
  { id: "outfit", label: "Roupa" },
  { id: "pose", label: "Pose" },
  { id: "background", label: "Fundo" }
];

/** Etapas sem escolha no catalogo atual (um so genero, uma so pose, sem acessorios) ficam de fora. */
function stepsFor({ gender, body }: CharacterConfig) {
  return allSteps.filter((item) => {
    if (item.id === "gender") return avatarManifest.genders.length > 1;
    if (item.id === "body") return bodyOptions(gender).length > 1;
    if (item.id === "details") return accessoryGroups(gender, body).length > 0;
    if (item.id === "pose") return poseOptions(gender, body).length > 1;
    return true;
  });
}

type PartChoice = "eyes" | "brows" | "nose" | "mouth" | "beard";
type FacePart = "head" | PartChoice;

const facePartLabels: Record<FacePart, string> = {
  head: "Formato",
  eyes: "Olhos",
  brows: "Sobrancelhas",
  nose: "Nariz",
  mouth: "Boca",
  beard: "Barba"
};

function faceOptions(part: FacePart, { gender, body }: CharacterConfig): Option[] {
  if (part === "head") return headOptions(gender);
  const options = partOptions(part, gender, body);
  return part === "beard" && options.length ? [{ id: NONE, label: "Sem barba" }, ...options] : options;
}

/** So aparecem as partes com escolha de verdade (o formato do rosto, so com mais de um). */
function facePartsFor(character: CharacterConfig): Array<{ id: FacePart; label: string }> {
  return (Object.keys(facePartLabels) as FacePart[])
    .filter((part) => faceOptions(part, character).length > (part === "head" ? 1 : 0))
    .map((id) => ({ id, label: facePartLabels[id] }));
}

type Mode = AvatarConfig["mode"];

export function AvatarStudio({
  name,
  initial,
  onClose,
  onSave
}: {
  name: string;
  initial: AvatarConfig | null;
  onClose: () => void;
  onSave: (avatar: AvatarConfig) => Promise<string | null>;
}) {
  const start = useMemo(() => initial ?? defaultAvatar(), [initial]);
  const [draft, setDraft] = useState<AvatarConfig>(start);
  const [currentStep, setStep] = useState<StepId>(() => stepsFor(start.character)[0].id);
  const [visited, setVisited] = useState<Set<StepId>>(
    () => new Set(initial?.mode === "character" ? allSteps.map((item) => item.id) : [])
  );
  const [facePart, setFacePart] = useState<FacePart>("eyes");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(start);
  const latest = useRef({ dirty, saving, confirmingDiscard, onClose });
  const character = draft.character;
  const steps = stepsFor(character);
  const step = steps.some((item) => item.id === currentStep) ? currentStep : steps[0].id;
  const stepIndex = steps.findIndex((item) => item.id === step);
  const lastStep = stepIndex === steps.length - 1;

  useEffect(() => {
    latest.current = { dirty, saving, confirmingDiscard, onClose };
  });

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      const state = latest.current;
      if (event.key !== "Escape" || state.saving || state.confirmingDiscard) return;
      if (state.dirty) setConfirmingDiscard(true);
      else state.onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [step, draft.mode]);

  function requestClose() {
    if (saving) return;
    if (dirty) setConfirmingDiscard(true);
    else onClose();
  }

  function update(patch: Partial<AvatarConfig>) {
    setError("");
    setDraft((current) => ({ ...current, ...patch }));
  }

  function setCharacter(patch: Partial<CharacterConfig>) {
    setError("");
    setDraft((current) => ({
      ...current,
      character: normalizeCharacter({ ...current.character, ...patch })
    }));
  }

  function goTo(next: StepId) {
    setVisited((current) => new Set(current).add(step));
    setStep(next);
  }

  async function save() {
    setSaving(true);
    setError("");
    const message = await onSave(draft);
    setSaving(false);

    if (message) {
      setError(message);
      return;
    }

    onClose();
  }

  return createPortal(
    <div aria-label="Editar foto do perfil" aria-modal="true" className="fixed inset-0 z-50 bg-ink" role="dialog">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-[radial-gradient(28rem_14rem_at_50%_-4rem,rgba(124,198,160,0.14),transparent_70%)]" />
      <div className="relative mx-auto flex h-dvh w-full max-w-[430px] flex-col">
        <header className="flex items-center justify-between gap-3 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))]">
          <button
            ref={closeRef}
            aria-label="Fechar"
            className="grid size-10 place-items-center rounded-full bg-white/[0.05] text-white/75 transition hover:bg-white/10 hover:text-white active:scale-95"
            disabled={saving}
            onClick={requestClose}
            type="button"
          >
            <X size={19} />
          </button>
          <h2 className="text-base font-semibold">Editar foto</h2>
          <button
            className="btn-primary flex h-10 min-w-[84px] items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold"
            disabled={saving}
            onClick={() => void save()}
            type="button"
          >
            {saving && <Loader2 className="animate-spin" size={15} />}
            Salvar
          </button>
        </header>

        <div className="px-4">
          <Preview draft={draft} name={name} onRandomize={() => setCharacter(randomCharacter(character.gender))} />
          {error && (
            <p className="mt-2 text-center text-sm text-red-300" role="alert">
              {error}
            </p>
          )}
          {avatarAvailable && (
            <div className="mt-3">
              <SegmentedControl<Mode>
                label="Tipo de foto"
                onChange={(mode) => update({ mode })}
                options={[
                  { id: "initial", label: "Letra", icon: Type },
                  { id: "character", label: "Avatar", icon: Smile }
                ]}
                value={draft.mode}
              />
            </div>
          )}
          {draft.mode === "character" && (
            <div className="mt-3">
              <PillTabs
                label="Etapas do avatar"
                numbered
                onChange={goTo}
                options={steps.map((item) => ({
                  ...item,
                  done: visited.has(item.id)
                }))}
                value={step}
              />
            </div>
          )}
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-4">
          <div key={draft.mode === "character" ? step : "letter"} className="animate-fade-up space-y-6">
            {draft.mode === "initial" ? (
              <LetterEditor draft={draft} name={name} onChange={update} />
            ) : (
              <CharacterStep
                background={draft.background}
                character={character}
                facePart={facePart}
                onBackground={(background) => update({ background })}
                onChange={setCharacter}
                onFacePart={setFacePart}
                step={step}
              />
            )}
          </div>
        </div>

        {draft.mode === "character" && (
          <footer className="grid grid-cols-[auto_1fr] gap-2 border-t border-white/[0.06] bg-ink/90 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
            <button
              aria-label="Etapa anterior"
              className="grid size-12 place-items-center rounded-xl border border-white/10 text-white/80 transition hover:bg-white/[0.05] disabled:opacity-35"
              disabled={stepIndex === 0}
              onClick={() => goTo(steps[stepIndex - 1].id)}
              type="button"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              className="btn-primary flex h-12 items-center justify-center gap-2 rounded-xl text-sm font-semibold"
              disabled={saving}
              onClick={() => (lastStep ? void save() : goTo(steps[stepIndex + 1].id))}
              type="button"
            >
              {lastStep ? (
                <>
                  {saving && <Loader2 className="animate-spin" size={16} />}
                  Salvar avatar
                </>
              ) : (
                <>
                  Próximo: {steps[stepIndex + 1].label}
                  <ChevronRight size={17} />
                </>
              )}
            </button>
          </footer>
        )}
      </div>

      {confirmingDiscard && (
        <ConfirmDialog
          confirmLabel="Descartar"
          description="As mudanças na sua foto ainda não foram salvas."
          onCancel={() => setConfirmingDiscard(false)}
          onConfirm={onClose}
          title="Sair sem salvar?"
        />
      )}
    </div>,
    document.body
  );
}

/* --------------------------------- Preview --------------------------------- */

function Preview({ draft, name, onRandomize }: { draft: AvatarConfig; name: string; onRandomize: () => void }) {
  if (draft.mode === "initial") {
    return (
      <div className="glass relative grid h-[min(28dvh,224px)] place-items-center overflow-hidden rounded-[28px]">
        <UserAvatar avatar={draft} className="shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)]" name={name} size="xl" />
      </div>
    );
  }

  return (
    <div className="relative h-[min(28dvh,224px)] overflow-hidden rounded-[28px] border border-white/[0.08]">
      <AvatarArt
        background={draft.background}
        character={draft.character}
        className="size-full"
        fit="meet"
        framing="full"
        label="Prévia do avatar"
      />
      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/35 py-1 pl-1 pr-3 backdrop-blur-md">
        <UserAvatar avatar={draft} className="ring-2 ring-white/25" name={name} size="sm" />
        <span className="text-[11px] font-medium leading-tight text-white/85">
          Como fica
          <br />
          no perfil
        </span>
      </div>
      <button
        aria-label="Gerar avatar aleatório"
        className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-black/35 text-white backdrop-blur-md transition hover:bg-black/50 active:rotate-12 active:scale-95"
        onClick={onRandomize}
        title="Aleatório"
        type="button"
      >
        <Dices size={19} />
      </button>
    </div>
  );
}

/* ---------------------------------- Letra ---------------------------------- */

function LetterEditor({
  draft,
  name,
  onChange
}: {
  draft: AvatarConfig;
  name: string;
  onChange: (patch: Partial<AvatarConfig>) => void;
}) {
  const initials = initialsOf(name);
  const suggestions = Array.from(new Set([initials.charAt(0), initials])).filter(Boolean);
  const current = draft.letter || initials.charAt(0);

  return (
    <>
      <StudioSection hint={`Até ${avatarLetterMax} caracteres`} title="Letra">
        <label className="glass-field flex h-16 items-center rounded-2xl px-4">
          <span className="sr-only">Letra da foto</span>
          <input
            autoCapitalize="characters"
            autoComplete="off"
            className="w-full bg-transparent text-center text-3xl font-semibold uppercase tracking-[0.3em] text-white outline-none placeholder:text-white/25"
            maxLength={avatarLetterMax * 2}
            onChange={(event) => onChange({ letter: cleanLetter(event.target.value) })}
            placeholder={initials.charAt(0)}
            spellCheck={false}
            value={draft.letter}
          />
        </label>
        <div aria-label="Sugestões" className="flex flex-wrap gap-2" role="radiogroup">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              aria-checked={current === suggestion}
              className={`h-9 rounded-full border px-4 text-[13px] font-semibold tracking-wider transition ${
                current === suggestion ? "chip-active" : "border-white/[0.08] bg-white/[0.03] text-white/60 hover:text-white"
              }`}
              onClick={() =>
                onChange({
                  letter: suggestion === initials.charAt(0) ? "" : suggestion
                })
              }
              role="radio"
              type="button"
            >
              {suggestion.length > 1 ? `Iniciais · ${suggestion}` : `Inicial · ${suggestion}`}
            </button>
          ))}
        </div>
      </StudioSection>
      <BackgroundPicker value={draft.background} onChange={(background) => onChange({ background })} />
    </>
  );
}

function BackgroundPicker({
  value,
  onChange
}: {
  value: AvatarConfig["background"];
  onChange: (value: AvatarConfig["background"]) => void;
}) {
  return (
    <StudioSection title="Cor de fundo">
      <SwatchRow label="Cor de fundo">
        {backgrounds.map((background) => (
          <ColorSwatch
            key={background.id}
            color={background.from}
            label={background.label}
            onSelect={() => onChange(background.id)}
            selected={value === background.id}
            size="lg"
            to={background.to}
          />
        ))}
      </SwatchRow>
    </StudioSection>
  );
}

/* --------------------------------- Avatar ---------------------------------- */

function Thumb({ character, framing }: { character: CharacterConfig; framing: AvatarFraming }) {
  return <AvatarArt character={character} className="size-full" fit={framing === "full" ? "meet" : "slice"} framing={framing} />;
}

function TileGrid<Id extends string>({
  label,
  options,
  value,
  preview,
  framing,
  columns = 3,
  onSelect
}: {
  label: string;
  options: ReadonlyArray<{ id: Id; label: string }>;
  value: Id;
  preview: (id: Id) => CharacterConfig;
  framing: AvatarFraming;
  columns?: 2 | 3 | 4;
  onSelect: (id: Id) => void;
}) {
  return (
    <OptionGrid columns={columns} label={label}>
      {options.map((option) => (
        <OptionTile
          key={option.id}
          aspect={framing === "full" ? "tall" : "square"}
          label={option.label}
          onSelect={() => onSelect(option.id)}
          selected={value === option.id}
        >
          <Thumb character={preview(option.id)} framing={framing} />
        </OptionTile>
      ))}
    </OptionGrid>
  );
}

function CharacterStep({
  step,
  character,
  background,
  facePart,
  onChange,
  onBackground,
  onFacePart
}: {
  step: StepId;
  character: CharacterConfig;
  background: AvatarConfig["background"];
  facePart: FacePart;
  onChange: (patch: Partial<CharacterConfig>) => void;
  onBackground: (value: AvatarConfig["background"]) => void;
  onFacePart: (part: FacePart) => void;
}) {
  const { gender, body, pose } = character;

  switch (step) {
    case "gender":
      return (
        <StudioSection hint="Ajusta corpo, cabelos e roupas" title="Gênero">
          <TileGrid
            columns={2}
            framing="full"
            label="Gênero"
            onSelect={(next) => onChange(switchGender(character, next))}
            options={avatarManifest.genders.map((id) => ({
              id,
              label: genderLabels[id] ?? id
            }))}
            preview={(next) => switchGender(character, next)}
            value={gender}
          />
        </StudioSection>
      );

    case "body":
      return (
        <StudioSection title="Tipo de corpo">
          <TileGrid
            framing="full"
            label="Tipo de corpo"
            onSelect={(next) => onChange({ body: next })}
            options={bodyOptions(gender)}
            preview={(next) => normalizeCharacter({ ...character, body: next })}
            value={body}
          />
        </StudioSection>
      );

    case "skin":
      return (
        <StudioSection title="Cor da pele">
          <SwatchRow label="Cor da pele">
            {skinTones.map((tone) => (
              <ColorSwatch
                key={tone.id}
                color={tone.color}
                label={tone.label}
                onSelect={() => onChange({ skin: tone.id })}
                selected={character.skin === tone.id}
                size="lg"
              />
            ))}
          </SwatchRow>
        </StudioSection>
      );

    case "hair":
      return (
        <>
          <StudioSection title="Cor do cabelo">
            <SwatchRow label="Cor do cabelo">
              {hairColors.map((color) => (
                <ColorSwatch
                  key={color.id}
                  color={color.color}
                  label={color.label}
                  onSelect={() => onChange({ hairColor: color.id })}
                  selected={character.hairColor === color.id}
                />
              ))}
            </SwatchRow>
          </StudioSection>
          <StudioSection title="Corte">
            <TileGrid
              framing="head"
              label="Corte de cabelo"
              onSelect={(hair) => onChange({ hair })}
              options={[...hairOptions(gender, body), { id: NONE, label: "Careca" }]}
              preview={(hair) => ({ ...character, hair })}
              value={character.hair}
            />
          </StudioSection>
        </>
      );

    case "face": {
      const parts = facePartsFor(character);
      const part = parts.some((item) => item.id === facePart) ? facePart : parts[0]?.id;
      if (!part) return null;
      const options = faceOptions(part, character);

      return (
        <>
          {parts.length > 1 && <PillTabs label="Parte do rosto" onChange={onFacePart} options={parts} value={part} />}
          <TileGrid
            framing="face"
            label={parts.find((item) => item.id === part)?.label ?? "Rosto"}
            onSelect={(id) => onChange({ [part]: id })}
            options={options}
            preview={(id) => ({ ...character, [part]: id })}
            value={character[part]}
          />
        </>
      );
    }

    case "details":
      return (
        <>
          <p className="text-sm leading-relaxed text-white/50">Tudo aqui é opcional. Escolha só o que combina com você.</p>
          {accessoryGroups(gender, body).map((group) => {
            const choose = (id: string) => ({
              ...character.accessories,
              [group.slot]: id
            });
            return (
              <StudioSection key={group.slot} title={group.label}>
                <TileGrid
                  framing="bust"
                  label={group.label}
                  onSelect={(id) => onChange({ accessories: choose(id) })}
                  options={[{ id: NONE, label: "Nenhum" }, ...group.items]}
                  preview={(id) => ({ ...character, accessories: choose(id) })}
                  value={character.accessories[group.slot] ?? NONE}
                />
              </StudioSection>
            );
          })}
        </>
      );

    case "outfit":
      return (
        <>
          <StudioSection title="Cor da roupa">
            <SwatchRow label="Cor da roupa">
              {outfitColors.map((color) => (
                <ColorSwatch
                  key={color.id}
                  color={color.color}
                  label={color.label}
                  onSelect={() => onChange({ outfitColor: color.id })}
                  selected={character.outfitColor === color.id}
                />
              ))}
            </SwatchRow>
          </StudioSection>
          <StudioSection title="Peça">
            <TileGrid
              framing="bust"
              label="Roupa"
              onSelect={(outfit) => onChange({ outfit })}
              options={outfitOptions(gender, body, pose)}
              preview={(outfit) => ({ ...character, outfit })}
              value={character.outfit}
            />
          </StudioSection>
        </>
      );

    case "pose":
      return (
        <StudioSection title="Pose">
          <TileGrid
            framing="full"
            label="Pose"
            onSelect={(next) => onChange({ pose: next })}
            options={poseOptions(gender, body)}
            preview={(next) => normalizeCharacter({ ...character, pose: next })}
            value={pose}
          />
        </StudioSection>
      );

    case "background":
      return <BackgroundPicker value={background} onChange={onBackground} />;

    default:
      return null;
  }
}
