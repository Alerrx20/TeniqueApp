import { Link } from 'react-router'
import { RobotChef } from '../../shared/mascot/RobotChef'
import { Icon } from '../../shared/ui/Icon'

/**
 * Discreet invitation shown in "Guardadas" while there are few saved recipes:
 * ask the AI chef for ideas or browse the catalogue.
 * `empty` adapts the copy when nothing has been saved yet.
 */
export function DiscoverCard({ empty = false }: { empty?: boolean }) {
  return (
    <aside className="discover">
      <RobotChef state="wave" size="84px" className="discover-chef" />
      <div className="discover-tx">
        <b>{empty ? 'Aún no has guardado recetas' : '¿Buscas algo nuevo?'}</b>
        <p>
          {empty
            ? 'Pulsa el corazón de una receta para tenerla aquí, o pide ideas al Chef IA.'
            : 'Pide al Chef IA una receta con lo que tienes en la nevera o descubre más del catálogo.'}
        </p>
        <div className="discover-actions">
          <Link className="btn sm" to="/chef">
            <Icon name="spark" small />
            Pedir al Chef IA
          </Link>
          <Link className="btn sm sec" to="/search">
            Explorar recetas
          </Link>
        </div>
      </div>
    </aside>
  )
}
