"use client";

import { ChevronLeft, ChevronRight, Loader2, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { apiFetch, formatDateTime } from "@/lib/api-client";
import { requestStatusLabels, type RequestStatus } from "@/lib/professional";
import { Badge } from "@/components/ui/Badge";
import { IconButton } from "@/components/ui/IconButton";
import { toast } from "@/components/ui/Toaster";

type AdminRequest = {
  id: string;
  fullName: string;
  email: string | null;
  accountDeleted: boolean;
  crefNumber: string;
  crefState: string;
  specialty: string;
  education: string;
  status: RequestStatus;
  rejectionReason: string | null;
  createdAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
};

type AuditEntry = {
  id: string;
  action: "PROFESSIONAL_APPROVED" | "PROFESSIONAL_REJECTED";
  actorName: string;
  targetName: string;
  targetCref: string;
  reason: string | null;
  createdAt: string;
};

type Filter = RequestStatus | "ALL";

const filters: Array<{ id: Filter; label: string }> = [
  { id: "PENDING", label: "Pendentes" },
  { id: "APPROVED", label: "Aprovadas" },
  { id: "REJECTED", label: "Rejeitadas" },
  { id: "ALL", label: "Todas" }
];

export function AdminRequestsView({
  authToken,
  initialRequestId,
  onChanged
}: {
  authToken: string;
  initialRequestId: string | null;
  onChanged: () => void;
}) {
  const [section, setSection] = useState<"requests" | "audit">("requests");
  const [filter, setFilter] = useState<Filter>("PENDING");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const latestLoad = useRef(0);
  const [requests, setRequests] = useState<AdminRequest[]>([]);
  const [counts, setCounts] = useState<Record<RequestStatus, number>>({ PENDING: 0, APPROVED: 0, REJECTED: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<AdminRequest | null>(null);

  useEffect(() => {
    const timeout = window.setTimeout(() => setQuery(search.trim()), 300);
    return () => window.clearTimeout(timeout);
  }, [search]);

  const load = useCallback(async () => {
    // Só a busca mais recente atualiza a tela, mesmo que uma antiga responda depois.
    const loadId = ++latestLoad.current;
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();
      if (filter !== "ALL") params.set("status", filter);
      if (query) params.set("q", query);
      const response = await apiFetch(authToken, `/api/admin/professional-requests?${params}`);

      if (!response.ok) {
        throw new Error();
      }

      const data = (await response.json()) as { requests: AdminRequest[]; counts: Record<RequestStatus, number> };

      if (loadId === latestLoad.current) {
        setRequests(data.requests);
        setCounts(data.counts);
      }
    } catch {
      if (loadId === latestLoad.current) setError("Não foi possível carregar as solicitações.");
    } finally {
      if (loadId === latestLoad.current) setLoading(false);
    }
  }, [authToken, filter, query]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!initialRequestId) {
      return;
    }

    apiFetch(authToken, `/api/admin/professional-requests/${initialRequestId}`)
      .then(async (response) => (response.ok ? ((await response.json()) as { request: AdminRequest }).request : null))
      .then((request) => {
        if (request) {
          setSelected(request);
          window.scrollTo({ top: 0 });
        }
      })
      .catch(() => undefined);
  }, [authToken, initialRequestId]);

  function handleDecided(request: AdminRequest) {
    setSelected(request);
    void load();
    onChanged();
  }

  if (selected) {
    return (
      <RequestDetail
        authToken={authToken}
        request={selected}
        onBack={() => {
          setSelected(null);
          window.scrollTo({ top: 0 });
        }}
        onDecided={handleDecided}
      />
    );
  }

  const total = counts.PENDING + counts.APPROVED + counts.REJECTED;

  return (
    <section className="space-y-5">
      <div>
        <p className="text-sm text-white/55">Administração</p>
        <h2 className="text-2xl font-semibold tracking-tight">Cadastros profissionais</h2>
        <p className="mt-1 text-sm leading-relaxed text-white/55">
          Confira cada registro no site do CONFEF ou do CREF do estado antes de aprovar.
        </p>
      </div>

      <div aria-label="Seções da administração" className="glass-inset grid grid-cols-2 gap-1 rounded-xl p-1 lg:max-w-[430px]" role="group">
        {(
          [
            ["requests", "Solicitações"],
            ["audit", "Histórico"]
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            aria-pressed={section === id}
            className={`h-10 rounded-lg text-sm font-semibold transition ${
              section === id ? "bg-white/90 text-[#06100b]" : "text-white/65 hover:text-white"
            }`}
            onClick={() => setSection(id)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>

      {section === "audit" ? (
        <AuditTrail authToken={authToken} />
      ) : (
      <>
        <label className="glass-field flex items-center gap-3 rounded-xl px-4 py-3">
          <Search aria-hidden="true" className="text-white/55" size={18} />
          <input
            aria-label="Buscar solicitação"
            className="w-full bg-transparent text-[15px] outline-none placeholder:text-white/50"
            maxLength={100}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Nome, e-mail ou CREF"
            type="search"
            value={search}
          />
        </label>

        <div className="flex flex-wrap gap-2">
          {filters.map((option) => {
            const count = option.id === "ALL" ? total : counts[option.id];

            return (
              <button
                key={option.id}
                aria-pressed={filter === option.id}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                  filter === option.id ? "chip-active" : "border-white/[0.08] text-white/60 hover:border-white/20 hover:text-white"
                }`}
                onClick={() => setFilter(option.id)}
                type="button"
              >
                {option.label} <span className="tabular-nums text-white/60">{count}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-6 text-sm text-white/55">
            <Loader2 className="animate-spin text-accent" size={16} />
            Carregando solicitações
          </div>
        ) : error ? (
          <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">
            {error}
          </p>
        ) : requests.length ? (
          <ul className="grid gap-3 lg:grid-cols-2">
            {requests.map((request) => (
              <li key={request.id}>
                <button
                  className="glass w-full rounded-2xl p-4 text-left transition hover:border-white/15 hover:bg-white/[0.05]"
                  onClick={() => {
                    setSelected(request);
                    window.scrollTo({ top: 0 });
                  }}
                  type="button"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="truncate text-[15px] font-semibold">{request.fullName}</h3>
                      <p className="truncate text-xs text-white/60">{request.email ?? "Conta excluída"}</p>
                    </div>
                    <StatusBadge status={request.status} />
                  </div>
                  <p className="mt-3 text-sm tabular-nums text-white/80">
                    CREF {request.crefNumber}/{request.crefState}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-white/60">
                    {request.specialty} · {request.education}
                  </p>
                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.07] pt-3 text-xs text-white/55">
                    Enviada em {formatDateTime(request.createdAt)}
                    <ChevronRight size={16} className="text-white/55" />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-2xl border border-white/[0.07] p-5 text-center text-sm text-white/55">
            {query
              ? "Nenhuma solicitação encontrada para essa busca neste filtro."
              : filter === "PENDING"
                ? "Nenhuma solicitação aguardando análise."
                : "Nenhuma solicitação neste filtro."}
          </p>
        )}
      </>
      )}
    </section>
  );
}

function AuditTrail({ authToken }: { authToken: string }) {
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    apiFetch(authToken, "/api/admin/audit")
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = (await response.json()) as { entries: AuditEntry[] };
        if (!cancelled) setEntries(data.entries);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [authToken]);

  if (failed) {
    return (
      <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-4 py-3 text-sm text-red-100" role="alert">
        Não foi possível carregar o histórico.
      </p>
    );
  }

  if (!entries) {
    return (
      <div className="flex items-center gap-2 py-6 text-sm text-white/55">
        <Loader2 className="animate-spin text-accent" size={16} />
        Carregando histórico
      </div>
    );
  }

  if (!entries.length) {
    return <p className="rounded-2xl border border-white/[0.07] p-5 text-center text-sm text-white/55">Nenhuma decisão registrada ainda.</p>;
  }

  return (
    <div>
      <p className="text-sm leading-relaxed text-white/55">
        Quem aprovou ou rejeitou cada cadastro e quando. Mostra as 200 decisões mais recentes, que não podem ser editadas pelo app.
      </p>
      <ol className="mt-3 divide-y divide-white/[0.07] border-y border-white/[0.07]">
        {entries.map((entry) => (
          <li key={entry.id} className="py-3.5">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 break-words text-sm font-medium">
                {entry.targetName} <span className="font-normal tabular-nums text-white/60">· CREF {entry.targetCref}</span>
              </p>
              <StatusBadge status={entry.action === "PROFESSIONAL_APPROVED" ? "APPROVED" : "REJECTED"} />
            </div>
            <p className="mt-1 text-xs text-white/60">
              Por {entry.actorName} em {formatDateTime(entry.createdAt)}
            </p>
            {entry.reason && <p className="mt-1 text-sm leading-relaxed text-white/70">Motivo: {entry.reason}</p>}
          </li>
        ))}
      </ol>
    </div>
  );
}

function StatusBadge({ status }: { status: RequestStatus }) {
  return <Badge tone={status === "APPROVED" ? "green" : status === "PENDING" ? "dark" : "muted"}>{requestStatusLabels[status]}</Badge>;
}

function RequestDetail({
  authToken,
  request,
  onBack,
  onDecided
}: {
  authToken: string;
  request: AdminRequest;
  onBack: () => void;
  onDecided: (request: AdminRequest) => void;
}) {
  const [crefChecked, setCrefChecked] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function decide(action: "approve" | "reject") {
    setSending(true);
    setError("");

    try {
      const response = await apiFetch(authToken, `/api/admin/professional-requests/${request.id}/${action}`, {
        method: "POST",
        body: JSON.stringify(action === "approve" ? { crefChecked } : { reason: reason.trim() || undefined })
      });
      const data = (await response.json()) as { request?: AdminRequest; error?: string; details?: Array<{ message: string }> };

      if (!response.ok || !data.request) {
        throw new Error(data.details?.[0]?.message ?? data.error ?? "Não foi possível registrar a decisão.");
      }

      setRejecting(false);
      toast(action === "approve" ? "Cadastro aprovado." : "Cadastro rejeitado.");
      onDecided(data.request);
    } catch (decideError) {
      setError(decideError instanceof Error ? decideError.message : "Não foi possível registrar a decisão.");
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="space-y-5">
      <div className="flex items-center gap-3">
        <IconButton label="Voltar para a lista" onClick={onBack}>
          <ChevronLeft size={20} />
        </IconButton>
        <p className="text-sm text-white/55">Cadastros profissionais</p>
      </div>

      <section className="glass-strong rounded-2xl p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-xl font-semibold leading-tight tracking-tight">{request.fullName}</h2>
            <p className="mt-0.5 truncate text-sm text-white/55">{request.email ?? "Conta excluída pelo usuário"}</p>
          </div>
          <StatusBadge status={request.status} />
        </div>

        <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t border-white/[0.07] pt-4 text-sm">
          <Info label="CREF">
            <span className="tabular-nums">{request.crefNumber}</span>
          </Info>
          <Info label="UF">{request.crefState}</Info>
          <Info label="Formação">{request.education}</Info>
          <Info label="Especialidade">{request.specialty}</Info>
          <Info label="Solicitada em">{formatDateTime(request.createdAt)}</Info>
          {request.reviewedAt && <Info label="Analisada em">{formatDateTime(request.reviewedAt)}</Info>}
          {request.reviewedBy && <Info label="Responsável">{request.reviewedBy}</Info>}
          {request.status === "REJECTED" && <Info label="Motivo">{request.rejectionReason || "Não informado"}</Info>}
        </dl>
      </section>

      {request.status === "PENDING" && (
        <section className="space-y-4 border-t border-white/[0.07] pt-5">
          <h3 className="text-sm font-medium text-white/80">Decisão</h3>

          {!rejecting ? (
            <>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.08] p-3 text-sm leading-relaxed text-white/75">
                <input
                  checked={crefChecked}
                  className="mt-1 size-4 shrink-0 cursor-pointer accent-accent"
                  onChange={(event) => setCrefChecked(event.target.checked)}
                  type="checkbox"
                />
                Conferi o registro {request.crefNumber}/{request.crefState} no CONFEF ou no CREF do estado e ele é válido.
              </label>
              <button
                className="btn-primary flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold"
                disabled={!crefChecked || sending || request.accountDeleted}
                onClick={() => void decide("approve")}
                type="button"
              >
                {sending && <Loader2 className="animate-spin" size={16} />}
                Aprovar cadastro
              </button>
              <button
                className="flex h-11 w-full items-center justify-center rounded-xl text-sm font-medium text-red-300/90 transition hover:bg-red-500/10"
                disabled={sending}
                onClick={() => setRejecting(true)}
                type="button"
              >
                Rejeitar cadastro
              </button>
            </>
          ) : (
            <div className="space-y-3 rounded-xl border border-red-400/20 bg-red-500/[0.06] p-4">
              <p className="text-sm font-medium text-red-100">Rejeitar a solicitação de {request.fullName}?</p>
              <p className="text-xs leading-relaxed text-white/55">
                O CREF {request.crefNumber}/{request.crefState} fica bloqueado para novos cadastros. O profissional será
                notificado com o motivo abaixo.
              </p>
              <label className="block">
                <span className="mb-1.5 block text-xs text-white/55">Motivo (opcional)</span>
                <textarea
                  className="glass-field block w-full resize-y rounded-xl px-3 py-2.5 text-[15px] text-white outline-none placeholder:text-white/50"
                  maxLength={500}
                  onChange={(event) => setReason(event.target.value)}
                  placeholder="Ex.: registro não encontrado no CREF informado"
                  rows={3}
                  value={reason}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  className="h-11 rounded-xl border border-white/10 text-sm font-medium text-white/80 transition hover:bg-white/[0.05]"
                  disabled={sending}
                  onClick={() => setRejecting(false)}
                  type="button"
                >
                  Cancelar
                </button>
                <button
                  className="flex h-11 items-center justify-center gap-2 rounded-xl bg-red-500/85 text-sm font-medium text-white transition hover:bg-red-500 disabled:opacity-50"
                  disabled={sending}
                  onClick={() => void decide("reject")}
                  type="button"
                >
                  {sending && <Loader2 className="animate-spin" size={16} />}
                  Confirmar rejeição
                </button>
              </div>
            </div>
          )}

          {request.accountDeleted && (
            <p className="text-xs text-white/60">A conta foi excluída pelo usuário. Só é possível rejeitar a solicitação.</p>
          )}
          {error && (
            <p className="rounded-xl border border-red-400/25 bg-red-500/10 px-3 py-2.5 text-sm text-red-100" role="alert">
              {error}
            </p>
          )}
        </section>
      )}
    </section>
  );
}

function Info({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-white/55">{label}</dt>
      <dd className="min-w-0 break-words text-white/85">{children}</dd>
    </>
  );
}
