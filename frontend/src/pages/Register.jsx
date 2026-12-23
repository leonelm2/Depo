import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  User,
  Mail,
  Hash,
  School,
  GraduationCap,
  Phone,
  Lock,
  Eye,
  EyeOff,
  UserPlus,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'

export default function Register() {
  const { login } = useAuth()
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [cue, setCue] = useState('')
  const [escuela, setEscuela] = useState('')
  const [cueStatus, setCueStatus] = useState({ text: '', color: '' })
  const [modalidades, setModalidades] = useState([])
  const [nivelEducativo, setNivelEducativo] = useState('')
  const [numero, setNumero] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [msg, setMsg] = useState({ text: '', type: '' })

  const currentYear = new Date().getFullYear()

  const lookupCue = async (cueValue) => {
    if (!cueValue || cueValue.length !== 9) {
      setEscuela('')
      setModalidades([])
      setNivelEducativo('')
      setCueStatus({ text: '', color: '' })
      return
    }

    try {
      const res = await apiFetch(`/api/instituciones/public/cue/${cueValue}`)
      const data = await res.json().catch(() => ({}))

      if (res.ok && data.nombre) {
        setEscuela(data.nombre)
        setCueStatus({ text: '✓ Escuela encontrada', color: '#15803d' })
        if (data.modalidades && data.modalidades.length > 0) {
          setModalidades(data.modalidades)
          if (data.modalidades.length === 1) {
            setNivelEducativo(data.modalidades[0].nivel_educativo)
          } else {
            setNivelEducativo('')
          }
        } else {
          setModalidades([])
          setNivelEducativo('')
        }
      } else {
        setEscuela('')
        setModalidades([])
        setNivelEducativo('')
        setCueStatus({ text: data.error || 'Escuela no encontrada', color: '#dc2626' })
      }
    } catch {
      setEscuela('')
      setModalidades([])
      setNivelEducativo('')
      setCueStatus({ text: 'Error al buscar escuela', color: '#dc2626' })
    }
  }

  const handleCueChange = (e) => {
    const cleanCue = e.target.value.replace(/\D/g, '').slice(0, 9)
    setCue(cleanCue)
    if (cleanCue.length === 9) {
      lookupCue(cleanCue)
    } else if (escuela || cueStatus.text) {
      setEscuela('')
      setModalidades([])
      setNivelEducativo('')
      setCueStatus({ text: '', color: '' })
    }
  }

  const handleCueBlur = () => {
    if (cue.length === 9 && !escuela) {
      lookupCue(cue)
    } else if (cue.length > 0 && cue.length < 9) {
      setEscuela('')
      setModalidades([])
      setNivelEducativo('')
      setCueStatus({ text: 'El CUE debe tener 9 dígitos', color: '#dc2626' })
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return
    setMsg({ text: '', type: '' })
    setSubmitting(true)

    try {
      const res = await apiFetch('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ nombre, email, cue, nivel_educativo: nivelEducativo, numero, password })
      })

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        if (data.message) {
          setMsg({ text: data.message, type: 'error' })
        } else if (data.error && data.helpCode) {
          setMsg({ text: `${data.error}. Número de ayuda: ${data.helpCode}`, type: 'error' })
        } else {
          setMsg({ text: data.error || 'No se pudo registrar', type: 'error' })
        }
        return
      }

      // Login automático
      const loginRes = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, cue: '', password })
      })

      const loginData = await loginRes.json().catch(() => ({}))

      if (!loginRes.ok) {
        setMsg({ text: 'Usuario creado, pero hubo un error al iniciar sesión. Por favor, iniciá sesión manualmente.', type: 'error' })
        return
      }

      login(loginData.token, loginData.user)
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
        <div className="me-login-watermark" aria-hidden="true">
          <img src="/san-juan-gob-light-corto.png" alt="" />
        </div>

        <div className="me-login-ambient-light" aria-hidden="true" />

        <img
          src="/montanas-sanjuan.svg"
          alt=""
          aria-hidden="true"
          className="me-login-mountains"
        />

        <div className="me-login-brand-top">
          <div className="me-login-brand-bar" />
          <div className="me-login-brand-top-copy">
            <p className="me-login-brand-ministry">Ministerio de Educación</p>
            <p className="me-login-brand-gov">Gobierno de San Juan</p>
          </div>
        </div>

        <div className="me-login-brand-center">
          <div className="me-login-brand-title-group">
            <div className="me-login-brand-title">
              Gestión <span>Depósito</span>
            </div>
            <div className="me-login-brand-underline" />
          </div>
          <p className="me-login-brand-subtitle">
            Alta institucional de equipos directivos para pedidos, recepción y control de insumos escolares
          </p>
        </div>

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

      {/* Panel Derecho: Formulario de Registro Directivo */}
      <main className="me-login-access">
        <div className="me-login-access-inner me-login-access-inner--wide">
          <div className="me-login-header">
            <div className="me-login-logo-wrap">
              <img
                src="/LogosDireccionesME.png"
                alt="San Juan Gobierno - Ministerio de Educación"
                className="me-login-logo"
              />
            </div>

            <div className="me-login-heading-group">
              <h1 className="me-login-heading">
                Registro <span>Directivo</span>
              </h1>
              <p className="me-login-description">
                Ingrese el <strong>CUE</strong> de su institución educativa y complete sus datos para crear su cuenta.
              </p>
            </div>
          </div>

          <section className="me-login-card" aria-label="Formulario de registro directivo">
            <form onSubmit={handleSubmit} className="me-login-form" autoComplete="off">
              <div className="me-login-grid-2">
                <div className="me-login-field">
                  <label htmlFor="reg-nombre" className="me-login-label">
                    <User size={13} strokeWidth={2.2} />
                    <span>Nombre y Apellido</span>
                  </label>
                  <div className="me-login-input-wrap">
                    <input
                      id="reg-nombre"
                      type="text"
                      className="me-login-input"
                      value={nombre}
                      onChange={(e) => setNombre(e.target.value)}
                      required
                      autoComplete="name"
                      placeholder="Ej: María Gómez"
                    />
                  </div>
                </div>

                <div className="me-login-field">
                  <label htmlFor="reg-numero" className="me-login-label">
                    <Phone size={13} strokeWidth={2.2} />
                    <span>Teléfono</span>
                  </label>
                  <div className="me-login-input-wrap">
                    <input
                      id="reg-numero"
                      type="tel"
                      className="me-login-input"
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                      required
                      autoComplete="tel"
                      placeholder="Ej: 2644123456"
                    />
                  </div>
                </div>
              </div>

              <div className="me-login-grid-2">
                <div className="me-login-field">
                  <label htmlFor="reg-email" className="me-login-label">
                    <Mail size={13} strokeWidth={2.2} />
                    <span>Correo Electrónico</span>
                  </label>
                  <div className="me-login-input-wrap">
                    <input
                      id="reg-email"
                      type="email"
                      className="me-login-input"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="off"
                      placeholder="directivo@escuela.edu.ar"
                    />
                  </div>
                </div>

                <div className="me-login-field">
                  <label htmlFor="reg-cue" className="me-login-label">
                    <Hash size={13} strokeWidth={2.2} />
                    <span>CUE Institucional</span>
                  </label>
                  <div className="me-login-input-wrap">
                    <input
                      id="reg-cue"
                      type="text"
                      className="me-login-input"
                      value={cue}
                      onChange={handleCueChange}
                      onBlur={handleCueBlur}
                      required
                      placeholder="9 dígitos"
                      inputMode="numeric"
                      maxLength={9}
                      minLength={9}
                      pattern="[0-9]{9}"
                    />
                  </div>
                </div>
              </div>

              <div className="me-login-field">
                <label htmlFor="reg-escuela" className="me-login-label">
                  <School size={13} strokeWidth={2.2} />
                  <span>Establecimiento Educativo</span>
                </label>
                <div className="me-login-input-wrap">
                  <input
                    id="reg-escuela"
                    type="text"
                    className={`me-login-input ${escuela ? 'me-login-input--found' : 'me-login-input--readonly'}`}
                    value={escuela}
                    placeholder="Se cargará automáticamente al ingresar el CUE"
                    readOnly
                    tabIndex={-1}
                  />
                  {escuela && <span className="me-login-badge-detected">Verificada</span>}
                </div>
                {cueStatus.text && (
                  <p className="me-login-field-status" style={{ color: cueStatus.color }}>
                    {cueStatus.text}
                  </p>
                )}
              </div>

              {(modalidades.length > 0 || nivelEducativo) && (
                <div className="me-login-field">
                  <label htmlFor="reg-nivel" className="me-login-label">
                    <GraduationCap size={13} strokeWidth={2.2} />
                    <span>Nivel Educativo</span>
                  </label>
                  {modalidades.length > 1 ? (
                    <select
                      id="reg-nivel"
                      className="me-login-select"
                      value={nivelEducativo}
                      onChange={(e) => setNivelEducativo(e.target.value)}
                      required
                    >
                      <option value="">Seleccione la modalidad / nivel...</option>
                      {modalidades.map((m) => (
                        <option key={m.id} value={m.nivel_educativo}>{m.nivel_educativo}</option>
                      ))}
                    </select>
                  ) : (
                    <div className="me-login-input-wrap">
                      <input
                        id="reg-nivel"
                        type="text"
                        className="me-login-input me-login-input--found"
                        value={nivelEducativo}
                        readOnly
                        tabIndex={-1}
                      />
                      <span className="me-login-badge-detected">Nivel detectado</span>
                    </div>
                  )}
                </div>
              )}

              <div className="me-login-field">
                <label htmlFor="reg-password" className="me-login-label">
                  <Lock size={13} strokeWidth={2.2} />
                  <span>Contraseña</span>
                </label>
                <div className="me-login-input-wrap">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    className="me-login-input me-login-input--password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    placeholder="Mínimo 6 caracteres"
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
                <div role="alert" className="me-login-error msg msg-error show">
                  {msg.text}
                </div>
              )}

              <button type="submit" className="me-login-submit" disabled={submitting}>
                <UserPlus size={16} strokeWidth={2.4} />
                <span>{submitting ? 'Registrando...' : 'Registrarse'}</span>
              </button>
            </form>

            <div className="me-login-register-box">
              <p className="me-login-register-helper">¿Ya tenés una cuenta institucional?</p>
              <Link to="/" className="me-login-register-link">
                <span aria-hidden="true">←</span>
                <span>Volver al inicio de sesión</span>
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
