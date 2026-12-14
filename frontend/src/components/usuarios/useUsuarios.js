import { useState, useEffect, useMemo } from 'react'
import { apiFetch } from '../../api'
import {
  ALL_SYSTEM_ROLES,
  INITIAL_FORM,
  normalizeText,
  normalizeLevel
} from './usuariosConstants'

export function useUsuarios({ token, user }) {
  const [users, setUsers] = useState([])
  const [roles, setRoles] = useState([])
  const [instituciones, setInstituciones] = useState([])
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [formOpen, setFormOpen] = useState(false)
  const [roleModal, setRoleModal] = useState(null)
  const [editModal, setEditModal] = useState(null)
  const [form, setForm] = useState(INITIAL_FORM)
  const [cueInfo, setCueInfo] = useState(null)
  const [cueLoading, setCueLoading] = useState(false)
  const [instModalOpen, setInstModalOpen] = useState(false)

  const isDirectorArea = user?.role === 'director_area'
  const directorAreas = users.filter((u) => String(u.role || '').toLowerCase() === 'director_area' && u.activo)

  const isManagedSupervisor = (targetUser) => (
    String(targetUser?.role || '').toLowerCase() === 'supervisor' &&
    Number(targetUser?.director_area_id) === Number(user?.id) &&
    normalizeLevel(targetUser?.nivel_educativo) === normalizeLevel(user?.nivel_educativo)
  )

  const visibleUsers = isDirectorArea
    ? users.filter((targetUser) => isManagedSupervisor(targetUser))
    : users

  const loadUsers = async () => {
    try {
      const res = await apiFetch('/api/users', { token })
      if (res.ok) {
        const data = await res.json()
        setUsers(data.users || [])
      } else if (res.status === 403) {
        setMsg({ text: 'No tenes permiso para ver usuarios', type: 'error' })
      }
    } catch { /* ignore */ }
  }

  const loadInstituciones = async () => {
    try {
      const res = await apiFetch('/api/instituciones/public/list')
      const data = await res.json()
      setInstituciones(data.instituciones || [])
    } catch { /* ignore */ }
  }

  useEffect(() => {
    if (form.role === 'directivo' && form.cue && form.cue.length === 9) {
      setCueLoading(true)
      apiFetch(`/api/instituciones/public/cue/${form.cue}`)
        .then((res) => res.ok ? res.json() : null)
        .then((data) => {
          setCueInfo(data)
          setCueLoading(false)
        })
        .catch(() => {
          setCueInfo(null)
          setCueLoading(false)
        })
    } else {
      setCueInfo(null)
    }
  }, [form.cue, form.role])

  const loadRoles = async () => {
    try {
      const res = await apiFetch('/api/roles', { token })
      if (res.ok) {
        const data = await res.json()
        const roleNames = (data.roles || []).map((r) => r.nombre).filter(Boolean)
        setRoles(roleNames)
      }
    } catch { /* ignore */ }
  }

  useEffect(() => {
    loadUsers()
    loadInstituciones()
    loadRoles()
  }, [])

  const availableRoles = useMemo(() => {
    if (isDirectorArea) {
      return ['supervisor']
    }
    const set = new Set([...ALL_SYSTEM_ROLES, ...roles])
    return Array.from(set)
  }, [isDirectorArea, roles])

  const selectedCueModalidad = cueInfo?.modalidades?.find((modalidad) => modalidad.nivel_educativo === form.nivel) || null

  const getDirectorAreaDefaultForm = () => ({
    ...INITIAL_FORM,
    role: 'supervisor',
    nivel: normalizeText(user?.nivel_educativo),
    director_area_id: user?.id ? String(user.id) : ''
  })

  const getInitialCreateForm = () => (isDirectorArea ? getDirectorAreaDefaultForm() : INITIAL_FORM)

  const resetCreateForm = () => {
    setForm(getInitialCreateForm())
    setCueInfo(null)
  }

  const openCreateForm = () => {
    setMsg({ text: '', type: '' })
    setForm(getInitialCreateForm())
    setCueInfo(null)
    setFormOpen(true)
  }

  const handleCreate = async (e) => {
    e.preventDefault()
    setMsg({ text: '', type: '' })

    let nivelFinal = form.nivel
    let directorAreaIdFinal = form.director_area_id

    if (isDirectorArea) {
      if (normalizeText(user?.nivel_educativo) === '') {
        setMsg({ text: 'Su usuario no tiene nivel educativo configurado. Contacte al administrador.', type: 'error' })
        return
      }
      if (form.role !== 'supervisor') {
        setMsg({ text: 'Solo puede crear supervisores', type: 'error' })
        return
      }
      nivelFinal = user.nivel_educativo || ''
      directorAreaIdFinal = user.id
    }

    if (form.role === 'directivo' && (!cueInfo || !selectedCueModalidad)) {
      setMsg({ text: 'Debe seleccionar un CUE y nivel validos para Directivo', type: 'error' })
      return
    }

    if (form.role === 'director_area' && !form.nivel) {
      setMsg({ text: 'Debe seleccionar un nivel educativo para Director de Area', type: 'error' })
      return
    }
    if (form.role === 'supervisor') {
      if (!nivelFinal) {
        setMsg({ text: 'Debe seleccionar un nivel educativo para Supervisor', type: 'error' })
        return
      }
      if (!directorAreaIdFinal) {
        setMsg({ text: 'Debe vincular el supervisor a un Area de Direccion', type: 'error' })
        return
      }
    }

    const payload = {
      nombre: form.nombre.trim(),
      email: form.email.trim(),
      password: form.password,
      role: form.role
    }

    if (form.role === 'directivo') {
      payload.institucion = selectedCueModalidad.id
      payload.nivel = form.nivel
    } else if (isDirectorArea) {
      payload.nivel = nivelFinal
      payload.director_area_id = directorAreaIdFinal
    } else {
      if (nivelFinal) payload.nivel = nivelFinal
      if (directorAreaIdFinal) payload.director_area_id = directorAreaIdFinal
    }

    try {
      const res = await apiFetch('/api/users', {
        token,
        method: 'POST',
        body: JSON.stringify(payload)
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMsg({ text: data.details || data.error || 'No se pudo crear usuario', type: 'error' })
        return
      }

      setMsg({ text: 'Usuario creado correctamente', type: 'success' })
      setFormOpen(false)
      resetCreateForm()
      loadUsers()
    } catch {
      setMsg({ text: 'Error de conexion al crear usuario', type: 'error' })
    }
  }

  const handleToggleActive = async (id, current) => {
    const res = await apiFetch(`/api/users/${id}/active`, {
      token,
      method: 'PATCH',
      body: JSON.stringify({ activo: !current })
    })

    if (!res.ok) {
      setMsg({ text: 'No se pudo actualizar estado', type: 'error' })
      return
    }

    loadUsers()
  }

  const handleDelete = async (id) => {
    if (!window.confirm('Seguro que queres eliminar este usuario?')) return

    const res = await apiFetch(`/api/users/${id}`, { token, method: 'DELETE' })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      setMsg({ text: data.error || 'No se pudo eliminar usuario', type: 'error' })
      return
    }

    setMsg({ text: 'Usuario eliminado correctamente', type: 'success' })
    loadUsers()
  }

  const openEditModal = (targetUser) => {
    if (!targetUser) return
    setMsg({ text: '', type: '' })
    setEditModal({
      id: targetUser.id,
      role: targetUser.role,
      nombre: targetUser.nombre || '',
      apellido: targetUser.apellido || '',
      email: targetUser.email || '',
      dni: targetUser.dni || '',
      telefono: targetUser.telefono || '',
      nivel: targetUser.nivel_educativo || user?.nivel_educativo || '',
      director_area_id: targetUser.director_area_id || user?.id || '',
      password: '',
      confirmPassword: '',
      error: ''
    })
  }

  const handleSaveUser = async () => {
    if (!editModal) return

    if (!normalizeText(editModal.nombre) || !normalizeText(editModal.email)) {
      setEditModal({ ...editModal, error: 'Nombre e email son obligatorios' })
      return
    }

    if (editModal.password && editModal.password !== editModal.confirmPassword) {
      setEditModal({ ...editModal, error: 'La confirmacion de contrasena no coincide' })
      return
    }

    if (isDirectorArea && normalizeLevel(editModal.nivel) !== normalizeLevel(user?.nivel_educativo)) {
      setEditModal({ ...editModal, error: 'El nivel del supervisor debe coincidir con el suyo' })
      return
    }

    const payload = {
      nombre: normalizeText(editModal.nombre),
      apellido: normalizeText(editModal.apellido) || null,
      email: normalizeText(editModal.email),
      dni: normalizeText(editModal.dni) || null,
      telefono: normalizeText(editModal.telefono) || null,
      nivel: isDirectorArea ? normalizeText(user?.nivel_educativo) : normalizeText(editModal.nivel) || null,
      director_area_id: isDirectorArea ? user?.id : (editModal.director_area_id || null)
    }

    if (normalizeText(editModal.password)) {
      payload.password = editModal.password
    }

    try {
      const res = await apiFetch(`/api/users/${editModal.id}`, {
        token,
        method: 'PATCH',
        body: JSON.stringify(payload)
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setEditModal({ ...editModal, error: data.error || 'No se pudo actualizar el usuario' })
        return
      }

      setEditModal(null)
      setMsg({ text: 'Usuario actualizado correctamente', type: 'success' })
      loadUsers()
    } catch {
      setEditModal({ ...editModal, error: 'Error de conexion' })
    }
  }

  const handleChangeRole = (u) => {
    if (!u) return
    setMsg({ text: '', type: '' })
    setRoleModal({
      id: u.id,
      nombre: u.nombre,
      role: u.role,
      institucion: u.id_institucion || '',
      nivel: u.nivel_educativo || '',
      director_area_id: u.director_area_id || '',
      error: ''
    })
  }

  const handleSaveRole = async () => {
    if (!roleModal) return

    const nextRole = String(roleModal.role || '').trim()
    if (!nextRole) {
      setRoleModal({ ...roleModal, error: 'Debe seleccionar un rol' })
      return
    }

    if ((nextRole === 'director_area' || nextRole === 'supervisor') && !String(roleModal.nivel || '').trim()) {
      setRoleModal({ ...roleModal, error: 'Debe seleccionar un nivel educativo' })
      return
    }

    if (nextRole === 'supervisor' && !roleModal.director_area_id) {
      setRoleModal({ ...roleModal, error: 'Debe seleccionar un Area de Direccion' })
      return
    }

    const payload = {
      role: nextRole,
      institucion: roleModal.institucion || null,
      nivel: roleModal.nivel || null,
      director_area_id: roleModal.director_area_id || null
    }

    try {
      const res = await apiFetch(`/api/users/${roleModal.id}/role`, {
        token,
        method: 'PATCH',
        body: JSON.stringify(payload)
      })

      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setRoleModal({ ...roleModal, error: data.details || data.error || 'No se pudo actualizar rol' })
        return
      }

      setRoleModal(null)
      setMsg({ text: 'Rol actualizado correctamente', type: 'success' })
      loadUsers()
    } catch {
      setRoleModal({ ...roleModal, error: 'Error de conexión' })
    }
  }

  return {
    instituciones,
    msg,
    formOpen,
    setFormOpen,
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
  }
}
