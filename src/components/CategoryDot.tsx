import type { Category } from '../domain/types'

/** Marca de cor da categoria. Entradas usam a cor de entrada; despesas, a cor fixa da paleta. */
export function CategoryDot({ category, size = 10 }: { category?: Category; size?: number }) {
  const color =
    !category ? 'var(--line-strong)' : category.kind === 'income' ? 'var(--income)' : `var(--cat-${category.slot})`
  return (
    <span
      aria-hidden="true"
      style={{
        display: 'inline-block',
        flex: 'none',
        width: size,
        height: size,
        borderRadius: category?.kind === 'income' ? '50%' : 3,
        background: color,
      }}
    />
  )
}
