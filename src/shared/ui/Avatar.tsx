/** Round avatar: the user's photo, or the initial of their name */
export function Avatar({ name, src, className = '' }: { name: string; src?: string | null; className?: string }) {
  return (
    <span className={`av${src ? ' ic' : ''}${className ? ` ${className}` : ''}`} aria-hidden="true">
      {src ? <img src={src} alt="" referrerPolicy="no-referrer" /> : (name.trim()[0] ?? '?').toUpperCase()}
    </span>
  )
}
