import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, RotateCcw, Pause, Play } from "lucide-react";
import { Term } from "./Help";
import {
  atlas,
  xyz,
  position,
  fmt,
  solar,
  type Star,
  type Planet,
  type Atlas,
} from "./sky";
import "./universe.css";

function MapView({
  stars,
  star,
  choose,
}: {
  stars: Star[];
  star: Star;
  choose: (s: Star) => void;
}) {
  const [angle, turn] = useState([-0.6, 0.38]),
    [zoom, scale] = useState(1);
  const drag = useRef<number[]>([]),
    [hover, inspect] = useState("");
  useEffect(() => {
    scale(1);
    inspect("");
  }, [star.id]);
  const points = useMemo(() => stars.map((s) => ({ s, v: xyz(s) })), [stars]);
  const [a, b] = angle,
    unit = 2.05 * zoom;
  function project([x, y, z]: number[]) {
    const u = x * Math.cos(a) - y * Math.sin(a),
      v = x * Math.sin(a) + y * Math.cos(a);
    return [
      300 + unit * u,
      235 - unit * (z * Math.cos(b) + v * Math.sin(b)),
      v * Math.cos(b) - z * Math.sin(b),
    ];
  }
  const dots = points
    .map(({ s, v }) => ({ s, p: project(v) }))
    .sort((l, r) => l.p[2] - r.p[2]);
  const [x, y] = project(xyz(star));
  const focus = dots.find((d) => d.s.id === hover);
  const change = (v: number) => scale(Math.max(1, Math.min(16, v)));
  return (
    <div className="sky">
      <svg
        viewBox="0 0 600 470"
        tabIndex={0}
        aria-label="Mapa 3D. Use as setas para girar e mais ou menos para o zoom."
        onKeyDown={(e) => {
          const k = e.key;
          if (k.startsWith("Arrow")) {
            e.preventDefault();
            turn([
              a + (k === "ArrowRight" ? 0.12 : k === "ArrowLeft" ? -0.12 : 0),
              b + (k === "ArrowUp" ? 0.12 : k === "ArrowDown" ? -0.12 : 0),
            ]);
          }
          if (k === "+") change(zoom * 1.5);
          if (k === "-") change(zoom / 1.5);
        }}
        onPointerDown={(e) => {
          drag.current = [e.clientX, e.clientY, a, b];
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const [u, v, r, t] = drag.current;
          if (u !== undefined) {
            turn([r + (e.clientX - u) * 0.009, t + (v - e.clientY) * 0.009]);
            inspect("");
          } else inspect((e.target as SVGElement).dataset.star ?? "");
        }}
        onPointerLeave={() => inspect("")}
        onPointerCancel={() => (drag.current = [])}
        onPointerUp={(e) => {
          const [u, v] = drag.current;
          drag.current = [];
          if (Math.hypot(u - e.clientX, v - e.clientY) > 5) return;
          const svg = e.currentTarget,
            pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(
              svg.getScreenCTM()!.inverse(),
            );
          const dist = ({ p }: (typeof dots)[number]) =>
            Math.hypot(p[0] - pt.x, p[1] - pt.y);
          const nearest = dots
            .filter((d) => dist(d) < 12)
            .sort((l, r) => dist(l) - dist(r))[0];
          if (nearest) choose(nearest.s);
        }}
      >
        {[25, 50, 75, 100].map((r) => (
          <ellipse
            key={r}
            cx="300"
            cy="235"
            rx={r * unit}
            ry={Math.abs(r * unit * Math.sin(b))}
            stroke="#909dd458"
            fill="none"
            strokeDasharray="3 5"
          />
        ))}
        <line
          x1="300"
          y1="235"
          x2={x}
          y2={y}
          stroke="#ffbc46"
          strokeDasharray="4 4"
        />
        {dots.map(({ s, p: [u, v, z] }) => (
          <circle
            key={s.id}
            data-star={s.id}
            cx={u}
            cy={v}
            r={2.7 + z * 0.013}
            fill={z > 0 ? "#70e9ff" : "#b3abff"}
            opacity={0.73 + z * 0.0025}
          />
        ))}
        <circle cx="300" cy="235" r="6" fill="#ffe169" />
        <text
          x={x > 300 ? 280 : 320}
          textAnchor={x > 300 ? "end" : "start"}
          y={y > 235 ? 210 : 270}
        >
          Sol
        </text>
        <circle
          cx={x}
          cy={y}
          r="11"
          stroke="#ff8054"
          strokeWidth="3"
          fill="none"
        />
        {(() => {
          const [u, v] = focus?.p ?? [x, y];
          return (
            <text
              x={Math.max(12, Math.min(588, u + (u > 300 ? -18 : 18)))}
              y={Math.max(24, Math.min(451, v + (v > 235 ? 36 : -24)))}
              textAnchor={u > 300 ? "end" : "start"}
            >
              {focus?.s.name ?? star.name}
            </text>
          );
        })()}
        <path d="M465 450h100" stroke="white" />
        <text textAnchor="middle" x="515" y="442">
          {fmt(100 / unit)} pc
        </text>
      </svg>
      <div className="tools">
        <button
          aria-label="Afastar"
          disabled={zoom <= 1}
          onClick={() => change(zoom / 1.5)}
        >
          <Minus />
        </button>
        <button
          aria-label="Aproximar"
          disabled={zoom >= 16}
          onClick={() => change(zoom * 1.5)}
        >
          <Plus />
        </button>
        <button
          aria-label="Restaurar mapa"
          onClick={() => {
            turn([-0.6, 0.38]);
            scale(1);
          }}
        >
          <RotateCcw />
        </button>
      </div>
    </div>
  );
}

