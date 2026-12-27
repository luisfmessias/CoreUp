import type { Exercise, WorkoutDay, WorkoutExercise } from "@/types/fitness";
import { exerciseGuide } from "@/lib/exercise-guide";

export type TrainingGoal = "hipertrofia" | "forca" | "emagrecimento" | "saude";
export type TrainingLevel = "iniciante" | "intermediario" | "avancado";
export type TrainingPreset =
  | "ppl"
  | "superiores-inferiores"
  | "peito"
  | "costas"
  | "pernas"
  | "full-body"
  | "abc"
  | "abcd"
  | "abcde"
  | "gluteos"
  | "bracos"
  | "funcional"
  | "livre";

export type GeneratorPreferences = {
  goal: TrainingGoal;
  level: TrainingLevel;
  planPreset: TrainingPreset;
  daysPerWeek: number;
  minutesPerSession: number;
  availableEquipment: string[];
  favoriteExerciseIds: number[];
  loadMemory?: LoadMemory;
  // Meta de dias de treino por semana; sem valor, usa a quantidade de dias do plano.
  weeklyGoal?: number;
};

// "workout": a carga sugerida vem só do mesmo dia de treino; "exercise": de qualquer dia.
export type LoadMemory = "workout" | "exercise";

type DayBlueprint = {
  id: string;
  label: string;
  focus: string;
  groups: string[];
  intensity: WorkoutDay["intensity"];
  keepFocus?: boolean;
  needsCore?: boolean;
};

export type GeneratedPlan = {
  days: WorkoutDay[];
  coverage: Record<string, number>;
  notes: string[];
};

// Dias espalhados pela semana para dar descanso entre os treinos.
const dayLabelsByCount: Record<number, string[]> = {
  1: ["Seg"],
  2: ["Seg", "Qui"],
  3: ["Seg", "Qua", "Sex"],
  4: ["Seg", "Ter", "Qui", "Sex"],
  5: ["Seg", "Ter", "Qua", "Qui", "Sex"],
  6: ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"],
  7: ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]
};

const warmupSeconds = 5 * 60;
const setupSeconds = 90;
const minExercisesPerDay = 3;
const maxExercisesPerDay = 10;

const mustCoverGroups = ["Peito", "Costas", "Quadríceps", "Posterior de Coxa", "Glúteos", "Ombros", "Abdômen"];

const equipmentAliases: Record<string, string[]> = {
  Academia: [
    "Barra",
    "Barra W",
    "Trap bar",
    "Halteres",
    "Máquina",
    "Smith",
    "Polia",
    "Barra fixa",
    "Paralelas",
    "Anilha",
    "Peso corporal",
    "Elástico",
    "Kettlebell",
    "Medicine ball",
    "Corda",
    "Corda naval",
    "Roda abdominal",
    "Bola",
    "Esteira",
    "Bicicleta ergométrica",
    "Ergômetro",
    "Hand gripper"
  ],
  Casa: ["Peso corporal", "Elástico", "Halteres", "Kettlebell"],
  "Peso corporal": ["Peso corporal"],
  Halteres: ["Halteres", "Peso corporal"],
  Barra: ["Barra", "Peso corporal"],
  Polia: ["Polia", "Peso corporal"],
  "Máquina": ["Máquina", "Peso corporal"],
  Maquina: ["Máquina", "Peso corporal"]
};

export const generatorOptions = {
  goals: [
    { id: "hipertrofia", label: "Hipertrofia" },
    { id: "forca", label: "Força" },
    { id: "emagrecimento", label: "Emagrecimento" },
    { id: "saude", label: "Saúde geral" }
  ] satisfies Array<{ id: TrainingGoal; label: string }>,
  levels: [
    { id: "iniciante", label: "Iniciante" },
    { id: "intermediario", label: "Intermediário" },
    { id: "avancado", label: "Avançado" }
  ] satisfies Array<{ id: TrainingLevel; label: string }>,
  equipment: ["Academia", "Casa", "Peso corporal", "Halteres", "Barra", "Polia", "Máquina"],
  presets: [
    { id: "ppl", label: "Push Pull Legs" },
    { id: "superiores-inferiores", label: "Superiores / inferiores" },
    { id: "peito", label: "Foco em peito" },
    { id: "costas", label: "Foco em costas" },
    { id: "pernas", label: "Foco em pernas" },
    { id: "full-body", label: "Corpo inteiro" },
    { id: "abc", label: "ABC" },
    { id: "abcd", label: "ABCD" },
    { id: "abcde", label: "ABCDE" },
    { id: "gluteos", label: "Foco em glúteos" },
    { id: "bracos", label: "Foco em braços" },
    { id: "funcional", label: "Funcional e condicionamento" },
    { id: "livre", label: "Livre" }
  ] satisfies Array<{ id: TrainingPreset; label: string }>
};

