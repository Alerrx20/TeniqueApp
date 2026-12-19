import { Link } from 'react-router'
import { MobileHeader } from '../../app/layout/MobileHeader'

/** Who is responsible for the data. Required by law (GDPR art. 13): fill both in before opening the app to the public */
const OWNER = { name: '', email: '' }
const UPDATED = '19 de diciembre de 2026'

const owner = OWNER.name || '[Pendiente: nombre del responsable]'
const contact = OWNER.email ? (
  <a href={`mailto:${OWNER.email}`}>{OWNER.email}</a>
) : (
  <b>[Pendiente: email de contacto]</b>
)

/** Privacy policy. Keep it in step with what the app really stores and sends (tables, Edge Functions) */
export function PrivacyPage() {
  return (
    <div className="inner fade profile legal-page">
      <MobileHeader />
      <h1 className="lt">Política de privacidad</h1>
      <p className="sub">Última actualización: {UPDATED}</p>

      <section className="pf-card">
        <h2>En resumen</h2>
        <ul>
          <li>Puedes usar Tenique sin cuenta: tus datos se quedan en tu dispositivo.</li>
          <li>No vendemos tus datos, no ponemos publicidad y no usamos herramientas de seguimiento.</li>
          <li>Tus alergias solo se guardan en tu cuenta si tú lo activas.</li>
          <li>El Chef y las fotos con IA envían lo que escribes a Google y a Cloudflare para poder responderte.</li>
          <li>Puedes borrar tu cuenta cuando quieras. Tus recetas publicadas se quedan, sin tu nombre.</li>
        </ul>
      </section>

      <section className="pf-card">
        <h2>Quién es el responsable</h2>
        <p>
          El responsable de tus datos es {owner}. Para cualquier duda o petición, escribe a {contact}.
        </p>
      </section>

      <section className="pf-card">
        <h2>Qué datos usamos y para qué</h2>
        <h3>Tu cuenta</h3>
        <p>
          Tu email, tu contraseña (cifrada: no podemos verla) y tu nombre. Si entras con Google, recibimos tu nombre, tu
          email y tu foto de perfil. Los usamos para crear tu cuenta y que puedas entrar en ella.
        </p>
        <h3>Tu perfil</h3>
        <p>
          Nombre, foto, presentación, dieta, unidades de medida y raciones. Sirven para adaptar la app a ti.{' '}
          <b>El perfil es público:</b> tu nombre y tu foto aparecen en las recetas que publicas, y los demás datos del
          perfil, aunque la app no los muestra, también podrían consultarse. No escribas en él nada que no quieras
          compartir.
        </p>
        <h3>Tus alergias</h3>
        <p>
          Son datos de salud. Se quedan en tu dispositivo salvo que marques «Guardar mis alergias en mi cuenta»; en ese
          caso solo tú puedes verlas. Si lo desmarcas, se borran de tu cuenta. Si usas el Chef, se le envían en cada
          pregunta para que no te proponga nada que las lleve.
        </p>
        <h3>Tus recetas, fotos y favoritos</h3>
        <p>
          Los borradores y los favoritos solo los ves tú. Las recetas que publicas, con sus fotos, las puede ver
          cualquiera. Las fotos se guardan en una dirección de internet pública, aunque la receta sea un borrador: quien
          tuviera esa dirección podría abrirlas.
        </p>
        <h3>Uso de la IA y datos técnicos</h3>
        <p>
          Contamos cuántos mensajes y fotos con IA usas al día para aplicar los límites. Nuestros proveedores registran
          datos técnicos, como la dirección IP, para que el servicio funcione y sea seguro.
        </p>
      </section>

      <section className="pf-card">
        <h2>Inteligencia artificial</h2>
        <ul>
          <li>
            <b>Chef IA (Google Gemini):</b> enviamos tus mensajes, tu dieta, tus alergias y, si la estás adaptando, la
            receta. No enviamos tu nombre ni tu email. Tenique no guarda la conversación. Si le hablas con el micrófono,
            es tu navegador quien convierte la voz en texto, y puede usar para ello un servicio de su fabricante.
          </li>
          <li>
            <b>Fotos con IA (Google Gemini y Cloudflare):</b> enviamos el título, la descripción, los ingredientes y los
            pasos de la receta. Gemini describe el plato y Cloudflare crea la imagen. Las fotos que subes tú no se envían
            a la IA.
          </li>
        </ul>
        <p>
          Según sus condiciones, Google no usa estos datos para mejorar sus productos, aunque los conserva un tiempo
          limitado para detectar abusos, y Cloudflare no los usa para entrenar modelos. Aun así, no escribas datos
          personales, tuyos o de otras personas, en el Chef ni en las recetas. La IA puede equivocarse: con alergias,
          revisa siempre las etiquetas.
        </p>
      </section>

      <section className="pf-card">
        <h2>Por qué podemos usarlos</h2>
        <ul>
          <li>
            <b>Para darte el servicio que pides:</b> cuenta, perfil, recetas, favoritos, Chef y fotos con IA.
          </li>
          <li>
            <b>Con tu consentimiento explícito:</b> tus alergias. Puedes retirarlo cuando quieras desde tu perfil.
          </li>
          <li>
            <b>Por interés legítimo:</b> la seguridad, los límites de uso y conservar sin tu nombre las recetas que
            publicaste, para quienes las guardaron. Puedes oponerte escribiéndonos.
          </li>
        </ul>
      </section>

      <section className="pf-card">
        <h2>Con quién los compartimos</h2>
        <p>Solo con los proveedores que hacen funcionar la app:</p>
        <ul>
          <li>
            <b>Supabase:</b> cuentas y base de datos.
          </li>
          <li>
            <b>Cloudflare:</b> almacenamiento de fotos y creación de imágenes con IA.
          </li>
          <li>
            <b>Google:</b> Chef IA, descripción de los platos y, si lo eliges, el acceso con tu cuenta de Google.
          </li>
        </ul>
        <p>
          Estas empresas pueden tratar datos fuera del Espacio Económico Europeo, con las garantías que exige la ley, como
          las cláusulas contractuales tipo de la Comisión Europea.
        </p>
      </section>

      <section className="pf-card">
        <h2>Cuánto tiempo los guardamos</h2>
        <p>
          Mientras tengas cuenta. Puedes borrarla al final de <Link to="/profile">tu perfil</Link>, y entonces:
        </p>
        <ul>
          <li>Tu perfil, tus alergias, tus favoritos y tus borradores se borran al momento.</li>
          <li>Las fotos que ya no se usan se eliminan después, en una limpieza automática diaria.</li>
          <li>
            Tus recetas publicadas se quedan, con sus fotos, como «Cocinero anónimo». Si no quieres que se queden,
            bórralas antes desde <Link to="/my-kitchen">Mi cocina</Link>. Si ya has borrado la cuenta, escríbenos y las
            retiramos.
          </li>
          <li>Los registros técnicos y las copias de seguridad de los proveedores pueden tardar más en desaparecer.</li>
        </ul>
      </section>

      <section className="pf-card">
        <h2>Lo que se guarda en tu dispositivo</h2>
        <p>
          No usamos cookies de publicidad ni de análisis. Guardamos en tu navegador lo necesario para que la app
          funcione: tu sesión, tu perfil, la lista de la compra, el tema claro u oscuro y una copia de las recetas. Se
          borra al eliminar los datos del sitio en tu navegador.
        </p>
      </section>

      <section className="pf-card">
        <h2>Tus derechos</h2>
        <p>
          Puedes pedir una copia de tus datos, corregirlos, borrarlos, llevártelos a otro servicio, limitar su uso u
          oponerte a él escribiendo a {contact}. Si crees que no lo hemos hecho bien, puedes reclamar ante la{' '}
          <a href="https://www.aepd.es" target="_blank" rel="noreferrer">
            Agencia Española de Protección de Datos
          </a>
          .
        </p>
      </section>

      <section className="pf-card">
        <h2>Edad y cambios</h2>
        <p>
          Para crear una cuenta debes tener 18 años o más. Si cambiamos esta política, actualizaremos la fecha de arriba
          y, si el cambio es importante, te avisaremos en la app.
        </p>
      </section>
    </div>
  )
}
