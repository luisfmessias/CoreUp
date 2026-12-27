import { randomBytes } from "node:crypto";
import type { AuthTokenType, Prisma, User } from "@prisma/client";
import { hashToken } from "@/lib/auth";
import { sendVerificationEmail } from "@/lib/email";
import { prisma } from "@/lib/prisma";

const HOUR = 60 * 60 * 1000;
const lifetime: Record<AuthTokenType, number> = {
  PASSWORD_RESET: HOUR,
  EMAIL_VERIFICATION: 24 * HOUR
};

// Só o hash fica no banco. Pedir um link novo invalida o anterior.
export async function issueAuthToken(userId: string, type: AuthTokenType) {
  const token = randomBytes(32).toString("base64url");

  await prisma.$transaction([
    prisma.authToken.deleteMany({ where: { userId, type } }),
    prisma.authToken.create({
      data: { userId, type, tokenHash: hashToken(token), expiresAt: new Date(Date.now() + lifetime[type]) }
    })
  ]);

  return token;
}

// Apagar o token é o que garante o uso único: em dois pedidos simultâneos, só um apaga.
export async function consumeAuthToken(tx: Prisma.TransactionClient, token: string, type: AuthTokenType) {
  const found = await tx.authToken.findUnique({ where: { tokenHash: hashToken(token) } });

  if (!found || found.type !== type || found.expiresAt <= new Date()) {
    return null;
  }

  const removed = await tx.authToken.deleteMany({ where: { id: found.id } });
  return removed.count ? found.userId : null;
}

export async function sendVerification(user: Pick<User, "id" | "email" | "name">) {
  await sendVerificationEmail(user, await issueAuthToken(user.id, "EMAIL_VERIFICATION"));
}
