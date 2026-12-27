import type { Exercise, WorkoutDay } from "@/types/fitness";

export function exerciseMap(exercises: Exercise[]) {
  return new Map(exercises.map((exercise) => [exercise.id, exercise]));
}

const weekdayLabels = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

// Treino de hoje ou, em dia de descanso, o próximo da semana.
export function getNextWorkout(plan: WorkoutDay[], now = new Date()) {
  for (let offset = 0; offset < 7; offset += 1) {
    const label = weekdayLabels[(now.getDay() + offset) % 7];
    const day = plan.find((item) => item.label === label);

    if (day) {
      return { day, isToday: offset === 0 };
    }
  }

  return plan[0] ? { day: plan[0], isToday: false } : null;
}

export function summarizeGroups(exercises: Exercise[]) {
  return exercises.reduce<Record<string, number>>((groups, exercise) => {
    groups[exercise.grupoMuscular] = (groups[exercise.grupoMuscular] ?? 0) + 1;
    return groups;
  }, {});
}
