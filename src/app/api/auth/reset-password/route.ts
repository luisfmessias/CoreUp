import { NextRequest } from "next/server";
import { consumeAuthToken } from "@/lib/auth-tokens";
import { badRequest, json, tooManyRequests } from "@/lib/http";
import { hashPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, clearAttempts, getClientIp, limits, recordAttempt } from "@/lib/rate-limit";
import { resetPasswordSchema } from "@/lib/schemas";

export async function POST(request: NextRequest) {
  try {
    const payload = resetPasswordSchema.parse(await request.json());
    const limit = limits.tokenByIp(getClientIp(request));
    const retryAfter = await checkRateLimit(limit);

    if (retryAfter) {
      return tooManyRequests(retryAfter);
    }

    await recordAttempt(limit);
    const passwordHash = await hashPassword(payload.password);

    const user = await prisma.$transaction(async (tx) => {
      const userId = await consumeAuthToken(tx, payload.token, "PASSWORD_RESET");

      if (!userId) {
        return null;
      }

      // Quem abriu o link provou que o e-mail é seu. As sessões abertas caem junto com a senha antiga.
      await tx.authSession.deleteMany({ where: { userId } });
      const current = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { emailVerifiedAt: true } });
      return tx.user.update({
        where: { id: userId },
        data: { passwordHash, emailVerifiedAt: current.emailVerifiedAt ?? new Date() },
        select: { email: true }
      });
    });

    if (!user) {
      return json({ error: "Este link expirou ou já foi usado. Peça um novo." }, 400);
    }

    await clearAttempts(limits.loginByEmail(user.email));
    return json({ ok: true });
  } catch (error) {
    return badRequest(error);
  }
}
