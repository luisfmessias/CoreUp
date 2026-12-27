import { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { sendVerification } from "@/lib/auth-tokens";
import { canSendEmail } from "@/lib/email";
import { json, tooManyRequests, unauthorized } from "@/lib/http";
import { checkRateLimit, limits, recordAttempt } from "@/lib/rate-limit";

export async function POST(request: NextRequest) {
  const user = await getCurrentUser(request);

  if (!user) {
    return unauthorized();
  }

  if (user.emailVerifiedAt) {
    return json({ ok: true });
  }

  if (!canSendEmail()) {
    return json({ error: "A confirmação por e-mail ainda não está disponível." }, 503);
  }

  const limit = limits.verifyByUser(user.id);
  const retryAfter = await checkRateLimit(limit);

  if (retryAfter) {
    return tooManyRequests(retryAfter);
  }

  await recordAttempt(limit);

  try {
    await sendVerification(user);
    return json({ ok: true });
  } catch (error) {
    console.error(error);
    return json({ error: "Não foi possível enviar o e-mail agora. Tente mais tarde." }, 502);
  }
}
