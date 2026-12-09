import { createFileRoute } from "@tanstack/react-router";
import { Bike, Car, Sparkles, Droplets, ShieldCheck, Clock, CalendarCheck, Search } from "lucide-react";
import logo from "@/assets/garage075-logo.png.asset.json";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GARAGE075 — Estética Automotiva para Motos e Carros" },
      { name: "description", content: "Lavagem, polimento, vitrificação e higienização. Agende online na GARAGE075." },
    ],
  }),
  component: Index,
});

const services = [
  { icon: Droplets, name: "Lavagem Detalhada", desc: "Limpeza completa com produtos premium, sem riscos à pintura." },
  { icon: Sparkles, name: "Polimento Técnico", desc: "Remoção de riscos e devolução do brilho original." },
  { icon: ShieldCheck, name: "Vitrificação", desc: "Proteção cerâmica de longa duração para a pintura." },
  { icon: Clock, name: "Higienização", desc: "Limpeza profunda de bancos, estofados e interiores." },
];

function Index() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <img src={logo.url} alt="GARAGE075" className="h-12 w-12 rounded-md object-cover" />
          <nav className="flex items-center gap-2">
            <a href="#servicos" className="hidden px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:block">Serviços</a>
            <a href="#acompanhe" className="hidden px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground sm:block">Acompanhe</a>
            <a href="#agendar" className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-105">Agendar</a>
          </nav>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,var(--primary)_0%,transparent_60%)] opacity-20" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-20 md:grid-cols-2">
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
            <p className="mb-4 text-sm font-semibold uppercase tracking-[0.3em] text-primary">Estética automotiva</p>
            <h1 className="text-5xl font-black leading-tight md:text-6xl">
              <span className="text-chrome">Seu veículo</span><br />brilhando como novo.
            </h1>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">
              Cuidado premium para motos e carros. Agende online em poucos passos e acompanhe o serviço em tempo real.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href="#agendar" className="inline-flex items-center gap-2 rounded-md bg-brand px-6 py-3 font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-105">
                <CalendarCheck className="h-5 w-5" /> Agendar agora
              </a>
              <a href="#acompanhe" className="inline-flex items-center gap-2 rounded-md border border-border px-6 py-3 font-semibold transition-colors hover:border-primary hover:text-primary">
                <Search className="h-5 w-5" /> Acompanhe seu veículo
              </a>
            </div>
          </div>
          <div className="flex justify-center animate-in fade-in zoom-in-95 duration-1000">
            <img src={logo.url} alt="Logo GARAGE075" className="w-full max-w-sm rounded-2xl shadow-glow" />
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-card/50">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-2">
          {[{ icon: Bike, t: "Motos", d: "Especialistas em duas rodas" }, { icon: Car, t: "Carros", d: "Do compacto ao SUV" }].map((v) => (
            <div key={v.t} className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand"><v.icon className="h-7 w-7 text-primary-foreground" /></div>
              <div className="min-w-0"><h3 className="text-xl font-bold">{v.t}</h3><p className="text-muted-foreground">{v.d}</p></div>
            </div>
          ))}
        </div>
      </section>

      <section id="servicos" className="mx-auto max-w-6xl px-4 py-20">
        <h2 className="text-center text-4xl font-black"><span className="text-chrome">Nossos serviços</span></h2>
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => (
            <div key={s.name} className="group rounded-xl border border-border bg-card p-6 transition-all hover:-translate-y-1 hover:border-primary hover:shadow-glow">
              <s.icon className="h-10 w-10 text-primary transition-transform group-hover:scale-110" />
              <h3 className="mt-4 text-lg font-bold">{s.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="agendar" className="mx-auto max-w-6xl px-4 pb-20">
        <div className="rounded-2xl bg-brand p-10 text-center text-primary-foreground shadow-glow">
          <h2 className="text-3xl font-black">Pronto para agendar?</h2>
          <p className="mt-2 opacity-90">O agendamento online está chegando em breve.</p>
        </div>
      </section>

      <footer id="acompanhe" className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} GARAGE075 — Estética duas rodas
      </footer>
    </div>
  );
}
