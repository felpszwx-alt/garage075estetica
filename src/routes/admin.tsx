import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { saveService, inviteAdministrator, listAdministrators, removeAdministrator } from "@/lib/admin.functions";
import { useEffect, useState } from "react";
import { z } from "zod";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";
import { CalendarDays, LayoutDashboard, LogOut, Settings, Wrench, Camera, Loader2, Trash2, Plus, ShieldCheck } from "lucide-react";
import { AppointmentMoney, Reschedule, People, Financial, Gallery } from "@/components/admin-extra";
import { Agenda, BusinessSettings } from "@/components/admin-settings";
import { useAuth } from "@/hooks/auth-context";
import { serviceSchema } from "@/lib/booking.schemas";
import { supabase } from "@/integrations/supabase/client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { STATUSES, brl, statusLabel } from "@/lib/slots";
import logo from "@/assets/garage075-logo.png.asset.json";

export const Route = createFileRoute("/admin")({
  validateSearch: z.object({ tab: z.string().optional(), q: z.string().optional(), date: z.string().optional(), view: z.string().optional(), from: z.string().optional(), to: z.string().optional(), vehicle: z.string().optional(), service: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Painel — GARAGE075" },
      { name: "description", content: "Painel administrativo GARAGE075." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Painel — GARAGE075" },
      { property: "og:description", content: "Painel administrativo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const { user, ready, signOut } = useAuth();
  const isAdmin = useQuery({
    queryKey: ["isAdmin", user?.id],
    enabled: !!user,
    queryFn: async () => (await supabase.from("user_roles").select("role").eq("user_id", user!.id).eq("role", "admin").maybeSingle()).data != null,
  });
  if (!ready) return <Center><Loader2 className="animate-spin text-primary" /></Center>;
  if (!user) return <Login />;
  if (isAdmin.isLoading) return <Center><Loader2 className="animate-spin text-primary" /></Center>;
  if (!isAdmin.data) return <Center><p>Sua conta não tem acesso de administrador.</p><Button variant="outline" onClick={() => signOut()}>Sair</Button></Center>;
  return <Panel />;
}

function Administrators() {
  const invite = useServerFn(inviteAdministrator);
  const list = useServerFn(listAdministrators);
  const remove = useServerFn(removeAdministrator);
  const qc = useQueryClient();
  const admins = useQuery({ queryKey: ["administrators"], queryFn: () => list() });
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await invite({ data: { email } });
      setMessage({ text: result.invited ? "Convite enviado para " + result.email + "." : "A conta " + result.email + " recebeu acesso administrativo." });
      setEmail("");
      await qc.invalidateQueries({ queryKey: ["administrators"] });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Não foi possível cadastrar o administrador.", error: true });
    } finally {
      setBusy(false);
    }
  }
  async function revoke(userId: string, address: string) {
    if (!confirm("Revogar imediatamente o acesso administrativo de " + address + "? A conta continuará existindo, mas perderá acesso ao painel.")) return;
    try {
      await remove({ data: { userId } });
      setMessage({ text: "Acesso administrativo revogado." });
      await qc.invalidateQueries({ queryKey: ["administrators"] });
    } catch (error) {
      setMessage({ text: error instanceof Error ? error.message : "Não foi possível revogar o acesso.", error: true });
    }
  }
  return (
    <section className="mx-auto max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-black">Administradores</h1>
        <p className="mt-1 text-sm text-muted-foreground">Cadastre e revogue o acesso de pessoas autorizadas ao painel da GARAGE075.</p>
      </div>
      <form onSubmit={submit} className="space-y-4 rounded-xl border border-border bg-card p-4 sm:p-6">
        <div className="space-y-1.5">
          <Label htmlFor="admin-email">E-mail do novo administrador</Label>
          <Input id="admin-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@exemplo.com" className="min-h-12" />
        </div>
        <div className="rounded-lg bg-muted/50 p-3 text-sm text-muted-foreground">
          Convites ficam limitados ao domínio do administrador atual. Para liberar outros domínios, configure ADMIN_INVITE_ALLOWED_DOMAINS no servidor.
        </div>
        {message && <p role="status" className={message.error ? "rounded-lg bg-destructive/10 p-3 text-sm text-destructive" : "rounded-lg bg-primary/10 p-3 text-sm text-foreground"}>{message.text}</p>}
        <Button type="submit" disabled={busy || !email.trim()} className="min-h-12 w-full bg-brand text-primary-foreground">
          {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
          Enviar convite de administrador
        </Button>
      </form>
      <div className="space-y-3 rounded-xl border border-border bg-card p-4 sm:p-6">
        <h2 className="font-bold">Administradores com acesso</h2>
        {admins.isLoading && <p className="text-sm text-muted-foreground">Carregando...</p>}
        {admins.error && <p className="text-sm text-destructive">Não foi possível carregar a lista de administradores.</p>}
        {(admins.data ?? []).map((admin) => (
          <div key={admin.userId} className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
            <div className="min-w-0"><p className="break-all text-sm font-semibold">{admin.email}</p><p className="text-xs text-muted-foreground">Acesso administrativo ativo</p></div>
            <Button type="button" size="sm" variant="destructive" className="min-h-10" onClick={() => revoke(admin.userId, admin.email)}>Revogar acesso</Button>
          </div>
        ))}
        {!admins.isLoading && !(admins.data?.length) && <p className="text-sm text-muted-foreground">Nenhum administrador encontrado.</p>}
      </div>
    </section>
  );
}
function Center({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background p-4">{children}</div>;
}

function Login() {
  const [email, setEmail] = useState(""); const [pw, setPw] = useState("");
  const [mode, setMode] = useState<"in" | "up">("in"); const [msg, setMsg] = useState<string>(); const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(undefined);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password: pw });
      if (error) setMsg("E-mail ou senha inválidos.");
    } else {
      const { error } = await supabase.auth.signUp({ email, password: pw, options: { emailRedirectTo: `${window.location.origin}/admin` } });
      setMsg(error ? error.message : "Conta criada! Confirme o e-mail. O painel é reservado a contas autorizadas.");
    }
    setBusy(false);
  }
  return (
    <Center>
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-card p-8">
        <img src={logo.url} alt="GARAGE075" className="mx-auto h-20 w-20 rounded-lg" />
        <h1 className="text-center text-xl font-bold">Painel administrativo</h1>
        <div className="space-y-1.5"><Label htmlFor="em">E-mail</Label><Input id="em" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></div>
        <div className="space-y-1.5"><Label htmlFor="pw">Senha</Label><Input id="pw" type="password" minLength={6} value={pw} onChange={(e) => setPw(e.target.value)} required /></div>
        {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
        <Button type="submit" disabled={busy} className="w-full bg-brand text-primary-foreground">{mode === "in" ? "Entrar" : "Criar conta"}</Button>
        <button type="button" className="w-full text-xs text-muted-foreground hover:text-foreground" onClick={() => setMode(mode === "in" ? "up" : "in")}>
          {mode === "in" ? "Primeiro acesso? Criar conta" : "Já tenho conta"}
        </button>
      </form>
    </Center>
  );
}

const TABS = [
  { k: "dashboard", l: "Dashboard", I: LayoutDashboard },
  { k: "agenda", l: "Agenda", I: CalendarDays },
  { k: "clientes", l: "Clientes", I: LayoutDashboard },
  { k: "veiculos", l: "Veículos", I: LayoutDashboard },
  { k: "prestados", l: "Serviços prestados", I: Wrench },
  { k: "galeria", l: "Galeria de fotos", I: Camera },
  { k: "analises", l: "Análises", I: LayoutDashboard },
  { k: "agendamentos", l: "Agendamentos", I: CalendarDays },
  { k: "servicos", l: "Serviços", I: Wrench },
  { k: "administradores", l: "Administradores", I: ShieldCheck },
  { k: "config", l: "Configurações", I: Settings },
];

function Panel() {
  const { signOut } = useAuth();
  const { tab = "dashboard" } = Route.useSearch();
  const nav = Route.useNavigate();
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [alertsEnabled, setAlertsEnabled] = useState(false);
  const [newBooking, setNewBooking] = useState<{ id: string; name: string; phone: string; code: string } | null>(null);

  useEffect(() => {
    const channel = supabase
      .channel("admin-new-appointments")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "appointments" }, (payload) => {
        const a = payload.new as { id: string; customer_name?: string; phone?: string; code?: string };
        setNewBooking({ id: a.id, name: a.customer_name ?? "Novo cliente", phone: a.phone ?? "", code: a.code ?? "" });
        if (soundEnabled) {
          try {
            const audio = new AudioContext();
            const playTone = (at: number, frequency: number) => {
              const oscillator = audio.createOscillator();
              const gain = audio.createGain();
              oscillator.type = "sine";
              oscillator.frequency.value = frequency;
              gain.gain.setValueAtTime(0.0001, audio.currentTime + at);
              gain.gain.exponentialRampToValueAtTime(0.22, audio.currentTime + at + 0.02);
              gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + at + 0.28);
              oscillator.connect(gain); gain.connect(audio.destination);
              oscillator.start(audio.currentTime + at); oscillator.stop(audio.currentTime + at + 0.3);
            };
            playTone(0, 880); playTone(0.32, 1175);
            window.setTimeout(() => void audio.close(), 900);
          } catch { /* áudio pode estar bloqueado pelo navegador */ }
        }
        if (alertsEnabled && "Notification" in window && Notification.permission === "granted") {
          const notice = new Notification("Novo agendamento — GARAGE075", {
            body: `${a.customer_name ?? "Cliente"} · ${a.code ?? "Novo agendamento"}`,
            tag: a.id,
          });
          notice.onclick = () => { window.focus(); notice.close(); };
        }
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [soundEnabled, alertsEnabled]);

  async function enableBookingAlerts() {
    setSoundEnabled(true);
    if ("Notification" in window) {
      const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
      setAlertsEnabled(permission === "granted");
    }
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-background md:grid md:grid-cols-[220px_1fr]">
      <aside className="sticky top-0 z-40 border-b border-sidebar-border bg-sidebar/95 p-3 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-sidebar/90 md:static md:min-h-screen md:border-r md:border-b-0 md:shadow-none">
        <div className="mb-3 flex items-center justify-between gap-2 px-1 sm:px-2 md:mb-4"><img src={logo.url} alt="" className="h-9 w-9 rounded" /><span className="font-black text-chrome">GARAGE075</span></div>
        <nav aria-label="Navegação administrativa" className="-mx-1 flex snap-x gap-1 overflow-x-auto overscroll-x-contain pb-1 md:mx-0 md:flex-col md:overflow-visible md:pb-0">
          {TABS.map(({ k, l, I }) => (
            <button key={k} onClick={() => nav({ to: ".", search: { tab: k } })} className={`flex min-h-11 shrink-0 snap-start items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm transition-colors ${tab === k ? "bg-brand text-primary-foreground shadow-sm" : "text-sidebar-foreground hover:bg-sidebar-accent"}`}><I className="h-4 w-4" /> {l}</button>
          ))}
          <button onClick={() => signOut()} className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-muted-foreground hover:bg-sidebar-accent"><LogOut className="h-4 w-4" /> Sair</button>
        </nav>
      </aside>
      <main className="min-w-0 px-3 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-4 sm:px-5 md:p-8">
        <div className="mb-4 grid gap-3 rounded-xl border border-border bg-card p-3 sm:flex sm:items-center sm:justify-between sm:p-4 md:mb-5">
          <div>
            <p className="text-sm font-semibold">Alertas de novos agendamentos</p>
            <p className="text-xs text-muted-foreground">{soundEnabled ? "Som ativado" : "Ative para receber aviso sonoro"} · {alertsEnabled ? "Notificações do navegador ativadas" : "Notificações do navegador desativadas"}</p>
          </div>
          <Button className="min-h-11 w-full sm:w-auto" size="sm" variant={soundEnabled ? "outline" : "default"} onClick={enableBookingAlerts}>
            {soundEnabled ? "Permitir notificações" : "Ativar som e notificações"}
          </Button>
        </div>
        {newBooking && (
          <div role="status" className="mb-5 grid gap-3 rounded-xl border border-primary bg-primary/10 p-3 sm:flex sm:items-center sm:justify-between sm:p-4">
            <div><p className="font-bold">Novo agendamento recebido!</p><p className="text-sm">{newBooking.name} · {newBooking.phone} · {newBooking.code}</p></div>
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <Button className="min-h-11" size="sm" onClick={() => { setNewBooking(null); nav({ to: ".", search: { tab: "agendamentos" } }); }}>Ver agendamentos</Button>
              <Button className="min-h-11" size="sm" variant="outline" onClick={() => setNewBooking(null)}>Fechar</Button>
            </div>
          </div>
        )}
        {tab === "dashboard" && <Dashboard />}
        {tab === "agenda" && <Agenda />}
        {tab === "clientes" && <People />}
        {tab === "veiculos" && <People vehicles />}
        {tab === "prestados" && <Gallery completed />}
        {tab === "galeria" && <Gallery />}
        {tab === "analises" && <Financial />}
        {tab === "agendamentos" && <Appointments />}
        {tab === "servicos" && <Services />}
        {tab === "config" && <Config />}
        {tab === "administradores" && <Administrators />}
      </main>
    </div>
  );
}

const spDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
const dt = (s: string) => new Date(s).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" });

function useAppointments() {
  return useQuery({
    queryKey: ["admin-appts"],
    queryFn: async () => {
      const { data, error } = await supabase.from("appointments").select("*, appointment_items(name,price,is_addon)").order("start_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data;
    },
  });
}

function Dashboard() {
  const { data = [] } = useAppointments();
  const today = spDate(new Date().toISOString()); const month = today.slice(0, 7);
  const valid = data.filter((a) => a.status !== "cancelado");
  const todays = valid.filter((a) => spDate(a.start_at) === today);
  const done = (a: { status: string }) => a.status === "finalizado" || a.status === "entregue";
  const cards = [
    ["Agendamentos hoje", todays.length],
    ["Em andamento", valid.filter((a) => ["iniciado", "andamento", "aguardando_finalizacao"].includes(a.status)).length],
    ["Finalizados", valid.filter(done).length],
    ["Faturamento do dia", brl(valid.filter(a => done(a) && spDate(a.finished_at ?? a.start_at) === today).reduce((s, a) => s + Number(a.total), 0))],
    ["Faturamento do mês", brl(valid.filter((a) => done(a) && spDate(a.finished_at ?? a.start_at).startsWith(month)).reduce((s, a) => s + Number(a.total), 0))],
    ["Carros atendidos", valid.filter((a) => done(a) && a.vehicle_type === "car").length],
    ["Motos atendidas", valid.filter((a) => done(a) && a.vehicle_type === "moto").length],
  ] as const;
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(Date.now() - (6 - i) * 86400000).toISOString(); const k = spDate(d);
    return { dia: k.slice(8) + "/" + k.slice(5, 7), valor: valid.filter((a) => done(a) && spDate(a.finished_at ?? a.start_at) === k).reduce((s, a) => s + Number(a.total), 0) }; });
  const upcoming = valid.filter((a) => new Date(a.start_at) > new Date() && a.status === "agendado").reverse().slice(0, 5);
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black">Dashboard</h1>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{cards.map(([l, v]) => <div key={l} className="rounded-xl border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-2xl font-black text-primary">{v}</p></div>)}</div>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4"><p className="mb-3 font-semibold">Faturamento — últimos 7 dias</p>
          <div className="h-56"><ResponsiveContainer><BarChart data={days}><XAxis dataKey="dia" stroke="var(--muted-foreground)" fontSize={12} /><YAxis stroke="var(--muted-foreground)" fontSize={12} /><Tooltip formatter={(v) => brl(Number(v))} contentStyle={{ background: "var(--card)", border: "1px solid var(--border)" }} /><Bar dataKey="valor" fill="var(--primary)" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></div>
        <div className="rounded-xl border border-border bg-card p-4"><p className="mb-3 font-semibold">Próximos agendamentos</p>
          {upcoming.length === 0 && <p className="text-sm text-muted-foreground">Nenhum.</p>}
          {upcoming.map((a) => <div key={a.id} className="flex justify-between border-b border-border py-2 text-sm last:border-0"><span>{dt(a.start_at)} · {a.customer_name}</span><span className="text-muted-foreground">{a.brand} {a.model}</span></div>)}</div>
      </div>
    </div>
  );
}

