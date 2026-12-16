import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Icon } from '../../shared/ui/Icon'
import { RobotChef, type ChefState } from '../../shared/mascot/RobotChef'

/** Full-screen layout shared by the sign-in, sign-up and password screens */
export function AuthLayout({
  title,
  subtitle,
  chef = 'wave',
  children,
  footer,
}: {
  title: string
  subtitle?: ReactNode
  chef?: ChefState
  children?: ReactNode
  footer?: ReactNode
}) {
  const navigate = useNavigate()
  return (
    <div className="ob auth fade">
      <div className="top">
        <button onClick={() => navigate(-1)} aria-label="Volver">
          <Icon name="left" />
        </button>
        <Link to="/">Seguir sin cuenta</Link>
      </div>
      <div className="ob-header">
        <div>
          <h1 className="lt">{title}</h1>
          {subtitle && <p className="sub">{subtitle}</p>}
        </div>
        <RobotChef state={chef} size="112px" />
      </div>
      {children && <div className="auth-body">{children}</div>}
      {footer && <footer className="auth-foot">{footer}</footer>}
    </div>
  )
}

/** Labelled text input */
export function Field({
  label,
  hint,
  ...input
}: { label: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      <span>{label}</span>
      <input {...input} />
      {hint && <small>{hint}</small>}
    </label>
  )
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null
  return (
    <p className="form-error" role="alert">
      <Icon name="alert" small />
      {message}
    </p>
  )
}
