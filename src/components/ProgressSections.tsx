"use client";

import { Check, ChevronDown, ChevronLeft, ChevronRight, Flame, Loader2, Minus, Plus, Trash2, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import {
  bestLoadFor,
  bestWeekStreak,
  dayKey,
  exerciseSeries,
  exercisesWithLoad,
  formatDuration,
  formatKg,
  formatLongDate,
  formatShortDate,
  formatTime,
  isTimedPrescription,
  lastSetsFor,
  loadScopeFor,

  logTitle,
  logVolume,
  monthCount,
  monthGrid,
  trainedDaysThisWeek,
  weekStreak,
  type ApiBodyMetric,
  type ApiHistoryEntry,
  type ApiWorkoutLog,
  type ExerciseMetric
} from "@/lib/history";
import { checkOptionalRange, decimalInput, limits, parseDecimal } from "@/lib/limits";
import { countLabel } from "@/lib/text";
import type { LoadMemory } from "@/lib/workout-generator";
import type { Exercise, WorkoutDay } from "@/types/fitness";
import { ConfirmPanel } from "@/components/ui/ConfirmPanel";
import { LineChart } from "@/components/ui/LineChart";

const weekdayInitials = ["S", "T", "Q", "Q", "S", "S", "D"];
const monthOf = (date: Date) => date.getFullYear() * 12 + date.getMonth();

export function TrainingSummary({
  entries,
  weeklyGoal,
  onWeeklyGoalChange
}: {
  entries: ApiHistoryEntry[];
  weeklyGoal: number;
  onWeeklyGoalChange: (goal: number) => void;
}) {
  const today = new Date();
  const currentMonth = monthOf(today);
  // Sempre dá para voltar um ano, mesmo que o primeiro treino seja deste mês.
  const firstMonth = Math.min(currentMonth - 12, entries.length ? monthOf(new Date(entries[entries.length - 1].performedAt)) : currentMonth);
  const [viewMonth, setViewMonth] = useState(currentMonth);
  const [open, setOpen] = useState<{ key: string; left: number; top: number; arrow: number } | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const popoverId = useId();

  const byDay = new Map<string, ApiHistoryEntry[]>();
  [...entries].reverse().forEach((entry) => {
    const key = dayKey(new Date(entry.performedAt));
    byDay.set(key, [...(byDay.get(key) ?? []), entry]);
  });

  const year = Math.floor(viewMonth / 12);
  const month = viewMonth % 12;
  const cells = monthGrid(year, month);
  const trainedDays = cells.filter((date) => date && byDay.has(dayKey(date))).length;
  const monthLabel = new Date(year, month, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const streak = weekStreak(entries);
  const bestStreak = bestWeekStreak(entries);
  const weekDays = trainedDaysThisWeek(entries, today);
  const goalReached = weekDays >= weeklyGoal;
  const stats = [
    { label: "Treinos no mês", value: monthCount(entries) },
    { label: streak === 1 ? "Semana seguida" : "Semanas seguidas", value: streak },
    { label: "Treinos no total", value: entries.length }
  ];

  useEffect(() => {
    if (!open) {
      return;
    }

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Element;
      if (!popoverRef.current?.contains(target) && !target.closest("[data-day-key]")) setOpen(null);
    };
    const onKeyDown = (event: KeyboardEvent) => event.key === "Escape" && setOpen(null);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function toggleDay(key: string, button: HTMLButtonElement) {
    if (open?.key === key) {
      setOpen(null);
      return;
    }

    const grid = gridRef.current!;
    const width = Math.min(264, grid.clientWidth);
    const center = button.offsetLeft + button.offsetWidth / 2;
    const left = Math.min(Math.max(center - width / 2, 0), grid.clientWidth - width);
    setOpen({ key, left, top: button.offsetTop, arrow: center - left });
  }

  function changeMonth(step: number) {
    setOpen(null);
    setViewMonth((value) => Math.min(currentMonth, Math.max(firstMonth, value + step)));
  }

  const openEntries = open ? byDay.get(open.key) ?? [] : [];

  return (
    <section className="glass-strong rounded-2xl p-5">
      <p className="text-xs font-medium text-accent">Seus treinos</p>
      <div className="mt-3 grid grid-cols-3 divide-x divide-white/[0.07]">
        {stats.map((stat) => (
          <div key={stat.label} className="px-2 first:pl-0">
            <p className="text-2xl font-semibold tabular-nums">{stat.value}</p>
            <p className="text-xs leading-tight text-white/60">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-xl border border-white/[0.07] p-3.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium">Meta da semana</p>
            <p aria-live="polite" className={`text-xs ${goalReached ? "text-accent" : "text-white/55"}`}>
              {goalReached
                ? `Meta cumprida: ${countLabel(weekDays, "dia")} de treino`
                : `${weekDays} de ${countLabel(weeklyGoal, "dia")} de treino`}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              aria-label="Diminuir a meta da semana"
              className="grid size-10 place-items-center rounded-full bg-white/[0.05] text-white/80 transition hover:bg-white/10 disabled:opacity-30"
              disabled={weeklyGoal <= 1}
              onClick={() => onWeeklyGoalChange(weeklyGoal - 1)}
              type="button"
            >
              <Minus size={16} />
            </button>
            <span className="w-6 text-center text-lg font-semibold tabular-nums">{weeklyGoal}</span>
            <button
              aria-label="Aumentar a meta da semana"
              className="grid size-10 place-items-center rounded-full bg-white/[0.05] text-white/80 transition hover:bg-white/10 disabled:opacity-30"
              disabled={weeklyGoal >= 7}
              onClick={() => onWeeklyGoalChange(weeklyGoal + 1)}
              type="button"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
        <div aria-hidden="true" className="mt-3 flex gap-1.5">
          {Array.from({ length: weeklyGoal }, (_, index) => (
            <span key={index} className={`h-1.5 flex-1 rounded-full ${index < weekDays ? "bg-accent" : "bg-white/10"}`} />
          ))}
        </div>
        {bestStreak > 0 && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-white/60">
            <Flame aria-hidden="true" className="text-accent" size={14} />
            Melhor sequência: {countLabel(bestStreak, "semana")} com treino
          </p>
        )}
      </div>

      <div className="mt-5 flex items-center justify-between gap-2">
        <button
          aria-label="Mês anterior"
          className="grid size-10 place-items-center rounded-full text-white/70 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-25"
          disabled={viewMonth <= firstMonth}
          onClick={() => changeMonth(-1)}
          type="button"
        >
          <ChevronLeft size={18} />
        </button>
        <div className="text-center">
          <p aria-live="polite" className="text-sm font-medium first-letter:uppercase">
            {monthLabel}
          </p>
          <p className="text-xs tabular-nums text-white/60">
            {trainedDays} {trainedDays === 1 ? "dia" : "dias"} com treino
          </p>
        </div>
        <button
          aria-label="Próximo mês"
          className="grid size-10 place-items-center rounded-full text-white/70 transition hover:bg-white/[0.06] hover:text-white disabled:opacity-25"
          disabled={viewMonth >= currentMonth}
          onClick={() => changeMonth(1)}
          type="button"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      <div aria-hidden="true" className="mt-3 grid grid-cols-7 gap-1.5 text-center text-[11px] text-white/55">
        {weekdayInitials.map((initial, index) => (
          <span key={index}>{initial}</span>
        ))}
      </div>
      <div ref={gridRef} className="relative mt-1.5 grid grid-cols-7 gap-1.5">
        {cells.map((date, index) => {
          if (!date) {
            return <span key={`vazio-${index}`} className="h-9" />;
          }

          const key = dayKey(date);
          const dayEntries = byDay.get(key);
          const isToday = key === dayKey(today);
          const ring = isToday ? "ring-1 ring-white/50" : "";

          return dayEntries ? (
            <button
              key={key}
              aria-controls={open?.key === key ? popoverId : undefined}
              aria-expanded={open?.key === key}
              aria-label={`${date.toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}: ${dayEntries.length} ${
                dayEntries.length === 1 ? "treino" : "treinos"
              }`}
              className={`h-9 rounded-md bg-accent text-xs font-semibold tabular-nums text-on-accent transition active:scale-95 ${ring} ${
                open?.key === key ? "outline outline-2 outline-offset-2 outline-white" : ""
              }`}
              data-day-key={key}
              onClick={(event) => toggleDay(key, event.currentTarget)}
              type="button"
            >
              {date.getDate()}
            </button>
          ) : (
            <span
              key={key}
              className={`grid h-9 place-items-center rounded-md bg-white/[0.05] text-xs tabular-nums ${
                date > today ? "text-white/20" : "text-white/55"
              } ${ring}`}
            >
              {date.getDate()}
            </span>
          );
        })}

        {open && openEntries.length > 0 && (
          <div
            ref={popoverRef}
            aria-label={`Treinos de ${new Date(openEntries[0].performedAt).toLocaleDateString("pt-BR")}`}
            className="animate-fade-up absolute z-20 w-[264px] max-w-full -translate-y-full rounded-xl border border-white/10 bg-[#1b211e] p-3.5 shadow-[0_16px_40px_rgba(0,0,0,0.55)]"
            id={popoverId}
            role="dialog"
            style={{ left: open.left, top: open.top - 10 }}
          >
            <div className="flex items-start justify-between gap-2">
              <p className="text-xs font-medium text-white/60 first-letter:uppercase">
                {new Date(openEntries[0].performedAt).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })}
              </p>
              <button
                aria-label="Fechar"
                className="-m-1.5 grid size-7 shrink-0 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
                onClick={() => setOpen(null)}
                type="button"
              >
                <X size={14} />
              </button>
            </div>
            <ul className="mt-1 divide-y divide-white/[0.08]">
              {openEntries.map((entry) => {
                const end = new Date(entry.performedAt);
                const start = entry.durationMin ? new Date(end.getTime() - entry.durationMin * 60000) : null;

                return (
                  <li key={entry.id} className="py-2 first:pt-1 last:pb-0">
                    <p className="text-sm font-semibold leading-snug">{logTitle(entry)}</p>
                    <dl className="mt-1.5 grid grid-cols-3 gap-2 text-xs">
                      <div>
                        <dt className="text-white/55">Início</dt>
                        <dd className="font-medium tabular-nums">{start ? formatTime(start) : "--"}</dd>
                      </div>
                      <div>
                        <dt className="text-white/55">Fim</dt>
                        <dd className="font-medium tabular-nums">{formatTime(end)}</dd>
                      </div>
                      <div>
                        <dt className="text-white/55">Duração</dt>
                        <dd className="font-medium tabular-nums">{entry.durationMin ? formatDuration(entry.durationMin) : "--"}</dd>
                      </div>
                    </dl>
                  </li>
                );
              })}
            </ul>
            <span
              aria-hidden="true"
              className="absolute -bottom-[6px] size-3 -translate-x-1/2 rotate-45 border-b border-r border-white/10 bg-[#1b211e]"
              style={{ left: open.arrow }}
            />
          </div>
        )}
      </div>
      {!entries.length && (
        <p className="mt-4 text-sm text-white/55">
          Comece um treino na aba Treino ou no Início e marque as séries feitas. Ele aparece aqui.
        </p>
      )}
    </section>
  );
}

const exerciseMetrics: Array<{ id: ExerciseMetric; label: string; description: string }> = [
  { id: "load", label: "Carga", description: "Maior carga usada em cada treino." },
  { id: "volume", label: "Volume", description: "Soma de carga × repetições em cada treino." },
  { id: "max", label: "1RM", description: "Carga máxima estimada para 1 repetição, com base em séries de até 12." }
];

export function LoadProgress({ logs, byId }: { logs: ApiWorkoutLog[]; byId: Map<number, Exercise> }) {
  const options = exercisesWithLoad(logs);
  const [selected, setSelected] = useState<number | null>(null);
  const [metric, setMetric] = useState<ExerciseMetric>("load");
  const exerciseId = selected !== null && options.includes(selected) ? selected : options[0];

  if (exerciseId === undefined) {
    return (
      <section className="border-t border-white/[0.07] pt-5">
        <h3 className="text-sm font-medium text-white/80">Evolução por exercício</h3>
        <p className="mt-2 text-sm text-white/60">Registre a carga das séries durante o treino para acompanhar sua evolução.</p>
      </section>
    );
  }

  const series = exerciseSeries(logs, exerciseId, metric);
  const bestVolume = Math.max(0, ...exerciseSeries(logs, exerciseId, "volume").map((point) => point.value));
  const bestMax = Math.max(0, ...exerciseSeries(logs, exerciseId, "max").map((point) => point.value));
  const metricInfo = exerciseMetrics.find((item) => item.id === metric)!;

  return (
    <section className="border-t border-white/[0.07] pt-5">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-medium text-white/80">Evolução por exercício</h3>
        <label className="relative">
          <span className="sr-only">Exercício</span>
          <select
            className="glass-field h-9 max-w-[190px] appearance-none truncate rounded-lg pl-3 pr-8 text-sm text-white outline-none [&>option]:bg-[#161a18]"
            onChange={(event) => setSelected(Number(event.target.value))}
            value={exerciseId}
          >
            {options.map((id) => (
              <option key={id} value={id}>
                {byId.get(id)?.nome}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-2.5 text-white/60" size={16} />
        </label>
      </div>
      <div className="mt-3 grid grid-cols-3 divide-x divide-white/[0.07] rounded-xl border border-white/[0.07]">
        <BodyStat label="Recorde de carga" value={formatKg(bestLoadFor(logs, exerciseId))} />
        <BodyStat label="Maior volume" value={bestVolume ? formatKg(Math.round(bestVolume)) : "--"} />
        <BodyStat label="1RM estimado" value={bestMax ? formatKg(Math.round(bestMax)) : "--"} />
      </div>
      <div aria-label="Medida do gráfico" className="mt-3 flex gap-2" role="group">
        {exerciseMetrics.map((item) => (
          <button
            key={item.id}
            aria-pressed={metric === item.id}
            className={`h-9 flex-1 rounded-full border text-sm font-medium transition ${
              metric === item.id ? "chip-active" : "border-white/[0.08] text-white/60 hover:border-white/20 hover:text-white"
            }`}
            onClick={() => setMetric(item.id)}
            type="button"
          >
            {item.label}
          </button>
        ))}
      </div>
      <p className="mb-2 mt-3 text-xs text-white/55">{metricInfo.description}</p>
      {series.length > 0 ? (
        <LineChart
          key={`${exerciseId}-${metric}`}
          formatValue={formatKg}
          points={series.map((point) => ({ label: formatShortDate(point.date), value: point.value }))}
          title={`${metricInfo.label} de ${byId.get(exerciseId)?.nome}`}
        />
      ) : (
        <p className="py-4 text-sm text-white/55">Registre carga e repetições deste exercício para ver esta medida.</p>
      )}
      {series.length === 1 && <p className="mt-2 text-xs text-white/55">Mais um treino com este exercício e a linha aparece.</p>}
    </section>
  );
}

export function BodySection({
  metrics,
  currentWeight,
  heightCm,
  onAdd
}: {
  metrics: ApiBodyMetric[];
  currentWeight: number | null | undefined;
  heightCm: number | null | undefined;
  onAdd: (payload: { weightKg: number; bodyFat?: number }) => Promise<string | null>;
}) {
  const [adding, setAdding] = useState(false);
  const [weight, setWeight] = useState("");
  const [bodyFat, setBodyFat] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const series = metrics
    .filter((metric) => metric.weightKg)
    .map((metric) => ({ label: formatShortDate(metric.measuredAt), value: metric.weightKg! }))
    .reverse();
  const latestFat = metrics.find((metric) => metric.bodyFat !== null)?.bodyFat;
  const bmi = currentWeight && heightCm ? currentWeight / (heightCm / 100) ** 2 : null;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const invalid =
      (weight.trim() ? checkOptionalRange(weight, "O peso", limits.weightKg, "kg") : "Informe o peso.") ??
      checkOptionalRange(bodyFat, "O percentual de gordura", limits.bodyFat, "%");

    if (invalid) {
      setError(invalid);
      return;
    }

    setSaving(true);
    const message = await onAdd({ weightKg: parseDecimal(weight)!, bodyFat: parseDecimal(bodyFat) ?? undefined });
    setSaving(false);

    if (message) {
      setError(message);
      return;
    }

    setWeight("");
    setBodyFat("");
    setAdding(false);
  }

  return (
    <section className="border-t border-white/[0.07] pt-5">
      <h3 className="text-sm font-medium text-white/80">Corpo</h3>
      <div className="mt-3 grid grid-cols-3 divide-x divide-white/[0.07] rounded-xl border border-white/[0.07]">
        <BodyStat label="Peso" value={currentWeight ? formatKg(currentWeight) : "--"} />
        <BodyStat label="Altura" value={heightCm ? `${(heightCm / 100).toFixed(2).replace(".", ",")} m` : "--"} />
        <BodyStat label={latestFat ? "Gordura" : "IMC"} value={latestFat ? `${latestFat}%` : bmi ? bmi.toFixed(1).replace(".", ",") : "--"} />
      </div>

      {series.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-xs text-white/55">Peso ao longo do tempo</p>
          <LineChart formatValue={formatKg} points={series} title="Peso ao longo do tempo" />
        </div>
      )}

      {adding ? (
        <form className="mt-4 space-y-3 rounded-xl border border-white/[0.08] p-4" onSubmit={submit}>
          <p className="text-sm font-medium">Registrar medida de hoje</p>
          <div className="grid grid-cols-2 gap-3">
            <NumberInput label="Peso (kg)" value={weight} onChange={setWeight} placeholder="Ex.: 72,5" />
            <NumberInput integerDigits={2} label="Gordura (%)" value={bodyFat} onChange={setBodyFat} placeholder="Opcional" />
          </div>
          {error && (
            <p className="text-sm text-red-300" role="alert">
              {error}
            </p>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              className="h-10 rounded-xl border border-white/10 text-sm font-medium text-white/80 transition hover:bg-white/[0.05]"
              onClick={() => {
                setAdding(false);
                setError("");
              }}
              type="button"
            >
              Cancelar
            </button>
            <button className="btn-primary flex h-10 items-center justify-center gap-2 rounded-xl text-sm font-semibold" disabled={saving} type="submit">
              {saving && <Loader2 className="animate-spin" size={16} />}
              Salvar
            </button>
          </div>
        </form>
      ) : (
        <button
          className="mt-3 h-10 w-full rounded-xl border border-white/10 text-sm font-medium text-white/85 transition hover:bg-white/[0.05]"
          onClick={() => setAdding(true)}
          type="button"
        >
          Registrar peso
        </button>
      )}
    </section>
  );
}

export function HistoryList({
  logs,
  byId,
  onDelete
}: {
  logs: ApiWorkoutLog[];
  byId: Map<number, Exercise>;
  onDelete: (logId: string) => Promise<boolean>;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? logs : logs.slice(0, 5);

  if (!logs.length) {
    return null;
  }

  return (
    <section className="border-t border-white/[0.07] pt-5">
      <h3 className="text-sm font-medium text-white/80">Histórico</h3>
      <ul className="mt-2 divide-y divide-white/[0.07]">
        {visible.map((log) => {
          const open = openId === log.id;
          const volume = logVolume(log);
          const grouped = new Map<number, typeof log.sets>();
          log.sets.forEach((set) => grouped.set(set.exerciseId, [...(grouped.get(set.exerciseId) ?? []), set]));

          return (
            <li key={log.id} className="py-3">
              <button
                aria-expanded={open}
                className="flex w-full items-start justify-between gap-3 text-left"
                onClick={() => setOpenId(open ? null : log.id)}
                type="button"
              >
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-medium">{logTitle(log)}</span>
                  <span className="block text-xs text-white/55">
                    {formatLongDate(log.performedAt)} · {log.durationMin ?? "--"} min · {countLabel(log.sets.length, "série")}
                    {volume ? ` · ${formatKg(Math.round(volume))}` : ""}
                  </span>
                </span>
                <ChevronDown className={`mt-1 shrink-0 text-white/55 transition ${open ? "rotate-180" : ""}`} size={16} />
              </button>

              {open && (
                <div className="mt-3 space-y-2 pl-1">
                  {[...grouped.entries()].map(([exerciseId, sets]) => (
                    <p key={exerciseId} className="flex justify-between gap-3 text-sm">
                      <span className="truncate text-white/75">{byId.get(exerciseId)?.nome ?? "Exercício"}</span>
                      <span className="shrink-0 tabular-nums text-white/60">
                        {sets.map((set) => (set.loadKg ? `${set.loadKg}×${set.reps ?? "-"}` : set.reps ? `${set.reps}` : "ok")).join(" · ")}
                      </span>
                    </p>
                  ))}
                  {confirmId === log.id ? (
                    <ConfirmPanel
                      busy={deleting}
                      confirmLabel="Apagar"
                      description="Este treino sai do histórico e das estatísticas."
                      title="Apagar este registro?"
                      onCancel={() => setConfirmId(null)}
                      onConfirm={async () => {
                        setDeleting(true);
                        await onDelete(log.id);
                        setDeleting(false);
                        setConfirmId(null);
                      }}
                    />
                  ) : (
                    <button
                      className="-ml-2 flex h-9 items-center gap-1.5 rounded-lg px-2 text-sm text-red-300/90 transition hover:bg-red-500/10"
                      onClick={() => setConfirmId(log.id)}
                      type="button"
                    >
                      <Trash2 size={15} />
                      Apagar registro
                    </button>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {logs.length > 5 && (
        <button
          className="mt-1 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-white/70 transition hover:bg-white/[0.04] hover:text-white"
          onClick={() => setShowAll((value) => !value)}
          type="button"
        >
          {showAll ? "Mostrar menos" : `Ver todos (${logs.length})`}
          <ChevronDown className={showAll ? "rotate-180" : ""} size={16} />
        </button>
      )}
    </section>
  );
}

function BodyStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-3 py-3">
      <p className="text-lg font-semibold tabular-nums">{value}</p>
      <p className="text-xs text-white/60">{label}</p>
    </div>
  );
}

function NumberInput({
  label,
  value,
  placeholder,
  integerDigits = 3,
  onChange
}: {
  label: string;
  value: string;
  placeholder: string;
  integerDigits?: number;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-white/55">{label}</span>
      <input
        className="glass-field h-10 w-full rounded-lg px-3 text-[15px] tabular-nums text-white outline-none placeholder:text-white/50"
        inputMode="decimal"
        onChange={(event) => onChange(decimalInput(event.target.value, integerDigits, 1))}
        placeholder={placeholder}
        value={value}
      />
    </label>
  );
}

const loadMemoryOptions: Array<{ id: LoadMemory; title: string; description: string }> = [
  {
    id: "workout",
    title: "Só do mesmo treino",
    description: "Usa o que você fez da última vez neste mesmo dia de treino. Bom quando a força cai ao longo da semana."
  },
  {
    id: "exercise",
    title: "De qualquer treino",
    description: "Usa a última vez que você fez o exercício, em qualquer dia da semana."
  }
];

export function ParametersPanel({
  memory,
  days,
  logs,
  byId,
  onChange
}: {
  memory: LoadMemory;
  days: WorkoutDay[];
  logs: ApiWorkoutLog[];
  byId: Map<number, Exercise>;
  onChange: (memory: LoadMemory) => void;
}) {
  const [dayId, setDayId] = useState(days[0]?.id ?? "");
  const [changed, setChanged] = useState(false);
  const day = days.find((item) => item.id === dayId) ?? days[0];
  const planWorkoutIds = new Set(days.map((item) => item.id));
  const scope = day ? loadScopeFor(memory, day, planWorkoutIds) : null;

  return (
    <section className="space-y-5">
      <div>
        <h3 className="text-base font-semibold">Carga sugerida no treino</h3>
        <p className="mt-1 text-sm leading-relaxed text-white/55">
          Ao começar um treino, carga e repetições já vêm preenchidas. Escolha de onde vêm esses valores.
        </p>
      </div>

      <div aria-label="Carga sugerida no treino" className="space-y-2" role="radiogroup">
        {loadMemoryOptions.map((option) => {
          const active = memory === option.id;

          return (
            <button
              key={option.id}
              aria-checked={active}
              className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${
                active ? "chip-active" : "border-white/[0.08] hover:border-white/20"
              }`}
              onClick={() => {
                onChange(option.id);
                setChanged(true);
              }}
              role="radio"
              type="button"
            >
              <span
                aria-hidden="true"
                className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border ${active ? "border-accent bg-accent text-on-accent" : "border-white/30"}`}
              >
                {active && <Check size={12} strokeWidth={3} />}
              </span>
              <span className="min-w-0">
                <span className="block text-[15px] font-medium">
                  {option.title}
                  {option.id === "workout" && <span className="ml-2 text-xs font-normal text-white/55">padrão</span>}
                </span>
                <span className="mt-0.5 block text-sm leading-relaxed text-white/55">{option.description}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="min-h-4 text-xs text-accent">
        {changed ? "Salvo. Já vale para o treino em andamento e para os próximos." : ""}
      </p>

      <div className="border-t border-white/[0.07] pt-5">
        <h3 className="text-sm font-medium text-white/80">Como fica no seu treino</h3>
        {day ? (
          <>
            <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1">
              {days.map((item) => (
                <button
                  key={item.id}
                  aria-pressed={item.id === day.id}
                  className={`shrink-0 rounded-xl border px-3.5 py-2 text-sm font-medium transition ${
                    item.id === day.id ? "chip-active" : "border-white/[0.08] text-white/60 hover:border-white/20 hover:text-white"
                  }`}
                  onClick={() => setDayId(item.id)}
                  type="button"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <p className="mt-3 truncate text-sm font-medium">{day.focus}</p>
            <ul className="mt-2 divide-y divide-white/[0.07]">
              {day.exercises
                .filter((item) => !isTimedPrescription(item.reps))
                .map((item) => {
                  const last = lastSetsFor(logs, item.exerciseId, scope);
                  const first = last?.sets[0];

                  return (
                    <li key={item.exerciseId} className="flex items-baseline justify-between gap-3 py-2.5">
                      <span className="min-w-0 truncate text-sm text-white/80">{byId.get(item.exerciseId)?.nome}</span>
                      {first ? (
                        <span className="shrink-0 text-right">
                          <span className="block text-sm font-medium tabular-nums">
                            {first.loadKg ? formatKg(first.loadKg) : "-"} × {first.reps ?? "-"}
                          </span>
                          <span className="block text-[11px] text-white/55">de {formatLongDate(last.performedAt)}</span>
                        </span>
                      ) : (
                        <span className="shrink-0 text-xs text-white/55">Sem registro ainda</span>
                      )}
                    </li>
                  );
                })}
            </ul>
          </>
        ) : (
          <p className="mt-2 text-sm text-white/55">Monte um treino para ver as cargas sugeridas.</p>
        )}
      </div>
    </section>
  );
}
