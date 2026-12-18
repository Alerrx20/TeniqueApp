import { Link } from 'react-router'
import { useProfile } from '../../profile/ProfileContext'
import { ALLERGEN_LABELS, conflictingAllergens, type Recipe } from '../domain/recipe'
import { approxPrice, ratingLabel } from '../domain/format'
import { PhotoPlaceholder } from '../../../shared/ui/PhotoPlaceholder'
import { Icon } from '../../../shared/ui/Icon'

export function RecipeCard({ recipe: r }: { recipe: Recipe }) {
  const { allergies, isFavorite, toggleFavorite } = useProfile()
  const clash = conflictingAllergens(r, allergies)
  const fav = isFavorite(r.id)

  return (
    // "Stretched link" card: the title is the link and covers the whole card,
    // so the favorite button is not nested inside an <a>.
    <article className="card">
      <div className="pw">
        <PhotoPlaceholder tone={r.tone} src={r.photo} />
        <button
          className={`heart${fav ? ' on' : ''}`}
          aria-label={fav ? 'Quitar de favoritos' : 'Guardar en favoritos'}
          aria-pressed={fav}
          onClick={() => toggleFavorite(r.id)}
        >
          <Icon name="heart" />
        </button>
        {r.aiGenerated && (
          <span className="mark">
            <Icon name="spark" />
            IA
          </span>
        )}
      </div>
      <Link className="t stretched" to={`/recipe/${r.id}`}>
        {r.title}
      </Link>
      <span className="meta">
        <span className="star">
          <i>★</i> {ratingLabel(r.rating, r.ratingCount)}
        </span>
        <span>{r.minutes} min</span>
        {r.pricePerServing !== null && <span>{approxPrice(r.pricePerServing)}</span>}
        {r.status === 'draft' && <span className="draft">Borrador</span>}
      </span>
      {clash.length > 0 && (
        <span className="alg">
          <Icon name="alert" small />
          Contiene {ALLERGEN_LABELS[clash[0]].toLowerCase()}
        </span>
      )}
    </article>
  )
}

/** Compact row (chef chat, shopping list) */
export function RecipeRow({ recipe: r }: { recipe: Recipe }) {
  return (
    <Link className="rc" to={`/recipe/${r.id}`}>
      <PhotoPlaceholder tone={r.tone} src={r.photo} />
      <div>
        <b>{r.title}</b>
        <span className="meta">
          <span>{r.minutes} min</span>
          {r.pricePerServing !== null && <span>{approxPrice(r.pricePerServing, 1, '/ración')}</span>}
        </span>
      </div>
    </Link>
  )
}

export function Author({ recipe: r }: { recipe: Recipe }) {
  if (r.official || !r.author)
    return (
      <>
        <span className="av sm ic">
          <img src={`${import.meta.env.BASE_URL}icons/icon-64.png`} alt="" />
        </span>
        Tenique
      </>
    )
  return (
    <>
      <AuthorAvatar author={r.author} size="sm" />
      {r.author.name}
    </>
  )
}

/** Picture of a community author, or their initial on their colour */
export function AuthorAvatar({ author, size }: { author: NonNullable<Recipe['author']>; size: 'sm' | 'lg' }) {
  if (author.avatarUrl)
    return (
      <span className={`av ${size}`}>
        <img src={author.avatarUrl} alt="" />
      </span>
    )
  return (
    <span className={`av ${size}`} style={{ background: author.color }}>
      {author.name[0]?.toUpperCase()}
    </span>
  )
}
