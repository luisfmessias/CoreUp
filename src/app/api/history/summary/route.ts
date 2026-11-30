import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { json, unauthorized } from "@/lib/http";
import { prisma } from "@/lib/prisma";

// Todos os treinos do período, sem as séries: alimenta o calendário e os contadores.
export async function GET(request: NextRequest) {
  const user = await getCurrentUser(request);

  if (!user) {
    return unauthorized();
  }

  const entries = await prisma.workoutLog.findMany({
    where: { userId: user.id },
    select: {
      id: true,
      title: true,
      performedAt: true,
      durationMin: true,
      workout: { select: { title: true } }
    },
    orderBy: { performedAt: "desc" }
  });

  return json({ entries });
}
