import { Link } from 'react-router'
import { ALLERGEN_LABELS, allergenList, type Allergen } from '../recipes/domain/recipe'
import { Icon } from '../../shared/ui/Icon'

/**
 * Compact summary of the user's allergies: "Sin frutos de cáscara +2".
 * Shows the first allergen and a count for the rest so the row never clips;
 * the full list is in the accessible label and tooltip. Tapping opens the profile to edit them.
 */
export function AllergyChip({ allergies }: { allergies: readonly Allergen[] }) {
  const full = allergies.length ? `Sin ${allergenList(allergies)}` : 'Sin alergias marcadas'
  const [first, ...rest] = allergies
  return (
    <Link
      className={`pchip allergy${allergies.length ? ' on' : ''}`}
      to="/welcome"
      title={full}
      aria-label={`${full}. Editar alergias`}
    >
      <Icon name="shield" small />
      <span className="lbl">{first ? `Sin ${ALLERGEN_LABELS[first].toLowerCase()}` : 'Sin alergias'}</span>
      {rest.length > 0 && <span className="more">+{rest.length}</span>}
    </Link>
  )
}
