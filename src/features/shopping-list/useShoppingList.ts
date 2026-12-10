import { usePersistentState } from '../../shared/hooks/usePersistentState'

export interface Item {
  name: string
  quantity: string
  recipes: string
  price: number
  aisle: string
}

type ItemTuple = [name: string, quantity: string, recipes: string, price: number]

/** Sample list (the one in the mockups). Later it will be generated from the chosen recipes. */
const AISLES: [aisle: string, items: ItemTuple[]][] = [
  [
    'Frutería y verdura',
    [
      ['papas pequeñas', '1,5 kg', 'Papas arrugadas · Ropa vieja', 1.95],
      ['cebolla', '2', 'Ropa vieja · Tortilla', 0.5],
      ['cabeza de ajo', '1', 'Papas arrugadas', 0.45],
      ['cilantro', '1 manojo', 'Papas arrugadas', 0.79],
      ['tomates maduros', '2', 'Ropa vieja', 0.8],
      ['pimiento rojo', '1', 'Ropa vieja', 0.7],
    ],
  ],
  [
    'Carne',
    [
      ['ternera para guisar', '300 g', 'Ropa vieja', 4.2],
      ['pechuga de pollo', '200 g', 'Ropa vieja', 1.6],
    ],
  ],
  ['Huevos y lácteos', [['huevos', '6', 'Tortilla de patatas', 1.35]]],
  [
    'Despensa',
    [
      ['garbanzos cocidos', '400 g', 'Ropa vieja', 0.95],
      ['aceite de oliva virgen extra', '350 ml', 'Papas · Ropa vieja · Tortilla', 3.1],
      ['pimientas palmeras', '3', 'Papas arrugadas', 1.2],
      ['vino blanco', '100 ml', 'Ropa vieja', 0.4],
    ],
  ],
]
const INITIAL_ITEMS: Item[] = AISLES.flatMap(([aisle, items]) =>
  items.map(([name, quantity, recipes, price]) => ({ aisle, name, quantity, recipes, price })),
)
const OTHER_AISLE = 'Otros'

const toggleIn = (list: string[], name: string) =>
  list.includes(name) ? list.filter((x) => x !== name) : [...list, name]

/** Shopping list state, shared by the list page and the pending-items badge in the navigation */
export function useShoppingList() {
  const [items, setItems] = usePersistentState<Item[]>('tenique.list', INITIAL_ITEMS)
  const [bought, setBought] = usePersistentState<string[]>('tenique.list.bought', ['cebolla'])
  const [atHome, setAtHome] = usePersistentState<string[]>('tenique.list.atHome', ['aceite de oliva virgen extra'])

  const isBought = (name: string) => bought.includes(name)
  const isAtHome = (name: string) => atHome.includes(name)

  return {
    items,
    aisles: [...new Set(items.map((i) => i.aisle))],
    total: items.filter((i) => !isAtHome(i.name)).reduce((sum, i) => sum + i.price, 0),
    pending: items.filter((i) => !isBought(i.name) && !isAtHome(i.name)).length,
    isBought,
    isAtHome,
    toggleBought: (name: string) => setBought((l) => toggleIn(l, name)),
    toggleAtHome: (name: string) => setAtHome((l) => toggleIn(l, name)),
    /** Adds a free-text item; returns false if it is empty or already on the list */
    addItem: (raw: string) => {
      const name = raw.trim()
      if (!name || items.some((i) => i.name === name)) return false
      setItems([...items, { name, quantity: '1', recipes: '', price: 0, aisle: OTHER_AISLE }])
      return true
    },
  }
}
