import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin";
import { json } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { adminRequestInclude, serializeRequestForAdmin } from "@/lib/professional-requests";

const statuses = ["PENDING", "APPROVED", "REJECTED"] as const;

export async function GET(request: NextRequest) {
  const { response } = await requireAdmin(request);

  if (response) {
    return response;
  }

  const { searchParams } = new URL(request.url);
  const status = statuses.find((value) => value === searchParams.get("status"));
  const query = searchParams.get("q")?.trim().slice(0, 100) ?? "";
  const contains = { contains: query, mode: "insensitive" as const };

  const [requests, grouped] = await Promise.all([
    prisma.professionalRequest.findMany({
      where: {
        status,
        OR: query
          ? [{ fullName: contains }, { crefKey: contains }, { crefNumber: contains }, { specialty: contains }, { user: { email: contains } }]
          : undefined
      },
      include: adminRequestInclude,
      orderBy: { createdAt: "desc" },
      take: 200
    }),
    prisma.professionalRequest.groupBy({ by: ["status"], _count: true })
  ]);

  const counts = Object.fromEntries(statuses.map((value) => [value, 0])) as Record<(typeof statuses)[number], number>;
  grouped.forEach((group) => {
    counts[group.status] = group._count;
  });

  return json({ requests: requests.map(serializeRequestForAdmin), counts });
}
