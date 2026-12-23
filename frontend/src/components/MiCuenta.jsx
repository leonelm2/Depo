import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import { ROLE_LABELS, getUserAssignment } from './mi-cuenta/miCuentaHelpers'
import {
  DatosPersonalesPanel,
  SeguridadPasswordPanel,
} from './mi-cuenta/MiCuentaPanels'

export default function MiCuenta() {
  const { user, token, login, logout } = useAuth()
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('datos') // 'datos' | 'seguridad'

  const [savingProfile, setSavingProfile] = useState(false)
  const [savingPassword, setSavingPassword] = useState(false)
  const [profileMsg, setProfileMsg] = useState({ text: '', type: '' })
  const [passwordMsg, setPasswordMsg] = useState({ text: '', type: '' })

  const [showCurrentPassword, setShowCurrentPassword] = useState(false)
  const [showNewPassword, setShowNewPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)

  const [profile, setProfile] = useState({
    nombre: '',
    apellido: '',
    email: '',
    telefono: '',
    dni: '',
    nivel_educativo: '',
    institucion_nombre: '',
    institucion_cue: '',
  })

  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })

  useEffect(() => {
    let mounted = true

    const load = async () => {
      setLoading(true)

      try {
        const res = await apiFetch('/api/users/me', { token })
        if (res.status === 401) {
          logout()
          return
        }

        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(data.error || 'No se pudo cargar la información de tu perfil')
        }

        const nextUser = data.user || {}
        if (!mounted) return

        setProfile({
          nombre: nextUser.nombre || '',
          apellido: nextUser.apellido || '',
          email: nextUser.email || '',
          telefono: nextUser.telefono || '',
          dni: nextUser.dni || user?.dni || '',
          nivel_educativo: nextUser.nivel_educativo || nextUser.institucion?.nivel_educativo || '',
          institucion_nombre: nextUser.institucion?.nombre || '',
          institucion_cue: nextUser.institucion?.cue || '',
        })
      } catch (err) {
        if (!mounted) return
        setProfileMsg({ text: err.message || 'Error al cargar tu información', type: 'error' })
      } finally {
        if (mounted) setLoading(false)
      }
    }

    if (token) load()

    return () => {
      mounted = false
    }
  }, [logout, token, user?.dni])

  const handleSaveProfile = async (event) => {
    event.preventDefault()
    setProfileMsg({ text: '', type: '' })
    setSavingProfile(true)

    try {
      const res = await apiFetch('/api/users/me', {
        token,
        method: 'PATCH',
        body: JSON.stringify({
          nombre: profile.nombre,
          apellido: profile.apellido,
          email: profile.email,
          telefono: profile.telefono,
          ...(profile.dni ? { dni: profile.dni } : {}),
        }),
      })

      if (res.status === 401) {
        logout()
        return
      }

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setProfileMsg({ text: data.error || 'No se pudieron guardar los cambios', type: 'error' })
        return
      }

      if (data.user) {
        login(token, { ...user, ...data.user })
      }

      setProfileMsg({ text: '¡Excelente! Tus datos personales se actualizaron correctamente.', type: 'success' })
    } catch {
      setProfileMsg({ text: 'Hubo un error de conexión al guardar. Intenta nuevamente.', type: 'error' })
    } finally {
      setSavingProfile(false)
    }
  }

  const handleChangePassword = async (event) => {
    event.preventDefault()
    setPasswordMsg({ text: '', type: '' })

    if (!passwords.currentPassword.trim()) {
      setPasswordMsg({ text: 'Por favor, ingresa tu contraseña actual.', type: 'error' })
      return
    }

    if (!passwords.newPassword.trim()) {
      setPasswordMsg({ text: 'Por favor, ingresa la nueva contraseña.', type: 'error' })
      return
    }

    if (passwords.newPassword.length < 6) {
      setPasswordMsg({ text: 'La nueva contraseña debe tener al menos 6 letras o números.', type: 'error' })
      return
    }

    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordMsg({ text: 'La confirmación de la contraseña no coincide. Revisa que ambas estén escritas igual.', type: 'error' })
      return
    }

    setSavingPassword(true)

    try {
      const res = await apiFetch('/api/users/me/password', {
        token,
        method: 'PATCH',
        body: JSON.stringify({
          currentPassword: passwords.currentPassword,
          newPassword: passwords.newPassword,
        }),
      })

      if (res.status === 401) {
        logout()
        return
      }

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setPasswordMsg({ text: data.error || 'No se pudo cambiar la contraseña. Verifica que la contraseña actual sea correcta.', type: 'error' })
        return
      }

      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' })
      setPasswordMsg({ text: '¡Listo! Tu contraseña se actualizó con éxito.', type: 'success' })
    } catch {
      setPasswordMsg({ text: 'Hubo un error de conexión al cambiar la contraseña.', type: 'error' })
    } finally {
      setSavingPassword(false)
    }
  }

  if (loading) {
    return (
      <div className="cuenta-container" style={{ textAlign: 'center', padding: '60px 20px' }}>
        <div className="spinner" style={{ width: 42, height: 42, border: '4px solid #e2e8f0', borderTopColor: '#ea580c', borderRadius: '50%', animation: 'spin 0.8s linear infinite', margin: '0 auto 16px' }} />
        <p style={{ fontSize: '1.1rem', color: '#475569', fontWeight: 500 }}>Cargando los datos de tu cuenta...</p>
      </div>
    )
  }

  const assignment = getUserAssignment(user, profile)

  // Iniciales para el avatar
  const inicialNombre = (profile.nombre || user?.nombre || '').trim().charAt(0).toUpperCase()
  const inicialApellido = (profile.apellido || user?.apellido || '').trim().charAt(0).toUpperCase()
  const iniciales = (inicialNombre + inicialApellido) || 'U'

  // Nombre de visualización
  const nombreCompleto = [profile.nombre || user?.nombre, profile.apellido || user?.apellido].filter(Boolean).join(' ') || 'Mi Usuario'
  const rolEtiqueta = ROLE_LABELS[user?.role] || user?.role || 'Usuario'

  return (
    <div className="cuenta-container">
      {/* ── Cabecera e Identidad ── */}
      <section className="cuenta-header-card" aria-label="Identidad del usuario">
        <div className="cuenta-user-profile">
          <div className="cuenta-avatar" aria-hidden="true">
            {iniciales}
          </div>
          <div className="cuenta-user-info">
            <div className="cuenta-user-name-row">
              <h2 className="cuenta-user-name">{nombreCompleto}</h2>
              <span className="cuenta-role-badge">
                <span style={{ fontSize: '0.9rem' }}>👤</span>
                {rolEtiqueta}
              </span>
            </div>
            <p className="cuenta-user-desc">
              {assignment.subtitle}
            </p>
          </div>
        </div>
      </section>

      {/* ── Pestañas de Navegación ── */}
      <div className="cuenta-tabs" role="tablist" aria-label="Secciones de mi cuenta">
        <button
          type="button"
          role="tab"
          id="tab-datos"
          aria-selected={activeTab === 'datos'}
          aria-controls="panel-datos"
          className={`cuenta-tab-btn ${activeTab === 'datos' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('datos')}
        >
          <span className="cuenta-tab-icon" aria-hidden="true">📋</span>
          <span>Mis Datos Personales</span>
        </button>

        <button
          type="button"
          role="tab"
          id="tab-seguridad"
          aria-selected={activeTab === 'seguridad'}
          aria-controls="panel-seguridad"
          className={`cuenta-tab-btn ${activeTab === 'seguridad' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('seguridad')}
        >
          <span className="cuenta-tab-icon" aria-hidden="true">🔒</span>
          <span>Seguridad y Contraseña</span>
        </button>
      </div>

      {/* ── PANEL 1: Mis Datos Personales ── */}
      {activeTab === 'datos' && (
        <DatosPersonalesPanel
          profile={profile}
          setProfile={setProfile}
          assignment={assignment}
          savingProfile={savingProfile}
          handleSaveProfile={handleSaveProfile}
          profileMsg={profileMsg}
          isReadOnly={user?.role === 'master'}
        />
      )}

      {/* ── PANEL 2: Seguridad y Contraseña ── */}
      {activeTab === 'seguridad' && (
        <SeguridadPasswordPanel
          passwords={passwords}
          setPasswords={setPasswords}
          showCurrentPassword={showCurrentPassword}
          setShowCurrentPassword={setShowCurrentPassword}
          showNewPassword={showNewPassword}
          setShowNewPassword={setShowNewPassword}
          showConfirmPassword={showConfirmPassword}
          setShowConfirmPassword={setShowConfirmPassword}
          savingPassword={savingPassword}
          handleChangePassword={handleChangePassword}
          passwordMsg={passwordMsg}
          isReadOnly={user?.role === 'master'}
        />
      )}
    </div>
  )
}
