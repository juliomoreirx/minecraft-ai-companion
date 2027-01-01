import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  Hammer,
  Package,
  Shield,
  Settings2,
  PanelLeft,
  ChevronRight,
  Database,
  ChevronDown,
  FlaskConical,
  RefreshCw,
  X,
  HardDrive,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
import { Pixel } from "./Art";
import { Overview } from "./Overview";
import { Plans, Inventory, Settings } from "./Pages";
import { Capture } from "./Capture";
import { Editor } from "./Editor";
import type { State, Popup, Command, CatalogState } from "./model";
const pages = [
  "Visão geral",
  "Construções",
  "Inventário",
  "Sobrevivência",
  "Configurações",
];
const icons = [LayoutDashboard, Hammer, Package, Shield, Settings2];
const routes = [
  "inicio",
  "construcoes",
  "inventario",
  "sobrevivencia",
  "configuracoes",
];
function pageIndex() {
  return Math.max(0, routes.indexOf(location.hash.slice(1)));
}
function App() {
  const [page, setPage] = useState(pageIndex);
  const [s, set] = useState<State>();
  const [official, setOfficial] = useState<CatalogState>({
    imported: false,
    version: null,
    count: 0,
    items: [],
  });
  const [error, fail] = useState("");
  const [popup, open] = useState<Popup>();
  const [nav, collapse] = useState(false);
  const [notice, notify] = useState("");
  const busy = useRef(false);
  const timer = useRef(0);
  async function loadCatalog() {
    try {
      const response = await fetch("/api/catalog");
      if (!response.ok) return;
      const data = (await response.json()) as Partial<CatalogState>;
      if (Array.isArray(data.items)) {
        setOfficial({
          imported: Boolean(data.imported),
          version: typeof data.version === "string" ? data.version : null,
          count: typeof data.count === "number" ? data.count : data.items.length,
          items: data.items,
        });
      }
    } catch {
      // Optional catalog: keep running with local references and built-in heuristic.
    }
  }
  async function load(
    profile = s
      ? s.demo
        ? "demo"
        : "local"
      : localStorage.profile === "local"
        ? "local"
        : "demo",
    command?: Command,
  ) {
    if (busy.current) return;
    busy.current = true;
    fail("");
    try {
      const response = await fetch(
        "/api/" + profile,
        command
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ revision: s?.revision, command }),
            }
          : {},
      );
      const result = await response.json();
      if (!response.ok) {
        fail(result.error);
        return;
      }
      set(result);
      localStorage.profile = profile;
      open(undefined);
      if (!command) void loadCatalog();
      if (command) {
        notify("Alterações salvas");
        clearTimeout(timer.current);
        timer.current = window.setTimeout(() => notify(""), 2200);
      }
    } catch {
      fail(
        "Sem conexão com o servidor local. Confira se o aplicativo está em execução.",
      );
    } finally {
      busy.current = false;
    }
  }
  useEffect(() => {
    void load();
    function navigate() {
      setPage(pageIndex());
      open(undefined);
      collapse(false);
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const go = (n: number) => {
    location.hash = routes[n];
    collapse(false);
  };
  if (!s)
    return (
      <div className="center">
        {error || "Abrindo o banco local…"}
        {error && <button onClick={() => void load()}>Tentar de novo</button>}
      </div>
    );
  const controls = {
    s,
    official,
    open: (m: Popup) => {
      fail("");
      open(m);
    },
    save: (c: Command) => void load(s.demo ? "demo" : "local", c),
  };
  const alert = error && (
    <div role="alert">
      {error}
      <button onClick={() => fail("")} aria-label="Fechar aviso">
        <X />
      </button>
    </div>
  );
  return (
    <div className={"layout " + (nav ? "toggle" : "")}>
      {nav && (
        <button
          className="shade"
          aria-label="Fechar navegação"
          onClick={() => collapse(false)}
        />
      )}
      <aside>
        <button className="brand" onClick={() => go(0)}>
          <Pixel kind="grass" size={38} />
          <span>
            Minecraft<small>AI COMPANION</small>
          </span>
        </button>
        <nav>
          {pages.map((label, i) => {
            const Icon = icons[i];
            return (
              <div key={label}>
                {i === 0 && <h4>Painel</h4>}
                {i === 1 && <h4>Especialistas</h4>}
                {i === 4 && <h4>Sistema</h4>}
                <a
                  href={"#" + routes[i]}
                  onClick={() => collapse(false)}
                  aria-current={i === page ? "page" : undefined}
                >
                  <Icon />
                  {label}
                </a>
              </div>
            );
          })}
        </nav>
        <div className="foot">
          <HardDrive size={18} />
          <span>
            Armazenamento local<small>SQLite · v1.2.2</small>
          </span>
        </div>
      </aside>
      <main>
        <div className="bar">
          <button
            aria-label="Alternar navegação"
            onClick={() => collapse(!nav)}
          >
            <PanelLeft />
          </button>
          <span className="crumb">
            Painel <ChevronRight size={14} />
          </span>
          <b>{pages[page]}</b>
          <div className="spacer" />
          <div className="profile">
            {s.demo ? <FlaskConical size={16} /> : <Database size={16} />}
            <select
              aria-label="Perfil de dados"
              value={s.demo ? "demo" : "local"}
              onChange={(e) => void load(e.target.value)}
            >
              <option value="demo">Dados de exemplo</option>
              <option value="local">Meus dados</option>
            </select>
            <ChevronDown size={14} />
          </div>
          <button
            className="refresh"
            title="Atualizar dados"
            aria-label="Atualizar dados"
            onClick={() => void load()}
          >
            <RefreshCw size={17} />
          </button>
        </div>
        <article>
          {!popup && alert}
          {page === 0 ? (
            <Overview {...controls} go={go} />
          ) : page === 2 ? (
            <Inventory key={String(s.demo)} {...controls} />
          ) : page === 4 ? (
            <Settings {...controls} />
          ) : (
            <Plans
              key={page + String(s.demo)}
              {...controls}
              goal={page === 3}
            />
          )}
        </article>
      </main>
      {popup?.type === "capture" ? (
        <Capture
          live={popup.live}
          {...controls}
          alert={alert}
          close={() => {
            open(undefined);
            fail("");
          }}
        />
      ) : (
        popup && (
          <Editor
            {...controls}
            popup={popup}
            close={() => {
              open(undefined);
              fail("");
            }}
            alert={alert}
          />
        )
      )}
      {notice && <div role="status">{notice}</div>}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
