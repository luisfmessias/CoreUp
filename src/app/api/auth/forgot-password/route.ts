import { NextRequest, after } from "next/server";
import { issueAuthToken } from "@/lib/auth-tokens";
import { canSendEmail, sendPasswordResetEmail } from "@/lib/email";
import { badRequest, json, tooManyRequests } from "@/lib/http";
import { legal } from "@/lib/legal";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp, limits, recordAttempt } from "@/lib/rate-limit";
import { forgotPasswordSchema } from "@/lib/schemas";

export async function POST(request: NextRequest) {
  try {
    const { email } = forgotPasswordSchema.parse(await request.json());

    if (!canSendEmail()) {
      return json({ error: `A recuperação por e-mail ainda não está disponível. Escreva para ${legal.contactEmail}.` }, 503);
    }

    const checks = [limits.resetByEmail(email), limits.resetByIp(getClientIp(request))];
    const retryAfter = await checkRateLimit(...checks);

    if (retryAfter) {
      return tooManyRequests(retryAfter);
    }

    await recordAttempt(...checks);

    // A busca e o envio rodam depois da resposta: nem o texto nem o tempo revelam se o e-mail tem conta.
    after(async () => {
      try {
        const user = await prisma.user.findUnique({ where: { email }, select: { id: true, email: true, name: true } });

        if (user) {
          await sendPasswordResetEmail(user, await issueAuthToken(user.id, "PASSWORD_RESET"));
        }
      } catch (error) {
        console.error(error);
      }
    });

    return json({ ok: true });
  } catch (error) {
    return badRequest(error);
  }
}
