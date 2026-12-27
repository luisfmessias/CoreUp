import type { TrainingGoal, TrainingLevel, TrainingPreset } from "@/lib/workout-generator";
import type { WorkoutDay } from "@/types/fitness";
import plans from "@/data/reviewable-plans.json";

// Não mude a key de um treino existente: é ela que liga as avaliações gravadas no banco.
export type ReviewableWorkout = {
  key: string;
  name: string;
  preset: TrainingPreset;
  goal: TrainingGoal;
  level: TrainingLevel;
  daysPerWeek: number;
  minutesPerSession: number;
};

// O conteúdo fica fixo em reviewable-plans.json para a avaliação valer sempre para o mesmo treino,
// mesmo que o gerador mude. Ao trocar os exercícios, atualize a data abaixo: avaliações anteriores
// a ela aparecem marcadas como feitas sobre a versão antiga.
export const reviewablePlansRevisedAt = "2026-12-27T00:00:00-03:00";

export const reviewablePlans = plans as Record<string, WorkoutDay[]>;

export const reviewableWorkouts: ReviewableWorkout[] = [
  { key: "ppl-hipertrofia", name: "Push Pull Legs", preset: "ppl", goal: "hipertrofia", level: "intermediario", daysPerWeek: 5, minutesPerSession: 50 },
  { key: "superiores-inferiores-forca", name: "Superiores / inferiores", preset: "superiores-inferiores", goal: "forca", level: "avancado", daysPerWeek: 4, minutesPerSession: 60 },
  { key: "pernas-hipertrofia", name: "Foco em pernas", preset: "pernas", goal: "hipertrofia", level: "intermediario", daysPerWeek: 5, minutesPerSession: 55 },
  { key: "livre-emagrecimento", name: "Corpo todo para emagrecimento", preset: "full-body", goal: "emagrecimento", level: "iniciante", daysPerWeek: 3, minutesPerSession: 45 },
  { key: "peito-avancado", name: "Foco em peito", preset: "peito", goal: "hipertrofia", level: "avancado", daysPerWeek: 5, minutesPerSession: 60 },
  { key: "costas-saude", name: "Foco em costas", preset: "costas", goal: "saude", level: "iniciante", daysPerWeek: 3, minutesPerSession: 40 },
  { key: "livre-saude-2dias", name: "Corpo todo em 2 dias", preset: "livre", goal: "saude", level: "intermediario", daysPerWeek: 2, minutesPerSession: 40 },
  { key: "ppl-forca-avancado", name: "Push Pull Legs para força", preset: "ppl", goal: "forca", level: "avancado", daysPerWeek: 4, minutesPerSession: 60 }
];

export const reviewableWorkoutKeys = new Set(reviewableWorkouts.map((workout) => workout.key));
