import SelectorTrigger from '../ui/SelectorTrigger'
import { formatRoleLabel, renderDireccionAreaSelectOptions } from './usuariosConstants'

export function CreateUsuarioModal({
  isOpen,
  onClose,
  onSubmit,
  form,
  setForm,
  getInitialCreateForm,
  isDirectorArea,
  availableRoles,
  cueInfo,
  setCueInfo,
  cueLoading,
  setInstModalOpen,
  user,
  directorAreas,
  createError,
  setCreateError
}) {
  if (!isOpen) return null

  const updateField = (patch) => {
    setCreateError?.('')
    setForm({ ...form, ...patch })
  }

  return (
    <div
      className="custom-modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 16
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="custom-modal-sheet custom-modal-body" style={{ background: '#f9fafb', padding: 24, borderRadius: 10, width: 'min(720px, 100%)', maxHeight: '90dvh', overflowY: 'auto' }}>
        <h3>{isDirectorArea ? 'Agregar Supervisor' : 'Crear usuario'}</h3>
        <form onSubmit={onSubmit} className="grid">
          <div>
            <label>Nombre</label>
            <input
              type="text"
              value={form.nombre}
              onChange={(e) => updateField({ nombre: e.target.value })}
              placeholder="Ej: Juan"
              required
            />
          </div>
          <div>
            <label>Apellido</label>
            <input
              type="text"
              value={form.apellido || ''}
              onChange={(e) => updateField({ apellido: e.target.value })}
              placeholder="Ej: García"
            />
          </div>
          <div>
            <label>Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => updateField({ email: e.target.value })}
              placeholder="usuario@depo.local"
              required
            />
          </div>
          <div>
            <label>DNI</label>
            <input
              type="text"
              inputMode="numeric"
              value={form.dni || ''}
              onChange={(e) => updateField({ dni: e.target.value.replace(/\D/g, '') })}
              placeholder="Ej: 30123456"
            />
          </div>
          <div>
            <label>Telefono</label>
            <input
              type="text"
              value={form.telefono || ''}
              onChange={(e) => updateField({ telefono: e.target.value })}
              placeholder="Ej: 264 4123456"
            />
          </div>
          <div>
            <label>Rol</label>
            <select
              value={form.role}
              onChange={(e) => {
                setCreateError?.('')
                setCueInfo(null)
                setForm({
                  ...getInitialCreateForm(),
                  nombre: form.nombre,
                  apellido: form.apellido || '',
                  email: form.email,
                  dni: form.dni || '',
                  telefono: form.telefono || '',
                  password: form.password,
                  confirmPassword: form.confirmPassword || '',
                  role: e.target.value
                })
              }}
              disabled={isDirectorArea}
              required
            >
              {availableRoles.map((roleName) => (
                <option key={roleName} value={roleName}>{formatRoleLabel(roleName)}</option>
              ))}
            </select>
          </div>

          {form.role === 'directivo' && (
            <>
              <div style={{ marginBottom: 8 }}>
                <SelectorTrigger
                  label="Seleccionar Escuela (Institución)"
                  placeholder="Buscar por CUE o nombre de escuela..."
                  selectedItem={cueInfo?.nombre ? { nombre: cueInfo.nombre, cue: form.cue, nivel_educativo: form.nivel } : (form.cue ? { cue: form.cue } : null)}
                  onClick={() => setInstModalOpen(true)}
                  onClear={() => { updateField({ cue: '', nivel: '' }); setCueInfo(null) }}
                />
              </div>
              <div>
                <label>o ingresar CUE manualmente</label>
                <input
                  type="text"
                  value={form.cue}
                  onChange={(e) => updateField({ cue: e.target.value.replace(/\D/g, '').slice(0, 9), nivel: '' })}
                  placeholder="Ingresar CUE (9 dígitos)"
                  required
                />
              </div>
              {cueLoading && <div style={{ color: '#888', fontSize: 13 }}>Buscando CUE...</div>}
              {cueInfo && cueInfo.nombre && (
                <div style={{ marginTop: 6 }}>
                  <label style={{ marginTop: 8 }}>Nivel educativo</label>
                  <select value={form.nivel} onChange={(e) => updateField({ nivel: e.target.value })} required>
                    <option value="">-- Seleccionar nivel --</option>
                    {cueInfo.modalidades.map((m) => (
                      <option key={m.id} value={m.nivel_educativo}>{m.nivel_educativo}</option>
                    ))}
                  </select>
                </div>
              )}
              {cueInfo && !cueInfo.nombre && <div style={{ color: 'red', fontSize: 13 }}>CUE no encontrado</div>}
            </>
          )}

          {form.role === 'director_area' && (
            <div>
              <label>Dirección de Área / Nivel</label>
              <select value={form.nivel} onChange={(e) => updateField({ nivel: e.target.value })} required>
                {renderDireccionAreaSelectOptions('director_area')}
              </select>
            </div>
          )}

          {form.role === 'supervisor' && (
            <>
              {!isDirectorArea ? (
                <div>
                  <label>Área de Dirección (Director de Área)</label>
                  <select
                    value={form.director_area_id}
                    onChange={(e) => {
                      const selected = directorAreas.find((area) => String(area.id) === e.target.value)
                      updateField({
                        director_area_id: e.target.value,
                        nivel: selected?.nivel_educativo || form.nivel
                      })
                    }}
                    required
                  >
                    <option value="">-- Seleccionar Director de Área --</option>
                    {directorAreas.map((area) => (
                      <option key={area.id} value={area.id}>
                        {[area.nombre, area.apellido].filter(Boolean).join(' ')} — Dirección de Educación {area.nivel_educativo || 'Sin nivel'}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label>Área de Dirección (Director de Área)</label>
                  <select value={user?.id || ''} disabled>
                    <option value={user?.id || ''}>
                      {[user?.nombre, user?.apellido].filter(Boolean).join(' ')} — Dirección de Educación {user?.nivel_educativo || 'Sin nivel'}
                    </option>
                  </select>
                  <input type="hidden" name="director_area_id" value={user?.id || ''} />
                </div>
              )}
              {isDirectorArea ? (
                <div>
                  <label>Dirección de Área / Nivel</label>
                  <select value={user?.nivel_educativo || ''} disabled>
                    <option value={user?.nivel_educativo || ''}>{user?.nivel_educativo}</option>
                  </select>
                  <input type="hidden" name="nivel" value={user?.nivel_educativo || ''} />
                </div>
              ) : (
                <div>
                  <label>Dirección de Área / Nivel</label>
                  <select value={form.nivel} onChange={(e) => updateField({ nivel: e.target.value })} required>
                    {renderDireccionAreaSelectOptions('supervisor')}
                  </select>
                </div>
              )}
            </>
          )}

          <div>
            <label>Contrasena</label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => updateField({ password: e.target.value })}
              placeholder="Mínimo 6 caracteres"
              minLength={6}
              required
            />
          </div>
          <div>
            <label>Confirmar contrasena</label>
            <input
              type="password"
              value={form.confirmPassword || ''}
              onChange={(e) => updateField({ confirmPassword: e.target.value })}
              placeholder="Repetir contraseña"
              minLength={6}
              required
            />
          </div>

          {createError && (
            <div className="msg show msg-error" style={{ gridColumn: '1 / -1', margin: 0 }}>
              {createError}
            </div>
          )}

          <div className="mobile-stack" style={{ gridColumn: '1 / -1', display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
            <button type="button" className="secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" style={{ width: 'auto', margin: 0, padding: '10px 18px' }}>
              {isDirectorArea ? 'Guardar supervisor' : 'Guardar usuario'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function EditUsuarioModal({
  editModal,
  setEditModal,
  isDirectorArea,
  directorAreas,
  user,
  onSave
}) {
  if (!editModal) return null

  return (
    <div
      className="custom-modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 16
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) setEditModal(null)
      }}
    >
      <div className="custom-modal-sheet custom-modal-body" style={{ background: '#f9fafb', padding: 24, borderRadius: 10, width: 'min(720px, 100%)', maxHeight: '90dvh', overflowY: 'auto' }}>
        <h3>Editar usuario</h3>
        <div className="grid">
          <div>
            <label>Nombre</label>
            <input value={editModal.nombre} onChange={(e) => setEditModal({ ...editModal, nombre: e.target.value, error: '' })} />
          </div>
          <div>
            <label>Apellido</label>
            <input value={editModal.apellido} onChange={(e) => setEditModal({ ...editModal, apellido: e.target.value, error: '' })} />
          </div>
          <div>
            <label>Email</label>
            <input type="email" value={editModal.email} onChange={(e) => setEditModal({ ...editModal, email: e.target.value, error: '' })} />
          </div>
          <div>
            <label>DNI</label>
            <input value={editModal.dni} onChange={(e) => setEditModal({ ...editModal, dni: e.target.value.replace(/\D/g, ''), error: '' })} />
          </div>
          <div>
            <label>Telefono</label>
            <input value={editModal.telefono} onChange={(e) => setEditModal({ ...editModal, telefono: e.target.value, error: '' })} />
          </div>
          {editModal.role === 'supervisor' && !isDirectorArea && (
            <div>
              <label>Área de Dirección (Director de Área)</label>
              <select value={editModal.director_area_id || ''} onChange={(e) => {
                const selected = directorAreas.find((area) => String(area.id) === e.target.value)
                setEditModal({
                  ...editModal,
                  director_area_id: e.target.value,
                  nivel: selected?.nivel_educativo || editModal.nivel,
                  error: ''
                })
              }}>
                <option value="">-- Seleccionar Director de Área --</option>
                {directorAreas.map((area) => (
                  <option key={area.id} value={area.id}>
                    {area.nombre} {area.apellido || ''} — Dirección de Educación {area.nivel_educativo || 'Sin nivel'}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label>Dirección de Área / Nivel</label>
            {isDirectorArea ? (
              <select value={user?.nivel_educativo || ''} disabled>
                <option value={user?.nivel_educativo || ''}>{user?.nivel_educativo}</option>
              </select>
            ) : (
              <select value={editModal.nivel || ''} onChange={(e) => setEditModal({ ...editModal, nivel: e.target.value, error: '' })}>
                {renderDireccionAreaSelectOptions(editModal.role)}
              </select>
            )}
          </div>
          <div>
            <label>Nueva contrasena</label>
            <input type="password" value={editModal.password} onChange={(e) => setEditModal({ ...editModal, password: e.target.value, error: '' })} placeholder="Dejar vacia para no cambiar" />
          </div>
          <div>
            <label>Confirmar contrasena</label>
            <input type="password" value={editModal.confirmPassword} onChange={(e) => setEditModal({ ...editModal, confirmPassword: e.target.value, error: '' })} />
          </div>
        </div>

        {editModal.error && <div className="msg show msg-error" style={{ marginTop: 12 }}>{editModal.error}</div>}

        <div className="mobile-stack" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
          <button type="button" className="secondary" onClick={() => setEditModal(null)}>Cancelar</button>
          <button type="button" onClick={onSave} style={{ width: 'auto', margin: 0, padding: '10px 18px' }}>Guardar cambios</button>
        </div>
      </div>
    </div>
  )
}

export function RoleUsuarioModal({
  roleModal,
  setRoleModal,
  availableRoles,
  directorAreas,
  onSave
}) {
  if (!roleModal) return null

  return (
    <div
      className="custom-modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 16
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) setRoleModal(null)
      }}
    >
      <div className="custom-modal-sheet custom-modal-body" style={{ background: '#f9fafb', padding: 24, borderRadius: 10, width: 'min(560px, 100%)', maxHeight: '90dvh', overflowY: 'auto' }}>
        <h3>Cambiar rol</h3>
        <p style={{ marginTop: 8, marginBottom: 16 }}>Usuario: {roleModal.nombre}</p>

        <label style={{ marginTop: 0 }}>Seleccionar rol</label>
        <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
          {availableRoles.map((roleName) => (
            <label key={roleName} style={{ display: 'flex', alignItems: 'center', gap: 8, textTransform: 'none', letterSpacing: 0, fontSize: '0.95rem', margin: 0 }}>
              <input
                type="radio"
                name="rol_usuario"
                value={roleName}
                checked={roleModal.role === roleName}
                onChange={(e) => setRoleModal({ ...roleModal, role: e.target.value, error: '' })}
                style={{ width: 16, minHeight: 16, margin: 0 }}
              />
              {formatRoleLabel(roleName)}
            </label>
          ))}
        </div>

        {(roleModal.role === 'director_area' || roleModal.role === 'supervisor') && (
          <div style={{ marginTop: 16 }}>
            <label>Dirección de Área / Nivel</label>
            <select value={roleModal.nivel || ''} onChange={(e) => setRoleModal({ ...roleModal, nivel: e.target.value, error: '' })}>
              {renderDireccionAreaSelectOptions(roleModal.role)}
            </select>
          </div>
        )}

        {roleModal.role === 'supervisor' && (
          <div style={{ marginTop: 16 }}>
            <label>Area de Direccion</label>
            <select value={roleModal.director_area_id || ''} onChange={(e) => {
              const selected = directorAreas.find((area) => String(area.id) === e.target.value)
              setRoleModal({
                ...roleModal,
                director_area_id: e.target.value,
                nivel: selected?.nivel_educativo || roleModal.nivel,
                error: ''
              })
            }}>
              <option value="">-- Seleccionar area --</option>
              {directorAreas.map((area) => (
                <option key={area.id} value={area.id}>{area.nombre} - {area.nivel_educativo || 'Sin nivel'}</option>
              ))}
            </select>
          </div>
        )}

        {roleModal.error && <div className="msg show msg-error" style={{ marginTop: 12 }}>{roleModal.error}</div>}

        <div className="mobile-stack" style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
          <button type="button" className="secondary" onClick={() => setRoleModal(null)}>Cancelar</button>
          <button type="button" onClick={onSave} style={{ width: 'auto', margin: 0, padding: '10px 18px' }}>Guardar</button>
        </div>
      </div>
    </div>
  )
}
