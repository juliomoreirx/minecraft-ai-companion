import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Camera,
  Check,
  ScanLine,
  X,
  ArrowLeft,
  Upload,
  RefreshCw,
} from "lucide-react";
import { categories } from "../../packages/core/schema";
import { decode, fit, locate, scan } from "../../packages/vision/scan";
import {
  height,
  rowY,
  type Grid,
  type Label,
  type Observation,
} from "../../packages/vision/contract";
import { catalog } from "../../packages/vision/identify";
import type { Controls } from "./model";
import "./capture.css";
type Row = Observation &
  Label & { use: boolean; qty: string; reviewed: boolean };
function Overlay({
  img,
  g,
  change,
}: {
  img: HTMLImageElement;
  g: Grid;
  change: (a: Grid) => void;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const start = useRef<{
    x: number;
    y: number;
    g: Grid;
    resize: boolean;
  } | null>(null);
  useEffect(() => {
    const node = ref.current!,
      ctx = node.getContext("2d")!;
    node.width = img.width;
    node.height = img.height;
    ctx.drawImage(img, 0, 0);
    ctx.fillStyle = "#02070699";
    ctx.fillRect(0, 0, img.width, img.height);
    const line = Math.max(1, img.width / 900);
    for (let r = 0; r < g.rows; r++) {
      const y = rowY(g, r);
      ctx.drawImage(
        img,
        g.x,
        y,
        g.size * 9,
        g.size,
        g.x,
        y,
        g.size * 9,
        g.size,
      );
      ctx.strokeStyle = "#b8ff8a";
      ctx.lineWidth = line;
      for (let c = 0; c < 9; c++)
        ctx.strokeRect(g.x + c * g.size, y, g.size, g.size);
    }
    ctx.fillStyle = "#acfc86";
    ctx.fillRect(
      g.x + 9 * g.size - line * 13,
      g.y + height(g) - line * 13,
      line * 13,
      line * 13,
    );
  }, [img, g]);
  return (
    <canvas
      className="capture-canvas"
      ref={ref}
      aria-label="Grade da captura"
      onPointerDown={(e) => {
        const el = e.currentTarget;
        el.setPointerCapture(e.pointerId);
        const b = el.getBoundingClientRect(),
          k = img.width / b.width;
        start.current = {
          x: e.clientX,
          y: e.clientY,
          g,
          resize:
            Math.hypot(
              (e.clientX - b.x) * k - g.x - 9 * g.size,
              (e.clientY - b.y) * k - g.y - height(g),
            ) <
            22 * k,
        };
      }}
      onPointerMove={(e) => {
        const a = start.current;
        if (!a) return;
        const k = img.width / e.currentTarget.getBoundingClientRect().width,
          dx = (e.clientX - a.x) * k,
          dy = (e.clientY - a.y) * k;
        change(
          fit(
            a.resize
              ? { ...a.g, size: a.g.size + dx / 9 }
              : { ...a.g, x: a.g.x + dx, y: a.g.y + dy },
            img,
          ),
        );
      }}
      onLostPointerCapture={() => (start.current = null)}
      onPointerUp={() => (start.current = null)}
      onPointerCancel={() => (start.current = null)}
    />
  );
}
function reviewRows(input: Observation[]): Row[] {
  return input.map((o) => ({
    ...o,
    use: o.occupied,
    reviewed: o.confidence === "certain",
    qty: String(o.quantity ?? ""),
    name: o.label?.name ?? "",
    key: o.label?.key ?? "",
    category: o.label?.category ?? "Outros",
  }));
}
export function Capture({
  live,
  s,
  official,
  save,
  close,
  alert,
}: Controls & { close: () => void; alert: ReactNode; live?: Observation[] }) {
  const dialog = useRef<HTMLDialogElement>(null),
    file = useRef<HTMLInputElement>(null);
  const [img, image] = useState<HTMLImageElement>(),
    [grid, set] = useState<Grid>(),
    [dest, choose] = useState(1);
  const [mode, layout] = useState("bag"),
    [step, next] = useState(live ? 1 : 0),
    [rows, update] = useState<Row[]>(() => reviewRows(live ?? []));
  const [error, warn] = useState(""),
    [busy, wait] = useState(false),
    [remember, learn] = useState(false),
    [confirmed, confirm] = useState(false);
  const [complete, setComplete] = useState(false);
  const fullLayout =
    mode === "bag" || mode === "chest" || mode === "double" ? mode : undefined;
  const places = s.containers;
  const officialItems = official?.items ?? [];
  const options = new Map<string, Label>();
  for (const l of [...catalog, ...officialItems, ...s.items])
    options.set(l.key, { name: l.name, key: l.key, category: l.category });
  const target = places.find((p) => p.id === dest)!;
  function detect(a: HTMLImageElement, kind: string) {
    layout(kind);
    set(
      locate(
        a,
        kind === "double" ? 6 : kind === "bag" ? 4 : kind === "bar" ? 1 : 3,
        kind === "bag" || kind === "bar" || kind === "inventory",
      ),
    );
  }
  async function load(f?: File) {
    if (!f || busy || step !== 0) return;
    wait(true);
    warn("");
    try {
      const a = await decode(f);
      detect(a, mode);
      image(a);
    } catch (e) {
      warn(e instanceof Error ? e.message : "Falha ao ler a imagem.");
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      if (e.clipboardData?.files[0]) {
        e.preventDefault();
        void load(e.clipboardData.files[0]);
      }
    };
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  });
  function analyze() {
    if (!img || !grid) return;
    setComplete(false);
    update(
      reviewRows(
        scan(img, grid, s.references, [...options.values()], officialItems),
      ),
    );
    warn("");
    next(1);
  }
  function modify(index: number, patch: Partial<Row>) {
    update((old) =>
      old.map((r) => (r.slot === index ? { ...r, ...patch } : r)),
    );
  }
  function chooseItem(row: Row, choice: Label, reason: string): Partial<Row> {
    return {
      key: choice.key,
      name: choice.name,
      category: choice.category,
      reviewed: true,
      reason,
      ...(row.inferredUnit && choice.key !== row.key
        ? { qty: "", inferredUnit: false, quantity: null }
        : {}),
    };
  }
  function copySimilar(a: Row) {
    update((old) =>
      old.map((r) =>
        r.use &&
        r.slot !== a.slot &&
        r.label?.key === a.label?.key &&
        r.signature.every((v, i) => v === a.signature[i])
          ? {
              ...r,
              ...chooseItem(r, a, "Ícone igual"),
            }
          : r,
      ),
    );
  }
  const active = rows.filter((r) => r.use);
  const valid = (r: Row) =>
    r.reviewed &&
    /^[a-z0-9_.-]+:[a-z0-9_.-]+$/.test(r.key) &&
    r.name.trim() &&
    Number.isInteger(+r.qty) &&
    +r.qty > 0 &&
    +r.qty <= 64;
  const issues = active.filter((r) => !valid(r)).length;
  const totals = new Map<
    string,
    Label & { qty: number; prior: number; reserved: number }
  >();
  let conflict = "";
  for (const r of active) {
    const item = s.items.find((i) => i.key === r.key && i.containerId === dest);
    const sum = totals.get(r.key) ?? {
      key: r.key,
      name: r.name.trim(),
      category: r.category,
      qty: 0,
      prior: item?.qty ?? 0,
      reserved: item?.reserved ?? 0,
    };
    if (sum.category !== r.category || sum.name !== r.name.trim())
      conflict = "Use o mesmo nome e categoria em todas as pilhas do mesmo ID.";
    sum.qty += Number(r.qty);
    totals.set(r.key, sum);
  }
  if (complete) {
    for (const item of s.items) {
      if (item.containerId === dest && !totals.has(item.key))
        totals.set(item.key, { ...item, prior: item.qty, qty: 0 });
    }
    if (!fullLayout || rows.some((r) => r.obscured || (r.occupied && !r.use)))
      conflict =
        "Confira as posições ignoradas ou encobertas antes da leitura completa.";
  }
  const changes = Array.from(totals.values());
  const canReview = (complete || active.length > 0) && !issues && !conflict;
  const blocked = changes.some((t) => t.reserved > t.qty);
  function submit() {
    if (!confirmed || !canReview || blocked || step !== 2) return;
    save({
      type: "capture",
      containerId: dest,
      confirmed: true,
      ...(complete && fullLayout
        ? {
            complete: {
              layout: fullLayout,
              empty: rows.filter((r) => !r.use).map((r) => r.slot),
            },
          }
        : {}),
      slots: active.map((r) => ({
        slot: r.slot,
        key: r.key,
        name: r.name,
        category: r.category,
        qty: +r.qty,
        ...(remember && !r.obscured ? { signature: r.signature } : {}),
      })),
    });
  }
  const stages = [
    live ? "Leitura ao vivo" : "Alinhar grade",
    "Revisar pilhas",
    "Confirmar totais",
  ];
  return (
    <dialog
      ref={dialog}
      className="capture"
      aria-label={live ? "Revisar mochila" : "Ler captura"}
      onCancel={close}
    >
      <header>
        <h2>
          <ScanLine /> {live ? "Revisar mochila" : "Ler captura"}
        </h2>
        <button aria-label="Fechar" onClick={close}>
          <X />
        </button>
      </header>
      <div className="stages">
        {stages.map((label, i) => (
          <span key={i} className={i === step ? "ok" : ""}>
            {i + 1}. {label}
          </span>
        ))}
      </div>
      <div className="capture-body" key={step}>
        {step === 0 ? (
          <>
            <div className="grid">
              <label>
                Salvar em
                <select
                  value={dest}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    choose(id);
                    const kind = id === 1 ? "bag" : "chest";
                    layout(kind);
                    if (img) detect(img, kind);
                  }}
                >
                  {places.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Grade visível
                <select
                  value={mode}
                  onChange={(e) => {
                    layout(e.target.value);
                    if (img) detect(img, e.target.value);
                  }}
                >
                  {dest === 1 ? (
                    <>
                      <option value="bag">Mochila e barra · 9 × 4</option>
                      <option value="inventory">Mochila · 9 × 3</option>
                      <option value="bar">Barra rápida · 9 × 1</option>
                    </>
                  ) : (
                    <>
                      <option value="chest">Baú simples · 9 × 3</option>
                      <option value="double">Baú duplo · 9 × 6</option>
                    </>
                  )}
                </select>
              </label>
            </div>
            {places.length === 1 && (
              <small>
                Para ler um baú, cadastre-o em Inventário → Novo baú primeiro.
              </small>
            )}
            <input
              type="file"
              accept="image/png,image/jpeg"
              hidden
              ref={file}
              onChange={(e) => {
                void load(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {!img || !grid ? (
              <button
                disabled={busy}
                className="drop"
                onClick={() => file.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  void load(e.dataTransfer.files[0]);
                }}
              >
                <Camera size={36} />
                <b>{busy ? "Abrindo…" : "Escolha ou arraste uma captura"}</b>
                <small>
                  Também pode colar com Ctrl+V · PNG ou JPEG até 12 MB
                </small>
              </button>
            ) : (
              <>
                <div className="capture-preview">
                  <Overlay g={grid} img={img} change={set} />
                </div>
                {grid.estimated && (
                  <small className="warn">
                    Não detectei a mochila completa. Use uma imagem com as 3
                    linhas e a barra rápida visíveis ou ajuste a grade
                    manualmente.
                  </small>
                )}
                <small>
                  Arraste a grade sobre os itens. Mova o canto verde para
                  ajustar a largura. Confira o alinhamento antes de ler.
                </small>
                <div className="calibration">
                  {(
                    [
                      "x",
                      "y",
                      "size",
                      ...(grid.rows === 4 ? ["gap" as const] : []),
                    ] as const
                  ).map((k) => (
                    <label key={k}>
                      {
                        {
                          x: "Esquerda",
                          y: "Topo",
                          size: "Célula",
                          gap: "Intervalo da barra",
                        }[k]
                      }
                      <input
                        type="number"
                        step={k === "size" ? 0.25 : 1}
                        value={+grid[k].toFixed(2)}
                        onChange={(e) =>
                          set(
                            fit({ ...grid, [k]: Number(e.target.value) }, img),
                          )
                        }
                      />
                    </label>
                  ))}
                </div>
                <div className="row">
                  <button
                    className="link"
                    onClick={() => file.current?.click()}
                  >
                    <Upload />
                    Trocar imagem
                  </button>
                  <button className="link" onClick={() => detect(img, mode)}>
                    <RefreshCw />
                    Realinhar
                  </button>
                </div>
              </>
            )}
            <small>
              A imagem fica nesta janela. A leitura funciona melhor com a
              interface clássica, sem dicas cobrindo os itens.
            </small>
          </>
        ) : step === 1 ? (
          <>
            <b>
              {target.name} · {active.length} de {rows.length} posições
              incluídas
            </b>
            <label>
              Modo de leitura
              <select
                value={complete ? "complete" : "partial"}
                onChange={(e) => setComplete(e.target.value === "complete")}
              >
                <option value="partial">Parcial · manter itens ausentes</option>
                <option value="complete" disabled={!fullLayout}>
                  Completo · zerar itens ausentes
                </option>
              </select>
            </label>
            <small>
              {!fullLayout
                ? "Para o modo completo, inclua a mochila e a barra rápida."
                : complete
                  ? "Confira a grade inteira. Cada espaço vazio conta para o saldo final."
                  : "Inclua todas as pilhas de cada item revisado. O total substituirá o saldo desse item."}
            </small>
            {rows.some((r) => r.obscured) && (
              <small className="warn">
                O cursor cobre uma posição. Confira a célula destacada ou use
                outra captura.
              </small>
            )}
            <small>
              Clique nas posições para incluir ou ignorar. Confira cada sugestão
              e digite as quantidades ilegíveis. Se houver só uma unidade,
              informe 1.
            </small>
            <div className="slots">
              {rows.map((r) => (
                <button
                  key={r.slot}
                  aria-label={"Posição " + (r.slot + 1)}
                  aria-pressed={r.use}
                  onClick={() => modify(r.slot, { use: !r.use })}
                >
                  <img src={r.thumbnail} alt="" />
                  {r.use && !valid(r) && <b>?</b>}
                </button>
              ))}
            </div>
            <datalist id="visual-catalog">
              {Array.from(options.values(), (l) => (
                <option key={l.key} value={l.key}>
                  {l.name}
                </option>
              ))}
            </datalist>
            {active.map((r) => {
              const existing = s.items.some((i) => i.key === r.key);
              return (
                <div className="capture-row" key={r.slot}>
                  <div>
                    <img src={r.thumbnail} alt={"Posição " + (r.slot + 1)} />
                    <small>#{r.slot + 1}</small>
                  </div>
                  <div className="capture-meta">
                    <label>
                      ID Bedrock
                      <input
                        aria-label={"ID da posição " + (r.slot + 1)}
                        maxLength={100}
                        placeholder="minecraft:stone"
                        list="visual-catalog"
                        value={r.key}
                        onChange={(e) => {
                          const key = e.target.value.trim().toLowerCase();
                          const label =
                            options.get(key) ??
                            active.find((a) => a.key === key);
                          modify(
                            r.slot,
                            chooseItem(
                              r,
                              label ?? { key, name: "", category: "Outros" },
                              "Revisão manual",
                            ),
                          );
                        }}
                      />
                    </label>
                    <label>
                      Nome
                      <input
                        value={r.name}
                        maxLength={100}
                        readOnly={existing}
                        onChange={(e) =>
                          modify(r.slot, { name: e.target.value })
                        }
                      />
                    </label>
                    <label>
                      Categoria
                      <select
                        disabled={existing}
                        value={r.category}
                        onChange={(e) =>
                          modify(r.slot, {
                            category: e.target.value as Label["category"],
                          })
                        }
                      >
                        {categories.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Qtd.
                      <input
                        type="number"
                        min={1}
                        max={64}
                        placeholder="?"
                        value={r.qty}
                        onChange={(e) =>
                          modify(r.slot, { qty: e.target.value })
                        }
                      />
                    </label>
                    <small className={valid(r) ? "" : "warn"}>
                      {!r.reviewed && r.label ? (
                        <>
                          Dúvida ·
                          {[r.label, ...(r.alternatives ?? [])].map(
                            (option) => (
                              <button
                                type="button"
                                className="link"
                                key={option.key}
                                onClick={() => {
                                  const choice =
                                    options.get(option.key) ?? option;
                                  modify(
                                    r.slot,
                                    chooseItem(r, choice, "Confirmado"),
                                  );
                                }}
                              >
                                {option.name}
                              </button>
                            ),
                          )}
                        </>
                      ) : !r.reviewed ? (
                        "Desconhecido"
                      ) : r.confidence === "certain" &&
                        r.key === r.label?.key ? (
                        "Reconhecido · " + r.reason
                      ) : (
                        r.reason
                      )}{" "}
                      ·{" "}
                      {r.inferredUnit
                        ? "1 sugerido pelo tipo do item"
                        : r.quantity === null
                          ? "Sem número legível"
                          : "Leitura inicial " + r.quantity}
                      {r.reviewed &&
                        r.key &&
                        r.name &&
                        active.some(
                          (a) =>
                            a.slot !== r.slot &&
                            a.label?.key === r.label?.key &&
                            a.signature.every((v, i) => v === r.signature[i]),
                        ) && (
                          <button
                            className="link"
                            onClick={() => copySimilar(r)}
                          >
                            Aplicar ID aos ícones iguais
                          </button>
                        )}
                    </small>
                  </div>
                  <button
                    title="Ignorar posição"
                    onClick={() => modify(r.slot, { use: false })}
                  >
                    <X />
                  </button>
                </div>
              );
            })}
          </>
        ) : (
          <>
            <h2>
              {target.name} · {target.location}
            </h2>
            <p>
              {complete
                ? "Leitura completa · Os itens ausentes serão zerados neste local."
                : "Leitura parcial · Apenas os totais listados serão substituídos neste local."}
            </p>
            {blocked && (
              <p role="alert" className="warn">
                Saldo abaixo da reserva. Volte para corrigir a leitura ou ajuste
                a reserva no inventário.
              </p>
            )}
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Atual</th>
                    <th>Revisado</th>
                    <th>Diferença</th>
                    <th>Reserva</th>
                  </tr>
                </thead>
                <tbody>
                  {changes.map((t) => (
                    <tr
                      key={t.key}
                      className={t.qty === 0 ? "removed" : undefined}
                    >
                      <td>
                        {t.name}
                        <small>{t.key}</small>
                      </td>
                      <td>{t.prior}</td>
                      <td className={t.qty < t.prior ? "warn" : "ok"}>
                        {t.qty}
                      </td>
                      <td>
                        {t.qty > t.prior ? "+" : ""}
                        {t.qty - t.prior}
                        {t.qty === 0 && " · Zerar"}
                      </td>
                      <td className={t.reserved > t.qty ? "warn" : undefined}>
                        {t.reserved}
                        {t.reserved > t.qty && " · Conflito"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <label className="row">
              <input
                type="checkbox"
                checked={remember}
                onChange={(e) => learn(e.target.checked)}
              />
              Lembrar estes ícones para próximas leituras neste perfil
            </label>
            <small>
              Opcional. Salva um resumo de cores por ID no banco local,
              substituindo a referência anterior.
            </small>
            <label className="row">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => confirm(e.target.checked)}
              />
              Conferi o local, os itens e as quantidades.{" "}
              {complete && "Confirmei a grade inteira e os saldos a zerar."}
            </label>
          </>
        )}
      </div>
      {error && <div role="alert">{error}</div>}
      {alert}
      <footer>
        {step !== 0 && !(live && step === 1) ? (
          <button
            onClick={() => {
              next(step - 1);
              confirm(false);
            }}
          >
            <ArrowLeft />
            Voltar
          </button>
        ) : (
          <button onClick={close}>Cancelar</button>
        )}
        {step === 0 ? (
          <button className="primary" disabled={!img || busy} onClick={analyze}>
            <ScanLine />
            Ler itens
          </button>
        ) : step === 1 ? (
          <>
            {(issues > 0 || conflict) && (
              <small className="warn">
                {issues ? issues + " pilha(s) incompletas" : conflict}
              </small>
            )}
            <button
              className="primary"
              disabled={!canReview}
              onClick={() => next(2)}
            >
              Revisar totais
            </button>
          </>
        ) : (
          <button
            className="primary"
            disabled={!confirmed || blocked || !canReview}
            onClick={submit}
          >
            <Check />
            Confirmar e salvar
          </button>
        )}
      </footer>
    </dialog>
  );
}
