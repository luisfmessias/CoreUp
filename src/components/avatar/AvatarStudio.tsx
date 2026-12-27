"use client";

import { ChevronLeft, ChevronRight, Dices, Loader2, RotateCcw, Smile, Type, X, ZoomIn, ZoomOut } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  avatarAvailable,
  avatarLetterMax,
  avatarManifest,
  backgrounds,
  cleanLetter,
  defaultAvatar,
  defaultCharacter,
  faceOptions,
  genderBase,
  hairColors,
  hairOptions,
  hasBeard,
  initialsOf,
  NONE,
  normalizeCharacter,
  outfitColors,
  outfitOptions,
  randomCharacter,
  skinTones,
  switchGender,
  type AvatarConfig,
  type CharacterConfig,
  type FacePart
} from "@/lib/avatar";
import { browColorOf, beardColorOf, type AvatarFraming } from "@/lib/avatar-render";
import { useModalFocus } from "@/lib/use-modal-focus";
import { AvatarArt } from "@/components/avatar/AvatarArt";
import { UserAvatar } from "@/components/avatar/UserAvatar";
import {
  ColorPicker,
  ColorSwatch,
  OptionGrid,
  OptionTile,
  PillTabs,
  SegmentedControl,
  StudioSection,
  SwatchRow
} from "@/components/avatar/StudioControls";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

type StepId = "skin" | "hair" | "face" | "outfit" | "review";

const steps: Array<{ id: StepId; label: string }> = [
  { id: "skin", label: "Pele" },
  { id: "hair", label: "Cabelo" },
  { id: "face", label: "Rosto" },
  { id: "outfit", label: "Roupa" },
  { id: "review", label: "Revisão" }
];

const facePartLabels: Record<FacePart, string> = {
  head: "Formato",
  eyes: "Olhos",
  brows: "Sobrancelhas",
  nose: "Nariz",
  mouth: "Boca",
  beard: "Barba"
};

/** Enquadramento das miniaturas de cada parte do rosto. */
const faceFraming: Record<FacePart, AvatarFraming> = {
  head: "head",
  eyes: "eyes",
  brows: "brows",
  nose: "nose",
  mouth: "mouth",
  beard: "beard"
};

