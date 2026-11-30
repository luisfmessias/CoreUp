"use client";

import { AlertCircle, Check, ChevronDown, ChevronRight, CircleHelp, Loader2, Minus, Plus, Timer, Trophy, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  formatKg,
  isTimedPrescription,
  lastSetsFor,
  logVolume,
  personalRecords,
  type ApiWorkoutLog,
  type LoadScope
} from "@/lib/history";
import { decimalInput, limits, parseDecimal } from "@/lib/limits";
import type { Exercise, WorkoutDay } from "@/types/fitness";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

// auto: valor sugerido pelo histórico, que pode ser trocado quando a preferência de carga muda.
type SetEntry = { load: string; reps: string; done: boolean; auto?: boolean };
type SessionExercise = { exerciseId: number; base?: number; sets: SetEntry[] };
type SessionState = {
  dayId: string;
  startedAt: number;
  exercises: SessionExercise[];
};

export type SessionPayload = {
  workoutId: string;
  title: string;
  durationMin: number;
  sets: Array<{ exerciseId: number; setNumber: number; reps?: number; loadKg?: number; done: true }>;
};

const storageKey = (userId: string) => `coreup.session.${userId}`;

export function readActiveSession(userId: string): SessionState | null {
  try {
    const raw = window.localStorage.getItem(storageKey(userId));
    return raw ? (JSON.parse(raw) as SessionState) : null;
  } catch {
    return null;
  }
}

function writeSession(userId: string, state: SessionState | null) {
  try {
    if (state) {
      window.localStorage.setItem(storageKey(userId), JSON.stringify(state));
    } else {
      window.localStorage.removeItem(storageKey(userId));
    }
  } catch {
    // Sem armazenamento local o treino continua funcionando, só não sobrevive a recarga.
  }
}

const plannedCount = (day: WorkoutDay, exerciseId: number) =>
  Math.max(day.exercises.find((item) => item.exerciseId === exerciseId)?.sets || 3, 1);

function suggestion(logs: ApiWorkoutLog[], exerciseId: number, scope: LoadScope | null, index: number) {
  const last = lastSetsFor(logs, exerciseId, scope)?.sets ?? [];
  const previous = last[index] ?? last[last.length - 1];
  return {
    load: previous?.loadKg ? String(previous.loadKg).replace(".", ",") : "",
    reps: previous?.reps ? String(previous.reps) : ""
  };
}

function buildSession(day: WorkoutDay, logs: ApiWorkoutLog[], scope: LoadScope | null): SessionState {
  return {
    dayId: day.id,
    startedAt: Date.now(),
    exercises: day.exercises.map((item) => {
      const count = plannedCount(day, item.exerciseId);
      return {
        exerciseId: item.exerciseId,
        base: count,
        sets: Array.from({ length: count }, (_, index) => ({ ...suggestion(logs, item.exerciseId, scope, index), done: false, auto: true }))
      };
    })
  };
}

// Reaplica a sugestão nas séries ainda não feitas e não editadas.
function refreshSuggestions(state: SessionState, day: WorkoutDay, logs: ApiWorkoutLog[], scope: LoadScope | null): SessionState {
  return {
    ...state,
    exercises: state.exercises.map((item) => ({
      ...item,
      base: item.base ?? plannedCount(day, item.exerciseId),
      sets: item.sets.map((set, index) =>
        set.done || set.auto === false ? set : { ...set, ...suggestion(logs, item.exerciseId, scope, index), auto: true }
      )
    }))
  };
}

function isComplete(item: SessionExercise) {
  return item.sets.length > 0 && item.sets.every((set) => set.done);
}

function loadInvalid(value: string) {
  const load = parseDecimal(value);
  return load !== null && (Number.isNaN(load) || load < limits.loadKg.min || load > limits.loadKg.max);
}

function repsInvalid(value: string) {
  const reps = parseDecimal(value);
  return reps !== null && (Number.isNaN(reps) || !Number.isInteger(reps) || reps < limits.reps.min || reps > limits.reps.max);
}

function formatElapsed(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  return hours ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}

