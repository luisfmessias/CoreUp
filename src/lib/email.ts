const appName = "CoreUp";

// Links de e-mail nunca usam o Host da requisição: ele pode ser forjado para roubar o token.
function appUrl() {
  const configured = process.env.APP_URL?.replace(/\/+$/, "");

  if (configured) {
    return configured;
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }

  return process.env.NODE_ENV === "production" ? null : "http://localhost:3000";
}

function hasProvider() {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

// Fora de produção, sem provedor configurado, o link aparece no terminal do npm run dev.
export function canSendEmail() {
  return Boolean(appUrl()) && (hasProvider() || process.env.NODE_ENV !== "production");
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);

async function sendActionEmail(message: {
  to: string;
  name: string;
  subject: string;
  intro: string;
  action: string;
  path: string;
  footer: string;
}) {
  // O token vai depois do #, então não chega a logs de servidor nem ao cabeçalho Referer.
  const url = `${appUrl()}${message.path}`;

  if (!hasProvider()) {
    console.info(`[e-mail de desenvolvimento] ${message.subject} para ${message.to}: ${url}`);
    return;
  }

  const firstName = message.name.trim().split(/\s+/)[0];
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [message.to],
      subject: message.subject,
      text: `Olá, ${firstName}!\n\n${message.intro}\n\n${message.action}: ${url}\n\n${message.footer}\n\n${appName}`,
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#16201b">
<h1 style="font-size:20px;margin:0 0 16px">${appName}</h1>
<p>Olá, ${escapeHtml(firstName)}!</p>
<p>${message.intro}</p>
<p style="margin:24px 0"><a href="${url}" style="background:#7cc6a0;color:#0a1a12;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">${message.action}</a></p>
<p style="font-size:13px;color:#55605a">${message.footer}</p>
</div>`
    }),
    signal: AbortSignal.timeout(10_000)
  });

  if (!response.ok) {
    throw new Error(`Falha ao enviar e-mail: ${response.status} ${await response.text()}`);
  }
}

export function sendPasswordResetEmail(user: { email: string; name: string }, token: string) {
  return sendActionEmail({
    to: user.email,
    name: user.name,
    subject: "Redefinir sua senha do CoreUp",
    intro: "Recebemos um pedido para trocar a senha da sua conta. O link vale por 1 hora e só funciona uma vez.",
    action: "Criar nova senha",
    path: `/redefinir-senha#token=${token}`,
    footer: "Se você não fez esse pedido, ignore este e-mail. Sua senha continua a mesma."
  });
}

export function sendVerificationEmail(user: { email: string; name: string }, token: string) {
  return sendActionEmail({
    to: user.email,
    name: user.name,
    subject: "Confirme seu e-mail no CoreUp",
    intro: "Confirme que este e-mail é seu para conseguir recuperar a conta se esquecer a senha. O link vale por 24 horas.",
    action: "Confirmar e-mail",
    path: `/verificar-email#token=${token}`,
    footer: "Se você não criou uma conta no CoreUp, ignore este e-mail."
  });
}
