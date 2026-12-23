import { locale, t } from "./i18n";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useId,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { BookOpen, X } from "lucide-react";
import { concepts, type Concept } from "./concepts";
import { conceptsEn } from "./concepts.en";
import "./help.css";

const terms = t<Record<Concept, readonly [string, string, string]>>(
  concepts,
  conceptsEn,
);
export function Term({ k, children }: { k: Concept; children?: ReactNode }) {
  const [open, show] = useState(false),
    button = useRef<HTMLButtonElement>(null),
    box = useRef<HTMLDivElement>(null);
  const pinned = useRef(false),
    timer = useRef(0),
    id = useId();
  const [title, definition, example] = terms[k];
  function cancel() {
    clearTimeout(timer.current);
  }
  function close() {
    cancel();
    pinned.current = false;
    show(false);
  }
  function reveal() {
    cancel();
    window.dispatchEvent(new CustomEvent("help-open", { detail: id }));
    show(true);
  }
  function leave() {
    if (!pinned.current && !button.current?.matches(":focus-visible")) {
      cancel();
      timer.current = window.setTimeout(close, 220);
    }
  }
  useLayoutEffect(() => {
    if (!open) return;
    const b = button.current!,
      tip = box.current!;
    function move() {
      const r = b.getBoundingClientRect(),
        w = tip.offsetWidth,
        h = tip.offsetHeight;
      const left = Math.min(
        innerWidth - w - 12,
        Math.max(12, r.left + (r.width - w) / 2),
      );
      const top =
        r.bottom + 10 + h <= innerHeight - 10 ? r.bottom + 10 : r.top - h - 10;
      tip.style.left = left + "px";
      tip.style.top = Math.max(10, Math.min(innerHeight - h - 10, top)) + "px";
    }
    move();
    function other(e: Event) {
      if ((e as CustomEvent).detail !== id) close();
    }
    function outside(e: Event) {
      if (!tip.contains(e.target as Node) && !b.contains(e.target as Node))
        close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      }
    }
    function scroll(e: Event) {
      if (tip.contains(e.target as Node)) return;
      const rect = b.getBoundingClientRect();
      if (
        (b.matches(":focus-visible") || pinned.current) &&
        rect.bottom > 0 &&
        rect.top < innerHeight
      )
        move();
      else close();
    }
    window.addEventListener("help-open", other);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape, true);
    window.addEventListener("resize", move);
    window.addEventListener("scroll", scroll, true);
    return () => {
      cancel();
      window.removeEventListener("help-open", other);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape, true);
      window.removeEventListener("resize", move);
      window.removeEventListener("scroll", scroll, true);
    };
  }, [open, id, k]);
  return (
    <>
      <button
        type="button"
        ref={button}
        className="term"
        data-concept={k}
        aria-describedby={open ? id : undefined}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") reveal();
        }}
        onPointerLeave={leave}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) reveal();
        }}
        onBlur={close}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (pinned.current) close();
          else {
            reveal();
            pinned.current = true;
          }
        }}
      >
        {children ?? title}
      </button>
      {open &&
        createPortal(
          <div
            className="hint"
            id={id}
            role="tooltip"
            ref={box}
            onPointerEnter={cancel}
            onPointerLeave={leave}
            onPointerDown={(e) => {
              if (e.pointerType === "mouse") e.preventDefault();
            }}
          >
            <div className="hintTitle">{title}</div>
            <p>{definition}</p>
            <p>{example}</p>
          </div>,
          button.current?.closest("dialog") ?? document.body,
        )}
    </>
  );
}
const tidy = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
const entries = Object.values(terms).sort(([a], [b]) =>
  a.localeCompare(b, locale),
);
export function Glossary() {
  const ref = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(false);
  const [query, filter] = useState("");
  const results = entries.filter((entry) =>
    tidy(entry.join(" ")).includes(tidy(query.trim())),
  );
  useEffect(() => {
    if (ref.current?.open) ref.current.scrollTop = 0;
  }, [query]);
  return (
    <>
      <button
        className="glossary"
        onClick={() => {
          setActive(true);
          filter("");
          ref.current?.showModal();
        }}
      >
        <BookOpen /> {t("Glossário", "Glossary")}
      </button>
      <dialog
        onClose={() => setActive(false)}
        className="dictionary"
        aria-label={t("Glossário", "Glossary")}
        ref={ref}
      >
        <div className="dictTop">
          <div className="row">
            <h2>{t("Glossário", "Glossary")}</h2>
            <form method="dialog">
              <button aria-label={t("Fechar glossário", "Close glossary")}>
                <X />
              </button>
            </form>
          </div>
          <p>
            {t(
              "Passe o mouse, use a tecla Tab ou toque nos termos sublinhados do site para ler as explicações.",
              "Hover, press Tab or tap the underlined terms on the site to read the explanations.",
            )}
          </p>
          <input
            autoFocus
            type="search"
            placeholder={t(
              "Ex.: eclipse, raio, CNN",
              "E.g. eclipse, radius, CNN",
            )}
            aria-label={t("Buscar explicação", "Search explanations")}
            value={query}
            onChange={(e) => filter(e.target.value)}
          />
        </div>
        {active &&
          results.map(([title, text, ex]) => (
            <article key={title}>
              <h3>{title}</h3>
              <p>{text}</p>
              <p>{ex}</p>
            </article>
          ))}
        {!results.length && (
          <p>
            {t(
              "Nenhum termo encontrado. Tente uma palavra mais curta.",
              "No term found. Try a shorter word.",
            )}
          </p>
        )}
      </dialog>
    </>
  );
}
