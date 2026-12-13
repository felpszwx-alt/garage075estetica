import { createFileRoute, Link } from "@tanstack/react-router";
import { Bike, Car, Sparkles, CalendarCheck, Search } from "lucide-react";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getPublicCatalog, getGallery } from "@/lib/booking.functions";
import { brl, onlyDigits } from "@/lib/slots";
import { SiteHeader } from "@/components/site-header";
import logo from "@/assets/garage075-logo.png.asset.json";

const catalogOptions = queryOptions({queryKey:["catalog"],queryFn:()=>getPublicCatalog()});
const galleryOptions = queryOptions({queryKey:["public-gallery"],queryFn:()=>getGallery()});
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "GARAGE075 — Estética Automotiva para Motos e Carros" },
      { name: "description", content: "Lavagem, polimento, vitrificação e higienização. Agende online na GARAGE075." },
      { property: "og:title", content: "GARAGE075 — Estética Automotiva" },
      { property: "og:description", content: "Agende online sua estética automotiva para motos e carros." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async ({context})=>{await Promise.all([context.queryClient.ensureQueryData(catalogOptions),context.queryClient.ensureQueryData(galleryOptions)]);},
  errorComponent:()=> <div className="p-10">Não foi possível carregar. Atualize a página.</div>,
  notFoundComponent:()=> <div className="p-10">Página não encontrada.</div>,
  component: Index,
});

function Index() {
  const {data:catalog}=useSuspenseQuery(catalogOptions);
  const {data:gallery}=useSuspenseQuery(galleryOptions);
  const services=catalog.services.filter(s=>!s.is_addon);
  const settings=catalog.settings;
  return (
    <div className="min-h-screen bg-background text-foreground">
      <SiteHeader />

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
              <Link to="/agendar" className="inline-flex items-center gap-2 rounded-md bg-brand px-6 py-3 font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-105">
                <CalendarCheck className="h-5 w-5" /> Agendar agora
              </Link>
              <Link to="/acompanhe" className="inline-flex items-center gap-2 rounded-md border border-border px-6 py-3 font-semibold transition-colors hover:border-primary hover:text-primary">
                <Search className="h-5 w-5" /> Acompanhe seu veículo
              </Link>
            </div>
          </div>
          <div className="flex justify-center animate-in fade-in zoom-in-95 duration-1000">
            <img src={settings?.logo_url || logo.url} width={384} height={384} fetchPriority="high" alt="Logo GARAGE075" className="w-full max-w-sm rounded-2xl shadow-glow" />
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
        {!services.length && <p className="mt-6 text-center text-muted-foreground">Nosso catálogo está sendo atualizado.</p>}
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {services.map((s) => (
            <div key={s.name} className="group rounded-xl border border-border bg-card p-6 transition-all hover:-translate-y-1 hover:border-primary hover:shadow-glow">
              <Sparkles className="h-10 w-10 text-primary transition-transform group-hover:scale-110" />
              <h3 className="mt-4 text-lg font-bold">{s.name}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{s.description}</p><p className="mt-4 font-bold text-primary">{brl(s.price)} · {s.duration_min} min</p>
            </div>
          ))}
        </div>
      </section>

      {gallery.length>0 && <section className="mx-auto max-w-6xl px-4 pb-16"><h2 className="mb-6 text-3xl font-black text-chrome">Trabalhos realizados</h2><div className="grid gap-4 sm:grid-cols-3">{gallery.map(p=><figure key={p.url}><img src={p.url} alt={p.caption||"Trabalho GARAGE075"} loading="lazy" className="aspect-video w-full rounded-xl object-cover"/>{p.caption&&<figcaption className="mt-2 text-sm text-muted-foreground">{p.caption}</figcaption>}</figure>)}</div></section>}
      {(settings?.phone||settings?.address)&&<section className="mx-auto max-w-6xl px-4 pb-12"><h2 className="text-2xl font-black">Contato e localização</h2>{settings.phone&&<a href={`https://wa.me/55${onlyDigits(settings.phone)}`} target="_blank" rel="noreferrer" className="mt-3 block text-primary">WhatsApp: {settings.phone}</a>}{settings.address&&<a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.address)}`} target="_blank" rel="noreferrer" className="mt-3 block text-muted-foreground">{settings.address}</a>}</section>}
      <section id="agendar" className="mx-auto max-w-6xl px-4 pb-20">
        <div className="rounded-2xl bg-brand p-10 text-center text-primary-foreground shadow-glow">
          <h2 className="text-3xl font-black">Pronto para agendar?</h2>
          <p className="mt-2 opacity-90">Escolha serviços, data e horário em poucos passos.</p>
          <Link to="/agendar" className="mt-6 inline-block rounded-md bg-background px-6 py-3 font-semibold text-foreground transition-transform hover:scale-105">Agendar agora</Link>
        </div>
      </section>

      <footer className="border-t border-border py-8 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} GARAGE075 — Estética duas rodas<br/><Link to="/admin" className="mt-2 inline-block text-xs hover:text-primary">Acesso administrativo</Link>
      </footer>
    </div>
  );
}
