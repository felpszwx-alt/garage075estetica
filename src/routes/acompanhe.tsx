import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { z } from "zod";
import { Check, Loader2, Search } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { trackAppointment } from "@/lib/booking.functions";
import { STATUSES, brl, statusLabel } from "@/lib/slots";

export const Route = createFileRoute("/acompanhe")({
  validateSearch: z.object({ code: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Acompanhe seu veículo — GARAGE075" },
      { name: "description", content: "Veja o andamento do serviço no seu veículo em tempo real." },
      { property: "og:title", content: "Acompanhe seu veículo — GARAGE075" },
      { property: "og:description", content: "Consulte o status pelo código e telefone." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Acompanhe,
});

const dt = (s: string) => new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

function Acompanhe() {
  const search = Route.useSearch();
  const [code, setCode] = useState(search.code ?? "");
  const [phone, setPhone] = useState("");
  const [q, setQ] = useState<{ code: string; phone: string }>();
  const track = useServerFn(trackAppointment);
  const r = useQuery({
    queryKey: ["track", q?.code, q?.phone],
    queryFn: () => track({ data: q! }),
    enabled: !!q,
    refetchInterval: 15000,
  });

  const flow = STATUSES.filter((s) => s.key !== "cancelado");
  const a = r.data?.found ? r.data.appt : undefined;
  const idx = a ? flow.findIndex((s) => s.key === a.status) : -1;
  const when = (k: string) => a?.status_history.filter((h) => h.status === k).at(-1)?.created_at;

  return (
    <div className="min-h-screen bg-background"><SiteHeader />
      <div className="mx-auto max-w-3xl px-3 py-6 sm:px-4 sm:py-10">
        <h1 className="text-2xl font-black sm:text-3xl"><span className="text-chrome">ACOMPANHE SEU VEÍCULO</span></h1>
        <form className="mt-5 grid gap-3 rounded-2xl border border-border bg-card p-4 shadow-sm sm:mt-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-6"
          onSubmit={(e) => { e.preventDefault(); setQ({ code: code.trim(), phone: phone.trim() }); }}>
          <div className="space-y-1.5"><Label htmlFor="code">Código</Label><Input className="min-h-12 text-base" id="code" autoComplete="off" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="G075-XXXXXX" /></div>
          <div className="space-y-1.5"><Label htmlFor="phone">Telefone</Label><Input className="min-h-12 text-base" id="phone" type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
          <Button type="submit" className="min-h-12 w-full bg-brand text-primary-foreground sm:w-auto"><Search /> Consultar</Button>
        </form>

        {r.isLoading && <Loader2 className="mx-auto mt-10 h-6 w-6 animate-spin text-primary" />}
        {r.data && !r.data.found && <p className="mt-8 text-center text-muted-foreground">Agendamento não encontrado. Confira o código e o telefone.</p>}
        {r.isError && <p className="mt-8 text-center text-destructive">Dados inválidos.</p>}

        {a && r.data?.found && (
          <div className="mt-6 space-y-5 sm:mt-8 sm:space-y-6">
            <div className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xl font-bold text-primary">{a.code}</span>
                <span className="rounded-full bg-brand px-3 py-1 text-sm font-semibold text-primary-foreground">{statusLabel(a.status)}</span>
              </div>
              <div className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
                <p><span className="text-muted-foreground">Cliente:</span> {a.customer_name}</p>
                <p><span className="text-muted-foreground">Veículo:</span> {a.brand} {a.model} {a.year} · {a.plate}</p>
                <p><span className="text-muted-foreground">Previsto:</span> {dt(a.start_at)} – {dt(a.end_at).slice(-5)}</p>
                <p><span className="text-muted-foreground">Total:</span> <b>{brl(a.total)}</b></p>
              </div>
              <ul className="mt-4 space-y-1 text-sm">{a.appointment_items.map((i) => <li key={i.name} className="flex justify-between"><span>{i.is_addon ? "+ " : ""}{i.name}</span><span>{brl(i.price)}</span></li>)}</ul>
              {a.notes && <p className="mt-4 text-sm text-muted-foreground">Obs.: {a.notes}</p>}
            </div>

            {a.status === "cancelado" ? (
              <p className="rounded-xl border border-destructive p-4 text-center text-destructive">Agendamento cancelado {when("cancelado") && `em ${dt(when("cancelado")!)}`}</p>
            ) : (
              <ol className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-6">
                {flow.map((s, i) => {
                  const done = i <= idx; const at = when(s.key);
                  return (
                    <li key={s.key} className="relative flex gap-4 pb-6 last:pb-0">
                      {i < flow.length - 1 && <span className={`absolute left-4 top-8 h-full w-0.5 ${i < idx ? "bg-primary" : "bg-muted"}`} />}
                      <span className={`z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${done ? "bg-brand text-primary-foreground shadow-glow" : "bg-muted text-muted-foreground"}`}>{done ? <Check className="h-4 w-4" /> : i + 1}</span>
                      <div className="min-w-0 pt-1"><p className={done ? "font-semibold" : "text-muted-foreground"}>{s.label}</p>{at && <p className="text-xs text-muted-foreground">{dt(at)}</p>}</div>
                    </li>
                  );
                })}
              </ol>
            )}

            {r.data.photos.length > 0 && (
              <div>
                <h2 className="mb-3 text-xl font-bold">Fotos do seu veículo</h2><p className="mb-3 text-sm text-muted-foreground">Toque em uma foto para ampliar ou use o botão para salvar no celular.</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
                  {r.data.photos.map((p) => (
                    <figure key={p.url} className="space-y-2">
                      <a href={p.url} target="_blank" rel="noreferrer" aria-label="Abrir foto em tamanho original">
                        <img src={p.url} alt={p.caption || "Foto do veículo"} loading="lazy" className="aspect-square w-full rounded-xl object-cover" />
                      </a>
                      {p.caption && <figcaption className="text-xs text-muted-foreground">{p.caption}</figcaption>}
                      {p.downloadUrl && <a href={p.downloadUrl} download className="inline-flex min-h-11 w-full items-center justify-center rounded-md border border-border px-3 py-2 text-sm font-semibold hover:border-primary sm:w-auto">Salvar foto</a>}
                    </figure>
                  ))}
                </div>
              </div>
            )}
            <p className="text-center text-xs text-muted-foreground">Atualiza automaticamente.</p>
          </div>
        )}
      </div>
    </div>
  );
}
