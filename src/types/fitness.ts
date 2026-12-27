export type Exercise = {
  id: number;
  nome: string;
  grupoMuscular: string;
  equipamento: string;
  nivel: string;
  // Duplicata fora da biblioteca: só existe para planos e históricos antigos continuarem com nome.
  arquivado?: boolean;
};

export type WorkoutExercise = {
  exerciseId: number;
  sets: number;
  reps: string;
  rest: string;
  note?: string;
};

export type WorkoutDay = {
  id: string;
  label: string;
  focus: string;
  duration: string;
  intensity: "Leve" | "Moderado" | "Forte";
  exercises: WorkoutExercise[];
};