export function generateWorkoutPlan(exercises: Exercise[], preferences: GeneratorPreferences): GeneratedPlan {
  const blueprints = ensureCore(getBlueprints(preferences));
  const labels = dayLabelsByCount[blueprints.length] ?? dayLabelsByCount[7];
  const usage: WeekUsage = { ids: new Set(), movements: new Map() };
  const favoriteIds = new Set(preferences.favoriteExerciseIds);
  const allowedEquipment = getAllowedEquipment(preferences.availableEquipment);
  const active = exercises.filter((exercise) => !exercise.arquivado);
  const available = active.filter((exercise) => allowedEquipment.has(exercise.equipamento));
  const byEquipment = available.length ? available : active;
  const candidates =
    preferences.level === "iniciante"
      ? byEquipment.filter((exercise) => exercise.nivel !== "Avançado" || favoriteIds.has(exercise.id))
      : byEquipment;

  const days = blueprints.map((blueprint, dayIndex): WorkoutDay => {
    const picked = pickDayExercises(candidates, blueprint, preferences, favoriteIds, usage);

    return {
      id: `gerado-${dayIndex + 1}`,
      label: labels[dayIndex] ?? `D${dayIndex + 1}`,
      focus: blueprint.keepFocus ? blueprint.focus : getWorkoutTitle(blueprint.groups, blueprint.focus),
      duration: `${estimateWorkoutMinutes(picked)} min`,
      intensity: blueprint.intensity,
      exercises: picked
    };
  });

  const coverage = summarizePlanCoverage(days, exercises);

  return {
    days,
    coverage,
    notes: buildPlanNotes(preferences, coverage, days.length)
  };
}

type WeekUsage = { ids: Set<number>; movements: Map<string, number> };

// Toda semana precisa de abdômen: quando a divisão não prevê, ele entra no dia de pernas ou no último dia.
function ensureCore(blueprints: DayBlueprint[]) {
  const planned = blueprints.findIndex((day) => day.groups.includes("Abdômen"));

  if (planned !== -1) {
    return blueprints.map((day, index) => (index === planned ? { ...day, needsCore: true } : day));
  }

  const legs = blueprints.findIndex((day) => day.groups.includes("Quadríceps"));
  const target = legs === -1 ? blueprints.length - 1 : legs;
  return blueprints.map((day, index) => (index === target ? { ...day, groups: [...day.groups, "Abdômen"], needsCore: true } : day));
}

