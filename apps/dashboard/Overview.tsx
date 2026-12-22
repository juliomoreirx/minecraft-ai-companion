import { useEffect, useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  ChevronDown,
  ChevronRight,
  Globe2,
  Hammer,
  History,
  Layers3,
  ListChecks,
  MapPin,
  Package,
  Plus,
  Target,
} from "lucide-react";
import { Pixel, art } from "./Art";
import {
  date,
  editable,
  format,
  toggle,
  total,
  type Controls,
  type Plan,
  type State,
} from "./model";
export function Progress({ p }: { p: Plan }) {
  return (
    <div className="progress">
      <progress value={p.percent} max={100} />
      <b>{p.percent}%</b>
    </div>
  );
}
export function Priority({ level }: { level: string }) {
  return <span className={"badge " + level}>{level}</span>;
}
export function Logs({ s, all = false }: { s: State; all?: boolean }) {
  return (
    <div>
      {s.logs.slice(0, all ? 50 : 4).map((l) => {
        const Icon =
          l.kind === "goal"
            ? Target
            : l.kind === "project"
              ? Hammer
              : l.kind === "rename"
                ? Globe2
                : Package;
        return (
          <div key={l.id} className="log row">
            <Icon size={16} />
            <span>{l.message}</span>
            <small>{date(l.created)}</small>
          </div>
        );
      })}
      {!s.logs.length && <p>As alterações do seu mundo aparecerão aqui.</p>}
    </div>
  );
}
export function Overview({
  s,
  open,
  save,
  go,
}: { go: (n: number) => void } & Controls) {
  const [menu, setMenu] = useState(false);
  const [online, status] = useState(true);
  useEffect(() => {
    let live = true;
    async function health() {
      try {
        const r = await fetch("/api/versions", {
          signal: AbortSignal.timeout(4000),
        });
        if (live) status(r.ok);
      } catch {
        if (live) status(false);
      }
    }
    const interval = setInterval(health, 15000);
    return () => {
      live = false;
      clearInterval(interval);
    };
  }, []);
  const tasks = [...s.goals]
    .filter((g) =>
      g.dependencies.every((id) =>
        s.goals.some((t) => t.id === id && t.percent === 100),
      ),
    )
    .sort(
      (a, b) =>
        ["Alta", "Média", "Baixa"].indexOf(a.priority) -
        ["Alta", "Média", "Baixa"].indexOf(b.priority),
    )
    .flatMap((g) => {
      const i = g.tasks.findIndex((t) => !t.done);
      return i < 0 ? [] : [{ g, i, t: g.tasks[i] }];
    })
    .slice(0, 3);
  const metrics = [
    ["house", "Projetos", s.projects.length, 1],
    ["grass", "Itens em estoque", total(s), 2],
    ["chest", "Baús", s.containers.length - 1, 2],
    [
      "sword",
      "Objetivos ativos",
      s.goals.filter((g) => g.percent < 100).length,
      3,
    ],
  ] as const;
  return (
    <>
      <div className="hero">
        <div className="eyebrow row">
          <MapPin size={15} /> MUNDO ATUAL
        </div>
        <h1>{s.name}</h1>
        <div className="row sub">
          <Box size={16} /> Minecraft Bedrock <i />{" "}
          <span className={online ? "dot" : "dot offline"} />{" "}
          {online ? "Sistema online" : "API indisponível"}
        </div>
        <div className="action">
          <button
            className="primary"
            aria-expanded={menu}
            onClick={() => setMenu(!menu)}
          >
            <Plus /> Novo registro <ChevronDown size={16} />
          </button>
          {menu && (
            <>
              <button
                className="backdrop"
                aria-label="Fechar menu"
                onClick={() => setMenu(false)}
              />
              <div className="menu">
                {(["project", "item", "container", "goal"] as const).map(
                  (type, i) => (
                    <button
                      key={type}
                      onClick={() => {
                        setMenu(false);
                        open({ type });
                      }}
                    >
                      {
                        [
                          "Novo projeto",
                          "Novo item",
                          "Novo baú",
                          "Novo objetivo",
                        ][i]
                      }
                    </button>
                  ),
                )}
              </div>
            </>
          )}
        </div>
      </div>
      <div className="metrics">
        {metrics.map(([icon, label, n, page]) => (
          <button key={label} onClick={() => go(page)} className="metric">
            <Pixel kind={icon} size={42} />
            <span>
              <small>{label}</small>
              <strong>{format(n)}</strong>
            </span>
            <ArrowUpRight size={16} />
          </button>
        ))}
      </div>
      <div className="columns">
        <section>
          <header>
            <h2>
              <Layers3 /> Projetos recentes
            </h2>
            <button className="link" onClick={() => go(1)}>
              Ver todos <ArrowRight />
            </button>
          </header>
          {s.projects.slice(0, 3).map((p) => (
            <button
              key={p.id}
              onClick={() => open({ type: "project", value: editable(p) })}
              className="projectRow row"
            >
              <span className={"tile " + art(p.name)}>
                <Pixel kind={art(p.name)} size={36} />
              </span>
              <span className="grow">
                {p.name}
                <small>
                  {p.style} · {p.x} × {p.y} × {p.z}
                </small>
              </span>
              <Progress p={p} />
              <ChevronRight size={16} />
            </button>
          ))}
          {!s.projects.length && (
            <Empty
              onClick={() => open({ type: "project" })}
              label="Criar primeiro projeto"
            />
          )}
        </section>
        <section>
          <header>
            <h2>
              <ListChecks /> Próximas tarefas
            </h2>
            <button className="link" onClick={() => go(3)}>
              Ver todas <ArrowRight />
            </button>
          </header>
          {tasks.map(({ g, t, i }) => (
            <label className="task row" key={g.id}>
              <input
                type="checkbox"
                checked={false}
                onChange={() => save(toggle(g, i))}
              />
              <span className="grow">
                {t.name}
                <small>{g.name}</small>
              </span>
              <Priority level={g.priority} />
            </label>
          ))}
          {!tasks.length && (
            <Empty
              onClick={() => open({ type: "goal" })}
              label="Criar objetivo"
            />
          )}
        </section>
      </div>
      <section>
        <header>
          <h2>
            <History /> Atividade recente
          </h2>
          <button className="link" onClick={() => open({ type: "logs" })}>
            Ver histórico <ArrowRight />
          </button>
        </header>
        <Logs s={s} />
      </section>
    </>
  );
}
export function Empty({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button className="empty" onClick={onClick}>
      <Plus />
      {label}
    </button>
  );
}
