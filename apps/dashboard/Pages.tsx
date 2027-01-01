import { useState, useEffect } from "react";
import {
  ScanLine,
  BookOpen,
  Database,
  Edit3,
  Plus,
  Search,
  Trash2,
  Settings2,
  Boxes,
  ShieldCheck,
} from "lucide-react";
import { Live } from "./Live";
import { Pixel, art } from "./Art";
import { Progress, Priority, Empty } from "./Overview";
import {
  format,
  date,
  editable,
  toggle,
  total,
  type Controls,
  type State,
} from "./model";
import { categories } from "../../packages/core/schema.ts";
function Balance({ list }: { list: State["stock"] }) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {[
              "Material",
              "Necessário",
              "Estoque",
              "Reservado",
              "Disponível",
              "Falta",
            ].map((t) => (
              <th key={t}>{t}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((m) => (
            <tr key={m.key}>
              <td>
                {m.name}
                <small>{m.key}</small>
              </td>
              {[m.needed, m.total, m.reserved, m.available].map((v, i) => (
                <td key={i}>{format(v)}</td>
              ))}
              <td className={m.missing ? "warn" : "ok"}>{format(m.missing)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!list.length && <p>Nenhum material necessário registrado.</p>}
    </div>
  );
}
export function Plans({ s, open, save, goal }: Controls & { goal: boolean }) {
  const [tab, change] = useState(0);
  const list = goal ? s.goals : s.projects;
  const add = () => open(goal ? { type: "goal" } : { type: "project" });
  return (
    <>
      <div className="head">
        <div>
          <h1>{goal ? "Sobrevivência" : "Construções"}</h1>
          <p>{goal ? "Survival Advisor" : "Construction Architect"}</p>
        </div>
        <button className="primary" onClick={add}>
          <Plus />
          {goal ? "Novo objetivo" : "Novo projeto"}
        </button>
      </div>
      {goal && (
        <div className="tabs">
          {["Objetivos", "Equipamentos", "Receitas e dicas"].map((t, i) => (
            <button
              key={i}
              className={tab === i ? "selected" : ""}
              onClick={() => change(i)}
            >
              {t}
            </button>
          ))}
        </div>
      )}
      {tab === 1 ? (
        <Inventory s={s} open={open} save={save} gear />
      ) : tab === 2 ? (
        <>
          <section>
            <h2>
              <BookOpen />
              Receitas Bedrock
            </h2>
            {s.recipes.map((r) => (
              <div className="entry" key={r.name}>
                <b>{r.name}</b>
                <p>{r.description}</p>
                <small>Confirmada • Mojang / {r.source.split("/").pop()}</small>
              </div>
            ))}
          </section>
          <section>
            <h2>Dicas de planejamento</h2>
            <p>Sugestões não verificadas no jogo</p>
            {s.knowledge.map((k) => (
              <div className="entry" key={k.category}>
                <b>{k.category}</b>
                <p>{k.description}</p>
              </div>
            ))}
          </section>
        </>
      ) : (
        <>
          {!list.length && (
            <section>
              <Empty
                onClick={add}
                label={
                  goal ? "Criar primeiro objetivo" : "Criar primeiro projeto"
                }
              />
            </section>
          )}
          {list.map((p) => {
            const g = "priority" in p;
            const dependencies = g
              ? s.goals.filter((d) => p.dependencies.includes(d.id))
              : [];
            const blocked = dependencies.some((d) => d.percent < 100);
            return (
              <section key={p.id} className="plan">
                <header>
                  <span className="tile">
                    <Pixel kind={g ? "sword" : art(p.name)} size={36} />
                  </span>
                  <div className="grow">
                    <h2>{p.name}</h2>
                    <small>
                      {g
                        ? p.category
                        : p.style + " · " + [p.x, p.y, p.z].join(" × ")}{" "}
                      · {blocked ? "Bloqueado" : p.status}
                    </small>
                  </div>
                  {g && <Priority level={p.priority} />}
                  <button
                    title="Editar"
                    onClick={() =>
                      open(
                        g
                          ? { type: "goal", value: editable(p) }
                          : { type: "project", value: editable(p) },
                      )
                    }
                  >
                    <Edit3 />
                  </button>
                  <button
                    title="Excluir"
                    onClick={() =>
                      open({
                        type: "remove",
                        kind: g ? "goal" : "project",
                        id: p.id,
                        name: p.name,
                      })
                    }
                  >
                    <Trash2 />
                  </button>
                </header>
                {g && p.id === s.next && (
                  <p className="ok">Próximo objetivo recomendado</p>
                )}
                {p.description && <p>{p.description}</p>}
                {!!dependencies.length && (
                  <p>Depende de {dependencies.map((d) => d.name).join(", ")}</p>
                )}
                <Progress p={p} />
                <div className="tasklist">
                  {p.tasks.map((t, i) => (
                    <label key={i} className="row">
                      <input
                        type="checkbox"
                        disabled={blocked}
                        checked={t.done}
                        onChange={() => save(toggle(p, i))}
                      />
                      {t.done ? <s>{t.name}</s> : t.name}
                    </label>
                  ))}
                </div>
                <details open={!goal && list[0].id === p.id}>
                  <summary>
                    Materiais ({p.balance.length}) ·{" "}
                    {format(p.balance.reduce((n, m) => n + m.missing, 0))} un.
                    faltantes
                  </summary>
                  <Balance list={p.balance} />
                </details>
                <small>
                  Criado em {date(p.created)} · Atualizado em {date(p.updated)}
                </small>
              </section>
            );
          })}
        </>
      )}
    </>
  );
}
const gearTypes = ["Equipamentos", "Armaduras", "Ferramentas"];
export function Inventory({
  s,
  open,
  official,
  gear = false,
}: Controls & { gear?: boolean }) {
  const [tab, change] = useState(0),
    [q, search] = useState(""),
    [cat, category] = useState(""),
    [loc, location] = useState(""),
    [missing, filter] = useState(false);
  const items = s.items.filter(
    (i) =>
      (!gear || gearTypes.includes(i.category)) &&
      (!cat || cat === i.category) &&
      (!loc || Number(loc) === i.containerId) &&
      (i.name + " " + i.key).toLowerCase().includes(q.toLowerCase()),
  );
  const place = (id: number) => s.containers.find((c) => c.id === id)!;
  const [reserved, available] = s.stock.reduce(
    ([r, a], i) => [r + i.reserved, a + i.available],
    [0, 0],
  );
  return (
    <>
      <div className="head">
        <div>
          <h1>{gear ? "Equipamentos" : "Inventário"}</h1>
          <p>
            {gear
              ? "Ferramentas, equipamentos e armaduras do inventário"
              : "Inventory Manager"}
          </p>
        </div>
        <div className="actions stock-actions">
          {!gear && (
            <button
              className="secondary"
              onClick={() => open({ type: "capture" })}
            >
              <ScanLine />
              Ler captura
            </button>
          )}
          {!gear && (
            <button
              className="secondary"
              onClick={() => open({ type: "container" })}
            >
              <Plus />
              Novo baú
            </button>
          )}
          <button
            className="primary"
            onClick={() =>
              open({
                type: "item",
                value: gear
                  ? {
                      name: "",
                      key: "",
                      containerId: 1,
                      qty: 1,
                      reserved: 0,
                      origin: "Manual",
                      category: "Ferramentas",
                    }
                  : undefined,
              })
            }
          >
            <Plus />
            Novo item
          </button>
        </div>
      </div>
      {!gear && (
        <>
          <Live s={s} open={open} official={official} />
          <section className="summary">
            {["Estoque total", "Reservado", "Disponível", "Baús"].map(
              (t, i) => (
                <div key={t}>
                  <small>{t}</small>
                  <strong>
                    {format(
                      [total(s), reserved, available, s.containers.length - 1][
                        i
                      ],
                    )}
                  </strong>
                </div>
              ),
            )}
          </section>
          <div className="tabs">
            {["Itens", "Baús e locais", "Balanço de materiais"].map((t, i) => (
              <button
                key={i}
                className={tab === i ? "selected" : ""}
                onClick={() => change(i)}
              >
                {t}
              </button>
            ))}
          </div>
        </>
      )}
      <section>
        {tab === 0 ? (
          <>
            <div className="filters">
              <label className="search">
                <Search size={17} />
                <input
                  value={q}
                  placeholder="Pesquisar nome ou ID"
                  onChange={(e) => search(e.target.value)}
                />
              </label>
              <select
                aria-label="Filtrar categoria"
                value={cat}
                onChange={(e) => category(e.target.value)}
              >
                <option value="">Todas as categorias</option>
                {(gear ? gearTypes : categories).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <select
                aria-label="Filtrar local"
                value={loc}
                onChange={(e) => location(e.target.value)}
              >
                <option value="">Todos os locais</option>
                {s.containers.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Item",
                      "Categoria",
                      "Local",
                      "Qtd.",
                      "Reservado",
                      "Origem",
                      "Ações",
                    ].map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map(({ updated, ...i }) => (
                    <tr key={i.id}>
                      <td>
                        {i.name}
                        <small>{i.key}</small>
                      </td>
                      <td>{i.category}</td>
                      <td>{place(i.containerId).name}</td>
                      <td>{format(i.qty)}</td>
                      <td>{format(i.reserved)}</td>
                      <td>
                        {i.origin}
                        <small>{date(updated)}</small>
                      </td>
                      <td>
                        <div className="actions">
                          <button
                            title="Editar"
                            onClick={() => open({ type: "item", value: i })}
                          >
                            <Edit3 />
                          </button>
                          <button
                            title="Excluir"
                            onClick={() =>
                              open({
                                type: "remove",
                                kind: "item",
                                id: i.id,
                                name: i.name,
                              })
                            }
                          >
                            <Trash2 />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!items.length && <p>Nenhum item encontrado.</p>}
          </>
        ) : tab === 1 ? (
          s.containers.map((c) => (
            <div className="entry row" key={c.id}>
              <Pixel kind="chest" size={36} />
              <div className="grow">
                {c.name}
                <small>{c.location}</small>
              </div>
              <button
                className="link"
                onClick={() => {
                  location(String(c.id));
                  category("");
                  search("");
                  change(0);
                }}
              >
                {format(
                  s.items.reduce(
                    (n, i) => n + (i.containerId === c.id ? i.qty : 0),
                    0,
                  ),
                )}{" "}
                itens
              </button>
            </div>
          ))
        ) : (
          <>
            <h2>
              <Boxes />
              Balanço de materiais
            </h2>
            <p>
              Demanda combinada de todos os projetos e objetivos em aberto. A
              conclusão libera a demanda sem consumir estoque.
            </p>
            <label className="row">
              <input
                type="checkbox"
                checked={missing}
                onChange={(e) => filter(e.target.checked)}
              />
              Apenas faltantes
            </label>
            <Balance list={s.stock.filter((m) => !missing || m.missing > 0)} />
          </>
        )}
      </section>
    </>
  );
}
export function Settings({ s, open }: Controls) {
  const [versions, set] = useState<Record<string, string>>({});
  useEffect(() => {
    void fetch("/api/versions")
      .then((r) => r.json())
      .then(set)
      .catch(() => set({ erro: "Servidor indisponível" }));
  }, []);
  return (
    <>
      <h1>Configurações</h1>
      <section>
        <header>
          <h2>
            <Settings2 />
            Mundo local
          </h2>
          <button
            className="secondary"
            onClick={() => open({ type: "rename" })}
          >
            Renomear
          </button>
        </header>
        <p>
          {s.name} ·{" "}
          {s.demo
            ? "Exemplos isolados. Selecione “Meus dados” no topo para começar com um banco vazio."
            : "Registros pessoais."}
        </p>
      </section>
      <div className="columns">
        <section>
          <h2>
            <Database />
            Diagnóstico
          </h2>
          <p className="ok">Leitura do banco concluída</p>
          <p>{s.database.file}</p>
          <p>
            SQLite {s.database.sqlite} · Migração {s.database.migration} ·
            Revisão {s.revision}
          </p>
          <small>API local · {location.origin}</small>
        </section>
        <section>
          <h2>
            <ShieldCheck />
            Integrações
          </h2>
          {s.integrations.map((i) => (
            <div className="entry row" key={i.name}>
              <span className="grow">{i.name}</span>
              <small>{i.status}</small>
            </div>
          ))}
        </section>
      </div>
      <section>
        <h2>Versões</h2>
        {Object.entries({ Node: s.database.node, ...versions }).map(
          ([k, v]) => (
            <div className="entry row" key={k}>
              <span className="grow">{k}</span>
              {v}
            </div>
          ),
        )}
      </section>
    </>
  );
}
