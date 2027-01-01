import { useEffect, useRef, useState } from "react";
import { Radio, Square, ClipboardCheck, MonitorPlay } from "lucide-react";
import { frameSize, playerGrid, readingKey } from "../../packages/vision/live";
import { catalog } from "../../packages/vision/identify";
import { scan } from "../../packages/vision/scan";
import type { Observation } from "../../packages/vision/contract";
import type { Controls } from "./model";
import "./live.css";

type Session = { stream: MediaStream; stop: () => void };
type Snapshot = { rows: Observation[]; time: string };
const waiting = "Aguardando a mochila aberta";
const connected = "Mochila visível";
function time() {
  return new Date().toLocaleTimeString("pt-BR");
}
function release(stream: MediaStream) {
  stream.getTracks().forEach((t) => t.stop());
}
export function Live({ s, open, official }: Pick<Controls, "s" | "open" | "official">) {
  const session = useRef<Session | null>(null),
    generation = useRef(0);
  const state = useRef(s);
  state.current = s;
  const officialRef = useRef(official?.items ?? []);
  officialRef.current = official?.items ?? [];
  const [status, setStatus] = useState(""),
    [error, warn] = useState(""),
    [last, update] = useState<Snapshot>();
  const selecting = status === "Escolha a janela do Minecraft";
  function stop() {
    generation.current++;
    session.current?.stop();
    session.current = null;
    setStatus("");
    update(undefined);
  }
  useEffect(() => {
    window.addEventListener("pagehide", stop);
    return () => {
      window.removeEventListener("pagehide", stop);
      generation.current++;
      session.current?.stop();
      session.current = null;
    };
  }, []);
  async function start() {
    if (status) return;
    if (!navigator.mediaDevices?.getDisplayMedia) {
      warn(
        "Abra este endereço no Chrome ou Edge para compartilhar a janela do Minecraft.",
      );
      return;
    }
    const id = ++generation.current;
    setStatus("Escolha a janela do Minecraft");
    warn("");
    let stream: MediaStream | undefined;
    try {
      const constraints = {
        video: { displaySurface: "window", frameRate: { ideal: 3, max: 5 } },
        audio: false,
        monitorTypeSurfaces: "exclude",
        selfBrowserSurface: "exclude",
        surfaceSwitching: "exclude",
        systemAudio: "exclude",
      };
      stream = await navigator.mediaDevices.getDisplayMedia(constraints);
      if (generation.current !== id) {
        release(stream);
        return;
      }
      const track = stream.getVideoTracks()[0];
      if (!track || track.getSettings().displaySurface !== "window")
        throw Error(
          "Selecione apenas a janela do Minecraft na aba Janela. Telas inteiras e abas são recusadas.",
        );
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw Error("Leitura de vídeo indisponível neste navegador.");
      let timer = 0,
        pending = "",
        shown = "",
        frameTime = -1,
        stalled = 0,
        revision = -1;
      session.current = {
        stream,
        stop: () => {
          clearInterval(timer);
          track.onended = null;
          if (stream) release(stream);
          video.pause();
          video.srcObject = null;
          canvas.width = canvas.height = 0;
          pending = "";
          shown = "";
        },
      };
      track.onended = stop;
      setStatus("Conectando à janela…");
      await video.play();
      if (id !== generation.current) return;
      function sample() {
        if (generation.current !== id || !ctx) return;
        try {
          if (track.readyState === "ended") {
            stop();
            return;
          }
          if (track.getSettings().displaySurface !== "window")
            throw Error(
              "A origem mudou. Compartilhe novamente a janela do Minecraft.",
            );
          if (
            track.muted ||
            video.readyState < 2 ||
            !video.videoWidth ||
            video.currentTime === frameTime
          ) {
            pending = "";
            if (++stalled >= 3) setStatus("Sem novos quadros da janela");
            return;
          }
          stalled = 0;
          frameTime = video.currentTime;
          const { w, h } = frameSize(video.videoWidth, video.videoHeight);
          if (w < 162 || h < 110) {
            pending = "";
            setStatus("Amplie a janela do Minecraft");
            return;
          }
          if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
            pending = "";
          }
          ctx.drawImage(video, 0, 0, w, h);
          const grid = playerGrid(ctx.getImageData(0, 0, w, h));
          if (!grid) {
            pending = "";
            setStatus(waiting);
            return;
          }
          const data = state.current;
          if (revision !== data.revision) {
            revision = data.revision;
            pending = "";
            shown = "";
          }
          const officialItems = officialRef.current;
          const merged = new Map(
            [...catalog, ...officialItems, ...data.items].map((l) => [
              l.key,
              { key: l.key, name: l.name, category: l.category },
            ]),
          );
          const rows = scan(
            canvas,
            grid,
            data.references,
            [...merged.values()],
            officialItems,
          );
          if (rows.some((r) => r.obscured)) {
            pending = "";
            setStatus("Afaste o cursor dos itens para concluir a leitura");
            return;
          }
          const key = readingKey(rows);
          if (pending !== key) {
            pending = key;
            setStatus("Confirmando leitura…");
            return;
          }
          if (key !== shown) {
            shown = key;
            update({ rows, time: time() });
          } else setLastTime();
          setStatus(connected);
        } catch (e) {
          stop();
          warn(e instanceof Error ? e.message : "A leitura foi interrompida.");
        } finally {
          ctx.clearRect(0, 0, canvas.width, canvas.height);
        }
      }
      function setLastTime() {
        const now = time();
        update((old) =>
          old && old.time !== now ? { ...old, time: now } : old,
        );
      }
      timer = window.setInterval(sample, 750);
      sample();
    } catch (e) {
      if (stream) release(stream);
      if (generation.current !== id) return;
      stop();
      warn(
        e instanceof DOMException
          ? "Compartilhamento indisponível ou cancelado. Tente novamente no Chrome ou Edge com a janela do jogo aberta."
          : e instanceof Error
            ? e.message
            : "Não foi possível abrir o vídeo.",
      );
    }
  }
  const occupied = last?.rows.filter((r) => r.occupied) ?? [];
  const recognized = occupied.filter(
    (r) => r.confidence === "certain" && r.label && r.quantity !== null,
  );
  const groups = new Map<string, number>();
  for (const r of recognized) {
    const name = r.label!.name;
    groups.set(name, (groups.get(name) ?? 0) + r.quantity!);
  }
  return (
    <section className="live">
      <header>
        <div>
          <h2>
            <Radio />
            Mochila ao vivo
          </h2>
          <small>
            {status ||
              "Selecione a janela do Minecraft e abra o inventário no jogo."}
          </small>
        </div>
        {status ? (
          <button className="secondary" onClick={stop}>
            <Square size={14} />
            {selecting ? "Cancelar" : "Parar"}
          </button>
        ) : (
          <button className="primary" onClick={start}>
            <MonitorPlay />
            Conectar janela
          </button>
        )}
      </header>
      {error && <p className="warn">{error}</p>}
      {status && !selecting && (
        <small>
          Somente nesta página · Sem áudio · Baús fora da sincronização · Feche
          outras interfaces e deixe a mochila aberta por alguns segundos.
        </small>
      )}
      {last && (
        <div className="live-data">
          <div className="live-grid" aria-label="Última leitura da mochila">
            {last.rows.map((r) => (
              <span
                key={r.slot}
                title={
                  r.occupied
                    ? (r.confidence === "uncertain" ? "Dúvida · " : "") +
                      (r.label?.name ?? "Item desconhecido") +
                      " · " +
                      (r.quantity ?? "Quantidade ilegível")
                    : "Possível vazio"
                }
              >
                <img
                  src={r.thumbnail}
                  alt={r.label?.name ?? "Posição " + (r.slot + 1)}
                />
                {r.occupied && (r.confidence !== "certain" || !r.quantity) && (
                  <b>?</b>
                )}
              </span>
            ))}
          </div>
          <div className="live-info">
            <b className={status === connected ? "ok" : "warn"}>
              {status === connected ? "Leitura ao vivo" : "Última leitura"} ·{" "}
              {last.time}
            </b>
            <small>
              {occupied.length} pilhas detectadas ·{" "}
              {occupied.length - recognized.length} para revisar
            </small>
            {groups.size > 0 && (
              <div className="live-groups">
                {Array.from(groups, ([name, n]) => (
                  <div className="row" key={name}>
                    <span className="grow">{name}</span>
                    <b>× {n}</b>
                  </div>
                ))}
              </div>
            )}
            <small>
              Prévia temporária. O estoque salvo só muda após sua confirmação.
            </small>
            <button
              className="secondary"
              onClick={() => open({ type: "capture", live: last.rows })}
            >
              <ClipboardCheck />
              Revisar mochila
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
