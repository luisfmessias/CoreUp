import type { NotificationType } from "@prisma/client";
import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { badRequest, json, unauthorized } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { markNotificationsSchema } from "@/lib/schemas";

const notificationTitles: Record<NotificationType, string> = {
  PROFESSIONAL_REQUEST_CREATED: "Nova solicitação de cadastro profissional",
  PROFESSIONAL_REQUEST_APPROVED: "Cadastro profissional aprovado",
  PROFESSIONAL_REQUEST_REJECTED: "Cadastro profissional rejeitado"
};

export async function GET(request: NextRequest) {
  const user = await getCurrentUser(request);

  if (!user) {
    return unauthorized();
  }

  const [notifications, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { request: { select: { status: true, crefNumber: true, crefState: true, fullName: true } } }
    }),
    prisma.notification.count({ where: { userId: user.id, readAt: null } })
  ]);

  return json({
    // Registros antigos foram gravados sem acento: o título vem sempre do tipo.
    notifications: notifications.map((notification) => ({
      ...notification,
      title: notificationTitles[notification.type],
      message: notification.message.replace("Agora voce pode", "Agora você pode").replace("O administrador nao informou", "O administrador não informou")
    })),
    unreadCount
  });
}

export async function PATCH(request: NextRequest) {
  const user = await getCurrentUser(request);

  if (!user) {
    return unauthorized();
  }

  try {
    const { ids } = markNotificationsSchema.parse(await request.json());

    await prisma.notification.updateMany({
      where: { userId: user.id, readAt: null, ...(ids ? { id: { in: ids } } : {}) },
      data: { readAt: new Date() }
    });

    return json({ ok: true });
  } catch (error) {
    return badRequest(error);
  }
}
