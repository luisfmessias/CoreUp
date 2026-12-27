import { NextRequest } from "next/server";
import { buildSearchIndex, searchExercises } from "@/lib/exercise-search";
import { activeExerciseList, normalizeText } from "@/lib/exercises";
import { json } from "@/lib/http";

const searchIndex = buildSearchIndex(activeExerciseList);

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const group = normalizeText(searchParams.get("grupoMuscular") ?? "");
  const level = normalizeText(searchParams.get("nivel") ?? "");

  const exercises = searchExercises(activeExerciseList, searchIndex, query).filter((exercise) => {
    const matchesGroup = group ? normalizeText(exercise.grupoMuscular) === group : true;
    const matchesLevel = level ? normalizeText(exercise.nivel) === level : true;

    return matchesGroup && matchesLevel;
  });

  return json({
    total: exercises.length,
    exercises
  });
}
