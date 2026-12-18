import { useState, type FormEvent } from 'react'
import { useRecipes } from '../recipes/RecipesContext'
import { euros } from '../recipes/domain/format'
import { RecipeRow } from '../recipes/ui/RecipeCard'
import { Icon } from '../../shared/ui/Icon'
import { MobileHeader } from '../../app/layout/MobileHeader'
import { useShoppingList } from './useShoppingList'

/** Small visual cue per aisle (decorative) */
const AISLE_ICONS: Record<string, string> = {
  'Frutería y verdura': '🍊',
  Carne: '🥩',
  'Huevos y lácteos': '🧀',
  Despensa: '🫙',
}

export function ShoppingListPage() {
  const { items, aisles, total, pending, isBought, isAtHome, toggleBought, toggleAtHome, addItem } = useShoppingList()
  const [newItem, setNewItem] = useState('')
  const { recipeById } = useRecipes()
  /** Sample list: the recipes it was made from */
  const listRecipes = ['papas', 'ropavieja', 'tortilla'].map((id) => recipeById(id)).filter((r) => r !== undefined)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (addItem(newItem)) setNewItem('')
  }

  return (
    <div className="listpage inner fade">
      <MobileHeader />
      <h1 className="lt">Lista de la compra</h1>
      <p className="sub">3 recetas · {pending} por comprar</p>
      <div className="listgrid">
        <aside className="listside">
          <h2 className="sidetitle">Recetas en la lista</h2>
          <div>
            {listRecipes.map((r) => (
              <RecipeRow key={r.id} recipe={r} />
            ))}
          </div>
        </aside>
        <div>
          <form className="add" onSubmit={submit}>
            <Icon name="plus" />
            <input
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              placeholder="Añadir artículo"
              aria-label="Añadir artículo"
            />
          </form>
          {aisles.map((aisle) => (
            <section key={aisle} className="aislecard">
              <h2 className="aisle">
                <span aria-hidden="true">{AISLE_ICONS[aisle] ?? '🛒'}</span>
                {aisle}
              </h2>
              {items
                .filter((i) => i.aisle === aisle)
                .map((i) => {
                  const done = isBought(i.name)
                  const home = isAtHome(i.name)
                  return (
                    <div key={i.name} className={`it${done ? ' done' : ''}${home ? ' home' : ''}`}>
                      <button
                        className="ck"
                        aria-pressed={done}
                        aria-label={`Marcar ${i.name}`}
                        onClick={() => toggleBought(i.name)}
                      >
                        {done && <Icon name="check" />}
                      </button>
                      <div className="nm">
                        {i.name}
                        {i.recipes && <small>{i.recipes}</small>}
                      </div>
                      <span className="q">{i.quantity}</span>
                      <button className="hm" onClick={() => toggleAtHome(i.name)}>
                        {home ? 'En casa' : 'Lo tengo'}
                      </button>
                    </div>
                  )
                })}
            </section>
          ))}
          <div className="totals">
            <div>
              <span>Total estimado</span>
              <span>Precio orientativo, no de una tienda</span>
            </div>
            <b>≈ {euros(total)}</b>
          </div>
        </div>
      </div>
    </div>
  )
}
