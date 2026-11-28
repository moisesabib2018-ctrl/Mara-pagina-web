"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

// Dos filas de tarjetas que giran en sentidos opuestos (carrusel infinito).
// Autocontenido a propósito: la disposición va con clases de Tailwind en este archivo y el movimiento lo hace la
// Web Animations API, así que no depende de CSS global.
//  - Velocidad CONSTANTE (px por segundo), sin importar cuántos comentarios haya: con pocos, el grupo de tarjetas
//    se repite las veces necesarias para llenar siempre el ancho (si no, el movimiento sería casi imperceptible).
//  - El contenido se duplica en un segundo grupo para que el bucle sea continuo; las copias van ocultas a lectores
//    de pantalla. Se pausa con el botón y al pasar el mouse. Con «reducir movimiento» las tarjetas quedan quietas.

const FADE = "[mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,#000_7%,#000_93%,transparent)]";
const SPEEDS = [38, 30]; // px por segundo de cada fila

function subscribeReducedMotion(onChange: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function TestimonialsMarquee({
  rows,
  labels,
}: {
  rows: ReactNode[][];
  labels: { pause: string; play: string };
}) {
  const reduced = useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
  const [paused, setPaused] = useState(false);
  // Por fila: cuántas veces se repite el grupo de tarjetas y cuánto mide un grupo completo (px).
  const [layout, setLayout] = useState<{ copies: number; width: number }[]>(() => rows.map(() => ({ copies: 1, width: 0 })));
  const wrappers = useRef<(HTMLDivElement | null)[]>([]);
  const firstSets = useRef<(HTMLUListElement | null)[]>([]);
  const tracks = useRef<(HTMLDivElement | null)[]>([]);
  const animations = useRef<Animation[]>([]);
  const hovered = useRef(false);
  const pausedRef = useRef(false);

  // Mide cada fila (al montar y al cambiar el tamaño) para saber cuántas copias hacen falta para llenar el ancho.
  useLayoutEffect(() => {
    if (reduced) return;
    const measure = () => {
      setLayout((prev) => {
        let changed = false;
        const next = rows.map((_, r) => {
          const set = firstSets.current[r];
          const box = wrappers.current[r];
          const width = set ? Math.round(set.getBoundingClientRect().width) : 0;
          const copies = width > 0 && box ? Math.max(1, Math.ceil(box.clientWidth / width)) : 1;
          if (prev[r]?.copies !== copies || prev[r]?.width !== width) changed = true;
          return { copies, width };
        });
        return changed ? next : prev;
      });
    };
    measure();
    const observer = new ResizeObserver(measure);
    wrappers.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, [reduced, rows]);

  const signature = layout.map((l) => `${l.copies}:${l.width}`).join("|");

  // Una animación por fila: la primera avanza hacia la izquierda y la segunda en sentido contrario.
  useEffect(() => {
    if (reduced) return;
    const list = tracks.current.flatMap((el, i) => {
      const group = layout[i];
      if (!el || !group || group.width === 0) return [];
      const distance = group.width * group.copies; // un grupo completo = la mitad de la pista
      const animation = el.animate([{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }], {
        duration: (distance / (SPEEDS[i] ?? 34)) * 1000,
        iterations: Infinity,
        direction: i % 2 === 0 ? "normal" : "reverse",
        easing: "linear",
      });
      if (pausedRef.current || hovered.current) animation.pause();
      return [animation];
    });
    animations.current = list;
    return () => list.forEach((a) => a.cancel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced, signature]);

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

  // «Reducir movimiento»: tarjetas quietas, una sola vez cada una, acomodadas en filas.
  if (reduced) {
    return <ul className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-5 px-4">{rows[0]}</ul>;
  }

  return (
    <div>
      <div className="space-y-5">
        {rows.map((cards, r) => {
          const copies = layout[r]?.copies ?? 1;
          const group = (hidden: boolean) =>
            Array.from({ length: copies }, (_, c) => (
              <ul
                key={`${hidden ? "b" : "a"}${c}`}
                ref={!hidden && c === 0 ? (el) => void (firstSets.current[r] = el) : undefined}
                aria-hidden={hidden || c > 0 ? true : undefined}
                className="flex items-center gap-5 pr-5"
              >
                {cards}
              </ul>
            ));
          return (
            <div
              key={r}
              ref={(el) => {
                wrappers.current[r] = el;
              }}
              className={`overflow-hidden py-2 ${FADE}`}
              onMouseEnter={() => setHover(true)}
              onMouseLeave={() => setHover(false)}
            >
              <div
                ref={(el) => {
                  tracks.current[r] = el;
                }}
                className="flex w-max"
              >
                {group(false)}
                {group(true)}
              </div>
            </div>
          );
        })}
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
