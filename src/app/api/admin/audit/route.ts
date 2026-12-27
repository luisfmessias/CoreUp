import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { json } from "@/lib/http";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const { response } = await requireAdmin(request);

  if (response) {
    return response;
  }

  const entries = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { id: true, action: true, actorName: true, targetName: true, targetCref: true, reason: true, createdAt: true }
  });

  return json({ entries });
}
