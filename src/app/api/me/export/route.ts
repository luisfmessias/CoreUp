import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { findExercise } from "@/lib/exercises";
import { json, unauthorized } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const exerciseName = (id: number) => findExercise(id)?.nome ?? `Exercício ${id}`;

// Portabilidade da LGPD: tudo que está ligado à conta, menos senha, sessões e tokens.
export async function GET(request: NextRequest) {
  const user = await getCurrentUser(request);

  if (!user) {
    return unauthorized();
  }

  const where = { userId: user.id };
  const [workouts, history, bodyMetrics, requests, reviews, notifications] = await Promise.all([
    prisma.workout.findMany({ where, include: { exercises: { orderBy: { order: "asc" } } }, orderBy: { weekday: "asc" } }),
    prisma.workoutLog.findMany({
      where,
      include: { sets: { orderBy: [{ exerciseId: "asc" }, { setNumber: "asc" }] } },
      orderBy: { performedAt: "desc" }
    }),
    prisma.bodyMetric.findMany({ where, orderBy: { measuredAt: "desc" } }),
    prisma.professionalRequest.findMany({ where, orderBy: { createdAt: "desc" } }),
    prisma.workoutReview.findMany({ where: { professionalId: user.id }, orderBy: { createdAt: "desc" } }),
    prisma.notification.findMany({ where, orderBy: { createdAt: "desc" } })
  ]);

  const response = json({
    geradoEm: new Date(),
    conta: {
      nome: user.name,
      email: user.email,
      emailConfirmadoEm: user.emailVerifiedAt,
      alturaCm: user.heightCm,
      pesoKg: user.weightKg,
      tipo: user.accountType,
      avatar: user.avatar,
      preferencias: user.preferences,
      politicaAceitaEm: user.privacyAcceptedAt,
      criadaEm: user.createdAt
    },
    plano: workouts.map((workout) => ({
      nome: workout.title,
      dia: workout.weekday,
      intensidade: workout.intensity,
      duracaoMin: workout.durationMin,
      observacoes: workout.notes,
      exercicios: workout.exercises.map((item) => ({
        nome: exerciseName(item.exerciseId),
        series: item.sets,
        repeticoes: item.reps,
        pausaSegundos: item.restSeconds,
        cargaKg: item.loadKg,
        observacoes: item.notes
      }))
    })),
    historico: history.map((log) => ({
      treino: log.title,
      data: log.performedAt,
      duracaoMin: log.durationMin,
      observacoes: log.notes,
      series: log.sets.map((set) => ({
        exercicio: exerciseName(set.exerciseId),
        numero: set.setNumber,
        repeticoes: set.reps,
        cargaKg: set.loadKg,
        concluida: set.done
      }))
    })),
    medidas: bodyMetrics.map((metric) => ({
      data: metric.measuredAt,
      pesoKg: metric.weightKg,
      alturaCm: metric.heightCm,
      gorduraPercentual: metric.bodyFat,
      observacoes: metric.notes
    })),
    solicitacoesProfissionais: requests.map((item) => ({
      nome: item.fullName,
      cref: `${item.crefNumber}/${item.crefState}`,
      especialidade: item.specialty,
      formacao: item.education,
      situacao: item.status,
      motivo: item.rejectionReason,
      enviadaEm: item.createdAt,
      analisadaEm: item.reviewedAt
    })),
    avaliacoes: reviews.map((review) => ({
      treino: review.workoutKey,
      nota: review.rating,
      comentario: review.comment,
      pontosPositivos: review.strengths,
      limitacoes: review.limitations,
      recomendacoes: review.recommendations,
      atualizadaEm: review.updatedAt
    })),
    notificacoes: notifications.map((item) => ({
      titulo: item.title,
      mensagem: item.message,
      data: item.createdAt,
      lidaEm: item.readAt
    }))
  });
  response.headers.set("Cache-Control", "no-store");
  return response;
}