function customerCompletionWhatsApp(a: { customer_name: string; phone: string; vehicle_type: string; model: string | null; code: string }) {
  const digits = String(a.phone ?? "").replace(/\\D/g, "");
  const number = digits.startsWith("55") ? digits : `55${digits}`;
  const vehicle = a.vehicle_type === "car" ? "carro" : "moto";
  const model = a.model ? ` (${a.model})` : "";
  const hour = new Date().getHours();
  const greeting = hour >= 5 && hour < 12 ? "Bom dia" : hour >= 12 && hour < 18 ? "Boa tarde" : "Boa noite";
  const trackingUrl = typeof window !== "undefined" ? `${window.location.origin}/acompanhe` : "https://garage075estetica.lovable.app/acompanhe";
  const message = `${greeting}, ${a.customer_name}! 😊

Temos uma ótima notícia: o serviço do seu ${vehicle}${model} foi finalizado no GARAGE075 e seu veículo já está pronto para retirada.

📸 As fotos do serviço também serão disponibilizadas no nosso site de agendamento para você acompanhar e salvar.

Para visualizar e salvar suas fotos, siga este passo a passo:
1. Acesse: ${trackingUrl}
2. Informe o código do agendamento: ${a.code}
3. Digite o mesmo telefone informado no agendamento.
4. Clique em "Consultar".
5. Role a página até a seção "Fotos do seu veículo".
6. Clique em "Salvar foto" abaixo da imagem desejada.

As fotos aparecerão assim que forem publicadas pela nossa equipe.

Obrigado pela confiança! Será um prazer atendê-lo novamente. — GARAGE075`;
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}