function pickDayExercises(
  candidates: Exercise[],
  blueprint: DayBlueprint,
  preferences: GeneratorPreferences,
  favoriteIds: Set<number>,
  usage: WeekUsage
) {
  const groups = expandGroupsForGoal(blueprint.groups, preferences.goal);
  // Quem não pode ficar de fora por falta de tempo é escolhido logo depois dos dois primeiros grupos.
  const required = groups.filter((group) => (group === "Abdômen" && blueprint.needsCore) || (group === "Cardio" && preferences.goal === "emagrecimento"));
  const others = groups.filter((group) => !required.includes(group));
  const pickOrder = [...others.slice(0, 2), ...required, ...others.slice(2)];
  // Depois da primeira volta, só os grupos principais ganham mais exercícios.
  const mainGroups = groups.filter((group) => !accessoryGroups.has(group));
  const extraOrder = mainGroups.length ? mainGroups : groups;

  const budget = preferences.minutesPerSession * 60 - warmupSeconds;
  const picked: Array<{ exercise: Exercise; group: string; item: WorkoutExercise }> = [];
  const dayMovements = new Set<string>();
  const countByGroup = new Map<string, number>();
  let used = 0;

  const tryAdd = (group: string, allowVariation = false) => {
    const position = countByGroup.get(group) ?? 0;
    const blocked = allowVariation ? noMovements : dayMovements;
    const exercise = pickExercise(candidates, group, favoriteIds, usage, blocked, position, preferences.level);

    if (!exercise) {
      return "none" as const;
    }

    const item = prescribeExercise(exercise, preferences, position);
    const seconds = exerciseSeconds(item);

    if (picked.length >= minExercisesPerDay && used + seconds > budget) {
      return "full" as const;
    }

    const { movement } = exerciseGuide(exercise);
    picked.push({ exercise, group, item });
    dayMovements.add(movement);
    usage.ids.add(exercise.id);
    usage.movements.set(movement, (usage.movements.get(movement) ?? 0) + 1);
    countByGroup.set(group, position + 1);
    used += seconds;
    return "added" as const;
  };

  let full = false;

  for (const group of pickOrder) {
    if (tryAdd(group) === "full") {
      full = true;
      break;
    }
  }

  while (!full && picked.length < maxExercisesPerDay) {
    let added = false;

    for (const group of extraOrder) {
      if (picked.length >= maxExercisesPerDay) {
        break;
      }

      const result = tryAdd(group);

      if (result === "full") {
        full = true;
        break;
      }

      added ||= result === "added";
    }

    if (!added) {
      break;
    }
  }

  // Com pouco equipamento pode faltar exercício: completa com abdômen e funcionais e, se ainda
  // sobrar muito tempo, aceita variações do mesmo movimento.
  for (const group of complementGroups) {
    if (!full && picked.length < 4) {
      full = tryAdd(group) === "full";
    }
  }

  for (const group of [...extraOrder, ...extraOrder]) {
    if (!full && picked.length < maxExercisesPerDay && used < budget * 0.7) {
      full = tryAdd(group, true) === "full";
    }
  }

  // Na execução, os grupos seguem a ordem do dia, com abdômen e cardio no final.
  const rank = (group: string) => (groups.indexOf(group) + 50) % 50 + (accessoryGroups.has(group) ? 100 : 0) + (group === "Cardio" ? 100 : 0);
  return [...picked].sort((a, b) => rank(a.group) - rank(b.group)).map(({ item }) => item);
}

const accessoryGroups = new Set(["Abdômen", "Cardio", "Antebraço", "Panturrilhas"]);
const complementGroups = ["Abdômen", "Corpo Inteiro / Funcionais", "Abdômen", "Corpo Inteiro / Funcionais"];
const compoundFirstGroups = new Set(["Peito", "Costas", "Ombros", "Quadríceps", "Posterior de Coxa", "Glúteos"]);
const steadyCardio = new Set(["corrida", "bicicleta", "cardio-maquina"]);
const heavyMovements = new Set([
  "supino-reto",
  "supino-inclinado",
  "supino-declinado",
  "agachamento",
  "leg-press",
  "levantamento-terra",
  "levantamento-romeno",
  "desenvolvimento",
  "remada-inclinada",
  "puxada-vertical",
  "hip-thrust"
]);
const noMovements = new Set<string>();

function upperBound(value: string) {
  const numbers = value.match(/\d+/g)?.map(Number) ?? [];
  return numbers.length ? Math.max(...numbers) : 0;
}

// Tempo de um exercício: execução das séries, pausas e a troca de aparelho.
export function exerciseSeconds(item: { sets: number; reps: string; rest: string }) {
  const amount = upperBound(item.reps) || 10;
  const work = /min\s*$/i.test(item.reps) ? amount * 60 : /\d\s*s\s*$/i.test(item.reps) ? amount : amount * 4;
  const rest = Number.parseInt(item.rest, 10) || 0;
  const sets = Math.max(1, item.sets || 1);
  return sets * work + (sets - 1) * rest + setupSeconds;
}

export function estimateWorkoutMinutes(items: Array<{ sets: number; reps: string; rest: string }>) {
  const seconds = warmupSeconds + items.reduce((total, item) => total + exerciseSeconds(item), 0);
  return Math.max(10, Math.round(seconds / 60 / 5) * 5);
}

export function getEquipmentList(exercises: Exercise[]) {
  return Array.from(new Set(exercises.map((exercise) => exercise.equipamento))).sort((a, b) => a.localeCompare(b));
}

