import { NextRequest } from "next/server";
import { consumeAuthToken } from "@/lib/auth-tokens";
import { badRequest, json, tooManyRequests } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, limits, recordAttempt } from "@/lib/rate-limit";
import { verifyEmailSchema } from "@/lib/schemas";

export async function POST(request: NextRequest) {
  try {
    const { token } = verifyEmailSchema.parse(await request.json());
    const limit = limits.tokenByIp(getClientIp(request));
    const retryAfter = await checkRateLimit(limit);

    if (retryAfter) {
      return tooManyRequests(retryAfter);
    }

    await recordAttempt(limit);

    const verified = await prisma.$transaction(async (tx) => {
      const userId = await consumeAuthToken(tx, token, "EMAIL_VERIFICATION");

      if (!userId) {
        return false;
      }

      await tx.user.update({ where: { id: userId }, data: { emailVerifiedAt: new Date() } });
      return true;
    });

    return verified ? json({ ok: true }) : json({ error: "Este link expirou ou já foi usado. Peça um novo no seu perfil." }, 400);
  } catch (error) {
    return badRequest(error);
  }
}
