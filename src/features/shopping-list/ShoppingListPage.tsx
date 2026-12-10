import { useState, type FormEvent } from 'react'
import { recipeById } from '../recipes/data/sample-recipes'
import { euros } from '../recipes/domain/format'
import { RecipeRow } from '../recipes/ui/RecipeCard'
import { Icon } from '../../shared/ui/Icon'
import { useShoppingList } from './useShoppingList'

export function ShoppingListPage() {
  const { items, aisles, total, pending, isBought, isAtHome, toggleBought, toggleAtHome, addItem } = useShoppingList()
  const [newItem, setNewItem] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (addItem(newItem)) setNewItem('')
  }

  return (
    <div className="listgrid fade">
      <aside className="listside">
        <h1 className="lt">Lista</h1>
        <p className="sub">3 recetas · {pending} por comprar</p>
        <div style={{ marginTop: 14 }}>
          {['papas', 'ropavieja', 'tortilla'].map((id) => (
            <RecipeRow key={id} recipe={recipeById(id)!} />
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
          <section key={aisle}>
            <div className="aisle">{aisle}</div>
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
  )
}
