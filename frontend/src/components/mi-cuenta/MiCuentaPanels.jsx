import { EyeIcon } from './miCuentaHelpers'

export function DatosPersonalesPanel({
  profile,
  setProfile,
  assignment,
  savingProfile,
  handleSaveProfile,
  profileMsg,
  isReadOnly = false,
}) {
  return (
    <section
      id="panel-datos"
      role="tabpanel"
      aria-labelledby="tab-datos"
      className="cuenta-card"
    >
      <div className="cuenta-card-header">
        <h3 className="cuenta-card-title">Datos Personales y de Contacto</h3>
        <p className="cuenta-card-desc">
          Aquí puedes revisar y actualizar tu nombre, apellido, correo electrónico y teléfono de contacto.
        </p>
      </div>

      <form onSubmit={handleSaveProfile} className="cuenta-form">
        <div className="cuenta-grid-2">
          <div className="cuenta-field">
            <label htmlFor="input-nombre" className="cuenta-label">
              Nombre
            </label>
            <input
              id="input-nombre"
              type="text"
              className="cuenta-input"
              value={profile.nombre}
              onChange={(e) => setProfile((prev) => ({ ...prev, nombre: e.target.value }))}
              placeholder="Ej: María"
              required
            />
          </div>

          <div className="cuenta-field">
            <label htmlFor="input-apellido" className="cuenta-label">
              Apellido
            </label>
            <input
              id="input-apellido"
              type="text"
              className="cuenta-input"
              value={profile.apellido}
              onChange={(e) => setProfile((prev) => ({ ...prev, apellido: e.target.value }))}
              placeholder="Ej: González"
              required
            />
          </div>
        </div>

        <div className="cuenta-grid-2">
          <div className="cuenta-field">
            <label htmlFor="input-email" className="cuenta-label">
              Correo electrónico
            </label>
            <input
              id="input-email"
              type="email"
              className="cuenta-input"
              value={profile.email}
              onChange={(e) => setProfile((prev) => ({ ...prev, email: e.target.value }))}
              placeholder="ejemplo@educacion.sanjuan.gob.ar"
              required
            />
            <span className="cuenta-field-hint">Utilizado para ingresar al sistema y recibir notificaciones oficiales.</span>
          </div>

          <div className="cuenta-field">
            <label htmlFor="input-telefono" className="cuenta-label">
              Teléfono de contacto
            </label>
            <input
              id="input-telefono"
              type="tel"
              className="cuenta-input"
              value={profile.telefono}
              onChange={(e) => setProfile((prev) => ({ ...prev, telefono: e.target.value }))}
              placeholder="Ej: 264 4123456"
            />
            <span className="cuenta-field-hint">Número para comunicaciones directas y avisos de entregas.</span>
          </div>
        </div>

        {profile.dni && (
          <div className="cuenta-field" style={{ maxWidth: '380px' }}>
            <label htmlFor="input-dni" className="cuenta-label">
              DNI / Documento de Identidad
            </label>
            <input
              id="input-dni"
              type="text"
              className="cuenta-input"
              value={profile.dni}
              readOnly
              style={{ background: '#f8fafc', color: '#475569', fontWeight: 600, cursor: 'not-allowed' }}
            />
            <span className="cuenta-field-hint">Documento oficial registrado en el Ministerio de Educación.</span>
          </div>
        )}

        {/* Ficha informativa según el rol y ámbito del usuario */}
        <div className="cuenta-institucion-card" role="region" aria-label={assignment.cardTitle}>
          <div className="cuenta-institucion-header">
            <span style={{ fontSize: '1.25rem' }}>{assignment.cardIcon}</span>
            <span>{assignment.cardTitle}</span>
          </div>

          <div className="cuenta-institucion-grid">
            {assignment.items.map((item, idx) => (
              <div key={idx} className="cuenta-inst-item">
                <span className="cuenta-inst-label">{item.label}</span>
                <span className="cuenta-inst-value">{item.value}</span>
              </div>
            ))}
          </div>

          <div className="cuenta-institucion-footer">
            <span aria-hidden="true">ℹ️</span>
            <span>{assignment.footer}</span>
          </div>
        </div>

        {isReadOnly && (
          <div className="msg show" style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', margin: 0 }}>
            🔒 Cuenta de solo lectura: no se permiten modificaciones en los datos personales.
          </div>
        )}

        <div>
          <button
            type="submit"
            disabled={savingProfile || isReadOnly}
            className="cuenta-btn-submit"
          >
            <span>💾</span>
            <span>{savingProfile ? 'Guardando cambios...' : 'Guardar mis cambios'}</span>
          </button>
        </div>
      </form>

      {profileMsg.text && (
        <div
          role="alert"
          className={`cuenta-alert ${profileMsg.type === 'success' ? 'cuenta-alert-success' : 'cuenta-alert-error'}`}
        >
          <span className="cuenta-alert-icon" aria-hidden="true">
            {profileMsg.type === 'success' ? '✅' : '⚠️'}
          </span>
          <span>{profileMsg.text}</span>
        </div>
      )}
    </section>
  )
}

