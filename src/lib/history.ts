export type ApiLogSet = {
  id: string;
  exerciseId: number;
  setNumber: number;
  reps: number | null;
  loadKg: number | null;
  done: boolean;
};

export type ApiWorkoutLog = {
  id: string;
  workoutId: string | null;
  title: string | null;
  performedAt: string;
  durationMin: number | null;
  notes: string | null;
  workout: { title: string } | null;
  sets: ApiLogSet[];
};

export type ApiBodyMetric = {
  id: string;
  weightKg: number | null;
  heightCm: number | null;
  bodyFat: number | null;
  measuredAt: string;
  notes: string | null;
};

// Treino do histórico sem as séries (calendário e contadores de todo o período).
export type ApiHistoryEntry = Pick<ApiWorkoutLog, "id" | "title" | "performedAt" | "durationMin" | "workout">;

export function toHistoryEntry(log: ApiWorkoutLog): ApiHistoryEntry {
  return { id: log.id, title: log.title, performedAt: log.performedAt, durationMin: log.durationMin, workout: log.workout };
}

export function logTitle(log: Pick<ApiWorkoutLog, "title" | "workout">) {
  return log.title ?? log.workout?.title ?? "Treino";
}

export function formatTime(value: string | Date) {
  return new Date(value).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return hours ? `${hours} h${rest ? ` ${String(rest).padStart(2, "0")} min` : ""}` : `${minutes} min`;
}

export function logVolume(log: Pick<ApiWorkoutLog, "sets">) {
  return log.sets.reduce((total, set) => total + (set.done && set.reps && set.loadKg ? set.reps * set.loadKg : 0), 0);
}

