"use client";

import { ChevronLeft, Eye, EyeOff, Loader2, LockKeyhole, Mail, MailCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { apiFetch, authStorageKey } from "@/lib/api-client";
import { emailError, limits, newPasswordError } from "@/lib/limits";
import { Alert } from "@/components/ui/Alert";
import { AuthInput } from "@/components/ui/AuthInput";
import { toast } from "@/components/ui/Toaster";

const connectionError = "Não foi possível conectar. Confira sua internet e tente de novo.";

async function post(path: string, body: unknown) {
  try {
    const response = await fetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });

    if (response.ok) {
      return null;
    }

    const data = (await response.json()) as { error?: string; details?: Array<{ message: string }> };
    return data.details?.[0]?.message ?? data.error ?? connectionError;
  } catch {
    return connectionError;
  }
}

function RecoveryCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="px-4 py-8">
      <main className="mx-auto flex min-h-[calc(100dvh-64px)] w-full max-w-[380px] flex-col justify-center">
        <section className="glass-strong rounded-2xl p-6">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/60">CoreUp</p>
          <h1 className="mb-5 mt-1 text-2xl font-semibold tracking-tight">{title}</h1>
          {children}
        </section>
      </main>
    </div>
  );
}

function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button
      className="btn-primary flex h-13 w-full items-center justify-center gap-2 rounded-xl px-4 text-base font-semibold"
      disabled={busy}
      type="submit"
    >
      {busy && <Loader2 className="animate-spin" size={18} />}
      {children}
    </button>
  );
}

const homeLinkClass = "btn-primary mt-5 flex h-13 w-full items-center justify-center rounded-xl px-4 text-base font-semibold";

export function ForgotPasswordView({ initialEmail, onBack }: { initialEmail: string; onBack: () => void }) {
  const [email, setEmail] = useState(initialEmail);
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = emailError(email);
    setFieldError(invalid ?? undefined);
    setError("");

    if (invalid) {
      return;
    }

    setSending(true);
    const message = await post("/api/auth/forgot-password", { email });
    setSending(false);
    setError(message ?? "");
    setSent(!message);
  }

  return (
    <RecoveryCard title="Recuperar senha">
      {sent ? (
        <Alert tone="success">
          Se houver uma conta com {email}, o link para criar uma nova senha chega em alguns minutos. Confira também o spam.
        </Alert>
      ) : (
        <form className="space-y-4" noValidate onSubmit={submit}>
          <p className="text-sm leading-relaxed text-white/65">
            Informe o e-mail da sua conta. Enviaremos um link para você criar uma nova senha.
          </p>
          <AuthInput
            autoComplete="email"
            error={fieldError}
            icon={<Mail size={18} />}
            inputMode="email"
            label="E-mail"
            maxLength={limits.email.max}
            onChange={(value) => {
              setEmail(value.trim());
              setFieldError(undefined);
            }}
            placeholder="voce@email.com"
            type="email"
            value={email}
          />
          {error && <Alert tone="error">{error}</Alert>}
          <SubmitButton busy={sending}>Enviar link</SubmitButton>
        </form>
      )}
      <button
        className="mt-4 flex h-11 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-white/75 transition hover:bg-white/[0.04] hover:text-white"
        onClick={onBack}
        type="button"
      >
        <ChevronLeft size={16} />
        Voltar para entrar
      </button>
    </RecoveryCard>
  );
}

