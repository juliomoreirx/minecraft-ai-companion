import {
  useEffect,
  useState,
  useRef,
  type ReactNode,
  type FormEvent,
} from "react";
import { X, Plus } from "lucide-react";
import { Logs } from "./Overview";
import { categories, priorities } from "../../packages/core/schema.ts";
import type { Popup, Controls, State, Project, Goal, Item } from "./model";
const keyHelp = "Use um identificador com namespace, como minecraft:stone";
function Key({
  value,
  onChange,
  fixed = false,
}: {
  value: string;
  onChange: (v: string) => void;
  fixed?: boolean;
}) {
  return (
    <input
      aria-label="ID Bedrock"
      list="catalog"
      placeholder="minecraft:stone"
      required
      maxLength={100}
      pattern="[a-z0-9_.\-]+:[a-z0-9_.\-]+"
      title={keyHelp}
      value={value}
      readOnly={fixed}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}
function PlanFields({
  s,
  goal,
  p,
  update,
}: {
  s: State;
  goal: boolean;
  p: Goal | Project;
  update: (p: Goal | Project) => void;
}) {
  const materials = p.materials,
    tasks = p.tasks;
  return (
    <>
      <label>
        Descrição
        <textarea
          maxLength={1500}
          value={p.description}
          onChange={(e) => update({ ...p, description: e.target.value })}
        />
      </label>
      {"style" in p ? (
        <div className="grid axes">
          <label>
            Estilo
            <input
              required
              maxLength={100}
              list="styles"
              value={p.style}
              onChange={(e) => update({ ...p, style: e.target.value })}
            />
          </label>
          <datalist id="styles">
            {["Medieval", "Moderno", "Rústico", "Industrial", "Livre"].map(
              (n) => (
                <option key={n}>{n}</option>
              ),
            )}
          </datalist>
          {(["x", "y", "z"] as const).map((a) => (
            <label key={a}>
              {a.toUpperCase()}
              <input
                required
                type="number"
                min="1"
                max="2048"
                value={p[a] || ""}
                onChange={(e) => update({ ...p, [a]: Number(e.target.value) })}
              />
            </label>
          ))}
        </div>
      ) : (
        <>
          <div className="grid">
            <label>
              Categoria
              <input
                required
                maxLength={100}
                list="goals"
                value={p.category}
                onChange={(e) => update({ ...p, category: e.target.value })}
              />
            </label>
            <datalist id="goals">
              {[
                "Ferramentas",
                "Construção",
                "Organização",
                "Armadura",
                "Fazenda",
                "Exploração",
              ].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </datalist>
            <label>
              Prioridade
              <select
                value={p.priority}
                onChange={(e) =>
                  update({ ...p, priority: e.target.value as Goal["priority"] })
                }
              >
                {priorities.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          {Boolean(s.goals.filter((g) => g.id !== p.id).length) && (
            <details>
              <summary>Pré-requisitos ({p.dependencies.length})</summary>
              {s.goals
                .filter((g) => g.id !== p.id)
                .map((g) => (
                  <label className="row" key={g.id}>
                    <input
                      type="checkbox"
                      checked={p.dependencies.includes(g.id)}
                      onChange={(e) =>
                        update({
                          ...p,
                          dependencies: e.target.checked
                            ? [...p.dependencies, g.id]
                            : p.dependencies.filter((id) => id !== g.id),
                        })
                      }
                    />
                    {g.name}
                  </label>
                ))}
            </details>
          )}
        </>
      )}
      <h3>
        Materiais
        <button
          type="button"
          className="link"
          onClick={() =>
            update({
              ...p,
              materials: [...materials, { name: "", key: "", qty: 0 }],
            })
          }
        >
          <Plus />
          Material
        </button>
      </h3>
      {materials.length > 0 && (
        <small>Informe o ID Bedrock, o nome e a quantidade necessária.</small>
      )}
      {materials.map((m, i) => {
        const change = (patch: Partial<typeof m>) =>
          update({
            ...p,
            materials: materials.map((row, j) =>
              i === j ? { ...row, ...patch } : row,
            ),
          });
        const available = s.stock.find((t) => t.key === m.key)?.available ?? 0;
        return (
          <div key={i}>
            <div className="material">
              <Key
                value={m.key}
                onChange={(key) =>
                  change({
                    key,
                    name: s.stock.find((t) => t.key === key)?.name ?? m.name,
                  })
                }
              />
              <input
                required
                maxLength={100}
                aria-label="Nome do material"
                placeholder="Nome"
                value={m.name}
                onChange={(e) => change({ name: e.target.value })}
              />
              <input
                type="number"
                required
                aria-label="Quantidade necessária"
                min={1}
                max={10000000}
                placeholder="Qtd."
                value={m.qty || ""}
                onChange={(e) => change({ qty: Number(e.target.value) })}
              />
              <button
                type="button"
                title="Remover material"
                onClick={() =>
                  update({
                    ...p,
                    materials: materials.filter((_, j) => j !== i),
                  })
                }
              >
                <X />
              </button>
            </div>
            {m.key && (
              <small>
                Disponível {available} · Falta {Math.max(m.qty - available, 0)}
              </small>
            )}
          </div>
        );
      })}
      <h3>
        {goal ? "Tarefas" : "Etapas"}
        <button
          className="link"
          type="button"
          onClick={() =>
            update({ ...p, tasks: [...tasks, { name: "", done: false }] })
          }
        >
          <Plus />
          {goal ? "Tarefa" : "Etapa"}
        </button>
      </h3>
      {tasks.map((t, i) => {
        function change(patch: Partial<typeof t>) {
          update({
            ...p,
            tasks: tasks.map((row, j) =>
              i === j ? { ...row, ...patch } : row,
            ),
          });
        }
        return (
          <div key={i} className="row">
            <input
              type="checkbox"
              aria-label="Concluída"
              checked={t.done}
              onChange={(e) => change({ done: e.target.checked })}
            />
            <input
              aria-label={goal ? "Tarefa" : "Etapa"}
              required
              maxLength={100}
              placeholder={goal ? "Descreva a tarefa" : "Descreva a etapa"}
              value={t.name}
              onChange={(e) => change({ name: e.target.value })}
            />
            {(!goal || tasks.length > 1) && (
              <button
                type="button"
                title="Remover linha"
                onClick={() =>
                  update({ ...p, tasks: tasks.filter((_, j) => i !== j) })
                }
              >
                <X />
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}
export function Editor({
  popup: m,
  s,
  save,
  close,
  alert,
}: {
  popup: Exclude<Popup, { type: "capture" }>;
  close: () => void;
  alert: ReactNode;
} & Controls) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const v = "value" in m ? m.value : undefined;
  const [name, set] = useState(m.type === "rename" ? s.name : (v?.name ?? ""));
  const [location, place] = useState("");
  const base = { name: "", description: "", materials: [], tasks: [] };
  const [p, update] = useState<Project | Goal>(
    m.type === "goal"
      ? (m.value ?? {
          ...base,
          priority: "Média",
          category: "Exploração",
          dependencies: [],
          tasks: [{ name: "", done: false }],
        })
      : m.type === "project" && m.value
        ? m.value
        : { ...base, style: "Medieval", x: 0, y: 0, z: 0 },
  );
  const [i, edit] = useState<Item>(
    m.type === "item" && m.value
      ? m.value
      : {
          key: "",
          name: "",
          category: "Blocos",
          qty: 0,
          containerId: 1,
          reserved: 0,
          origin: "Manual",
        },
  );
  const title = {
    rename: "Renomear mundo",
    project: v?.id ? "Editar projeto" : "Novo projeto",
    goal: v?.id ? "Editar objetivo" : "Novo objetivo",
    item: v?.id ? "Editar item" : "Novo item",
    container: "Novo baú",
    logs: "Histórico de atividades",
    remove: "Confirmar exclusão",
  }[m.type];
  function submit(e: FormEvent) {
    e.preventDefault();
    switch (m.type) {
      case "goal":
      case "project":
        return save(
          "style" in p
            ? { type: "project", value: { ...p, name } }
            : { type: "goal", value: { ...p, name } },
        );
      case "item":
        return save({ type: "item", value: { ...i, name, origin: "Manual" } });
      case "rename":
        return save({ type: "rename", name });
      case "remove":
        return save({ type: "remove", kind: m.kind, id: m.id });
      case "container":
        return save({ type: "container", value: { name, location } });
    }
  }
  return (
    <dialog ref={ref} onCancel={close} aria-label={title}>
      <form onSubmit={submit}>
        <header>
          <h2>{title}</h2>
          <button type="button" aria-label="Fechar" onClick={close}>
            <X />
          </button>
        </header>
        <div className="fields">
          {m.type === "logs" ? (
            <Logs s={s} all />
          ) : m.type === "remove" ? (
            <p>Excluir “{m.name}”? Não será possível desfazer esta ação.</p>
          ) : (
            <>
              <datalist id="catalog">
                {s.stock.map((t) => (
                  <option key={t.key} value={t.key}>
                    {t.name}
                  </option>
                ))}
              </datalist>
              {m.type === "item" && (
                <label>
                  ID Bedrock
                  <Key
                    value={i.key}
                    fixed={!!i.id}
                    onChange={(key) => {
                      const existing = s.items.find((t) => t.key === key);
                      edit({
                        ...i,
                        key,
                        category: existing?.category ?? i.category,
                      });
                      set(s.stock.find((t) => t.key === key)?.name ?? name);
                    }}
                  />
                </label>
              )}
              <label>
                Nome
                <input
                  autoFocus
                  required
                  pattern=".*\S.*"
                  maxLength={100}
                  value={name}
                  onChange={(e) => set(e.target.value)}
                />
              </label>
              {m.type === "container" && (
                <label>
                  Localização
                  <input
                    required
                    maxLength={100}
                    value={location}
                    onChange={(e) => place(e.target.value)}
                  />
                </label>
              )}
              {(m.type === "project" || m.type === "goal") && (
                <PlanFields
                  s={s}
                  p={p}
                  goal={m.type === "goal"}
                  update={update}
                />
              )}
              {m.type === "item" && (
                <>
                  <div className="grid">
                    <label>
                      Categoria
                      <select
                        value={i.category}
                        onChange={(e) =>
                          edit({
                            ...i,
                            category: e.target.value as Item["category"],
                          })
                        }
                      >
                        {categories.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Local
                      <select
                        value={i.containerId}
                        onChange={(e) =>
                          edit({ ...i, containerId: Number(e.target.value) })
                        }
                      >
                        {s.containers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Quantidade
                      <input
                        type="number"
                        min={1}
                        max={10000000}
                        required
                        value={i.qty || ""}
                        onChange={(e) =>
                          edit({ ...i, qty: Number(e.target.value) })
                        }
                      />
                    </label>
                    <label>
                      Reservado
                      <input
                        type="number"
                        min={0}
                        max={i.qty}
                        required
                        value={i.reserved}
                        onChange={(e) =>
                          edit({ ...i, reserved: Number(e.target.value) })
                        }
                      />
                    </label>
                  </div>
                  <small>
                    Origem manual · Nome e categoria são comuns a todos os
                    locais com o mesmo ID.
                  </small>
                </>
              )}
            </>
          )}
        </div>
        {alert}
        {m.type !== "logs" && (
          <footer>
            <button type="button" onClick={close}>
              Cancelar
            </button>
            <button className={m.type === "remove" ? "danger" : "primary"}>
              {m.type === "remove" ? "Excluir" : "Salvar"}
            </button>
          </footer>
        )}
      </form>
    </dialog>
  );
}