export function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function formatShortDate(value: string | Date) {
  return new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

export function formatLongDate(value: string | Date) {
  return new Date(value).toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short" });
}

export function formatKg(value: number) {
  return `${Number.isInteger(value) ? value : value.toFixed(1).replace(".", ",")} kg`;
}

export type LoadScope = { workoutId: string; title: string; planWorkoutIds: Set<string> };

// Salvar o plano recria os dias, então registros antigos perdem o vínculo pelo id;
// nesses casos o dia é reconhecido pelo nome do treino.
export function logBelongsToWorkout(log: ApiWorkoutLog, scope: LoadScope) {
  if (log.workoutId && scope.planWorkoutIds.has(log.workoutId)) {
    return log.workoutId === scope.workoutId;
  }

  return logTitle(log).trim().toLowerCase() === scope.title.trim().toLowerCase();
}

// Logs chegam do mais recente para o mais antigo. Com scope, só conta o mesmo dia de treino.
export function lastSetsFor(logs: ApiWorkoutLog[], exerciseId: number, scope?: LoadScope | null) {
  for (const log of logs) {
    if (scope && !logBelongsToWorkout(log, scope)) {
      continue;
    }

    const sets = log.sets.filter((set) => set.exerciseId === exerciseId && set.done);

    if (sets.length) {
      return { performedAt: log.performedAt, sets: [...sets].sort((a, b) => a.setNumber - b.setNumber) };
    }
  }

  return null;
}

export function loadScopeFor(
  memory: "workout" | "exercise" | undefined,
  day: { id: string; focus: string },
  planWorkoutIds: Set<string>
): LoadScope | null {
  return (memory ?? "workout") === "workout" ? { workoutId: day.id, title: day.focus, planWorkoutIds } : null;
}

export function bestLoadFor(logs: ApiWorkoutLog[], exerciseId: number) {
  return logs.reduce((best, log) => {
    const max = Math.max(0, ...log.sets.filter((set) => set.exerciseId === exerciseId && set.done).map((set) => set.loadKg ?? 0));
    return Math.max(best, max);
  }, 0);
}


export function exercisesWithLoad(logs: ApiWorkoutLog[]) {
  const counts = new Map<number, number>();

  logs.forEach((log) => {
    new Set(log.sets.filter((set) => set.done && set.loadKg).map((set) => set.exerciseId)).forEach((id) => {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    });
  });

  return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
}

export function monthCount(logs: Pick<ApiWorkoutLog, "performedAt">[], now = new Date()) {
  return logs.filter((log) => {
    const date = new Date(log.performedAt);
    return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
  }).length;
}

function weekStart(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  return start.getTime();
}

// Semanas seguidas (segunda a domingo) com pelo menos um treino. A semana atual
// só quebra a sequencia depois que termina.
export function weekStreak(logs: Pick<ApiWorkoutLog, "performedAt">[], now = new Date()) {
  const weeks = new Set(logs.map((log) => weekStart(new Date(log.performedAt))));
  const week = 7 * 24 * 60 * 60 * 1000;
  let cursor = weekStart(now);

  if (!weeks.has(cursor)) {
    cursor -= week;
  }

  let streak = 0;
  while (weeks.has(cursor)) {
    streak += 1;
    cursor -= week;
  }

  return streak;
}

export function bestWeekStreak(logs: Pick<ApiWorkoutLog, "performedAt">[]) {
  const weeks = [...new Set(logs.map((log) => weekStart(new Date(log.performedAt))))].sort((a, b) => a - b);
  const week = 7 * 24 * 60 * 60 * 1000;
  let best = 0;
  let streak = 0;

  weeks.forEach((start, index) => {
    streak = index && Math.round((start - weeks[index - 1]) / week) === 1 ? streak + 1 : 1;
    best = Math.max(best, streak);
  });

  return best;
}

// Dias diferentes com treino na semana atual.
export function trainedDaysThisWeek(logs: Pick<ApiWorkoutLog, "performedAt">[], now = new Date()) {
  const start = weekStart(now);
  return new Set(
    logs.map((log) => new Date(log.performedAt)).filter((date) => weekStart(date) === start).map(dayKey)
  ).size;
}

// Calendário do mês em semanas de segunda a domingo; null preenche os dias de fora do mês.
export function monthGrid(year: number, month: number) {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const cells: Array<Date | null> = [
    ...Array.from({ length: lead }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => new Date(year, month, index + 1))
  ];

  while (cells.length % 7) {
    cells.push(null);
  }

  return cells;
}

export function personalRecords(sets: Pick<ApiLogSet, "exerciseId" | "loadKg" | "done">[], previousLogs: ApiWorkoutLog[]) {
  const best = new Map<number, number>();

  sets.forEach((set) => {
    if (set.done && set.loadKg) {
      best.set(set.exerciseId, Math.max(best.get(set.exerciseId) ?? 0, set.loadKg));
    }
  });

  return [...best.entries()]
    .filter(([exerciseId, load]) => {
      const previous = bestLoadFor(previousLogs, exerciseId);
      return previous > 0 && load > previous;
    })
    .map(([exerciseId, load]) => ({ exerciseId, load }));
}

// Repetições previstas para já deixar a série preenchida: usa o menor número da faixa ("8-12" vira 8).
export function plannedReps(reps: string | undefined) {
  if (!reps || isTimedPrescription(reps)) {
    return "";
  }

  const first = reps.match(/\d+/)?.[0] ?? "";
  return Number(first) >= 1 && Number(first) <= 100 ? first : "";
}

// 1RM estimado pela fórmula de Epley; acima de 12 repetições a estimativa deixa de ser confiável.
function estimatedMax(loadKg: number, reps: number) {
  return reps === 1 ? loadKg : loadKg * (1 + reps / 30);
}

export type ExerciseMetric = "load" | "volume" | "max";

export function exerciseSeries(logs: ApiWorkoutLog[], exerciseId: number, metric: ExerciseMetric) {
  return logs
    .map((log) => {
      const sets = log.sets.filter((set) => set.exerciseId === exerciseId && set.done && set.loadKg);
      const values = sets.map((set) => {
        if (metric === "load") return set.loadKg!;
        if (!set.reps) return 0;
        return metric === "volume" ? set.loadKg! * set.reps : set.reps <= 12 ? estimatedMax(set.loadKg!, set.reps) : 0;
      });
      const value = metric === "volume" ? values.reduce((total, item) => total + item, 0) : Math.max(0, ...values);
      return { date: log.performedAt, value: Math.round(value * 10) / 10 };
    })
    .filter((point) => point.value > 0)
    .reverse();
}

export function isTimedPrescription(reps: string) {
  return /(\d\s*s|min)$/i.test(reps.trim());
}