function getBlueprints(preferences: GeneratorPreferences): DayBlueprint[] {
  const daysPerWeek = Math.min(Math.max(preferences.daysPerWeek, 1), 7);

  if (daysPerWeek === 1) {
    return [singleFullBody];
  }

  const presetBlueprints = getPresetBlueprints(preferences.planPreset, daysPerWeek);

  if (presetBlueprints.length) {
    return presetBlueprints;
  }

  const blueprints: Record<number, DayBlueprint[]> = {
    2: [
      { id: "full-a", label: "Seg", focus: "Corpo todo A", groups: ["Quadríceps", "Peito", "Costas", "Glúteos", "Abdômen"], intensity: "Moderado" },
      { id: "full-b", label: "Qui", focus: "Corpo todo B", groups: ["Posterior de Coxa", "Ombros", "Costas", "Peito", "Panturrilhas"], intensity: "Moderado" }
    ],
    3: [
      { id: "upper", label: "Seg", focus: "Superiores", groups: ["Peito", "Costas", "Ombros", "Bíceps", "Tríceps"], intensity: "Moderado" },
      { id: "lower", label: "Qua", focus: "Inferiores", groups: ["Quadríceps", "Posterior de Coxa", "Glúteos", "Panturrilhas", "Abdômen"], intensity: "Forte" },
      { id: "full", label: "Sex", focus: "Corpo todo", groups: ["Costas", "Peito", "Quadríceps", "Glúteos", "Abdômen"], intensity: "Moderado" }
    ],
    4: [
      { id: "push", label: "Seg", focus: "Empurrar", groups: ["Peito", "Ombros", "Tríceps"], intensity: "Forte" },
      { id: "legs-a", label: "Ter", focus: "Pernas A", groups: ["Quadríceps", "Glúteos", "Panturrilhas", "Abdômen"], intensity: "Forte" },
      { id: "pull", label: "Qui", focus: "Puxar", groups: ["Costas", "Bíceps", "Antebraço"], intensity: "Moderado" },
      { id: "legs-b", label: "Sex", focus: "Pernas B", groups: ["Posterior de Coxa", "Glúteos", "Quadríceps", "Abdômen"], intensity: "Moderado" }
    ],
    5: [
      { id: "push", label: "Seg", focus: "Peito, ombro e tríceps", groups: ["Peito", "Ombros", "Tríceps"], intensity: "Forte" },
      { id: "pull", label: "Ter", focus: "Costas e bíceps", groups: ["Costas", "Bíceps", "Antebraço"], intensity: "Forte" },
      { id: "legs", label: "Qua", focus: "Pernas", groups: ["Quadríceps", "Posterior de Coxa", "Glúteos", "Panturrilhas"], intensity: "Forte" },
      { id: "upper", label: "Qui", focus: "Superiores leve", groups: ["Costas", "Peito", "Ombros", "Abdômen"], intensity: "Moderado" },
      { id: "full", label: "Sex", focus: "Corpo todo", groups: ["Glúteos", "Quadríceps", "Costas", "Cardio", "Abdômen"], intensity: "Moderado" }
    ],
    6: [
      { id: "push", label: "Seg", focus: "Peito, ombro e tríceps", groups: ["Peito", "Ombros", "Tríceps"], intensity: "Forte" },
      { id: "pull", label: "Ter", focus: "Costas e bíceps", groups: ["Costas", "Bíceps", "Antebraço"], intensity: "Forte" },
      { id: "legs", label: "Qua", focus: "Pernas", groups: ["Quadríceps", "Posterior de Coxa", "Glúteos", "Panturrilhas"], intensity: "Forte" },
      { id: "push-b", label: "Qui", focus: "Peito, ombro e tríceps", groups: ["Peito", "Ombros", "Tríceps"], intensity: "Moderado" },
      { id: "pull-b", label: "Sex", focus: "Costas e bíceps", groups: ["Costas", "Bíceps", "Antebraço"], intensity: "Moderado" },
      { id: "legs-b", label: "Sáb", focus: "Pernas", groups: ["Posterior de Coxa", "Glúteos", "Quadríceps", "Abdômen"], intensity: "Moderado" }
    ]
  };

  if (daysPerWeek === 7) {
    return [...blueprints[6], recoveryDay];
  }

  return blueprints[Math.max(daysPerWeek, 2)];
}

const singleFullBody: DayBlueprint = {
  id: "full",
  label: "Seg",
  focus: "Corpo todo",
  groups: ["Quadríceps", "Peito", "Costas", "Posterior de Coxa", "Abdômen", "Ombros"],
  intensity: "Moderado",
  keepFocus: true
};

const recoveryDay: DayBlueprint = {
  id: "recovery",
  label: "Dom",
  focus: "Recuperação ativa",
  groups: ["Abdômen", "Cardio", "Corpo Inteiro / Funcionais"],
  intensity: "Leve"
};

