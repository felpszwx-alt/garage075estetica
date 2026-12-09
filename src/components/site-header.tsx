import { Link } from "@tanstack/react-router";
import logo from "@/assets/garage075-logo.png.asset.json";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/" className="flex items-center gap-3">
          <img src={logo.url} alt="GARAGE075" className="h-11 w-11 rounded-md object-cover" />
          <span className="hidden text-lg font-black tracking-wide text-chrome sm:block">GARAGE075</span>
        </Link>
        <nav className="flex items-center gap-1">
          <Link to="/acompanhe" className="px-3 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">Acompanhe</Link>
          <Link to="/agendar" className="rounded-md bg-brand px-4 py-2 text-sm font-semibold text-primary-foreground shadow-glow transition-transform hover:scale-105">Agendar</Link>
        </nav>
      </div>
    </header>
  );
}
