import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useQuery, useSuspenseQuery, useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { Bike, Car, Check, ChevronLeft, ChevronRight, Clock, Loader2 } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Calendar } from "@/components/ui/calendar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { getPublicCatalog, getSlots, createBooking } from "@/lib/booking.functions";
import { bookingSchema } from "@/lib/booking.schemas";
import { brl } from "@/lib/slots";

const catalogQuery = queryOptions({ queryKey: ["catalog"], queryFn: () => getPublicCatalog() });

export const Route = createFileRoute("/agendar")({
  head: () => ({
    meta: [
      { title: "Agendar — GARAGE075" },
      { name: "description", content: "Agende online sua estética automotiva na GARAGE075." },
      { property: "og:title", content: "Agendar — GARAGE075" },
      { property: "og:description", content: "Escolha serviços, data e horário em poucos passos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  errorComponent: () => <div className="p-10 text-center">Não foi possível carregar. Tente novamente.</div>,
  notFoundComponent: () => <div className="p-10 text-center">Página não encontrada.</div>,
  component: Agendar,
});

const STEPS = ["Você e o veículo", "Serviços", "Adicionais", "Data e horário", "Observações", "Revisão"];

function Agendar() {
  const { data: cat } = useSuspenseQuery(catalogQuery);
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ customer_name: "", phone: "", email: "", vehicle_type: "car" as "car" | "moto", brand: "", model: "", year: "", color: "", plate: "", notes: "", pickup_method: "customer_dropoff" as "customer_dropoff" | "pickup", pickup_address: "" });
  const [selected, setSelected] = useState<string[]>([]);
  const [date, setDate] = useState<Date>();
  const [time, setTime] = useState<string>();
  const [err, setErr] = useState<string>();

  const [trap, setTrap] = useState("");
  const [done, setDone] = useState<string>();
  const book = useServerFn(createBooking);
  const booking = useMutation({ mutationFn: book });
  const sending = booking.isPending;
  const slotsFn = useServerFn(getSlots);

  const avail = cat.services.filter((s) => s.vehicle_type === "both" || s.vehicle_type === f.vehicle_type);
  const main = avail.filter((s) => !s.is_addon);
  const addons = avail.filter((s) => s.is_addon);
  const chosen = avail.filter((s) => selected.includes(s.id));
  const duration = chosen.reduce((a, s) => a + s.duration_min, 0);
  const total = chosen.reduce((a, s) => a + s.price, 0);
  const dateStr = date ? format(date, "yyyy-MM-dd") : "";
  const closedDays = useMemo(() => new Set(cat.hours.filter((h) => !h.is_open).map((h) => h.weekday)), [cat.hours]);

  const slots = useQuery({
    queryKey: ["slots", dateStr, duration],
    queryFn: () => slotsFn({ data: { date: dateStr, durationMin: duration } }),
    enabled: !!dateStr && duration > 0,
  });

  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const toggle = (id: string) => { setSelected((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); setTime(undefined); };
  const grouped = main.reduce<Record<string, typeof main>>((acc, s) => { (acc[s.category] ??= []).push(s); return acc; }, {});

  const canNext = [
    f.customer_name.trim().length >= 2 && f.phone.replace(/\D/g, "").length >= 10 && f.phone.replace(/\D/g, "").length <= 15 && f.model.trim() && (!f.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) && (f.pickup_method !== "pickup" || f.pickup_address.trim().length >= 8),
    chosen.some((s) => !s.is_addon),
    true,
    !!date && !!time,
    true,
    true,
  ][step];

  async function confirm() {
    if (!date || !time) return;
    setErr(undefined);
    const serviceNotes = [f.notes.trim(), `ENTREGA DO VEÍCULO: ${f.pickup_method === "pickup" ? "Solicitou busca do veículo" : "Cliente levará o veículo até a estética"}`, ...(f.pickup_method === "pickup" ? [`ENDEREÇO PARA BUSCA: ${f.pickup_address.trim()}`] : [])].filter(Boolean).join("\n\n");
    const parsed = bookingSchema.safeParse({ ...f, notes: serviceNotes, trap, date: dateStr, time, service_ids: selected });
    if (!parsed.success) { setErr(parsed.error.issues[0]?.message ?? "Confira os dados"); return; }
    const r = await booking.mutateAsync({ data: parsed.data }).catch(() => ({ ok: false as const, error: "Erro de conexão" }));
    if (r.ok) setDone(r.code);
    else { setErr(r.error); if (/indispon|passado/i.test(r.error)) { setTime(undefined); setStep(3); slots.refetch(); } }
  }

  const defaultConfirmationTemplate = `Olá, *{nome}*! 😊

Seu agendamento na *GARAGE075 Estética Automotiva* foi confirmado com sucesso! 🚗✨

Agradecemos por escolher nossos serviços. Será um prazer cuidar do seu veículo!

📅 *Data:* {data}
🕒 *Horário:* {horario}
🚘 *Veículo:* {veiculo} – {cor}
🧽 *Serviços:* {servicos}
💰 *Valor total:* {valor}
🔖 *Código do agendamento:* {codigo}

📍 *Como o veículo chegará até a estética:* {entrega}
{endereco}

Pedimos que chegue no horário agendado. Caso precise alterar ou cancelar, entre em contato conosco antecipadamente.

📸 Após a realização do serviço, as fotos do resultado serão disponibilizadas em nosso site para você acompanhar e salvar.

Obrigado pela confiança!

*GARAGE075 – Cuidado, qualidade e excelência em cada detalhe!* 🏁`;
  const confirmationMessage = (cat.settings as { message_template?: string } | undefined)?.message_template?.trim() || defaultConfirmationTemplate;
  const pickupAddressLine = f.pickup_method === "pickup" ? `Endereço para busca: ${f.pickup_address}` : "";
  const confirmationValues: Record<string, string> = {
    nome: f.customer_name,
    data: date ? format(date, "dd/MM/yyyy", { locale: ptBR }) : "",
    horario: time ?? "",
    veiculo: `${f.vehicle_type === "car" ? "Carro" : "Moto"} – ${f.model}`,
    cor: f.color || "Não informada",
    servicos: chosen.map((item) => item.name).join(", "),
    valor: brl(total),
    codigo: done ?? "",
    entrega: f.pickup_method === "pickup" ? "A equipe deverá buscar o veículo" : "O cliente levará o veículo até a estética",
    endereco: pickupAddressLine,
  };
  const whatsappMessage = confirmationMessage.replace(/\\{(nome|data|horario|veiculo|cor|servicos|valor|codigo|entrega|endereco)\\}/g, (_, key: string) => confirmationValues[key] ?? "");
  const whatsappNumber = f.phone.replace(/\\D/g, "");
  const whatsappUrl = `https://wa.me/${whatsappNumber.startsWith("55") ? whatsappNumber : `55${whatsappNumber}`}?text=${encodeURIComponent(whatsappMessage)}`;

  if (done) {
    return (
      <div className="min-h-screen bg-background"><SiteHeader />
        <div className="mx-auto max-w-lg px-4 py-16 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand shadow-glow"><Check className="h-8 w-8 text-primary-foreground" /></div>
          <h1 className="mt-6 text-3xl font-black">Agendamento confirmado!</h1>
          <p className="mt-2 text-muted-foreground">Guarde seu código de acompanhamento:</p>
          <p className="mt-4 rounded-xl border border-primary bg-card py-4 break-all font-mono text-lg font-bold tracking-wide text-primary">{done}</p>
          <div className="mt-6 space-y-1 text-sm text-muted-foreground">
            <p>{date && format(date, "EEEE, dd 'de' MMMM", { locale: ptBR })} às {time}</p>
            <p>{f.model} · {f.color} — {brl(total)}</p>
          </div>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="mt-8 inline-flex w-full items-center justify-center rounded-md bg-[#25D366] px-6 py-3 font-semibold text-white shadow-sm transition-transform hover:scale-[1.02]">Enviar confirmação pelo WhatsApp</a>
          <Link to="/acompanhe" search={{ code: done }} className="mt-3 inline-block rounded-md border border-border px-6 py-3 font-semibold transition-colors hover:bg-muted">Acompanhar serviço</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background"><SiteHeader />
      <div className="mx-auto max-w-3xl px-3 py-6 sm:px-4 sm:py-10">
        <h1 className="text-2xl font-black sm:text-3xl"><span className="text-chrome">Agendamento online</span></h1>
        <div className="mt-6 flex gap-1">{STEPS.map((s, i) => <div key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-brand" : "bg-muted"}`} />)}</div>
        <p className="mt-2 text-sm text-muted-foreground">Etapa {step + 1} de {STEPS.length} — <span className="text-foreground">{STEPS[step]}</span></p>

        <div className="mt-5 rounded-2xl border border-border bg-card p-4 shadow-sm sm:mt-8 sm:p-6">
          {step === 0 && (
            <div className="space-y-5">
              <input name="website" aria-hidden="true" tabIndex={-1} autoComplete="off" className="hidden" value={trap} onChange={e=>setTrap(e.target.value)} />
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Nome completo" v={f.customer_name} on={(v) => set("customer_name", v)} />
                <Field label="Telefone/WhatsApp" v={f.phone} on={(v) => set("phone", v)} placeholder="(75) 99999-9999" />
                <Field label="E-mail (opcional)" v={f.email} on={(v) => set("email", v)} />
              </div>
              <div>
                <Label>Tipo de veículo</Label>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {([["car", "Carro", Car], ["moto", "Moto", Bike]] as const).map(([k, l, I]) => (
                    <button key={k} type="button" onClick={() => { set("vehicle_type", k); setSelected([]); setTime(undefined); }}
                      className={`flex items-center justify-center gap-2 rounded-xl border p-4 font-semibold transition-all ${f.vehicle_type === k ? "border-primary bg-primary/10 text-primary shadow-glow" : "border-border hover:border-primary/50"}`}>
                      <I className="h-6 w-6" /> {l}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Modelo" v={f.model} on={(v) => set("model", v)} />
                <Field label="Cor" v={f.color} on={(v) => set("color", v)} />
              </div>
              <div className="space-y-3 rounded-xl border border-border p-4">
                <Label>Como o veículo chegará até a estética?</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <button type="button" onClick={() => { setF((p) => ({ ...p, pickup_method: "customer_dropoff", pickup_address: "" })); }} className={`min-h-14 rounded-xl border px-3 py-3 text-sm font-semibold transition-all ${f.pickup_method === "customer_dropoff" ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50"}`}>
                    Vou levar o veículo até a estética
                  </button>
                  <button type="button" onClick={() => set("pickup_method", "pickup")} className={`min-h-14 rounded-xl border px-3 py-3 text-sm font-semibold transition-all ${f.pickup_method === "pickup" ? "border-primary bg-primary/10 text-primary" : "border-border hover:border-primary/50"}`}>
                    Quero que busquem meu veículo
                  </button>
                </div>
                {f.pickup_method === "pickup" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="pickup-address">Endereço para buscar o veículo</Label>
                    <Textarea id="pickup-address" rows={3} maxLength={500} value={f.pickup_address} onChange={(e) => set("pickup_address", e.target.value)} placeholder="Rua, número, bairro, cidade e ponto de referência" />
                    <p className="text-xs text-muted-foreground">Informe o endereço completo para a equipe localizar o veículo.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              {Object.entries(grouped).map(([c, list]) => (
                <div key={c}>
                  <h3 className="mb-3 text-sm font-semibold uppercase tracking-widest text-primary">{c}</h3>
                  <div className="grid gap-3 sm:grid-cols-2">{list.map((s) => <ServiceCard key={s.id} s={s} on={selected.includes(s.id)} toggle={() => toggle(s.id)} />)}</div>
                </div>
              ))}
              {main.length === 0 && <p className="text-muted-foreground">O catálogo deste veículo está sendo atualizado. Volte em breve.</p>}
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {addons.map((s) => <ServiceCard key={s.id} s={s} on={selected.includes(s.id)} toggle={() => toggle(s.id)} />)}
              {addons.length === 0 && <p className="text-muted-foreground">Sem adicionais para este veículo.</p>}
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-6 md:grid-cols-[auto_1fr]">
              <Calendar mode="single" selected={date} onSelect={(d) => { setDate(d); setTime(undefined); }} locale={ptBR}
                disabled={(d) => { const t = new Date(); t.setHours(0, 0, 0, 0); return d > new Date(t.getTime() + (cat.settings?.max_advance_days ?? 60) * 86400000) || d < t || closedDays.has(d.getDay()) || cat.blocked.includes(format(d, "yyyy-MM-dd")); }}
                className="pointer-events-auto rounded-xl border border-border p-3" />
              <div>
                <p className="mb-3 flex items-center gap-2 text-sm text-muted-foreground"><Clock className="h-4 w-4" /> Duração total: <b className="text-foreground">{fmtDur(duration)}</b></p>
                {!date && <p className="text-muted-foreground">Escolha uma data.</p>}
                {slots.isFetching && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
                {date && slots.data && slots.data.slots.length === 0 && <p className="text-muted-foreground">Sem horários livres nesta data.</p>}
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {slots.data?.slots.map((t) => (
                    <button key={t} type="button" onClick={() => setTime(t)} className={`rounded-md border py-2 text-sm font-semibold transition-all ${time === t ? "border-primary bg-brand text-primary-foreground" : "border-border hover:border-primary"}`}>{t}</button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-2">
              <Label htmlFor="notes">Estado do veículo, pedidos especiais e observações</Label>
              <Textarea id="notes" rows={6} maxLength={2000} value={f.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Ex.: arranhão na lateral, banco manchado..." />
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4 text-sm">
              <Row k="Cliente" v={`${f.customer_name} · ${f.phone}`} />
              <Row k="Veículo" v={`${f.vehicle_type === "car" ? "Carro" : "Moto"} · ${f.model} · ${f.color}`} />
              <Row k="Entrega" v={f.pickup_method === "pickup" ? `Buscar no endereço: ${f.pickup_address}` : "Cliente levará até a estética"} />
              <Row k="Data" v={`${date ? format(date, "dd/MM/yyyy (EEEE)", { locale: ptBR }) : ""} às ${time ?? ""}`} />
              <Row k="Tempo estimado" v={fmtDur(duration)} />
              <div className="border-t border-border pt-3">
                {chosen.map((s) => <Row key={s.id} k={`${s.is_addon ? "+ " : ""}${s.name}`} v={brl(s.price)} />)}
              </div>
              <div className="flex justify-between border-t border-border pt-3 text-lg font-black"><span>Total</span><span className="text-primary">{brl(total)}</span></div>
              {f.notes && <Row k="Observações" v={f.notes} />}
            </div>
          )}
          {err && <p role="alert" className="mt-4 rounded-md bg-destructive/15 p-3 text-sm text-destructive">{err}</p>}
        </div>

        <div className="sticky bottom-0 z-20 -mx-3 mt-4 flex items-center justify-between gap-2 border-t border-border bg-background/95 px-3 py-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:px-0 sm:py-0">
          <Button className="min-h-11 flex-1 sm:flex-none" variant="outline" disabled={step === 0} onClick={() => setStep(step - 1)}><ChevronLeft /> Voltar</Button>
          <span className="text-sm text-muted-foreground">{brl(total)}</span>
          {step < 5 ? (
            <Button className="min-h-11 flex-1 bg-brand text-primary-foreground sm:flex-none" disabled={!canNext} onClick={() => setStep(step + 1)}>Próximo <ChevronRight /></Button>
          ) : (
            <Button className="min-h-11 flex-1 bg-brand text-primary-foreground shadow-glow sm:flex-none" disabled={sending} onClick={confirm}>{sending && <Loader2 className="animate-spin" />} CONFIRMAR AGENDAMENTO</Button>
          )}
        </div>
      </div>
    </div>
  );
}

const fmtDur = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`;

function Field({ label, v, on, placeholder }: { label: string; v: string; on: (v: string) => void; placeholder?: string }) {
  return <div className="space-y-1.5"><Label>{label}</Label><Input maxLength={label === "Telefone/WhatsApp" ? 20 : label === "E-mail (opcional)" ? 255 : label === "Nome completo" ? 120 : 60} value={v} onChange={(e) => on(e.target.value)} placeholder={placeholder ?? ""} aria-label={label} /></div>;
}
function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4"><span className="text-muted-foreground">{k}</span><span className="text-right">{v}</span></div>;
}
type Svc = { id: string; name: string; description: string; price: number; duration_min: number; image_url: string | null };
function ServiceCard({ s, on, toggle }: { s: Svc; on: boolean; toggle: () => void }) {
  return (
    <button type="button" onClick={toggle} className={`min-h-40 w-full overflow-hidden rounded-xl border text-left transition-all active:scale-[0.99] ${on ? "border-primary shadow-glow" : "border-border hover:border-primary/50"}`}>
      {s.image_url && <img src={s.image_url} alt={s.name} loading="lazy" className="h-32 w-full object-cover sm:h-28" />}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2"><h4 className="font-bold">{s.name}</h4>{on && <Check className="h-5 w-5 shrink-0 text-primary" />}</div>
        <p className="mt-1 text-xs text-muted-foreground">{s.description}</p>
        <div className="mt-3 flex justify-between text-sm"><span className="font-bold text-primary">{brl(s.price)}</span><span className="text-muted-foreground">{fmtDur(s.duration_min)}</span></div>
      </div>
    </button>
  );
}