const presetBlueprints: Record<TrainingPreset, DayBlueprint[]> = {
  ppl: [
    { id: "push", label: "Seg", focus: "Push", groups: ["Peito", "Ombros", "Tríceps"], intensity: "Forte" },
    { id: "pull", label: "Ter", focus: "Pull", groups: ["Costas", "Bíceps", "Antebraço"], intensity: "Forte" },
    { id: "legs", label: "Qua", focus: "Legs", groups: ["Quadríceps", "Posterior de Coxa", "Glúteos", "Panturrilhas"], intensity: "Forte" },
    { id: "push-b", label: "Qui", focus: "Push B", groups: ["Peito", "Ombros", "Tríceps"], intensity: "Moderado" },
    { id: "pull-b", label: "Sex", focus: "Pull B", groups: ["Costas", "Bíceps", "Antebraço"], intensity: "Moderado" },
    { id: "legs-b", label: "Sáb", focus: "Legs B", groups: ["Posterior de Coxa", "Glúteos", "Quadríceps", "Panturrilhas"], intensity: "Moderado" }
  ],
  "superiores-inferiores": [
    { id: "upper-a", label: "Seg", focus: "Superiores A", groups: ["Peito", "Costas", "Ombros", "Bíceps", "Tríceps"], intensity: "Forte" },
    { id: "lower-a", label: "Ter", focus: "Inferiores A", groups: ["Quadríceps", "Posterior de Coxa", "Glúteos", "Panturrilhas"], intensity: "Forte" },
    { id: "upper-b", label: "Qui", focus: "Superiores B", groups: ["Costas", "Peito", "Ombros", "Antebraço"], intensity: "Moderado" },
    { id: "lower-b", label: "Sex", focus: "Inferiores B", groups: ["Glúteos", "Posterior de Coxa", "Quadríceps", "Abdômen"], intensity: "Moderado" },
    { id: "core", label: "Sáb", focus: "Complementar", groups: ["Abdômen", "Cardio", "Corpo Inteiro / Funcionais"], intensity: "Leve" }
  ],
  peito: [
    { id: "chest-a", label: "Seg", focus: "Peito", groups: ["Peito", "Ombros", "Tríceps"], intensity: "Forte" },
    { id: "back", label: "Ter", focus: "Costas", groups: ["Costas", "Bíceps", "Antebraço"], intensity: "Moderado" },
    { id: "legs", label: "Qua", focus: "Pernas", groups: ["Quadríceps", "Posterior de Coxa", "Glúteos"], intensity: "Forte" },
    { id: "chest-b", label: "Qui", focus: "Peito", groups: ["Peito", "Ombros", "Tríceps"], intensity: "Moderado" },
    { id: "full", label: "Sex", focus: "Peito, costas e abdômen", groups: ["Costas", "Peito", "Abdômen"], intensity: "Leve" }
  ],
  costas: [
    { id: "back-a", label: "Seg", focus: "Costas", groups: ["Costas", "Bíceps", "Antebraço"], intensity: "Forte" },
    { id: "push", label: "Ter", focus: "Peito", groups: ["Peito", "Ombros", "Tríceps"], intensity: "Moderado" },
    { id: "legs", label: "Qua", focus: "Pernas", groups: ["Quadríceps", "Posterior de Coxa", "Glúteos"], intensity: "Forte" },
    { id: "back-b", label: "Qui", focus: "Costas", groups: ["Costas", "Bíceps", "Antebraço"], intensity: "Moderado" },
    { id: "core", label: "Sex", focus: "Centro", groups: ["Abdômen", "Cardio"], intensity: "Leve" }
  ],
  pernas: [
    { id: "legs-a", label: "Seg", focus: "Pernas", groups: ["Quadríceps", "Glúteos", "Panturrilhas"], intensity: "Forte" },
    { id: "upper", label: "Ter", focus: "Superiores", groups: ["Peito", "Costas", "Ombros"], intensity: "Moderado" },
    { id: "legs-b", label: "Qua", focus: "Pernas", groups: ["Posterior de Coxa", "Glúteos", "Abdômen"], intensity: "Forte" },
    { id: "pull", label: "Qui", focus: "Costas", groups: ["Costas", "Bíceps", "Antebraço"], intensity: "Moderado" },
    { id: "legs-c", label: "Sex", focus: "Pernas", groups: ["Quadríceps", "Posterior de Coxa", "Panturrilhas"], intensity: "Moderado" }
  ],
  "full-body": [
    { id: "full-a", label: "Seg", focus: "Corpo todo A", groups: ["Quadríceps", "Peito", "Costas", "Ombros", "Abdômen"], intensity: "Moderado", keepFocus: true },
    { id: "full-b", label: "Ter", focus: "Corpo todo B", groups: ["Posterior de Coxa", "Glúteos", "Costas", "Peito", "Panturrilhas"], intensity: "Moderado", keepFocus: true },
    { id: "full-c", label: "Qua", focus: "Corpo todo C", groups: ["Quadríceps", "Ombros", "Costas", "Bíceps", "Tríceps"], intensity: "Moderado", keepFocus: true }
  ],
  abc: [
    { id: "a", label: "Seg", focus: "Treino A: peito e tríceps", groups: ["Peito", "Tríceps"], intensity: "Forte", keepFocus: true },
    { id: "b", label: "Ter", focus: "Treino B: costas e bíceps", groups: ["Costas", "Bíceps"], intensity: "Forte", keepFocus: true },
    { id: "c", label: "Qua", focus: "Treino C: pernas e ombros", groups: ["Quadríceps", "Posterior de Coxa", "Glúteos", "Ombros"], intensity: "Forte", keepFocus: true }
  ],
  abcd: [
    { id: "a", label: "Seg", focus: "Treino A: peito e tríceps", groups: ["Peito", "Tríceps"], intensity: "Forte", keepFocus: true },
    { id: "b", label: "Ter", focus: "Treino B: costas e bíceps", groups: ["Costas", "Bíceps"], intensity: "Forte", keepFocus: true },
    { id: "c", label: "Qua", focus: "Treino C: pernas", groups: ["Quadríceps", "Posterior de Coxa", "Glúteos", "Panturrilhas"], intensity: "Forte", keepFocus: true },
    { id: "d", label: "Qui", focus: "Treino D: ombros e abdômen", groups: ["Ombros", "Abdômen", "Antebraço"], intensity: "Moderado", keepFocus: true }
  ],
  abcde: [
    { id: "a", label: "Seg", focus: "Peito", groups: ["Peito"], intensity: "Forte", keepFocus: true },
    { id: "b", label: "Ter", focus: "Costas", groups: ["Costas"], intensity: "Forte", keepFocus: true },
    { id: "c", label: "Qua", focus: "Pernas", groups: ["Quadríceps", "Posterior de Coxa", "Glúteos", "Panturrilhas"], intensity: "Forte", keepFocus: true },
    { id: "d", label: "Qui", focus: "Ombros e abdômen", groups: ["Ombros", "Abdômen"], intensity: "Moderado", keepFocus: true },
    { id: "e", label: "Sex", focus: "Braços", groups: ["Bíceps", "Tríceps", "Antebraço"], intensity: "Moderado", keepFocus: true }
  ],
  gluteos: [
    { id: "glutes-a", label: "Seg", focus: "Glúteos e posterior", groups: ["Glúteos", "Posterior de Coxa"], intensity: "Forte", keepFocus: true },
    { id: "upper", label: "Ter", focus: "Superiores", groups: ["Peito", "Costas", "Ombros"], intensity: "Moderado", keepFocus: true },
    { id: "glutes-b", label: "Qua", focus: "Glúteos e quadríceps", groups: ["Glúteos", "Quadríceps", "Panturrilhas"], intensity: "Forte", keepFocus: true },
    { id: "pull", label: "Qui", focus: "Costas e braços", groups: ["Costas", "Bíceps", "Tríceps"], intensity: "Moderado", keepFocus: true },
    { id: "glutes-c", label: "Sex", focus: "Glúteos e abdômen", groups: ["Glúteos", "Abdômen"], intensity: "Moderado", keepFocus: true }
  ],
  bracos: [
    { id: "arms-a", label: "Seg", focus: "Braços", groups: ["Bíceps", "Tríceps", "Antebraço"], intensity: "Forte", keepFocus: true },
    { id: "legs", label: "Ter", focus: "Pernas", groups: ["Quadríceps", "Posterior de Coxa", "Glúteos"], intensity: "Forte", keepFocus: true },
    { id: "upper", label: "Qua", focus: "Peito e costas", groups: ["Peito", "Costas"], intensity: "Moderado", keepFocus: true },
    { id: "arms-b", label: "Qui", focus: "Braços", groups: ["Tríceps", "Bíceps", "Antebraço"], intensity: "Moderado", keepFocus: true },
    { id: "shoulders", label: "Sex", focus: "Ombros e abdômen", groups: ["Ombros", "Abdômen"], intensity: "Moderado", keepFocus: true }
  ],
  funcional: [
    { id: "func-a", label: "Seg", focus: "Funcional e cardio", groups: ["Corpo Inteiro / Funcionais", "Cardio", "Abdômen"], intensity: "Moderado", keepFocus: true },
    { id: "strength", label: "Ter", focus: "Força geral", groups: ["Quadríceps", "Costas", "Peito", "Glúteos"], intensity: "Moderado", keepFocus: true },
    { id: "func-b", label: "Qua", focus: "Funcional e cardio", groups: ["Corpo Inteiro / Funcionais", "Glúteos", "Cardio"], intensity: "Moderado", keepFocus: true }
  ],
  livre: []
};