function Appointments() {
  const qc = useQueryClient();
  const { data = [], isLoading } = useAppointments();
  const { q: filter = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const setFilter = (q: string) => navigate({ to: ".", search: (prev) => ({ ...prev, q }) });
  const [open, setOpen] = useState<string>();
  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      
      const r1 = await supabase.from("appointments").update({ status }).eq("id", id); if (r1.error) throw r1.error;
      
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-appts"] }),
  });
  const list = data.filter((a) => !filter || `${a.code} ${a.customer_name} ${a.plate} ${a.phone}`.toLowerCase().includes(filter.toLowerCase()));
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between"><h1 className="text-2xl font-black">Agendamentos</h1><Input className="min-h-11 w-full sm:max-w-xs" placeholder="Buscar código, nome, placa..." value={filter} onChange={(e) => setFilter(e.target.value)} /><Link to="/agendar" className="inline-flex min-h-11 items-center justify-center rounded-md bg-brand px-4 py-2 text-sm font-semibold text-primary-foreground">Novo agendamento</Link></div>
      {setStatus.isError && <p role="alert" className="text-destructive">Não foi possível alterar o status.</p>}
      {isLoading && <Loader2 className="animate-spin text-primary" />}
      {list.map((a) => (
        <div key={a.id} className="rounded-xl border border-border bg-card p-4">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <button className="min-w-0 text-left" onClick={() => setOpen(open === a.id ? undefined : a.id)}>
              <p className="font-semibold"><span className="font-mono text-primary">{a.code}</span> · {a.customer_name} · {a.phone}</p>
              <p className="truncate text-sm text-muted-foreground">{dt(a.start_at)} · {a.vehicle_type === "car" ? "Carro" : "Moto"} {a.brand} {a.model} {a.plate} · {brl(Number(a.total))}</p>
            </button>
            <select aria-label={`Status ${a.code}`} value={a.status} onChange={(e) => (e.target.value !== "cancelado" || confirm("Cancelar este agendamento?")) && setStatus.mutate({ id: a.id, status: e.target.value })} className="min-h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-sm sm:w-auto">
              {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
            {a.status === "agendado" || a.status === "aguardando" ? <Button className="min-h-11 w-full sm:w-auto" size="sm" onClick={() => setStatus.mutate({ id: a.id, status: "iniciado" })}>Iniciar</Button> : null}
            {["iniciado", "andamento", "aguardando_finalizacao"].includes(a.status) && <Button className="min-h-11 w-full sm:w-auto" size="sm" onClick={() => setStatus.mutate({ id: a.id, status: "finalizado" })}>Finalizar</Button>}
            {a.status === "finalizado" && (
              <>
                <a href={customerCompletionWhatsApp(a)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-[#25D366] px-3 text-sm font-semibold text-white hover:bg-[#1fb95a] sm:w-auto">
                  Avisar cliente no WhatsApp
                </a>
                <Button className="min-h-11 w-full sm:w-auto" size="sm" variant="outline" onClick={() => setStatus.mutate({ id: a.id, status: "entregue" })}>Marcar entregue</Button>
              </>
            )}
          </div>
          {open === a.id && (
            <div className="mt-4 min-w-0 space-y-4 border-t border-border pt-4 text-sm">
              <ul>{a.appointment_items.map((i) => <li key={i.name} className="flex justify-between"><span>{i.is_addon ? "+ " : ""}{i.name}</span><span>{brl(Number(i.price))}</span></li>)}</ul>
              {a.notes && <p className="text-muted-foreground">Obs.: {a.notes}</p>}
              <p className="text-muted-foreground">Status atual: {statusLabel(a.status)}</p>
              <Reschedule id={a.id} start={a.start_at} duration={a.duration_min} />
              <AppointmentMoney id={a.id} />
              <Photos appointmentId={a.id} />
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function Photos({ appointmentId }: { appointmentId: string }) {
  const qc = useQueryClient();
  const [caption, setCaption] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [busy, setBusy] = useState(false);
  const [publishForCustomer, setPublishForCustomer] = useState(true);
  const photos = useQuery({
    queryKey: ["photos", appointmentId],
    queryFn: async () => {
      const { data, error } = await supabase.from("appointment_photos").select("*").eq("appointment_id", appointmentId).order("created_at", { ascending: true });
      if (error) throw error;
      if (!data?.length) return [];
      const { data: signed } = await supabase.storage.from("vehicle-photos").createSignedUrls(data.map((p) => p.path), 60);
      return data.map((p, i) => ({ ...p, url: signed?.[i]?.signedUrl ?? "" }));
    },
  });
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true); setPhotoError("");
    for (const f of Array.from(files)) {
      if (!f.type.startsWith("image/") || f.size > 10 * 1024 * 1024) { setPhotoError("Use imagens de até 10 MB."); continue; }
      const path = `${appointmentId}/${Date.now()}-${f.name.replace(/[^\w.]/g, "_")}`;
      const up = await supabase.storage.from("vehicle-photos").upload(path, f);
      if (up.error) { setPhotoError("Não foi possível enviar a foto."); continue; }
      const saved = await supabase.from("appointment_photos").insert({ appointment_id: appointmentId, path, caption, published: publishForCustomer });
      if (saved.error) { await supabase.storage.from("vehicle-photos").remove([path]); setPhotoError("Não foi possível salvar a foto."); }
    }
    setBusy(false); setCaption("");
    qc.invalidateQueries({ queryKey: ["photos", appointmentId] });
  }
  return (
    <div className="space-y-3">
      <p className="font-semibold">Fotos do veículo durante o serviço</p>
      <div className="grid gap-2 sm:flex sm:flex-wrap sm:items-center">
        <Input className="min-h-11 w-full sm:max-w-xs" placeholder="Descrição (opcional)" value={caption} onChange={(e) => setCaption(e.target.value)} />
        <div className="grid gap-2 sm:flex sm:flex-wrap">
          <label className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-brand px-3 py-2 text-primary-foreground sm:w-auto">
            <Camera className="h-4 w-4" /> Abrir câmera
            <input type="file" accept="image/*" capture="environment" disabled={busy} className="hidden" onChange={(e) => { upload(e.target.files); e.currentTarget.value = ""; }} />
          </label>
          <label className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-input bg-background px-3 py-2 sm:w-auto">
            Selecionar da galeria (PNG, JPG, WEBP, GIF)
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple disabled={busy} className="hidden" onChange={(e) => { upload(e.target.files); e.currentTarget.value = ""; }} />
          </label>
        </div>
      </div>
      <label className="flex min-h-11 items-center gap-2 text-sm text-muted-foreground">
        <Switch checked={publishForCustomer} onCheckedChange={setPublishForCustomer} />
        Disponibilizar estas fotos para o cliente salvar
      </label>
      {photoError && <p role="alert" className="text-destructive">{photoError}</p>}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {photos.data?.map((p) => (
          <div key={p.id} className="space-y-1">
            <img src={p.url} alt={p.caption || "Foto do veículo"} className="aspect-square w-full rounded-md object-cover" />
            {p.caption && <p className="text-xs text-muted-foreground">{p.caption}</p>}
            <p className="text-xs">{p.published ? "Visível para o cliente" : "Somente administração"}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

type Svc = { id?: string; name: string; category: string; description: string; price: number; duration_min: number; vehicle_type: string; image_url: string | null; is_addon: boolean; active: boolean; verified: boolean };
const blank: Svc = { name: "", category: "Geral", description: "", price: 0, duration_min: 60, vehicle_type: "both", image_url: null, is_addon: false, active: true, verified: true };

function Services() {
  const saveFn = useServerFn(saveService);
  const qc = useQueryClient(); const [edit, setEdit] = useState<Svc>();
  const { data = [] } = useQuery({ queryKey: ["admin-services"], queryFn: async () => (await supabase.from("services").select("*").order("is_addon").order("category").order("name")).data ?? [] });
  const save = useMutation({
    mutationFn: async (s: Svc) => {
      const parsed = serviceSchema.parse(s);
      await saveFn({ data: parsed });
    },
    onSuccess: () => { setEdit(undefined); qc.invalidateQueries({ queryKey: ["admin-services"] }); qc.invalidateQueries({ queryKey: ["catalog"] }); },
  });
  const del = useMutation({
    mutationFn: async (id: string) => { const r = await supabase.from("services").delete().eq("id", id); if (r.error) throw r.error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin-services"] }),
  });
  const groups = [
    { key: "car" as const, title: "Serviços para carros", description: "Serviços disponíveis para veículos de quatro rodas.", items: data.filter((s) => s.vehicle_type === "car") },
    { key: "moto" as const, title: "Serviços para motos", description: "Serviços específicos para motocicletas.", items: data.filter((s) => s.vehicle_type === "moto") },
    { key: "both" as const, title: "Serviços para carros e motos", description: "Serviços compartilhados entre as duas categorias.", items: data.filter((s) => s.vehicle_type === "both") },
  ];
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <h1 className="text-2xl font-black">Serviços</h1>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button className="min-h-12 w-full bg-brand text-primary-foreground" onClick={() => setEdit({ ...blank, vehicle_type: "car" })}><Plus className="mr-2 h-4 w-4" /> Novo serviço para carro</Button>
          <Button className="min-h-12 w-full bg-brand text-primary-foreground" onClick={() => setEdit({ ...blank, vehicle_type: "moto" })}><Plus className="mr-2 h-4 w-4" /> Novo serviço para moto</Button>
        </div>
      </div>
      {edit && (
        <form className="grid gap-3 rounded-xl border border-primary bg-card p-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(edit); }}>
          <div className="space-y-1"><Label htmlFor="service-name">Nome</Label><Input id="service-name" aria-label="Nome do serviço" maxLength={120} required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
          <div className="space-y-1"><Label>Categoria</Label><Input aria-label="Categoria" value={edit.category} onChange={(e) => setEdit({ ...edit, category: e.target.value })} /></div>
          <div className="space-y-1"><Label>Preço (R$)</Label><Input aria-label="Preço (R$)" type="number" step="0.01" min="0" value={edit.price} onChange={(e) => setEdit({ ...edit, price: Number(e.target.value) })} /></div>
          <div className="space-y-1"><Label>Duração (min)</Label><Input aria-label="Duração (min)" type="number" min="5" value={edit.duration_min} onChange={(e) => setEdit({ ...edit, duration_min: Number(e.target.value) })} /></div>
          <div className="space-y-1"><Label>Veículo</Label><select className="w-full min-h-11 rounded-md border border-input bg-background px-3 py-2 text-sm" value={edit.vehicle_type} onChange={(e) => setEdit({ ...edit, vehicle_type: e.target.value })}><option value="car">Somente carro</option><option value="moto">Somente moto</option><option value="both">Carro e moto</option></select></div>
          <div className="space-y-1"><Label>URL da imagem</Label><Input value={edit.image_url ?? ""} onChange={(e) => setEdit({ ...edit, image_url: e.target.value || null })} /></div>
          <div className="space-y-1 sm:col-span-2"><Label>Descrição</Label><Textarea value={edit.description} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></div>
          <label className="flex items-center gap-2 text-sm"><Switch checked={edit.is_addon} onCheckedChange={(v) => setEdit({ ...edit, is_addon: v })} /> É adicional</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={edit.verified} onCheckedChange={(v) => setEdit({ ...edit, verified: v })} /> Preço e duração aprovados</label>
          <label className="flex items-center gap-2 text-sm"><Switch checked={edit.active} onCheckedChange={(v) => setEdit({ ...edit, active: v })} /> Ativo</label>
          <div className="flex flex-col gap-2 sm:col-span-2 sm:flex-row"><Button type="submit" disabled={save.isPending} className="min-h-11 bg-brand text-primary-foreground">Salvar serviço</Button><Button type="button" variant="outline" className="min-h-11" onClick={() => setEdit(undefined)}>Cancelar</Button></div>
        </form>
      )}
      {save.isError && <p role="alert" className="text-destructive">Não foi possível salvar. Confira os campos.</p>}
      {del.isError && <p role="alert" className="text-destructive">Não foi possível excluir o serviço.</p>}
      {groups.map((group) => (
        <section key={group.key} className="space-y-3 rounded-xl border border-border bg-card/40 p-3 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><h2 className="text-lg font-bold">{group.title}</h2><p className="text-xs text-muted-foreground">{group.description}</p></div>
            <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">{group.items.length} serviço(s)</span>
          </div>
          {group.items.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">Nenhum serviço cadastrado nesta categoria.</p> : (
            <div className="grid gap-3 md:grid-cols-2">
              {group.items.map((s) => (
                <div key={s.id} className={`rounded-xl border border-border bg-card p-4 ${s.active ? "" : "opacity-50"}`}>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                    <div className="min-w-0"><p className="truncate font-bold">{s.is_addon ? "+ " : ""}{s.name}</p>{!s.verified && <p className="text-xs text-destructive">Exemplo — precisa de aprovação</p>}<p className="text-xs text-muted-foreground">{s.category} · {s.duration_min} min · {s.active ? "Ativo" : "Inativo"}</p></div>
                    <p className="font-bold text-primary">{brl(Number(s.price))}</p>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:flex">
                    <Button className="min-h-10" size="sm" variant="outline" onClick={() => setEdit({ ...s, price: Number(s.price) })}>Editar</Button>
                    <Button className="min-h-10" size="sm" variant="outline" onClick={() => save.mutate({ ...s, price: Number(s.price), active: !s.active })}>{s.active ? "Desativar" : "Ativar"}</Button>
                    <Button className="min-h-10" size="sm" variant="ghost" aria-label={`Excluir ${s.name}`} onClick={() => confirm("Excluir serviço?") && del.mutate(s.id)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
function Config() {
  const qc = useQueryClient();
  const hours = useQuery({ queryKey: ["admin-hours"], queryFn: async () => (await supabase.from("business_hours").select("*").order("weekday")).data ?? [] });
  const settings = useQuery({ queryKey: ["admin-settings"], queryFn: async () => (await supabase.from("app_settings").select("*").eq("id", 1).single()).data });
  const blocked = useQuery({ queryKey: ["admin-blocked"], queryFn: async () => (await supabase.from("blocked_dates").select("*").order("date")).data ?? [] });
  const [bd, setBd] = useState(""); const [reason, setReason] = useState("");
  const inv = () => { qc.invalidateQueries({ queryKey: ["admin-hours"] }); qc.invalidateQueries({ queryKey: ["admin-settings"] }); qc.invalidateQueries({ queryKey: ["admin-blocked"] }); qc.invalidateQueries({ queryKey: ["catalog"] }); };
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-black">Configurações</h1>
      <BusinessSettings />
      <section className="rounded-xl border border-border bg-card p-4">
        <p className="mb-3 font-semibold">Horário de funcionamento</p>
        {hours.data?.map((h) => (
          <div key={h.weekday} className="grid grid-cols-[1fr_auto] sm:grid-cols-[110px_auto_1fr_1fr] items-center gap-3 border-b border-border py-2 last:border-0">
            <span className="text-sm">{DAYS[h.weekday]}</span>
            <Switch checked={h.is_open} onCheckedChange={async (v) => { await supabase.from("business_hours").update({ is_open: v }).eq("weekday", h.weekday); inv(); }} />
            <Input type="time" defaultValue={h.open_time.slice(0, 5)} onBlur={async (e) => { await supabase.from("business_hours").update({ open_time: e.target.value }).eq("weekday", h.weekday); inv(); }} />
            <Input type="time" defaultValue={h.close_time.slice(0, 5)} onBlur={async (e) => { await supabase.from("business_hours").update({ close_time: e.target.value }).eq("weekday", h.weekday); inv(); }} />
          </div>
        ))}
      </section>
      {settings.data && (
        <section className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-2">
          <div className="space-y-1"><Label>Veículos atendidos ao mesmo tempo</Label><Input type="number" min="1" defaultValue={settings.data.capacity} onBlur={async (e) => { await supabase.from("app_settings").update({ capacity: Math.max(1, Number(e.target.value)) }).eq("id", 1); inv(); }} /></div>
          <div className="space-y-1"><Label>Intervalo entre horários (min)</Label><Input type="number" min="10" step="5" defaultValue={settings.data.slot_interval_min} onBlur={async (e) => { await supabase.from("app_settings").update({ slot_interval_min: Math.max(10, Number(e.target.value)) }).eq("id", 1); inv(); }} /></div>
        </section>
      )}
      <section className="rounded-xl border border-border bg-card p-4">
        <p className="mb-3 font-semibold">Feriados, folgas e bloqueios</p>
        <div className="flex flex-wrap gap-2"><Input type="date" className="max-w-44" value={bd} onChange={(e) => setBd(e.target.value)} /><Input className="max-w-xs" placeholder="Motivo" value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button disabled={!bd} onClick={async () => { await supabase.from("blocked_dates").insert({ date: bd, reason }); setBd(""); setReason(""); inv(); }}>Bloquear</Button></div>
        <ul className="mt-3 space-y-1 text-sm">{blocked.data?.map((b) => <li key={b.id} className="flex items-center justify-between"><span>{b.date.split("-").reverse().join("/")} — {b.reason}</span><Button size="sm" variant="ghost" aria-label="Remover" onClick={async () => { await supabase.from("blocked_dates").delete().eq("id", b.id); inv(); }}><Trash2 className="h-4 w-4" /></Button></li>)}</ul>
      </section>
    </div>
  );
}
