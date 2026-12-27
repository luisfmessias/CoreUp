import { normalizeText } from "@/lib/text";
import type { Exercise } from "@/types/fitness";

// Cada linha reúne palavras que as pessoas usam para a mesma coisa.
const synonymGroups = [
  ["abdomen", "abdominal", "abdominais", "abs", "barriga", "crunch", "core"],
  ["peito", "peitoral", "chest"],
  ["costas", "dorsal", "dorsais", "back"],
  ["ombro", "ombros", "deltoide", "deltoides"],
  ["biceps", "braco", "bracos"],
  ["triceps", "braco", "bracos"],
  ["quadriceps", "coxa", "perna", "pernas"],
  ["posterior", "isquiotibiais", "femoral", "perna", "pernas"],
  ["gluteo", "gluteos", "bumbum", "gluteus"],
  ["panturrilha", "panturrilhas", "batata", "gemeos", "perna", "pernas"],
  ["puxada", "pulldown", "pulley"],
  ["serrote", "remada unilateral"],
  ["agachamento", "squat"],
  ["levantamento terra", "deadlift"],
  ["romeno", "rdl", "stiff"],
  ["bulgaro", "bulgarian", "split squat"],
  ["barra fixa", "pull up", "chin up"],
  ["flexao tradicional", "flexao de braco", "push up", "apoio"],
  ["peck deck", "voador", "fly"],
  ["crucifixo", "fly"],
  ["hip thrust", "elevacao pelvica"],
  ["farmer walk", "caminhada do fazendeiro"],
  ["prancha", "plank"],
  ["polichinelo", "jumping jack"],
  ["bicicleta", "bike", "spinning"],
  ["remo", "rowing"],
  ["corda", "pular corda"],
  ["halteres", "halter", "dumbbell"],
  ["peso corporal", "calistenia", "sem equipamento"],
  ["cardio", "aerobico"],
  ["funcionais", "funcional"]
];

function buildSearchText(exercise: Exercise) {
  const base = normalizeText(`${exercise.nome} ${exercise.grupoMuscular} ${exercise.equipamento}`).replace(/[^a-z0-9]+/g, " ");
  const padded = ` ${base} `;
  const extra = synonymGroups.filter((group) => group.some((term) => padded.includes(` ${term} `))).flat();
  return `${padded}${extra.join(" ")} `;
}

export function buildSearchIndex(exercises: Exercise[]) {
  return new Map(exercises.map((exercise) => [exercise.id, buildSearchText(exercise)]));
}

const stopWords = new Set(["de", "da", "do", "na", "no", "com", "para", "e", "a", "o"]);

export function searchTokens(query: string) {
  const tokens = normalizeText(query).split(/[^a-z0-9]+/).filter(Boolean);
  const meaningful = tokens.filter((token) => !stopWords.has(token));
  return meaningful.length ? meaningful : tokens;
}

// Todas as palavras digitadas precisam aparecer no começo de alguma palavra do exercício, em qualquer ordem.
export function matchesSearch(text: string | undefined, tokens: string[]) {
  return tokens.every((token) => text?.includes(` ${token}`));
}

export function searchExercises(exercises: Exercise[], index: Map<number, string>, query: string) {
  const tokens = searchTokens(query);

  if (!tokens.length) {
    return exercises;
  }

  const inName = (exercise: Exercise) => matchesSearch(` ${normalizeText(exercise.nome).replace(/[^a-z0-9]+/g, " ")}`, tokens);
  const found = exercises.filter((exercise) => matchesSearch(index.get(exercise.id), tokens));

  // Quem tem o termo no próprio nome vem antes de quem só combinou por grupo ou sinônimo.
  return [...found.filter(inName), ...found.filter((exercise) => !inName(exercise))];
}