function getPresetBlueprints(preset: TrainingPreset, daysPerWeek: number): DayBlueprint[] {
  const base = presetBlueprints[preset];

  if (!base.length) {
    return [];
  }

  const trainingDays = daysPerWeek === 7 ? 6 : daysPerWeek;
  const days = Array.from({ length: trainingDays }, (_, index) => {
    const blueprint = base[index % base.length];
    return index < base.length ? blueprint : { ...blueprint, id: `${blueprint.id}-${index}`, intensity: "Moderado" as const };
  });

  return daysPerWeek === 7 ? [...days, recoveryDay] : days;
}

function getWorkoutTitle(groups: string[], fallback: string) {
  const has = (...names: string[]) => names.every((name) => groups.includes(name));
  const upper = ["Peito", "Costas", "Ombros"].some((group) => groups.includes(group));
  const lower = ["Quadríceps", "Posterior de Coxa", "Glúteos"].some((group) => groups.includes(group));

  if (groups.length === 1) {
    return groups[0];
  }

  if (upper && lower) {
    return fallback;
  }

  if (has("Peito", "Costas")) {
    return groups.length === 3 && has("Ombros") ? "Peito, costas e ombros" : fallback;
  }

  if (has("Peito", "Ombros", "Tríceps")) {
    return "Peito, ombro e tríceps";
  }

  if (has("Costas", "Bíceps")) {
    return has("Antebraço") ? "Costas, bíceps e antebraço" : "Costas e bíceps";
  }

  if (has("Quadríceps", "Posterior de Coxa")) {
    return has("Glúteos") ? "Quadríceps, posterior e glúteos" : "Quadríceps e posterior";
  }

  return fallback;
}

