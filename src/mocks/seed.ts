import { categoriesFor } from '../domain/categories'
import { daysInMonth, monthRange, shiftMonth, toISODate } from '../domain/dates'
import type { Goal, ISODate, Kind, MonthKey, Transaction } from '../domain/types'
import type { Database } from './database'
import { getLang } from '../i18n'

/** PRNG determinístico (mulberry32): os dados de exemplo são sempre os mesmos para a mesma data. */
function createRandom(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type Recipe = {
  categoryId: string
  kind: Kind
  /** Descrições possíveis */
  names: string[]
  /** Faixa de valor em reais */
  range: [number, number]
  /** Quantas vezes por mês [mín, máx] */
  times: [number, number]
  /** Dia fixo do mês (contas recorrentes) */
  day?: number
  /** Chance de aparecer no mês (0–1) */
  chance?: number
  /** Valores da faixa em dólar (o lançamento é convertido para reais e guarda o original) */
  usd?: boolean
}

const RECIPES: Recipe[] = [
  { categoryId: 'salario', kind: 'income', names: ['Salário'], range: [7800, 7800], times: [1, 1], day: 1 },
  { categoryId: 'freelas', kind: 'income', names: ['Projeto de site', 'Consultoria', 'Ajuste em landing page'], range: [700, 2400], times: [1, 1], chance: 0.6 },
  { categoryId: 'rendimentos', kind: 'income', names: ['Rendimento da poupança'], range: [38, 96], times: [1, 1], day: 1 },
  { categoryId: 'moradia', kind: 'expense', names: ['Aluguel'], range: [2150, 2150], times: [1, 1], day: 10 },
  { categoryId: 'moradia', kind: 'expense', names: ['Conta de luz'], range: [138, 262], times: [1, 1], day: 16 },
  { categoryId: 'moradia', kind: 'expense', names: ['Internet'], range: [119.9, 119.9], times: [1, 1], day: 2 },
  { categoryId: 'mercado', kind: 'expense', names: ['Supermercado', 'Feira de sábado', 'Hortifruti', 'Atacado do mês', 'Padaria'], range: [42, 480], times: [4, 7] },
  { categoryId: 'transporte', kind: 'expense', names: ['Combustível'], range: [170, 260], times: [1, 2] },
  { categoryId: 'transporte', kind: 'expense', names: ['Corrida de aplicativo', 'Estacionamento', 'Recarga do bilhete'], range: [14, 62], times: [2, 5] },
  { categoryId: 'saude', kind: 'expense', names: ['Plano de saúde'], range: [389, 389], times: [1, 1], day: 1 },
  { categoryId: 'saude', kind: 'expense', names: ['Farmácia', 'Consulta no dentista'], range: [28, 190], times: [0, 2] },
  { categoryId: 'lazer', kind: 'expense', names: ['Cinema', 'Show', 'Passeio de fim de semana', 'Ingresso de teatro'], range: [38, 320], times: [1, 3] },
  { categoryId: 'restaurantes', kind: 'expense', names: ['Delivery', 'Almoço perto do trabalho', 'Pizza de sexta', 'Café da tarde'], range: [22, 160], times: [3, 7] },
  { categoryId: 'assinaturas', kind: 'expense', names: ['Streaming de vídeo'], range: [39.9, 39.9], times: [1, 1], day: 1 },
  { categoryId: 'assinaturas', kind: 'expense', names: ['Streaming de música'], range: [21.9, 21.9], times: [1, 1], day: 7 },
  { categoryId: 'assinaturas', kind: 'expense', names: ['Armazenamento na nuvem'], range: [9.9, 9.9], times: [1, 1], day: 20 },
  // Em dólar: um cliente no exterior e uma assinatura cobrada em dólar
  { categoryId: 'freelas', kind: 'income', names: ['Projeto para cliente no exterior'], range: [180, 520], times: [1, 1], chance: 0.5, usd: true },
  { categoryId: 'assinaturas', kind: 'expense', names: ['Assinatura de software'], range: [20, 20], times: [1, 1], day: 12, usd: true },
  { categoryId: 'educacao', kind: 'expense', names: ['Curso de inglês'], range: [290, 290], times: [1, 1], day: 2 },
  { categoryId: 'educacao', kind: 'expense', names: ['Livro técnico', 'Curso on-line'], range: [49, 210], times: [0, 1] },
]

export const SEED_MONTHS = 6

/** Descrições e nomes de metas em inglês (os dados de exemplo são escritos em português). */
const EN: Record<string, string> = {
  'Salário': 'Salary',
  'Projeto de site': 'Website project',
  'Consultoria': 'Consulting',
  'Ajuste em landing page': 'Landing page fixes',
  'Rendimento da poupança': 'Savings interest',
  'Aluguel': 'Rent',
  'Conta de luz': 'Electricity bill',
  'Internet': 'Internet',
  'Supermercado': 'Supermarket',
  'Feira de sábado': 'Saturday market',
  'Hortifruti': 'Fruit and vegetables',
  'Atacado do mês': 'Monthly bulk shopping',
  'Padaria': 'Bakery',
  'Combustível': 'Fuel',
  'Corrida de aplicativo': 'Ride-hailing trip',
  'Estacionamento': 'Parking',
  'Recarga do bilhete': 'Transit card top-up',
  'Plano de saúde': 'Health insurance',
  'Farmácia': 'Pharmacy',
  'Consulta no dentista': 'Dentist appointment',
  'Cinema': 'Movies',
  'Show': 'Concert',
  'Passeio de fim de semana': 'Weekend outing',
  'Ingresso de teatro': 'Theater ticket',
  'Delivery': 'Food delivery',
  'Almoço perto do trabalho': 'Lunch near work',
  'Pizza de sexta': 'Friday pizza',
  'Café da tarde': 'Afternoon coffee',
  'Streaming de vídeo': 'Video streaming',
  'Streaming de música': 'Music streaming',
  'Armazenamento na nuvem': 'Cloud storage',
  'Curso de inglês': 'English course',
  'Livro técnico': 'Technical book',
  'Curso on-line': 'Online course',
  'Reserva de emergência': 'Emergency fund',
  'Viagem para o Nordeste': 'Trip to northeast Brazil',
  'Notebook novo': 'New laptop',
  'Projeto para cliente no exterior': 'Project for a client abroad',
  'Assinatura de software': 'Software subscription',
}

export function createSeed(today: ISODate): Database {
  const lang = getLang()
  const tr = (text: string) => (lang === 'en' ? (EN[text] ?? text) : text)
  const random = createRandom(20261202)
  const int = (min: number, max: number) => Math.floor(random() * (max - min + 1)) + min
  const pick = <T,>(list: T[]) => list[int(0, list.length - 1)] as T

  const currentMonth: MonthKey = today.slice(0, 7)
  const todayDay = Number(today.slice(8, 10))
  let seq = 0
  const nextId = (prefix: string) => `${prefix}-${(++seq).toString(36).padStart(4, '0')}`

  const transactions: Transaction[] = []
  for (const month of monthRange(currentMonth, SEED_MONTHS)) {
    const isCurrent = month === currentMonth
    const lastDay = isCurrent ? todayDay : daysInMonth(month)
    // No mês atual, os gastos variáveis são proporcionais aos dias que já passaram.
    const elapsed = lastDay / daysInMonth(month)
    for (const r of RECIPES) {
      if (r.chance !== undefined && random() > r.chance) continue
      let times = int(r.times[0], r.times[1])
      if (isCurrent && r.day === undefined) times = Math.max(1, Math.round(times * elapsed))
      for (let i = 0; i < times; i++) {
        const day = r.day ?? int(1, lastDay)
        if (day > lastDay) continue
        const [min, max] = r.range
        const value = min === max ? min : min + random() * (max - min)
        const base = {
          id: nextId('t'),
          description: tr(pick(r.names)),
          kind: r.kind,
          categoryId: r.categoryId,
          date: `${month}-${String(day).padStart(2, '0')}`,
        }
        if (r.usd) {
          // Valor em dólar convertido para reais pela cotação do dia (entre R$ 5,20 e R$ 5,80).
          const usd = Math.round(value * 100)
          const rate = Math.round((5.2 + random() * 0.6) * 10_000) / 10_000
          transactions.push({ ...base, amount: Math.round(usd * rate), original: { currency: 'USD', amount: usd, rate } })
        } else {
          transactions.push({ ...base, amount: Math.round(value * 100) })
        }
      }
    }
  }

  const iso = (month: MonthKey, day: number) => `${month}-${String(day).padStart(2, '0')}`
  const contribution = (monthsAgo: number, reais: number) => ({
    id: nextId('c'),
    date: iso(shiftMonth(currentMonth, -monthsAgo), 6),
    amount: reais * 100,
  })
  const goal = (g: Omit<Goal, 'id' | 'saved'>): Goal => ({
    ...g,
    name: tr(g.name),
    id: nextId('g'),
    saved: g.contributions.reduce((sum, c) => sum + c.amount, 0),
  })

  const goals: Goal[] = [
    goal({
      name: 'Reserva de emergência',
      target: 30_000_00,
      deadline: iso(shiftMonth(currentMonth, 10), 28),
      createdAt: iso(shiftMonth(currentMonth, -5), 2),
      contributions: [contribution(5, 9000), contribution(4, 2500), contribution(3, 2500), contribution(2, 1800), contribution(1, 2600)],
    }),
    goal({
      name: 'Viagem para o Nordeste',
      target: 8_000_00,
      deadline: iso(shiftMonth(currentMonth, 7), 15),
      createdAt: iso(shiftMonth(currentMonth, -3), 9),
      contributions: [contribution(3, 1200), contribution(2, 950), contribution(1, 1000)],
    }),
    goal({
      name: 'Notebook novo',
      target: 6_500_00,
      deadline: null,
      createdAt: iso(shiftMonth(currentMonth, -5), 15),
      contributions: [contribution(5, 2000), contribution(3, 2500), contribution(1, 2000)],
    }),
  ]

  transactions.sort((a, b) => b.date.localeCompare(a.date))
  return { version: 1, seededOn: toISODate(new Date()), seq, categories: categoriesFor(lang), transactions, goals }
}
