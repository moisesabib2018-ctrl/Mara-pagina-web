"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

// Comentarios que se adaptan a la cantidad (todo autocontenido: clases de Tailwind + Web Animations API, sin CSS global):
//  - Pocos (caben en la pantalla): quietos y centrados, SIN repetirse.
//  - Los suficientes para llenar el ancho: una fila que gira sin parar.
//  - Muchos (cada mitad llena el ancho): dos filas con comentarios DISTINTOS que giran en sentidos opuestos.
// Velocidad constante en px/s. Se pausa con el botón, al pasar el mouse y al abrir un «Leer más». Con «reducir movimiento»
// las tarjetas quedan quietas. El segundo grupo de cada fila es una copia para que el bucle sea continuo (inerte y oculta).

const GAP = 20; // gap-5
const FADE = "[mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)]";
const SPEEDS = [38, 30]; // px por segundo de cada fila
const STATIC_LIST = "mx-auto flex max-w-6xl flex-wrap items-start justify-center gap-5 px-4";

type Mode = 0 | 1 | 2; // 0 = quietos, 1 = una fila, 2 = dos filas

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function TestimonialsMarquee({
  cards,
  labels,
}: {
  cards: ReactNode[];
  labels: { pause: string; play: string };
}) {
  const reduced = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  const [mode, setMode] = useState<Mode>(0);
  const [paused, setPaused] = useState(false);
  const outer = useRef<HTMLDivElement>(null);
  const tracks = useRef<(HTMLDivElement | null)[]>([]);
  const animations = useRef<Animation[]>([]);
  const hovered = useRef(false);
  const pausedRef = useRef(false);
  const count = cards.length;

  // Decide el modo según cuántas tarjetas caben en el ancho disponible (las tarjetas tienen ancho fijo: 17,5 rem / 22 rem).
  useLayoutEffect(() => {
    const box = outer.current;
    if (!box || reduced) return;
    const decide = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const cardWidth = (window.matchMedia("(min-width: 640px)").matches ? 22 : 17.5) * rem;
      const unit = cardWidth + GAP;
      const width = box.clientWidth;
      setMode(count * unit <= width ? 0 : Math.floor(count / 2) * unit >= width ? 2 : 1);
    };
    decide();
    const observer = new ResizeObserver(decide);
    observer.observe(box);
    return () => observer.disconnect();
  }, [reduced, count]);

  // Una animación por fila (la primera hacia la izquierda, la segunda al revés), a velocidad constante.
  useEffect(() => {
    if (reduced || mode === 0) return;
    const list = tracks.current.slice(0, mode).flatMap((el, i) => {
      const half = el ? el.scrollWidth / 2 : 0; // un grupo completo
      if (!el || half <= 0) return [];
      const animation = el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }], {
        duration: (half / (SPEEDS[i] ?? 34)) * 1000,
        iterations: Infinity,
        direction: i % 2 === 0 ? "normal" : "reverse",
        easing: "linear",
      });
      if (pausedRef.current || hovered.current) animation.pause();
      return [animation];
    });
    animations.current = list;
    return () => list.forEach((a) => a.cancel());
  }, [reduced, mode, count]);

  const applyPause = () => {
    const stop = pausedRef.current || hovered.current;
    animations.current.forEach((a) => (stop ? a.pause() : a.play()));
  };

  useEffect(() => {
    pausedRef.current = paused;
    applyPause();
  }, [paused]);

  const setHover = (value: boolean) => {
    hovered.current = value;
    applyPause();
  };

  // Quietos (pocos comentarios, o «reducir movimiento»): centrados y sin copias.
  if (reduced || mode === 0) {
    return (
      <div ref={outer}>
        <ul className={STATIC_LIST}>{cards}</ul>
      </div>
    );
  }

  const rowCards = (r: number) => (mode === 2 ? cards.filter((_, i) => i % 2 === r) : cards);

  return (
    <div ref={outer}>
      <div
        className="space-y-5"
        // Al abrir «Leer más» se pausa el giro (en pantallas táctiles no hay mouse encima).
        onClickCapture={(e) => {
          if ((e.target as HTMLElement).closest("button[aria-expanded]")) setPaused(true);
        }}
      >
        {Array.from({ length: mode }, (_, r) => (
          <div
            key={r}
            className={`overflow-hidden py-2 ${FADE}`}
            onMouseEnter={() => setHover(true)}
            onMouseLeave={() => setHover(false)}
          >
            <div
              ref={(el) => {
                tracks.current[r] = el;
              }}
              className="flex w-max items-start"
            >
              <ul className="flex items-start gap-5 pr-5">{rowCards(r)}</ul>
              <ul className="flex items-start gap-5 pr-5" aria-hidden="true" inert>
                {rowCards(r)}
              </ul>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex justify-center">
        <button
          type="button"
          aria-pressed={paused}
          onClick={() => setPaused((p) => !p)}
          className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-white px-5 text-sm font-medium text-navy transition-colors hover:border-gold"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className="text-gold-dark">
            {paused ? <path d="M8 5v14l11-7z" /> : <path d="M7 5h4v14H7zM13 5h4v14h-4z" />}
          </svg>
          {paused ? labels.play : labels.pause}
        </button>
      </div>
    </div>
  );
}