export function SeguridadPasswordPanel({
  passwords,
  setPasswords,
  showCurrentPassword,
  setShowCurrentPassword,
  showNewPassword,
  setShowNewPassword,
  showConfirmPassword,
  setShowConfirmPassword,
  savingPassword,
  handleChangePassword,
  passwordMsg,
  isReadOnly = false,
}) {
  return (
    <section
      id="panel-seguridad"
      role="tabpanel"
      aria-labelledby="tab-seguridad"
      className="cuenta-card"
    >
      <div className="cuenta-card-header">
        <h3 className="cuenta-card-title">Cambiar mi Contraseña</h3>
        <p className="cuenta-card-desc">
          Por tu tranquilidad y seguridad, puedes cambiar tu contraseña de acceso en cualquier momento.
        </p>
      </div>

      <form onSubmit={handleChangePassword} className="cuenta-form" autoComplete="off">
        <div className="cuenta-security-tip">
          <span className="cuenta-security-tip-icon" aria-hidden="true">💡</span>
          <div>
            <strong>Consejo útil:</strong> Puedes presionar el botón del ojo{' '}
            <span style={{ display: 'inline-flex', verticalAlign: 'middle', margin: '0 2px' }}><EyeIcon visible={false} /></span>{' '}
            al final de cada campo para verificar que escribiste las letras y números sin errores.
          </div>
        </div>

        <div className="cuenta-field" style={{ maxWidth: '460px' }}>
          <label htmlFor="input-current-pass" className="cuenta-label">
            Contraseña actual
          </label>
          <div className="cuenta-password-wrapper">
            <input
              id="input-current-pass"
              type={showCurrentPassword ? 'text' : 'password'}
              className="cuenta-input"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords((prev) => ({ ...prev, currentPassword: e.target.value }))}
              placeholder="Escribe tu contraseña actual"
              autoComplete="current-password"
            />
            <button
              type="button"
              className="cuenta-password-toggle"
              onClick={() => setShowCurrentPassword((prev) => !prev)}
              title={showCurrentPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
              aria-label={showCurrentPassword ? 'Ocultar contraseña actual' : 'Ver contraseña actual'}
            >
              <EyeIcon visible={showCurrentPassword} />
            </button>
          </div>
        </div>

        <div className="cuenta-grid-2">
          <div className="cuenta-field">
            <label htmlFor="input-new-pass" className="cuenta-label">
              Nueva contraseña
            </label>
            <div className="cuenta-password-wrapper">
              <input
                id="input-new-pass"
                type={showNewPassword ? 'text' : 'password'}
                className="cuenta-input"
                value={passwords.newPassword}
                onChange={(e) => setPasswords((prev) => ({ ...prev, newPassword: e.target.value }))}
                placeholder="Mínimo 6 letras o números"
                autoComplete="new-password"
              />
              <button
                type="button"
                className="cuenta-password-toggle"
                onClick={() => setShowNewPassword((prev) => !prev)}
                title={showNewPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                aria-label={showNewPassword ? 'Ocultar nueva contraseña' : 'Ver nueva contraseña'}
              >
                <EyeIcon visible={showNewPassword} />
              </button>
            </div>
            <span className="cuenta-field-hint">Debe contener al menos 6 caracteres.</span>
          </div>

          <div className="cuenta-field">
            <label htmlFor="input-confirm-pass" className="cuenta-label">
              Confirmar nueva contraseña
            </label>
            <div className="cuenta-password-wrapper">
              <input
                id="input-confirm-pass"
                type={showConfirmPassword ? 'text' : 'password'}
                className="cuenta-input"
                value={passwords.confirmPassword}
                onChange={(e) => setPasswords((prev) => ({ ...prev, confirmPassword: e.target.value }))}
                placeholder="Vuelve a escribir la nueva contraseña"
                autoComplete="new-password"
              />
              <button
                type="button"
                className="cuenta-password-toggle"
                onClick={() => setShowConfirmPassword((prev) => !prev)}
                title={showConfirmPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                aria-label={showConfirmPassword ? 'Ocultar confirmación de contraseña' : 'Ver confirmación de contraseña'}
              >
                <EyeIcon visible={showConfirmPassword} />
              </button>
            </div>
            <span className="cuenta-field-hint">Ambas contraseñas deben ser exactamente iguales.</span>
          </div>
        </div>

        {isReadOnly && (
          <div className="msg show" style={{ background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe', margin: 0 }}>
            🔒 Cuenta de solo lectura: el cambio de contraseña está deshabilitado para este rol.
          </div>
        )}

        <div style={{ marginTop: '8px' }}>
          <button
            type="submit"
            disabled={savingPassword || isReadOnly}
            className="cuenta-btn-submit"
          >
            <span>🔑</span>
            <span>{savingPassword ? 'Actualizando contraseña...' : 'Actualizar mi contraseña'}</span>
          </button>
        </div>
      </form>

      {passwordMsg.text && (
        <div
          role="alert"
          className={`cuenta-alert ${passwordMsg.type === 'success' ? 'cuenta-alert-success' : 'cuenta-alert-error'}`}
        >
          <span className="cuenta-alert-icon" aria-hidden="true">
            {passwordMsg.type === 'success' ? '✅' : '⚠️'}
          </span>
          <span>{passwordMsg.text}</span>
        </div>
      )}
    </section>
  )
}
