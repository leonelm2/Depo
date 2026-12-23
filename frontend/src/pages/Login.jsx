import { useState } from 'react'
import { Link } from 'react-router-dom'
import { User, Lock, LogIn, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'

export default function Login() {
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [msg, setMsg] = useState({ text: '', type: '' })

  const currentYear = new Date().getFullYear()

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    setMsg({ text: '', type: '' })
    setSubmitting(true)

    const cue = /^\d+$/.test(email.trim()) ? email.trim() : ''

    try {
      const res = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), cue, password })
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        const invalidCredentialsCodes = ['INVALID_PASSWORD', 'INVALID_CREDENTIALS']
        const errorText = String(data.error || '').toLowerCase()
        const isInvalidCredentialsText = errorText.includes('credenciales') && errorText.includes('invalid')
        const shouldUseUnifiedMessage = invalidCredentialsCodes.includes(data.code) || res.status === 401 || isInvalidCredentialsText

        const message = shouldUseUnifiedMessage
          ? 'Usuario o contraseña incorrectos'
          : (data.error || 'No se pudo iniciar sesión. Intente nuevamente en unos minutos.')

        setMsg({ text: message, type: 'error' })
        return
      }

      login(data.token, data.user)
    } catch {
      setMsg({ text: 'Error de conexión', type: 'error' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="me-login-page">
      {/* Panel Izquierdo: Branding Institucional + Marca de Agua + Montañas */}
      <aside className="me-login-brand" aria-label="Identidad institucional">
        {/* Marca de agua contenida a la derecha */}
        <div className="me-login-watermark" aria-hidden="true">
          <img src="/san-juan-gob-light-corto.png" alt="" />
        </div>

        {/* Luz suave ambiental */}
        <div className="me-login-ambient-light" aria-hidden="true" />

        {/* Silueta ilustrada de montañas (Cordillera de San Juan) */}
        <img
          src="/montanas-sanjuan.svg"
          alt=""
          aria-hidden="true"
          className="me-login-mountains"
        />

        {/* Superior: Encabezado Institucional */}
        <div className="me-login-brand-top">
          <div className="me-login-brand-bar" />
          <div className="me-login-brand-top-copy">
            <p className="me-login-brand-ministry">Ministerio de Educación</p>
            <p className="me-login-brand-gov">Gobierno de San Juan</p>
          </div>
        </div>

        {/* Centro: Título Principal en una línea */}
        <div className="me-login-brand-center">
          <div className="me-login-brand-title-group">
            <h1 className="me-login-brand-title">
              Gestión <span>Depósito</span>
            </h1>
            <div className="me-login-brand-underline" />
          </div>
          <p className="me-login-brand-subtitle">
            Sistema de Control de Stock, Pedidos y Distribución de Insumos
          </p>
        </div>

        {/* Inferior: Entorno Seguro */}
        <div className="me-login-brand-bottom">
          <div className="me-login-shield-box" aria-hidden="true">
            <svg width="16" height="16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2.2"
                d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
              />
            </svg>
          </div>
          <div className="me-login-shield-divider" />
          <p className="me-login-shield-text">Entorno Seguro · Acceso Institucional</p>
        </div>
      </aside>

      {/* Panel Derecho: Formulario limpio */}
      <main className="me-login-access">
        <div className="me-login-access-inner">
          <div className="me-login-header">
            <div className="me-login-logo-wrap">
              <img
                src="/LogosDireccionesME.png"
                alt="San Juan Gobierno - Ministerio de Educación"
                className="me-login-logo"
              />
            </div>

            <div className="me-login-heading-group">
              <h2 className="me-login-heading">
                Inicio de <span>Sesión</span>
              </h2>
              <p className="me-login-description">
                Ingrese sus credenciales de acceso para operar el sistema de{' '}
                <strong>Depósito y Stock</strong> del Ministerio de Educación.
              </p>
            </div>
          </div>

          <section className="me-login-card" aria-label="Formulario de acceso">
            <form onSubmit={handleSubmit} className="me-login-form">
              <div className="me-login-field">
                <label htmlFor="login-identifier" className="me-login-label">
                  <User size={13} strokeWidth={2.2} />
                  <span>CUE o Correo Electrónico</span>
                </label>
                <div className="me-login-input-wrap">
                  <input
                    id="login-identifier"
                    type="text"
                    className="me-login-input"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    autoComplete="username"
                    placeholder="ejemplo@email.com o CUE"
                  />
                </div>
              </div>

              <div className="me-login-field">
                <label htmlFor="login-password" className="me-login-label">
                  <Lock size={13} strokeWidth={2.2} />
                  <span>Contraseña</span>
                </label>
                <div className="me-login-input-wrap">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    className="me-login-input me-login-input--password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder="••••••••"
                  />
                  <button
                    type="button"
                    className="me-login-eye-btn"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    title={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  >
                    {showPassword ? <EyeOff size={17} strokeWidth={2} /> : <Eye size={17} strokeWidth={2} />}
                  </button>
                </div>
              </div>

              {msg.text && (
                <div role="alert" className="me-login-error">
                  {msg.text}
                </div>
              )}

              <button type="submit" className="me-login-submit" disabled={submitting}>
                <LogIn size={16} strokeWidth={2.4} />
                <span>{submitting ? 'Ingresando...' : 'Entrar al sistema'}</span>
              </button>
            </form>

            <div className="me-login-register-box">
              <p className="me-login-register-helper">¿Sos directivo escolar y no tenés cuenta?</p>
              <Link to="/registro" className="me-login-register-link">
                <span>Registrarse como institución</span>
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          </section>

          <footer className="me-login-footer">
            <div className="me-login-footer-line" />
            <p className="me-login-footer-text">
              © {currentYear} Ministerio de Educación · San Juan
            </p>
            <div className="me-login-footer-line" />
          </footer>
        </div>
      </main>
    </div>
  )
}