/** Partes do rosto com escolha para o genero (barba so onde o kit tem). */
function facePartsFor(gender: string): Array<{ id: FacePart; label: string }> {
  return (Object.keys(facePartLabels) as FacePart[])
    .filter((part) => faceOptions(part, gender).length > 0)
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
  const [step, setStep] = useState<StepId>("skin");
  const [visited, setVisited] = useState<Set<StepId>>(
    () => new Set(initial?.mode === "character" ? steps.map((item) => item.id) : [])
  );
  const [facePart, setFacePart] = useState<FacePart>("head");
  const [zoomed, setZoomed] = useState(false);
  // Ultima escolha de cada genero, para ir e voltar sem perder o que foi montado.
  const [byGender, setByGender] = useState<Record<string, CharacterConfig>>({});
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocus(dialogRef);
  const scrollRef = useRef<HTMLDivElement>(null);
  const dirty = JSON.stringify(draft) !== JSON.stringify(start);
  const latest = useRef({ dirty, saving, confirmingDiscard, onClose });
  const character = draft.character;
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
  }, [step, facePart, draft.mode]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 1800);
    return () => window.clearTimeout(timer);
  }, [notice]);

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

  function changeGender(gender: string) {
    if (gender === character.gender) return;
    setByGender((current) => ({ ...current, [character.gender]: character }));
    setCharacter(byGender[gender] ?? switchGender(character, gender));
    if (facePart === "beard" && !hasBeard(gender)) setFacePart("head");
  }

  function reset() {
    setCharacter(defaultCharacter(character.gender));
    setZoomed(false);
    setNotice("Avatar restaurado");
  }

  function goTo(next: StepId) {
    setVisited((current) => new Set(current).add(step));
    setStep(next);
    // O rosto ampliado ajuda nas partes do rosto; nas outras etapas o corpo inteiro aparece.
    setZoomed(next === "face");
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
    <div ref={dialogRef} aria-label="Editar foto do perfil" aria-modal="true" className="fixed inset-0 z-50 bg-ink" role="dialog">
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
          <Preview
            draft={draft}
            name={name}
            notice={notice}
            onRandomize={() => setCharacter(randomCharacter(character.gender))}
            onReset={reset}
            onZoom={() => setZoomed((value) => !value)}
            zoomed={zoomed}
          />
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
                options={steps.map((item) => ({ ...item, done: visited.has(item.id) }))}
                value={step}
              />
            </div>
          )}
        </div>

        <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain px-4 pb-8 pt-4">
          <div key={draft.mode === "character" ? step : "letter"} className="animate-fade-up space-y-6">
            {draft.mode === "initial" ? (
              <LetterEditor draft={draft} name={name} onChange={update} />
            ) : (
              <CharacterStep
                draft={draft}
                facePart={facePart}
                name={name}
                onBackground={(background) => update({ background })}
                onChange={setCharacter}
                onFacePart={setFacePart}
                onGender={changeGender}
                onStep={goTo}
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

function StageButton({ label, onClick, children }: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button
      aria-label={label}
      className="grid size-10 place-items-center rounded-full bg-black/35 text-white backdrop-blur-md transition hover:bg-black/50 active:scale-95"
      onClick={onClick}
      title={label}
      type="button"
    >
      {children}
    </button>
  );
}

function Preview({
  draft,
  name,
  zoomed,
  notice,
  onZoom,
  onRandomize,
  onReset
}: {
  draft: AvatarConfig;
  name: string;
  zoomed: boolean;
  notice: string;
  onZoom: () => void;
  onRandomize: () => void;
  onReset: () => void;
}) {
  if (draft.mode === "initial") {
    return (
      <div className="glass relative grid h-[min(30dvh,250px)] place-items-center overflow-hidden rounded-[28px]">
        <UserAvatar avatar={draft} className="shadow-[0_18px_40px_-18px_rgba(0,0,0,0.8)]" name={name} size="xl" />
      </div>
    );
  }

  return (
    <div className="relative h-[min(34dvh,290px)] overflow-hidden rounded-[28px] border border-white/[0.08] bg-[radial-gradient(70%_60%_at_50%_42%,rgba(124,198,160,0.16),transparent_72%),linear-gradient(180deg,#141917,#0e1110)]">
      <AvatarArt
        character={draft.character}
        className="absolute inset-x-0 bottom-0 top-2 transition-[filter] duration-200"
        framing={zoomed ? "face" : "full"}
        label="Prévia do avatar"
      />
      <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-full bg-black/40 py-1 pl-1 pr-3 backdrop-blur-md">
        <UserAvatar avatar={draft} className="ring-2 ring-white/25" name={name} size="md" />
        <span className="text-[11px] font-medium leading-tight text-white/85">
          Foto de
          <br />
          perfil
        </span>
      </div>
      <div className="absolute right-3 top-3 flex flex-col gap-2">
        <StageButton label="Gerar avatar aleatório" onClick={onRandomize}>
          <Dices size={19} />
        </StageButton>
        <StageButton label={zoomed ? "Mostrar corpo" : "Ampliar rosto"} onClick={onZoom}>
          {zoomed ? <ZoomOut size={19} /> : <ZoomIn size={19} />}
        </StageButton>
        <StageButton label="Restaurar avatar inicial" onClick={onReset}>
          <RotateCcw size={18} />
        </StageButton>
      </div>
      <p
        aria-live="polite"
        className={`absolute left-1/2 top-3 -translate-x-1/2 rounded-full bg-black/55 px-3 py-1 text-xs font-medium text-white backdrop-blur-md transition-opacity ${
          notice ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        role="status"
      >
        {notice}
      </p>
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
            className="w-full bg-transparent text-center text-3xl font-semibold uppercase tracking-[0.3em] text-white outline-none placeholder:text-white/50"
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

function TileGrid({
  label,
  options,
  value,
  preview,
  framing,
  onSelect
}: {
  label: string;
  options: ReadonlyArray<{ id: string; label: string }>;
  value: string;
  preview: (id: string) => CharacterConfig;
  framing: AvatarFraming;
  onSelect: (id: string) => void;
}) {
  return (
    <OptionGrid columns={3} label={label}>
      {options.map((option) => (
        <OptionTile key={option.id} label={option.label} onSelect={() => onSelect(option.id)} selected={value === option.id}>
          <AvatarArt character={preview(option.id)} className="size-full" framing={framing} lazy />
        </OptionTile>
      ))}
    </OptionGrid>
  );
}

const count = (options: ReadonlyArray<{ id: string }>) => options.filter((option) => option.id !== NONE).length;

function CharacterStep({
  step,
  draft,
  name,
  facePart,
  onChange,
  onGender,
  onBackground,
  onFacePart,
  onStep
}: {
  step: StepId;
  draft: AvatarConfig;
  name: string;
  facePart: FacePart;
  onChange: (patch: Partial<CharacterConfig>) => void;
  onGender: (gender: string) => void;
  onBackground: (value: AvatarConfig["background"]) => void;
  onFacePart: (part: FacePart) => void;
  onStep: (step: StepId) => void;
}) {
  const character = draft.character;
  // As miniaturas acompanham a escolha com prioridade menor que a previa principal (ex.: arrastando o seletor de cor).
  const thumbBase = useDeferredValue(character);
  const { gender } = character;

  switch (step) {
    case "skin":
      return (
        <>
          {avatarManifest.genders.length > 1 && (
            <StudioSection hint="Corpo, cortes e roupas" title="Base do avatar">
              <SegmentedControl
                label="Base do avatar"
                onChange={onGender}
                options={avatarManifest.genders.map((id) => ({ id, label: genderBase(id).label }))}
                value={gender}
              />
            </StudioSection>
          )}
          <ColorPicker onChange={(skin) => skin && onChange({ skin })} swatches={skinTones} title="Cor da pele" value={character.skin} />
        </>
      );

    case "hair": {
      const options = [...hairOptions(gender), { id: NONE, label: "Sem cabelo" }];
      return (
        <>
          <ColorPicker
            onChange={(hairColor) => hairColor && onChange({ hairColor })}
            swatches={hairColors}
            title="Cor do cabelo"
            value={character.hairColor}
          />
          <StudioSection hint={`${count(options)} cortes`} title="Corte">
            <TileGrid
              framing="hair"
              label="Corte de cabelo"
              onSelect={(hair) => onChange({ hair })}
              options={options}
              preview={(hair) => ({ ...thumbBase, hair })}
              value={character.hair}
            />
          </StudioSection>
        </>
      );
    }

    case "face": {
      const parts = facePartsFor(gender);
      const part = parts.some((item) => item.id === facePart) ? facePart : parts[0]?.id;
      if (!part) return null;
      const base = faceOptions(part, gender);
      const options = part === "beard" ? [{ id: NONE, label: "Sem barba" }, ...base] : base;

      return (
        <>
          <PillTabs label="Parte do rosto" onChange={onFacePart} options={parts} value={part} />
          {part === "brows" && (
            <ColorPicker
              follow={{ label: "Igual ao cabelo", color: character.hairColor }}
              onChange={(browColor) => onChange({ browColor })}
              swatches={hairColors}
              title="Cor das sobrancelhas"
              value={character.browColor}
            />
          )}
          {part === "beard" && (
            <ColorPicker
              follow={{ label: "Igual ao cabelo", color: character.hairColor }}
              onChange={(beardColor) => onChange({ beardColor })}
              swatches={hairColors}
              title="Cor da barba"
              value={character.beardColor}
            />
          )}
          <StudioSection hint={`${count(options)} opções`} title={facePartLabels[part]}>
            <TileGrid
              framing={faceFraming[part]}
              label={facePartLabels[part]}
              onSelect={(id) => onChange({ [part]: id })}
              options={options}
              preview={(id) => ({ ...thumbBase, [part]: id })}
              value={character[part]}
            />
          </StudioSection>
        </>
      );
    }

    case "outfit":
      return (
        <>
          <ColorPicker
            onChange={(outfitColor) => outfitColor && onChange({ outfitColor })}
            swatches={outfitColors}
            title="Cor da roupa"
            value={character.outfitColor}
          />
          <StudioSection hint={`${outfitOptions(gender).length} peças`} title="Peça">
            <TileGrid
              framing="outfit"
              label="Roupa"
              onSelect={(outfit) => onChange({ outfit })}
              options={outfitOptions(gender)}
              preview={(outfit) => ({ ...thumbBase, outfit })}
              value={character.outfit}
            />
          </StudioSection>
        </>
      );

    case "review":
      return <Review draft={draft} name={name} onBackground={onBackground} onStep={onStep} />;

    default:
      return null;
  }
}

/* --------------------------------- Revisao --------------------------------- */

function labelOf(list: ReadonlyArray<{ id: string; label: string }>, id: string, none: string) {
  return id === NONE ? none : (list.find((item) => item.id === id)?.label ?? "—");
}

function ColorDot({ color }: { color: string }) {
  return <span aria-hidden="true" className="inline-block size-3 shrink-0 rounded-full ring-1 ring-white/20" style={{ background: color }} />;
}

function Review({
  draft,
  name,
  onBackground,
  onStep
}: {
  draft: AvatarConfig;
  name: string;
  onBackground: (value: AvatarConfig["background"]) => void;
  onStep: (step: StepId) => void;
}) {
  const character = draft.character;
  const { gender } = character;
  const rows: Array<{ step: StepId; label: string; value: string; colors: string[] }> = [
    { step: "skin", label: "Pele", value: genderBase(gender).label, colors: [character.skin] },
    { step: "hair", label: "Cabelo", value: labelOf(hairOptions(gender), character.hair, "Sem cabelo"), colors: [character.hairColor] },
    {
      step: "face",
      label: "Rosto",
      value: [
        labelOf(faceOptions("head", gender), character.head, ""),
        labelOf(faceOptions("eyes", gender), character.eyes, ""),
        labelOf(faceOptions("mouth", gender), character.mouth, "")
      ].join(" · "),
      colors: [browColorOf(character)]
    },
    ...(hasBeard(gender)
      ? [{ step: "face" as const, label: "Barba", value: labelOf(faceOptions("beard", gender), character.beard, "Sem barba"), colors: character.beard === NONE ? [] : [beardColorOf(character)] }]
      : []),
    { step: "outfit", label: "Roupa", value: labelOf(outfitOptions(gender), character.outfit, ""), colors: [character.outfitColor] }
  ];

  return (
    <>
      <StudioSection title="Como fica no app">
        <div className="glass flex items-end justify-center gap-5 rounded-3xl px-4 py-5">
          {(["xl", "lg", "md", "sm"] as const).map((size) => (
            <UserAvatar key={size} avatar={draft} name={name} size={size} />
          ))}
        </div>
      </StudioSection>
      <BackgroundPicker value={draft.background} onChange={onBackground} />
      <StudioSection title="Resumo">
        <ul className="glass divide-y divide-white/[0.06] overflow-hidden rounded-2xl">
          {rows.map((row) => (
            <li key={row.label}>
              <button
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-white/[0.04]"
                onClick={() => onStep(row.step)}
                type="button"
              >
                <span className="w-16 shrink-0 text-xs font-medium uppercase tracking-[0.06em] text-white/55">{row.label}</span>
                <span className="min-w-0 flex-1 truncate text-sm text-white/85">{row.value}</span>
                {row.colors.map((color) => (
                  <ColorDot key={color} color={color} />
                ))}
                <ChevronRight className="shrink-0 text-white/55" size={16} />
              </button>
            </li>
          ))}
        </ul>
      </StudioSection>
    </>
  );
}
