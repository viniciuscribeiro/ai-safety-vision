import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./style.css";
type Box = { label: string; confidence: number; box: number[] };
type Event = {
  id: number;
  mode: string;
  width: number;
  height: number;
  boxes: Box[];
  processing_ms: number;
  model: string;
  device: string;
  alerts: string[];
  created?: number;
  scene?: number;
};
function App() {
  const [event, setEvent] = useState<Event | null>(null);
  const [events, setEvents] = useState<Event[]>([]);
  const [threshold, setThreshold] = useState(0.5);
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState("");
  const [preview, setPreview] = useState("");
  const [isVideo, setIsVideo] = useState(false);
  const [modelReady, setModelReady] = useState(false);
  const [light, setLight] = useState(false);
  const [evalText, setEvalText] = useState("");
  const [evaluation, setEvaluation] = useState("");
  const [frames, setFrames] = useState<Event[]>([]);
  const abort = useRef<AbortController | null>(null);
  async function api(path: string, options: RequestInit = {}) {
    const r = await fetch("/api/" + path, {
      ...options,
      headers: { "X-API-Key": key, ...options.headers },
    });
    if (!r.ok) {
      const data = await r.json();
      throw Error(
        typeof data.detail === "string" ? data.detail : "Entrada inválida",
      );
    }
    return r.json();
  }
  async function history() {
    setEvents(await api("events"));
  }
  useEffect(() => {
    api("health")
      .then((h) => setModelReady(h.real_model_configured))
      .catch((e) => setError(String(e)));
    history().catch((e) => setError(String(e)));
    return () => abort.current?.abort();
  }, [key]);
  async function action(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      await history();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  async function demo() {
    await action(async () => {
      const e = await api("demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ threshold, scene: 1 }),
      });
      setEvent(e);
      setPreview("");
      setFrames([]);
    });
  }
  async function stream() {
    if (streaming) {
      abort.current?.abort();
      return;
    }
    setStreaming(true);
    setPreview("");
    setError("");
    const controller = new AbortController();
    abort.current = controller;
    try {
      const r = await fetch("/api/stream?threshold=" + threshold, {
        headers: { "X-API-Key": key },
        signal: controller.signal,
      });
      if (!r.ok) throw Error("Stream não autorizado");
      const reader = r.body!.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let index;
        while ((index = buffer.indexOf("\n\n")) >= 0) {
          const line = buffer.slice(0, index);
          buffer = buffer.slice(index + 2);
          if (line.startsWith("data: ")) setEvent(JSON.parse(line.slice(6)));
        }
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError"))
        setError(String(e));
    } finally {
      setStreaming(false);
      void history();
    }
  }
  async function upload(file: File | undefined) {
    if (!file) return;
    await action(async () => {
      const form = new FormData();
      form.append("file", file);
      const data = await api("infer?threshold=" + threshold, {
        method: "POST",
        body: form,
      });
      if (preview) URL.revokeObjectURL(preview);
      setPreview(URL.createObjectURL(file));
      setIsVideo(file.type.startsWith("video"));
      setFrames(data.frames);
      setEvent(data.frames[0]);
    });
  }
  async function download() {
    await action(async () => {
      const r = await fetch("/api/export", { headers: { "X-API-Key": key } });
      if (!r.ok) throw Error("Exportação não autorizada");
      const u = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = u;
      a.download = "vision-events.json";
      a.click();
      URL.revokeObjectURL(u);
    });
  }
  const alerts = events.reduce((n, e) => n + e.alerts.length, 0);
  const average = events.length
    ? events.reduce((n, e) => n + e.processing_ms, 0) / events.length
    : 0;
  return (
    <div className={light ? "app light" : "app"}>
      <aside>
        <div className="logo">
          <span>⌗</span> SENTINEL<small>AI SAFETY VISION</small>
        </div>
        <nav>
          <a href="#monitor">◎ Monitoramento</a>
          <a href="#events">▤ Histórico de eventos</a>
          <a href="#evaluation">⌁ Avaliação de modelos</a>
          <a href="/docs" target="_blank" rel="noreferrer">
            ↗ API / OpenAPI
          </a>
        </nav>
        <div className="sidebar-note">
          <span className="led" /> AMBIENTE LOCAL
          <p>
            Projeto independente
            <br />
            Desenvolvido com assistência de IA
          </p>
          <label>
            Chave da API
            <input
              aria-label="Chave da API"
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder="Opcional no modo local"
            />
          </label>
          <button className="secondary" onClick={() => setLight(!light)}>
            {light ? "◐ Tema escuro" : "☀ Tema claro"}
          </button>
        </div>
      </aside>
      <main>
        <header>
          <div>
            <div className="eyebrow">VISION OPERATIONS / WORKSPACE 01</div>
            <h1>
              Observe. Detecte.
              <br />
              <span>Entenda o risco.</span>
            </h1>
            <p>Uma bancada de engenharia para detecção de EPIs.</p>
          </div>
          <div className="header-status">
            <span className="badge">DEMONSTRAÇÃO · NÃO CERTIFICADO</span>
            <p>
              <span className="led" />
              {modelReady
                ? "Pesos locais configurados"
                : "Modelo real não configurado"}
            </p>
          </div>
        </header>
        <div className="warning">
          △ O cenário sintético usa caixas predefinidas. Não representa
          inferência de IA, precisão do modelo ou resultados do TCC.
        </div>
        {error && (
          <div role="alert" className="error">
            {error}
          </div>
        )}
        <section className="metrics">
          <article>
            <small>EVENTOS ARMAZENADOS</small>
            <strong>{events.length.toString().padStart(3, "0")}</strong>
            <span>Últimos 200 registros</span>
          </article>
          <article>
            <small>ALERTAS DEMONSTRATIVOS</small>
            <strong className="orange">
              {alerts.toString().padStart(2, "0")}
            </strong>
            <span>Classes explícitas no_helmet / no_vest</span>
          </article>
          <article>
            <small>TEMPO MÉDIO REGISTRADO</small>
            <strong>
              {average.toFixed(2)}
              <em> ms</em>
            </strong>
            <span>Inclui fixtures; não é benchmark YOLO</span>
          </article>
          <article>
            <small>BACKEND DE INFERÊNCIA</small>
            <strong className="small-value">
              {event?.device || "Não iniciado"}
            </strong>
            <span>{event?.model || "Aguardando análise"}</span>
          </article>
        </section>
        <section className="workspace" id="monitor">
          <article className="monitor panel">
            <div className="panel-heading">
              <div>
                <span className="eyebrow">VISUAL INSPECTION</span>
                <h2>Área de observação</h2>
              </div>
              <span className="live">
                {streaming ? "● STREAM SINTÉTICO" : "○ PRONTO"}
              </span>
            </div>
            <div className="viewport">
              <svg
                viewBox={`0 0 ${event?.width || 640} ${event?.height || 480}`}
                role="img"
                aria-label="Cena sintética com caixas de detecção de equipamentos"
              >
                <defs>
                  <pattern
                    id="grid"
                    width="40"
                    height="40"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 40 0 L 0 0 0 40"
                      fill="none"
                      stroke="#334044"
                      strokeWidth=".5"
                    />
                  </pattern>
                </defs>
                <rect width="100%" height="100%" fill="#18252b" />
                <rect width="100%" height="100%" fill="url(#grid)" />
                {preview && !isVideo ? (
                  <image
                    href={preview}
                    width={event?.width}
                    height={event?.height}
                  />
                ) : !preview &&
                  (!event || event.mode.startsWith("synthetic")) ? (
                  <g opacity=".8">
                    <path
                      d="M0 375 L640 375 M0 420 L640 420"
                      stroke="#3b4e50"
                    />
                    <rect
                      x="30"
                      y="85"
                      width="60"
                      height="290"
                      fill="#24363b"
                    />
                    <rect
                      x="560"
                      y="85"
                      width="60"
                      height="290"
                      fill="#24363b"
                    />
                    <path
                      d="M30 85 L620 85 M30 120 L620 120"
                      stroke="#3e5055"
                      strokeWidth="12"
                    />
                    {[185, 460].map((x, i) => (
                      <g key={x} transform={`translate(${x} ${i ? 25 : 0})`}>
                        <circle cx="0" cy="145" r="29" fill="#758489" />
                        <path
                          d="M-47 205 Q0 180 47 205 L50 322 L-50 322Z"
                          fill="#a5a03c"
                        />
                        <path
                          d="M-15 200 L-15 320 M15 200 L15 320 M-48 275 L48 275"
                          stroke="#d3d6a2"
                          strokeWidth="8"
                        />
                        <path
                          d="M-26 322 L-30 430 M26 322 L30 430"
                          stroke="#62747b"
                          strokeWidth="27"
                        />
                        {(i === 0 ||
                          !event?.scene ||
                          event.scene % 2 === 0) && (
                          <path
                            d="M-34 143 Q-33 105 0 105 Q33 105 34 143Z"
                            fill="#e5ba4a"
                          />
                        )}
                      </g>
                    ))}
                  </g>
                ) : null}
                {event?.boxes.map((b, i) => (
                  <g key={i}>
                    <rect
                      x={b.box[0]}
                      y={b.box[1]}
                      width={b.box[2] - b.box[0]}
                      height={b.box[3] - b.box[1]}
                      fill="none"
                      stroke={
                        ["no_helmet", "no_vest"].includes(b.label)
                          ? "#ff865e"
                          : "#6ee3bd"
                      }
                      strokeWidth="2"
                    />
                    <rect
                      x={b.box[0]}
                      y={b.box[1] - (b.label === "person" ? 40 : 19)}
                      width={Math.max(105, b.label.length * 8 + 40)}
                      height="19"
                      fill={
                        ["no_helmet", "no_vest"].includes(b.label)
                          ? "#b94f2b"
                          : "#17624e"
                      }
                    />
                    <text
                      x={b.box[0] + 5}
                      y={b.box[1] - (b.label === "person" ? 27 : 6)}
                      fill="white"
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {b.label} {(b.confidence * 100).toFixed(0)}%
                    </text>
                  </g>
                ))}
              </svg>
              {!event && (
                <div className="viewport-empty">
                  Cenário ilustrativo
                  <br />
                  <small>Execute uma análise para exibir as caixas.</small>
                </div>
              )}
              <div className="viewport-caption">
                {event?.mode || "SYNTHETIC SCENE · 640 × 480"}
                <span>{event ? "EVENT #" + event.id : "NO ANALYSIS"}</span>
              </div>
            </div>
            {preview && isVideo && (
              <>
                <video src={preview} controls style={{ width: "100%" }} />
                <p className="hint">
                  As caixas acima correspondem ao quadro selecionado; o vídeo é
                  exibido separadamente.
                </p>
              </>
            )}
            {frames.length > 1 && (
              <label>
                Quadro analisado
                <input
                  type="range"
                  min="0"
                  max={frames.length - 1}
                  defaultValue="0"
                  onChange={(e) => setEvent(frames[Number(e.target.value)])}
                />
              </label>
            )}
            <div className="monitor-bottom">
              <span>▧ Bounding boxes · coordenadas em pixels</span>
              <button className="secondary" onClick={download}>
                ↓ Exportar eventos
              </button>
            </div>
          </article>
          <article className="controls panel">
            <span className="eyebrow">INFERENCE CONTROL</span>
            <h2>Configure sua análise</h2>
            <label>
              Limiar de confiança <b>{(threshold * 100).toFixed(0)}%</b>
              <input
                aria-label="Limiar de confiança"
                type="range"
                min=".1"
                max="1"
                step=".05"
                value={threshold}
                onChange={(e) => setThreshold(Number(e.target.value))}
              />
            </label>
            <div className="range-labels">
              <span>Mais detecções</span>
              <span>Maior confiança</span>
            </div>
            <button disabled={busy || streaming} onClick={demo}>
              ▷ Executar cena sintética
            </button>
            <button className="secondary" disabled={busy} onClick={stream}>
              {streaming ? "□ Parar stream" : "↻ Iniciar stream sintético"}
            </button>
            <p className="hint">
              20 eventos / 10 segundos. Resultados predefinidos para verificar o
              pipeline e a interface.
            </p>
            <hr />
            <h3>Inferência real · YOLO</h3>
            <p className="hint">
              Requer pesos PPE locais, licenciados e confiáveis. Imagens e
              vídeos de até 20 MB; máximo 300 quadros.
            </p>
            <label className="upload">
              ↑ Analisar imagem ou vídeo
              <input
                aria-label="Analisar imagem ou vídeo"
                type="file"
                accept=".jpg,.jpeg,.png,.mp4,.avi,.webm"
                disabled={busy || streaming}
                onChange={(e) => void upload(e.target.files?.[0])}
              />
            </label>
            <span className="config-status">
              {modelReady
                ? "● Configuração detectada"
                : "○ Configure YOLO_WEIGHTS no servidor"}
            </span>
            <div className="legend">
              <span>
                <i /> EPI / pessoa
              </span>
              <span>
                <i className="risk" /> Ausência explícita de EPI
              </span>
            </div>
          </article>
        </section>
        <section className="panel" id="events">
          <div className="panel-heading">
            <div>
              <span className="eyebrow">EVENT TIMELINE</span>
              <h2>Histórico de observações</h2>
            </div>
            <button className="secondary" onClick={() => void action(history)}>
              ↻ Atualizar
            </button>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>EVENTO</th>
                  <th>ORIGEM</th>
                  <th>DETECÇÕES</th>
                  <th>ALERTAS</th>
                  <th>TEMPO</th>
                  <th>AÇÃO</th>
                </tr>
              </thead>
              <tbody>
                {events.slice(0, 20).map((e) => (
                  <tr key={e.id}>
                    <td>#{String(e.id).padStart(4, "0")}</td>
                    <td>
                      {e.model}
                      <small>{e.mode}</small>
                    </td>
                    <td>{e.boxes.length} caixas</td>
                    <td>
                      <span className={e.alerts.length ? "risk-tag" : "ok-tag"}>
                        {e.alerts.length
                          ? e.alerts.join(", ")
                          : "Sem classe de ausência"}
                      </span>
                    </td>
                    <td>{e.processing_ms} ms</td>
                    <td>
                      <button
                        className="secondary"
                        onClick={() => {
                          setEvent(e);
                          setPreview("");
                          document
                            .getElementById("monitor")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                      >
                        Inspecionar ↗
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!events.length && (
              <p className="empty">
                Nenhum evento. Execute a cena sintética ou configure um modelo
                real.
              </p>
            )}
          </div>
        </section>
        <section id="evaluation" className="panel evaluation">
          <div>
            <span className="eyebrow">REPRODUCIBLE EVALUATION</span>
            <h2>Meça com anotações reais.</h2>
            <p>
              Envie JSON com arrays predictions e truth. Cada item: label,
              confidence e box [x1,y1,x2,y2]. Matching por classe, IoU ≥ 0,5,
              uma correspondência por objeto. Não calcula mAP.
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void action(async () => {
                const result = await api("evaluate", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: evalText,
                });
                setEvaluation(JSON.stringify(result, null, 2));
              });
            }}
          >
            <textarea
              aria-label="Anotações de avaliação JSON"
              placeholder='{"predictions":[],"truth":[]}'
              value={evalText}
              onChange={(e) => setEvalText(e.target.value)}
              required
            />
            <button disabled={busy}>Avaliar anotações →</button>
          </form>
          {evaluation && <pre>{evaluation}</pre>}
        </section>
        <footer>
          AI Safety Vision · Projeto independente de portfólio · Sem
          certificação para segurança crítica.
          <br />
          Nenhuma métrica histórica do TCC é apresentada como resultado deste
          sistema.
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