function expandGroupsForGoal(groups: string[], goal: TrainingGoal) {
  if (goal === "emagrecimento") {
    return Array.from(new Set([...groups, "Cardio", "Corpo Inteiro / Funcionais"]));
  }

  if (goal === "saude") {
    return Array.from(new Set([...groups, "Abdômen"]));
  }

  return groups;
}

function getAllowedEquipment(selectedEquipment: string[]) {
  const selected = selectedEquipment.length ? selectedEquipment : ["Academia"];
  const allowed = new Set<string>();

  selected.forEach((equipment) => {
    (equipmentAliases[equipment] ?? [equipment]).forEach((item) => allowed.add(item));
  });

  return allowed;
}

function pickExercise(
  exercises: Exercise[],
  group: string,
  favoriteIds: Set<number>,
  usage: WeekUsage,
  dayMovements: Set<string>,
  position: number,
  level: TrainingLevel
) {
  // Um movimento só aparece uma vez por dia; variações dele ficam para outro dia da semana.
  const pool = exercises.filter(
    (exercise) =>
      exercise.grupoMuscular === group && !usage.ids.has(exercise.id) && !dayMovements.has(exerciseGuide(exercise).movement)
  );

  return pool
    .map((exercise) => ({ exercise, score: getExerciseScore(exercise, favoriteIds, usage, position, level) }))
    .sort((a, b) => b.score - a.score || a.exercise.id - b.exercise.id)[0]?.exercise;
}

function getExerciseScore(exercise: Exercise, favoriteIds: Set<number>, usage: WeekUsage, position: number, level: TrainingLevel) {
  const guide = exerciseGuide(exercise);
  let score = favoriteIds.has(exercise.id) ? 80 : 0;

  if (position === 0 && guide.compound && compoundFirstGroups.has(exercise.grupoMuscular)) {
    score += 16;
  }

  if (level !== "iniciante" && exercise.equipamento !== "Peso corporal" && compoundFirstGroups.has(exercise.grupoMuscular)) {
    score += 4;
  }

  if (level === "iniciante" && exercise.nivel === "Iniciante") {
    score += 8;
  }

  if (level === "intermediario" && exercise.nivel === "Avançado") {
    score -= 12;
  }

  // O exercício principal pode repetir o padrão em outro dia; os complementares variam.
  return position === 0 ? score : score - 6 * (usage.movements.get(guide.movement) ?? 0);
}