// null enquanto a página ainda não leu o endereço; "" quando o link veio sem token.
function useLinkToken() {
  const [token, setToken] = useState<string | null>(null);

  useEffect(() => {
    setToken(new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
  }, []);

  return token;
}

const incompleteLink = "Este link está incompleto. Abra de novo o link do e-mail ou peça outro no app.";

export function ResetPasswordView() {
  const token = useLinkToken();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [errors, setErrors] = useState<{ password?: string; confirmation?: string }>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const next = {
      password: newPasswordError(password) ?? undefined,
      confirmation: !confirmation ? "Confirme sua senha." : confirmation === password ? undefined : "As senhas não conferem."
    };
    setErrors(next);

    if (next.password || next.confirmation) {
      return;
    }

    setSaving(true);
    const message = await post("/api/auth/reset-password", { token, password });
    setSaving(false);

    if (message) {
      setError(message);
      return;
    }

    window.localStorage.removeItem(authStorageKey);
    window.history.replaceState(null, "", window.location.pathname);
    setDone(true);
  }

  const toggle = (
    <button
      aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
      className="grid size-9 shrink-0 place-items-center rounded-full text-white/60 transition hover:bg-white/10 hover:text-white"
      onClick={() => setVisible((current) => !current)}
      type="button"
    >
      {visible ? <EyeOff size={18} /> : <Eye size={18} />}
    </button>
  );

  return (
    <RecoveryCard title="Criar nova senha">
      {done ? (
        <>
          <Alert tone="success">Senha alterada. Você saiu de todos os aparelhos e já pode entrar com a senha nova.</Alert>
          <Link className={homeLinkClass} href="/">
            Entrar no CoreUp
          </Link>
        </>
      ) : token === "" ? (
        <>
          <Alert tone="error">{incompleteLink}</Alert>
          <Link className={homeLinkClass} href="/">
            Ir para o CoreUp
          </Link>
        </>
      ) : (
        <form className="space-y-4" noValidate onSubmit={submit}>
          <AuthInput
            autoComplete="new-password"
            error={errors.password}
            icon={<LockKeyhole size={18} />}
            label="Nova senha"
            maxLength={limits.password.max}
            onChange={setPassword}
            placeholder="8+ com número e símbolo"
            trailing={toggle}
            type={visible ? "text" : "password"}
            value={password}
          />
          <AuthInput
            autoComplete="new-password"
            error={errors.confirmation}
            icon={<LockKeyhole size={18} />}
            label="Confirmar nova senha"
            maxLength={limits.password.max}
            onChange={setConfirmation}
            placeholder="Repita a nova senha"
            type={visible ? "text" : "password"}
            value={confirmation}
          />
          <p className="text-xs leading-relaxed text-white/60">
            Use letra maiúscula, minúscula, número, símbolo e pelo menos 8 caracteres.
          </p>
          {error && <Alert tone="error">{error}</Alert>}
          <SubmitButton busy={saving || token === null}>Salvar nova senha</SubmitButton>
        </form>
      )}
    </RecoveryCard>
  );
}

// A confirmação pede um toque: leitores de e-mail que abrem links sozinhos não gastam o token.
export function VerifyEmailView() {
  const token = useLinkToken();
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError("");
    const message = await post("/api/auth/verify-email", { token });
    setSending(false);
    setError(message ?? "");

    if (!message) {
      window.history.replaceState(null, "", window.location.pathname);
      setDone(true);
    }
  }

  return (
    <RecoveryCard title="Confirmar e-mail">
      {done || token === "" ? (
        <>
          {done ? <Alert tone="success">E-mail confirmado. Obrigado!</Alert> : <Alert tone="error">{incompleteLink}</Alert>}
          <Link className={homeLinkClass} href="/">
            Ir para o CoreUp
          </Link>
        </>
      ) : (
        <form className="space-y-4" onSubmit={submit}>
          <p className="text-sm leading-relaxed text-white/65">
            Toque no botão para confirmar que este e-mail é seu. Ele é usado para recuperar a conta.
          </p>
          {error && <Alert tone="error">{error}</Alert>}
          <SubmitButton busy={sending || token === null}>Confirmar meu e-mail</SubmitButton>
        </form>
      )}
    </RecoveryCard>
  );
}

export function VerifyEmailNotice({ authToken }: { authToken: string }) {
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function resend() {
    setSending(true);

    try {
      const response = await apiFetch(authToken, "/api/auth/verify-email/resend", { method: "POST" });

      if (!response.ok) {
        throw new Error(((await response.json()) as { error?: string }).error);
      }

      setSent(true);
      toast("E-mail de confirmação enviado.");
    } catch (error) {
      toast((error instanceof Error && error.message) || connectionError, "error");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="flex items-start gap-3 rounded-2xl border border-accent/30 bg-accent/[0.07] p-4">
      <MailCheck aria-hidden="true" className="mt-0.5 shrink-0 text-accent" size={18} />
      <div className="min-w-0">
        <h3 className="text-sm font-semibold">Confirme seu e-mail</h3>
        <p className="mt-0.5 text-sm leading-relaxed text-white/65">
          {sent
            ? "Enviamos um link para o seu e-mail. Ele vale por 24 horas. Confira também o spam."
            : "É por ele que você recupera a conta se esquecer a senha."}
        </p>
        <button
          className="mt-1 flex h-10 items-center gap-2 text-sm font-medium text-accent transition hover:text-accent-strong disabled:opacity-60"
          disabled={sending}
          onClick={() => void resend()}
          type="button"
        >
          {sending && <Loader2 className="animate-spin" size={16} />}
          {sent ? "Enviar de novo" : "Enviar link de confirmação"}
        </button>
      </div>
    </section>
  );
}