export function WorkoutSession({
  userId,
  day,
  byId,
  logs,
  loadScope,
  onSave,
  onExit,
  onOpenExercise,
  onOpenProgress
}: {
  userId: string;
  day: WorkoutDay;
  byId: Map<number, Exercise>;
  logs: ApiWorkoutLog[];
  loadScope: LoadScope | null;
  onSave: (payload: SessionPayload) => Promise<ApiWorkoutLog | null>;
  onExit: () => void;
  onOpenExercise: (exerciseId: number) => void;
  onOpenProgress: () => void;
}) {
  const [session, setSession] = useState<SessionState>(() => {
    const stored = readActiveSession(userId);
    return stored?.dayId === day.id ? refreshSuggestions(stored, day, logs, loadScope) : buildSession(day, logs, loadScope);
  });
  const [openIndexes, setOpenIndexes] = useState<Set<number>>(() => {
    const first = session.exercises.findIndex((item) => !isComplete(item));
    return new Set([first === -1 ? 0 : first]);
  });
  const [removingIndex, setRemovingIndex] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  const [finished, setFinished] = useState<{ log: ApiWorkoutLog; records: Array<{ exerciseId: number; load: number }> } | null>(
    null
  );
  const previousLogs = useMemo(() => logs, [logs]);
  const scopeKey = loadScope ? `${loadScope.workoutId}|${loadScope.title}` : "exercise";
  const appliedScope = useRef(scopeKey);

  useEffect(() => {
    if (appliedScope.current === scopeKey) {
      return;
    }

    appliedScope.current = scopeKey;
    setSession((current) => refreshSuggestions(current, day, previousLogs, loadScope));
  }, [day, loadScope, previousLogs, scopeKey]);

  useEffect(() => {
    if (!finished) {
      writeSession(userId, session);
    }
  }, [finished, session, userId]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!toast) {
      return;
    }

    const timeout = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timeout);
  }, [toast]);

  const doneCount = session.exercises.reduce((total, item) => total + item.sets.filter((set) => set.done).length, 0);
  const totalCount = session.exercises.reduce((total, item) => total + item.sets.length, 0);

  const showToast = (message: string) => setToast({ id: Date.now(), message });

  function setOpen(index: number, open: boolean) {
    setOpenIndexes((current) => {
      const next = new Set(current);
      if (open) next.add(index);
      else next.delete(index);
      return next;
    });
  }

  function updateExercise(exerciseIndex: number, change: (item: SessionExercise) => SessionExercise) {
    setSession((current) => ({
      ...current,
      exercises: current.exercises.map((item, index) => (index === exerciseIndex ? change(item) : item))
    }));
  }

  function updateSet(exerciseIndex: number, setIndex: number, patch: Partial<SetEntry>) {
    updateExercise(exerciseIndex, (item) => ({
      ...item,
      sets: item.sets.map((set, position) => (position === setIndex ? { ...set, ...patch } : set))
    }));
  }

  function toggleDone(exerciseIndex: number, setIndex: number) {
    const item = session.exercises[exerciseIndex];
    const nextSets = item.sets.map((set, position) => (position === setIndex ? { ...set, done: !set.done } : set));
    updateSet(exerciseIndex, setIndex, { done: !item.sets[setIndex].done });

    // Ao completar o exercício, fecha o cartão e abre o próximo pendente.
    if (nextSets.every((set) => set.done)) {
      const next = session.exercises.findIndex((other, index) => index > exerciseIndex && !isComplete(other));
      setOpenIndexes((current) => {
        const updated = new Set(current);
        updated.delete(exerciseIndex);
        if (next !== -1) updated.add(next);
        return updated;
      });
      setRemovingIndex(null);
    }
  }

  function addSet(exerciseIndex: number) {
    updateExercise(exerciseIndex, (item) => {
      const last = item.sets[item.sets.length - 1];
      return { ...item, sets: [...item.sets, { load: last?.load ?? "", reps: last?.reps ?? "", done: false, auto: false }] };
    });
  }

  function removeSet(exerciseIndex: number, setIndex: number) {
    updateExercise(exerciseIndex, (item) => ({ ...item, sets: item.sets.filter((_, position) => position !== setIndex) }));
    setRemovingIndex(null);
  }

  async function finish() {
    for (const [exerciseIndex, item] of session.exercises.entries()) {
      const name = byId.get(item.exerciseId)?.nome ?? "exercício";
      const invalid = item.sets.findIndex((set) => set.done && (loadInvalid(set.load) || repsInvalid(set.reps)));

      if (invalid !== -1) {
        const set = item.sets[invalid];
        setOpen(exerciseIndex, true);
        showToast(
          loadInvalid(set.load)
            ? `Série ${invalid + 1} de ${name}: a carga deve ficar entre 0 e ${limits.loadKg.max} kg.`
            : `Série ${invalid + 1} de ${name}: as repetições devem ficar entre ${limits.reps.min} e ${limits.reps.max}.`
        );
        return;
      }
    }

    const sets = session.exercises.flatMap((item) =>
      item.sets
        .map((set, index) => ({ set, setNumber: index + 1 }))
        .filter(({ set }) => set.done)
        .map(({ set, setNumber }) => ({
          exerciseId: item.exerciseId,
          setNumber,
          reps: parseDecimal(set.reps) ?? undefined,
          loadKg: parseDecimal(set.load) ?? undefined,
          done: true as const
        }))
    );

    if (!sets.length) {
      showToast("Marque pelo menos uma série como feita para concluir o treino.");
      return;
    }

    setToast(null);
    setSaving(true);
    const log = await onSave({
      workoutId: day.id,
      title: day.focus,
      durationMin: Math.min(limits.durationMin.max, Math.max(1, Math.round((Date.now() - session.startedAt) / 60000))),
      sets
    });
    setSaving(false);

    if (!log) {
      showToast("Não foi possível salvar o treino. Seus dados continuam aqui; tente de novo.");
      return;
    }

    writeSession(userId, null);
    setFinished({ log, records: personalRecords(log.sets, previousLogs) });
    window.scrollTo({ top: 0 });
  }

  if (finished) {
    const volume = logVolume(finished.log);

    return (
      <section className="space-y-5">
        <div className="glass-strong rounded-2xl p-5 text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-accent/15 text-accent">
            <Check size={28} strokeWidth={2.5} />
          </span>
          <h2 className="mt-3 text-2xl font-semibold tracking-tight">Treino concluído!</h2>
          <p className="mt-1 text-sm text-white/55">{day.focus}</p>
          <div className="mt-5 grid grid-cols-3 divide-x divide-white/[0.07] rounded-xl border border-white/[0.07]">
            <Stat label="Tempo" value={`${finished.log.durationMin ?? 0} min`} />
            <Stat label="Séries" value={String(finished.log.sets.length)} />
            <Stat label="Volume" value={volume ? formatKg(Math.round(volume)) : "--"} />
          </div>
        </div>

        {finished.records.length > 0 && (
          <section className="rounded-2xl border border-accent/30 bg-accent/[0.06] p-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold">
              <Trophy className="text-accent" size={16} />
              {finished.records.length === 1 ? "Novo recorde de carga" : "Novos recordes de carga"}
            </h3>
            <ul className="mt-2 space-y-1.5">
              {finished.records.map((record) => (
                <li key={record.exerciseId} className="flex justify-between gap-3 text-sm">
                  <span className="text-white/80">{byId.get(record.exerciseId)?.nome}</span>
                  <span className="tabular-nums font-medium">{formatKg(record.load)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <div className="space-y-2">
          <button className="btn-primary flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[15px] font-semibold" onClick={onOpenProgress} type="button">
            Ver minha evolução
            <ChevronRight size={18} />
          </button>
          <button className="h-11 w-full rounded-xl text-sm font-medium text-white/65 transition hover:text-white" onClick={onExit} type="button">
            Voltar ao início
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      {toast &&
        createPortal(
          <div className="fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-50 mx-auto w-full max-w-[430px] px-4">
            <div
              key={toast.id}
              className="animate-fade-up flex items-start gap-3 rounded-2xl border border-red-400/30 bg-[#2a1414] p-4 text-sm text-red-50 shadow-[0_16px_40px_rgba(0,0,0,0.55)]"
              role="alert"
            >
              <AlertCircle className="mt-0.5 shrink-0 text-red-300" size={18} />
              <p className="min-w-0 flex-1 leading-relaxed">{toast.message}</p>
              <button
                aria-label="Fechar aviso"
                className="-m-1 grid size-7 shrink-0 place-items-center rounded-full text-red-100/70 transition hover:bg-white/10 hover:text-white"
                onClick={() => setToast(null)}
                type="button"
              >
                <X size={16} />
              </button>
            </div>
          </div>,
          document.body
        )}

      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-accent">Treinando agora · {day.label}</p>
          <h2 className="mt-1 text-2xl font-semibold leading-tight tracking-tight">{day.focus}</h2>
          <p className="mt-1 text-sm text-white/55">
            {doneCount} de {totalCount} séries feitas
          </p>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-sm tabular-nums text-white/85">
          <Timer size={15} className="text-accent" />
          {formatElapsed(now - session.startedAt)}
        </span>
      </div>
      <div aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-white/[0.07]">
        <div className="bar-fill h-full rounded-full transition-all" style={{ width: `${totalCount ? (doneCount / totalCount) * 100 : 0}%` }} />
      </div>

      {session.exercises.map((item, exerciseIndex) => {
        const exercise = byId.get(item.exerciseId);
        const plan = day.exercises.find((planned) => planned.exerciseId === item.exerciseId);
        const timed = plan ? isTimedPrescription(plan.reps) : false;
        const last = lastSetsFor(previousLogs, item.exerciseId, loadScope);
        const open = openIndexes.has(exerciseIndex);
        const complete = isComplete(item);
        const itemDone = item.sets.filter((set) => set.done).length;
        const base = item.base ?? plannedCount(day, item.exerciseId);
        const extraIndexes = item.sets.map((_, index) => index).filter((index) => index >= base);
        const removing = removingIndex === exerciseIndex && extraIndexes.length > 0;
        const panelId = `exercicio-${exerciseIndex}`;

        return (
          <article
            key={`${item.exerciseId}-${exerciseIndex}`}
            className={`rounded-2xl border transition ${complete ? "border-accent/40 bg-accent/[0.06]" : "glass border-transparent"}`}
          >
            <div className="flex items-center gap-1 py-1 pl-4 pr-1.5">
              <button
                aria-controls={panelId}
                aria-expanded={open}
                className="flex min-w-0 flex-1 items-center gap-3 py-2.5 text-left"
                onClick={() => setOpen(exerciseIndex, !open)}
                type="button"
              >
                {complete && (
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-accent text-on-accent">
                    <Check size={14} strokeWidth={3} />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold">{exercise?.nome}</span>
                  <span className={`block text-xs ${complete ? "font-medium text-accent" : "text-white/50"}`}>
                    {complete
                      ? "Concluído"
                      : open
                        ? `Meta: ${plan ? `${plan.sets} × ${plan.reps}` : "--"} · pausa ${plan?.rest ?? "--"}`
                        : `${itemDone} de ${item.sets.length} séries`}
                  </span>
                </span>
              </button>
              <button
                aria-label={`Como fazer ${exercise?.nome ?? "o exercício"}`}
                className="grid size-10 shrink-0 place-items-center rounded-full text-white/50 transition hover:bg-white/[0.06] hover:text-white"
                onClick={() => onOpenExercise(item.exerciseId)}
                title="Ajuda: como fazer"
                type="button"
              >
                <CircleHelp size={19} />
              </button>
              <button
                aria-controls={panelId}
                aria-expanded={open}
                aria-label={open ? `Recolher ${exercise?.nome}` : `Abrir ${exercise?.nome}`}
                className="grid size-10 shrink-0 place-items-center rounded-full text-white/60 transition hover:bg-white/[0.06] hover:text-white"
                onClick={() => setOpen(exerciseIndex, !open)}
                type="button"
              >
                <ChevronDown className={`transition-transform ${open ? "rotate-180" : ""}`} size={20} />
              </button>
            </div>

            {open && (
              <div className="px-4 pb-4" id={panelId}>
                {last && !timed && (
                  <p className="-mt-1 text-xs text-white/40">
                    Última vez{loadScope ? " neste treino" : ""}:{" "}
                    {last.sets.map((set) => `${set.loadKg ? formatKg(set.loadKg) : "-"} × ${set.reps ?? "-"}`).join(" · ")}
                  </p>
                )}

                <div className="mt-3 space-y-2">
                  {!timed && (
                    <div className="grid grid-cols-[2rem_1fr_1fr_2.75rem] gap-2 px-1 text-[11px] text-white/40">
                      <span>Série</span>
                      <span>Carga (kg)</span>
                      <span>Reps</span>
                      <span className="text-center">Feita</span>
                    </div>
                  )}
                  {item.sets.map((set, setIndex) => {
                    const badLoad = loadInvalid(set.load);
                    const badReps = repsInvalid(set.reps);

                    return (
                      <div
                        key={setIndex}
                        className={`grid items-center gap-2 rounded-xl px-1 py-1 transition ${
                          timed ? "grid-cols-[1fr_2.75rem]" : "grid-cols-[2rem_1fr_1fr_2.75rem]"
                        } ${set.done ? "bg-accent/[0.07]" : ""}`}
                      >
                        {timed ? (
                          <span className="pl-2 text-sm text-white/75">
                            Série {setIndex + 1} · {plan?.reps}
                          </span>
                        ) : (
                          <>
                            <span className="text-center text-sm tabular-nums text-white/50">{setIndex + 1}</span>
                            <input
                              aria-invalid={badLoad}
                              aria-label={`Carga da série ${setIndex + 1} de ${exercise?.nome}, até ${limits.loadKg.max} kg`}
                              className={`glass-field h-10 w-full min-w-0 rounded-lg px-2.5 text-[15px] tabular-nums text-white outline-none placeholder:text-white/30 ${
                                badLoad ? "border-red-400/70" : ""
                              }`}
                              inputMode="decimal"
                              onChange={(event) => updateSet(exerciseIndex, setIndex, { load: decimalInput(event.target.value), auto: false })}
                              placeholder="0"
                              value={set.load}
                            />
                            <input
                              aria-invalid={badReps}
                              aria-label={`Repetições da série ${setIndex + 1} de ${exercise?.nome}, até ${limits.reps.max}`}
                              className={`glass-field h-10 w-full min-w-0 rounded-lg px-2.5 text-[15px] tabular-nums text-white outline-none placeholder:text-white/30 ${
                                badReps ? "border-red-400/70" : ""
                              }`}
                              inputMode="numeric"
                              onChange={(event) =>
                                updateSet(exerciseIndex, setIndex, { reps: event.target.value.replace(/\D/g, "").slice(0, 3), auto: false })
                              }
                              placeholder={plan?.reps.split("-")[0] ?? "0"}
                              value={set.reps}
                            />
                          </>
                        )}
                        <button
                          aria-label={`Marcar série ${setIndex + 1} de ${exercise?.nome} como feita`}
                          aria-pressed={set.done}
                          className={`mx-auto grid size-10 place-items-center rounded-lg border transition ${
                            set.done ? "border-accent bg-accent text-on-accent" : "border-white/15 text-white/30 hover:border-white/30"
                          }`}
                          onClick={() => toggleDone(exerciseIndex, setIndex)}
                          type="button"
                        >
                          <Check size={18} strokeWidth={2.5} />
                        </button>
                      </div>
                    );
                  })}
                  {!timed && item.sets.some((set) => loadInvalid(set.load) || repsInvalid(set.reps)) && (
                    <p className="px-1 text-xs text-red-300">
                      Carga de 0 a {limits.loadKg.max} kg e repetições de {limits.reps.min} a {limits.reps.max}.
                    </p>
                  )}
                </div>

                {removing ? (
                  <div className="mt-3 rounded-xl border border-white/[0.08] p-3">
                    <p className="text-xs text-white/55">Qual série remover? Só as adicionadas agora podem sair.</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {extraIndexes.map((index) => (
                        <button
                          key={index}
                          className="flex h-9 items-center gap-1.5 rounded-lg border border-red-400/30 px-3 text-sm text-red-200 transition hover:bg-red-500/10"
                          onClick={() => removeSet(exerciseIndex, index)}
                          type="button"
                        >
                          <X size={14} />
                          Série {index + 1}
                        </button>
                      ))}
                      <button
                        className="h-9 rounded-lg px-3 text-sm text-white/60 transition hover:bg-white/[0.04] hover:text-white"
                        onClick={() => setRemovingIndex(null)}
                        type="button"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap gap-1">
                    <button
                      className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-white/60 transition hover:bg-white/[0.04] hover:text-white"
                      onClick={() => addSet(exerciseIndex)}
                      type="button"
                    >
                      <Plus size={15} />
                      Adicionar série
                    </button>
                    {extraIndexes.length > 0 && (
                      <button
                        className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-red-300/85 transition hover:bg-red-500/10"
                        onClick={() => setRemovingIndex(exerciseIndex)}
                        type="button"
                      >
                        <Minus size={15} />
                        Remover série
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </article>
        );
      })}

      {confirmingDiscard && (
        <ConfirmDialog
          confirmLabel="Descartar"
          description="As séries marcadas neste treino não serão salvas."
          title="Descartar este treino?"
          onCancel={() => setConfirmingDiscard(false)}
          onConfirm={() => {
            writeSession(userId, null);
            onExit();
          }}
        />
      )}
      <div className="glass-nav sticky bottom-[calc(5.75rem+env(safe-area-inset-bottom))] z-10 grid grid-cols-[auto_1fr] gap-2 rounded-2xl p-3">
        <button
          className="h-11 rounded-xl px-4 text-sm font-medium text-red-300/90 transition hover:bg-red-500/10"
          disabled={saving}
          onClick={() => setConfirmingDiscard(true)}
          type="button"
        >
          Descartar
        </button>
        <button
          className="btn-primary flex h-11 items-center justify-center gap-2 rounded-xl text-[15px] font-semibold"
          disabled={saving}
          onClick={() => void finish()}
          type="button"
        >
          {saving ? <Loader2 className="animate-spin" size={18} /> : <Check size={18} />}
          Concluir treino
        </button>
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-2 py-3">
      <p className="text-lg font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-white/50">{label}</p>
    </div>
  );
}
