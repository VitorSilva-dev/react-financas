import { useLayoutEffect, useRef, useState } from 'react'

/**
 * Largura de um elemento, atualizada com ResizeObserver (gráficos em SVG desenhados em pixels reais).
 * A primeira medida é feita antes da pintura, para o gráfico nunca aparecer mais largo que a tela.
 */
export function useElementWidth<T extends HTMLElement>(fallback = 640) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(fallback)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const measured = Math.round(el.getBoundingClientRect().width)
    // jsdom (testes) mede 0: mantém o valor padrão.
    if (measured > 0) setWidth(measured)
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width))
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return [ref, width] as const
}