function Tracks({
  star,
  planet,
  onPick,
}: {
  star: Star;
  planet: Planet;
  onPick: (p: Planet) => void;
}) {
  const [days, set] = useState(0),
    [playing, play] = useState(false),
    [single, solo] = useState(false);
  const bodies = single ? [planet] : star.planets;
  const k = 205 / Math.max(...bodies.map((p) => p.axis * (1 + (p.e ?? 0))));
  const rate = Math.min(...bodies.map((p) => p.period)) / 10;
  useEffect(() => {
    if (!playing) return;
    let last = performance.now(),
      frame: number;
    const tick = (now: number) => {
      set((t) => t + Math.max(0, Math.min(0.1, (now - last) / 1000)) * rate);
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, rate]);
  return (
    <div className="tracks">
      <svg
        viewBox="-300 -230 600 460"
        role="img"
        aria-label={"Órbitas calculadas de " + star.name}
      >
        <defs>
          <radialGradient id="sun">
            <stop stopColor="#ff4d0b" />
            <stop offset=".45" stopColor="#ffb701" />
            <stop offset="1" stopColor="#ffec5c" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle r="56" fill="url(#sun)" />
        <circle r="8" fill="#17172b" />
        {bodies.map((p) => {
          const e = p.e ?? 0;
          return (
            <ellipse
              key={p.name}
              cx={-k * p.axis * e}
              rx={k * p.axis}
              ry={k * p.axis * Math.sqrt(1 - e * e)}
              stroke={planet === p ? "#0055cc" : "#464d6090"}
              strokeWidth={planet === p ? 2.4 : 1}
              fill="none"
            />
          );
        })}
        {[...bodies.filter((p) => p !== planet), planet].map((p) => {
          const [x, y] = position(p, days);
          return (
            <circle
              key={p.name}
              cx={x * k}
              cy={-y * k}
              onClick={() => onPick(p)}
              r={p === planet ? 9 : 6}
              fill={p === planet ? "#ff2136" : "#17172b"}
              stroke="#fff"
              style={{ cursor: "pointer" }}
            >
              <title>{p.name}</title>
            </circle>
          );
        })}
      </svg>
      <div className="tools">
        <button onClick={() => play(!playing)}>
          {playing ? <Pause /> : <Play />}
          {playing ? "Pausar" : "Animar"}
        </button>
        <button
          aria-label="Reiniciar órbitas"
          onClick={() => {
            play(false);
            set(0);
          }}
        >
          <RotateCcw />
        </button>
        <button onClick={() => solo(!single)}>
          {single ? "Ver sistema" : "Isolar planeta"}
        </button>
      </div>
      <output aria-live="off">+ {fmt(days)} dias</output>
    </div>
  );
}

function Compare({ planet }: { planet: Planet }) {
  const items = [{ ...planet, color: "#20182e" }, ...solar];
  const max = Math.max(1, planet.radius ?? 0);
  return (
    <div className="sizes">
      <h3>Comparar com o Sistema Solar</h3>
      <div className="sizegrid">
        <div>
          <span />
          <span />
          <Term k="radius">Raio (R⊕)</Term>
          <Term k="period">Ano (dias)</Term>
          <Term k="axis">Semieixo (UA)</Term>
        </div>
        {items.map((p) => (
          <div key={p.name}>
            <div className="disc">
              {p.radius ? (
                <div
                  style={{
                    width: (100 * p.radius) / max + "%",
                    backgroundColor: p.color,
                  }}
                />
              ) : (
                <Term k="missing">—</Term>
              )}
            </div>
            <strong>{p.name}</strong>
            <span>{p.radius ? fmt(p.radius) : "—"}</span>
            <span>{fmt(p.period)}</span>
            <span>{fmt(p.axis)}</span>
          </div>
        ))}
      </div>
      <p>
        Os círculos usam a mesma escala de raio.{" "}
        {planet.radius
          ? "As cores são ilustrativas."
          : "O raio deste planeta não está disponível na solução adotada."}
      </p>
    </div>
  );
}

function Explorer({ data }: { data: Atlas }) {
  const stars = data.systems;
  const [star, select] = useState(
    () => stars.find((s) => s.name === "TRAPPIST-1") ?? stars[0],
  );
  const [planet, pick] = useState(
    () =>
      star.planets.find((p) => p.name === "TRAPPIST-1 e") ?? star.planets[0],
  );
  const [orbit, mode] = useState(false);
  function choose(s: Star) {
    select(s);
    pick(s.planets[0]);
  }
  useEffect(() => {
    const jump = () => document.getElementById("universo")?.scrollIntoView();
    if (location.hash === "#universo") jump();
    function open(e: Event) {
      const name = (e as CustomEvent).detail;
      const s = stars.find((s) => s.planets.some((p) => p.name === name));
      if (s) {
        select(s);
        pick(s.planets.find((p) => p.name === name)!);
        mode(true);
        jump();
      }
    }
    window.addEventListener("planet-open", open);
    return () => window.removeEventListener("planet-open", open);
  }, [stars]);
  const pc = 1000 / star.plx;
  return (
    <>
      <div className="row skyhead">
        <div>
          <small>
            <span className="spectrum" />
            Gaia DR3 · NASA Exoplanet Archive
          </small>
          <h2>Universo interativo</h2>
        </div>
        <div className="switches">
          {["Mapa 3D", "Órbitas"].map((label, i) => (
            <button
              key={label}
              aria-pressed={orbit === !!i}
              onClick={() => mode(!!i)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="atlas">
        <div>
          {orbit ? (
            <Tracks key={star.id} star={star} planet={planet} onPick={pick} />
          ) : (
            <MapView stars={stars} star={star} choose={choose} />
          )}
          <p>
            {orbit ? (
              <>
                Vista de cima, com distâncias proporcionais e corpos ampliados.
                A volta mais curta leva 10 segundos. Todas as órbitas começam
                alinhadas por convenção. A animação não indica posições atuais.
                Órbitas sem <Term k="ecc">excentricidade</Term> publicada
                aparecem como círculos.
              </>
            ) : (
              <>
                Arraste ou use as setas para girar. Toque num ponto para
                explorar. Os anéis marcam intervalos de 25 pc em torno do Sol.
                Pontos maiores estão mais perto do observador virtual. O zoom
                amplia o centro.
              </>
            )}
          </p>
        </div>
        <div className="skyinfo">
          <small>
            {stars.length} sistemas ·{" "}
            {stars.reduce((n, s) => n + s.planets.length, 0)} planetas
          </small>
          <h3>{star.name}</h3>
          <select
            aria-label="Sistema estelar"
            value={star.id}
            onChange={(e) =>
              choose(stars.find((s) => s.id === e.target.value)!)
            }
          >
            {stars.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {fmt(1000 / s.plx)} pc
              </option>
            ))}
          </select>
          <p>
            <Term k="distance">Distância</Term> de {fmt(pc)} pc ·{" "}
            {fmt(pc * 3.26156)} <Term k="light">anos-luz</Term>
          </p>
          <select
            aria-label="Planeta do sistema"
            value={planet.name}
            onChange={(e) =>
              pick(star.planets.find((p) => p.name === e.target.value)!)
            }
          >
            {star.planets.map((p) => (
              <option key={p.name}>{p.name}</option>
            ))}
          </select>
          <dl>
            <div>
              <dt>
                <Term k="period">Período orbital</Term>
              </dt>
              <dd>{fmt(planet.period)} dias</dd>
            </div>
            <div>
              <dt>
                <Term k="radius">Raio</Term>
              </dt>
              <dd>
                {planet.radius ? (
                  fmt(planet.radius) + " R⊕"
                ) : (
                  <Term k="missing">Indisponível</Term>
                )}
              </dd>
            </div>
            <div>
              <dt>
                <Term k="axis">Semieixo maior</Term>
              </dt>
              <dd>
                {fmt(planet.axis)} UA {planet.derived ? "(estimado)" : ""}
              </dd>
            </div>
            <div>
              <dt>
                <Term k="ecc">Excentricidade</Term>
              </dt>
              <dd>
                {planet.e === null ? "Círculo aproximado" : fmt(planet.e)}
              </dd>
            </div>
          </dl>
          <button className="primary" onClick={() => mode(!orbit)}>
            {orbit ? "Voltar ao mapa" : "Explorar órbitas"}
          </button>
        </div>
      </div>
      <Compare planet={planet} />
      <details>
        <summary>Fontes e cálculos do mapa</summary>
        <p>
          <Term k="gaia">Gaia DR3</Term> {star.id} · Época J2016.0 ·{" "}
          <Term k="coords">Coordenadas</Term> {fmt(star.ra)}° e {fmt(star.dec)}°
          · <Term k="parallax">Paralaxe</Term> {fmt(star.plx)} ±{" "}
          {fmt(star.error)} mas.
        </p>
        <p>
          Amostra de até 100 pc com erro relativo de paralaxe de até 10% e{" "}
          <Term k="ruwe">RUWE</Term> até 1,4. Incluímos apenas sistemas com
          identificação única por fonte e planetas com período e tamanho de
          órbita disponíveis ou calculáveis. A distância estimada pelo inverso
          da paralaxe pode diferir da ficha da NASA.
        </p>
        <p>
          Usamos a solução padrão da NASA. Quando falta o semieixo, calculamos
          uma estimativa pelo período e pela massa da estrela, desprezando a
          massa do planeta. A animação usa a equação de Kepler em um plano comum
          e ignora interações entre planetas.
        </p>
        <p>
          Coleta em {new Date(data.collected).toLocaleDateString("pt-BR")} ·{" "}
          <a href="https://www.cosmos.esa.int/web/gaia/dr3">ESA Gaia / DPAC</a>{" "}
          ·{" "}
          <a
            href={
              "https://exoplanetarchive.ipac.caltech.edu/overview/" +
              encodeURIComponent(planet.name)
            }
          >
            NASA · {planet.name}
          </a>{" "}
          ·{" "}
          <a href="https://ssd.jpl.nasa.gov/planets/phys_par.html">
            NASA/JPL · raios e anos
          </a>{" "}
          ·{" "}
          <a href="https://ssd.jpl.nasa.gov/planets/approx_pos.html">
            Órbitas solares
          </a>{" "}
          ·{" "}
          <a download href="./universe.json">
            Baixar dados
          </a>
        </p>
      </details>
    </>
  );
}

export const Universe = memo(function Universe() {
  const [data, set] = useState<Atlas>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    atlas()
      .then(set)
      .catch(() => fail(true));
  }, []);
  return (
    <section className="universe" id="universo">
      {data ? (
        <Explorer data={data} />
      ) : failed ? (
        "Mapa indisponível."
      ) : (
        "Carregando mapa…"
      )}
    </section>
  );
});
export function SkyLink({ name }: { name: string }) {
  const [data, set] = useState<Atlas>();
  useEffect(() => {
    atlas()
      .then(set)
      .catch(() => {});
  }, []);
  return data?.systems.some((s) => s.planets.some((p) => p.name === name)) ? (
    <button
      onClick={() =>
        window.dispatchEvent(new CustomEvent("planet-open", { detail: name }))
      }
    >
      Ver órbita no universo
    </button>
  ) : null;
}