const goalPrescription: Record<TrainingGoal, { compound: [string, number]; isolation: [string, number] }> = {
  hipertrofia: { compound: ["8-10", 90], isolation: ["10-15", 60] },
  forca: { compound: ["6-8", 120], isolation: ["8-12", 75] },
  emagrecimento: { compound: ["12-15", 60], isolation: ["12-15", 45] },
  saude: { compound: ["10-12", 75], isolation: ["12-15", 60] }
};

function prescribeExercise(exercise: Exercise, preferences: GeneratorPreferences, position: number): WorkoutExercise {
  const guide = exerciseGuide(exercise);
  const group = exercise.grupoMuscular;
  const beginner = preferences.level === "iniciante";
  const base = { exerciseId: exercise.id, note: favoriteNote(exercise.id, preferences.favoriteExerciseIds) };

  if (group === "Cardio" && steadyCardio.has(guide.movement)) {
    return { ...base, sets: 1, reps: beginner ? "8 min" : "10 min", rest: "60s" };
  }

  if (guide.timed) {
    return { ...base, sets: beginner ? 2 : 3, reps: beginner ? "20-30s" : "30-45s", rest: "45s" };
  }

  if (["Abdômen", "Panturrilhas", "Antebraço"].includes(group)) {
    return { ...base, sets: beginner ? 2 : 3, reps: "12-20", rest: "45s" };
  }

  const shortSession = preferences.minutesPerSession <= 40;
  const heavy =
    preferences.goal === "forca" &&
    position === 0 &&
    heavyMovements.has(guide.movement) &&
    exercise.equipamento !== "Peso corporal";

  if (heavy && !beginner) {
    return { ...base, sets: shortSession ? 3 : 5, reps: "4-6", rest: "150s" };
  }

  const [reps, rest] = goalPrescription[preferences.goal][guide.compound ? "compound" : "isolation"];
  // O exercício principal do grupo leva mais séries que os complementares.
  const main = position === 0 && guide.compound;
  const fullSets = beginner ? (main ? 3 : 2) : preferences.level === "avancado" ? (guide.compound ? 4 : 3) : main ? 4 : 3;
  return { ...base, sets: shortSession ? Math.min(3, fullSets) : fullSets, reps, rest: `${rest}s` };
}

function favoriteNote(exerciseId: number, favorites: number[]) {
  return favorites.includes(exerciseId) ? "Favorito do aluno" : undefined;
}

export function summarizePlanCoverage(days: WorkoutDay[], exercises: Exercise[]) {
  const byId = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  return days.reduce<Record<string, number>>((summary, day) => {
    day.exercises.forEach((item) => {
      const group = byId.get(item.exerciseId)?.grupoMuscular;

      if (group) {
        summary[group] = (summary[group] ?? 0) + (item.sets ?? 0);
      }
    });

    return summary;
  }, {});
}

export function buildPlanNotes(preferences: GeneratorPreferences, coverage: Record<string, number>, trainingDays: number) {
  const missing = mustCoverGroups.filter((group) => !coverage[group]);
  const daysLabel = `${trainingDays} ${trainingDays === 1 ? "dia" : "dias"}`;
  const notes = [
    trainingDays === 1
      ? "Com 1 dia de treino na semana, a sessão junta os principais grupos musculares."
      : `Os ${daysLabel} de treino dividem os grupos musculares para dar tempo de recuperação.`,
    "Use carga que deixe 1 a 3 repetições em reserva na maior parte das séries."
  ];

  if (trainingDays >= 2) {
    notes.push("A semana cumpre a recomendação mínima de fortalecimento em pelo menos 2 dias.");
  }

  if (missing.length) {
    notes.push(`Esta semana não tem exercícios para: ${missing.join(", ")}. Para incluir, aumente os dias ou edite o treino.`);
  }

  if (preferences.goal === "emagrecimento") {
    notes.push("Para emagrecimento, combine o treino com passos, cardio leve e ajuste alimentar.");
  }

  return notes;
}
