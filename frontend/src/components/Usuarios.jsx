import { useAuth } from '../context/AuthContext'
import InstitutionSelectorModal from './ui/InstitutionSelectorModal'
import ActionIcon from './ui/ActionIcon'
import { useUsuarios } from './usuarios/useUsuarios'
import {
  CreateUsuarioModal,
  EditUsuarioModal,
  RoleUsuarioModal
} from './usuarios/UsuarioModals'

export default function Usuarios() {
  const { token, user, hasPermission } = useAuth()
  const {
    instituciones,
    msg,
    formOpen,
    setFormOpen,
    createError,
    setCreateError,
    roleModal,
    setRoleModal,
    editModal,
    setEditModal,
    form,
    setForm,
    cueInfo,
    setCueInfo,
    cueLoading,
    instModalOpen,
    setInstModalOpen,
    isDirectorArea,
    directorAreas,
    visibleUsers,
    availableRoles,
    getInitialCreateForm,
    resetCreateForm,
    openCreateForm,
    handleCreate,
    handleToggleActive,
    handleDelete,
    openEditModal,
    handleSaveUser,
    handleChangeRole,
    handleSaveRole
  } = useUsuarios({ token, user })

  const isMaster = user?.role === 'master'
  const canChangeRole = !isMaster && hasPermission('users.role.update')
  const canToggleStatus = !isMaster && hasPermission('users.status.update')
  const canDeleteUser = !isMaster && hasPermission('users.delete') && user?.role === 'admin'
  const canCreateUsers = !isMaster && (hasPermission('users.create') || isDirectorArea)
  const canEditUsers = !isMaster && (user?.role === 'admin' || isDirectorArea)
  const canChangeRoleForCurrentUser = canChangeRole && !isDirectorArea

  if (user?.role !== 'admin' && user?.role !== 'master' && user?.role !== 'director_area') {
    return (
      <div>
        <h2>{isDirectorArea ? 'Gestion de Supervisores' : 'Gestion de Usuarios'}</h2>
        <div className="msg show msg-error">No tenes permiso para acceder a esta seccion.</div>
      </div>
    )
  }

  return (
    <div>
      <h2>{isDirectorArea ? 'Gestion de Supervisores' : 'Gestion de Usuarios'}</h2>

      {canCreateUsers && (
        <div style={{ marginBottom: 24 }}>
          <button
            type="button"
            style={{ width: 'auto', margin: 0, padding: '10px 18px', display: 'inline-flex', alignItems: 'center', gap: 8 }}
            onClick={openCreateForm}
          >
            <ActionIcon name="agregar" size={16} />
            {isDirectorArea ? 'Agregar Supervisor' : 'Crear usuario'}
          </button>
        </div>
      )}

      {msg.text && (
        <div className={`msg show ${msg.type === 'success' ? 'msg-success' : 'msg-error'}`}>
          {msg.text}
        </div>
      )}

      <h3>{isDirectorArea ? 'Supervisores Registrados' : 'Usuarios Registrados'}</h3>
      <div className="table-scroll-wrap">
        <table>
          <thead>
            <tr>
              <th>Nombre</th>
              <th>Email</th>
              <th>Area</th>
              <th>Nivel</th>
              <th>Rol</th>
              <th>Activo</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {visibleUsers.map((u) => (
              <tr key={u.id}>
                <td>{[u.nombre, u.apellido].filter(Boolean).join(' ') || u.nombre}</td>
                <td>{u.email}</td>
                <td>{u.director_area_nombre ? `${u.director_area_nombre || ''} ${u.director_area_apellido || ''}`.trim() : '-'}</td>
                <td>{u.nivel_educativo || '-'}</td>
                <td><span className="badge">{u.role}</span></td>
                <td>{u.activo ? 'Si' : 'No'}</td>
                <td>
                  <div className="inline-actions">
                    {canEditUsers && (
                      <button onClick={() => openEditModal(u)} className="secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <ActionIcon name="editar" size={14} />
                        Editar
                      </button>
                    )}
                    {canChangeRoleForCurrentUser && (
                      <button onClick={() => handleChangeRole(u)} className="secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <ActionIcon name="usuario" size={14} />
                        Rol +
                      </button>
                    )}
                    {canToggleStatus && (
                      <button onClick={() => handleToggleActive(u.id, u.activo)}>
                        {u.activo ? 'Desactivar' : 'Activar'}
                      </button>
                    )}
                    {canDeleteUser && Number(u.id) !== Number(user?.id) && (
                      <button onClick={() => handleDelete(u.id)} className="secondary" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, borderColor: '#fca5a5' }}>
                        <ActionIcon name="eliminar" size={14} />
                        Eliminar
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <CreateUsuarioModal
        isOpen={formOpen && canCreateUsers}
        onClose={() => {
          setFormOpen(false)
          resetCreateForm()
        }}
        onSubmit={handleCreate}
        form={form}
        setForm={setForm}
        getInitialCreateForm={getInitialCreateForm}
        isDirectorArea={isDirectorArea}
        availableRoles={availableRoles}
        cueInfo={cueInfo}
        setCueInfo={setCueInfo}
        cueLoading={cueLoading}
        setInstModalOpen={setInstModalOpen}
        user={user}
        directorAreas={directorAreas}
        createError={createError}
        setCreateError={setCreateError}
      />

      {canEditUsers && (
        <EditUsuarioModal
          editModal={editModal}
          setEditModal={setEditModal}
          isDirectorArea={isDirectorArea}
          directorAreas={directorAreas}
          user={user}
          onSave={handleSaveUser}
        />
      )}

      {canChangeRoleForCurrentUser && (
        <RoleUsuarioModal
          roleModal={roleModal}
          setRoleModal={setRoleModal}
          availableRoles={availableRoles}
          directorAreas={directorAreas}
          onSave={handleSaveRole}
        />
      )}

      <InstitutionSelectorModal
        isOpen={instModalOpen}
        onClose={() => setInstModalOpen(false)}
        instituciones={instituciones}
        onSelect={(inst) => {
          if (inst.cue) {
            setForm(prev => ({
              ...prev,
              cue: String(inst.cue),
              nivel: inst.nivel_educativo || prev.nivel
            }))
          }
        }}
        selectedId={instituciones.find(i => String(i.cue) === String(form.cue))?.id}
        title="Seleccionar Escuela / Institución"
      />
    </div>
  )
}
