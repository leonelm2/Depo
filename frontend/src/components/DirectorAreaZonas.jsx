import { useEffect, useState } from 'react'
import { apiFetch } from '../api'
import { useAuth } from '../context/AuthContext'
import ActionIcon from './ui/ActionIcon'
import ZoneFormSection, {
  normalizeText,
  normalizeKey,
  normalizeSearch,
  getZoneLabel,
} from './director-zonas/ZoneFormSection'
import {
  ZonesListSection,
  AssignSupervisorModal,
} from './director-zonas/ZonesListAndModal'

export default function DirectorAreaZonas({ nivelEducativo }) {
  const { token, user, withMasterDirector } = useAuth()
  const [departamentos, setDepartamentos] = useState([])
  const [zonas, setZonas] = useState([])
  const [institucionesDisponibles, setInstitucionesDisponibles] = useState([])
  const [institucionesSeleccionadas, setInstitucionesSeleccionadas] = useState([])
  const [modalOpen, setModalOpen] = useState(false)
  const [zonaIdCreada, setZonaIdCreada] = useState(null)
  const [modalSupervisores, setModalSupervisores] = useState([])
  const [selectedSupervisores, setSelectedSupervisores] = useState([])
  const [modalLoading, setModalLoading] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [nivelActivo, setNivelActivo] = useState('')
  const [departamentoSeleccionado, setDepartamentoSeleccionado] = useState('')
  const [busquedaEscuela, setBusquedaEscuela] = useState('')
  const [nombreZona, setNombreZona] = useState('')
  const [editingZoneId, setEditingZoneId] = useState(null)
  const [creando, setCreando] = useState(false)
  const [deletingZoneId, setDeletingZoneId] = useState(null)
  const [expandedZonas, setExpandedZonas] = useState({})

  const toggleEscuelas = (zonaId) => {
    setExpandedZonas((prev) => ({ ...prev, [zonaId]: !prev[zonaId] }))
  }

  const miNivel = normalizeKey(nivelEducativo || nivelActivo)

  useEffect(() => {
    loadData()
  }, [token, withMasterDirector])

  useEffect(() => {
    if (modalOpen) {
      fetchModalSupervisores()
    }
  }, [modalOpen, token, withMasterDirector])

  const fetchModalSupervisores = async () => {
    setModalLoading(true)
    try {
      const res = await apiFetch(withMasterDirector('/api/director-area/catalogo'), { token })
      const data = await res.json().catch(() => ({}))
      setModalSupervisores(data.supervisores || [])
    } catch {
      setModalSupervisores([])
    } finally {
      setModalLoading(false)
    }
  }

  const loadData = async () => {
    if (!token) return
    setLoading(true)
    setError('')

    try {
      const res = await apiFetch(withMasterDirector('/api/director-area/zonas-edificio'), { token })
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setError(data.error || 'Error al cargar')
        return
      }

      const nivelServidor = normalizeText(data.nivel_educativo)
      const institucionesFiltradas = (data.instituciones || []).filter((institucion) => (
        !nivelServidor || normalizeKey(institucion.nivel_educativo) === normalizeKey(nivelServidor)
      ))

      setDepartamentos(data.departamentos || [])
      setZonas(data.zonas || [])
      setNivelActivo(nivelServidor)
      setInstitucionesDisponibles(institucionesFiltradas)
    } catch {
      setError('Error de conexion')
    } finally {
      setLoading(false)
    }
  }

  const toggleInstitucion = (id) => {
    setInstitucionesSeleccionadas((prev) => (
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    ))
  }

  const resetForm = () => {
    setNombreZona('')
    setDepartamentoSeleccionado('')
    setBusquedaEscuela('')
    setInstitucionesSeleccionadas([])
    setEditingZoneId(null)
  }

  const startEditZone = (zona) => {
    setEditingZoneId(zona.id)
    setNombreZona(zona.name || '')
    setDepartamentoSeleccionado('')
    setBusquedaEscuela('')
    setInstitucionesSeleccionadas((zona.instituciones || []).map((institucion) => institucion.id))
    setError('')
    setSuccess('')
  }

  const openSupervisorModal = (zona) => {
    setZonaIdCreada(zona.id)
    setSelectedSupervisores((zona.supervisores || []).map((supervisor) => supervisor.id))
    setModalOpen(true)
    setError('')
    setSuccess('')
  }

  const handleGuardarZona = async () => {
    if (!miNivel) {
      setError('No se encontro el nivel educativo del director de area')
      return
    }
    if (!normalizeText(nombreZona)) {
      setError('Ingresa un nombre para la zona')
      return
    }
    if (institucionesSeleccionadas.length === 0) {
      setError('Selecciona al menos una institucion')
      return
    }

    setError('')
    setSuccess('')
    setCreando(true)

    try {
      const isEditing = Boolean(editingZoneId)
      const res = await apiFetch(
        withMasterDirector(isEditing ? `/api/director-area/zonas/${editingZoneId}` : '/api/director-area/zonas'),
        {
          token,
          method: isEditing ? 'PATCH' : 'POST',
          body: JSON.stringify({
            name: normalizeText(nombreZona),
            departamento: null,
            nivel_educativo: miNivel,
            institucionIds: institucionesSeleccionadas
          })
        }
      )

      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setError(data.error || 'Error al guardar la zona')
        return
      }

      const zone = data.zone || null

      if (zone) {
        setZonas((prev) => {
          const filtered = prev.filter((item) => item.id !== zone.id)
          return [zone, ...filtered]
        })
      }

      if (isEditing) {
        setSuccess('Zona actualizada correctamente')
        resetForm()
        return
      }

      const createdId = data.id || data.zoneId || zone?.id || null
      resetForm()
      setZonaIdCreada(createdId)
      setSelectedSupervisores([])
      setModalOpen(true)
      setSuccess('Zona creada correctamente')
    } catch {
      setError('Error de conexion')
    } finally {
      setCreando(false)
    }
  }

  const handleAssignSupervisores = async () => {
    if (!zonaIdCreada) return

    try {
      const res = await apiFetch(withMasterDirector(`/api/director-area/zonas/${zonaIdCreada}/supervisores`), {
        token,
        method: 'POST',
        body: JSON.stringify({ supervisorIds: selectedSupervisores })
      })
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setError(data.error || 'Error al asignar supervisores')
        return
      }

      if (data.zone) {
        setZonas((prev) => [data.zone, ...prev.filter((zona) => zona.id !== data.zone.id)])
      }
      setModalOpen(false)
      setSelectedSupervisores([])
      setZonaIdCreada(null)
      setSuccess('Supervisores actualizados correctamente')
    } catch {
      setError('Error de conexion')
    }
  }

  const handleDeleteZone = async (zona) => {
    const confirmed = window.confirm(`Se eliminara la zona "${getZoneLabel(zona)}".`)
    if (!confirmed) return

    setDeletingZoneId(zona.id)
    setError('')
    setSuccess('')

    try {
      const res = await apiFetch(withMasterDirector(`/api/director-area/zonas/${zona.id}`), {
        token,
        method: 'DELETE'
      })
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setError(data.error || 'Error al eliminar zona')
        return
      }

      setZonas((prev) => prev.filter((item) => item.id !== zona.id))
      if (editingZoneId === zona.id) {
        resetForm()
      }
      setSuccess('Zona eliminada correctamente')
    } catch {
      setError('Error de conexion')
    } finally {
      setDeletingZoneId(null)
    }
  }

  const institucionesAsignadas = new Set()
  zonas.forEach((zona) => {
    if (zona.id === editingZoneId) return
    ;(zona.instituciones || []).forEach((institucion) => {
      institucionesAsignadas.add(institucion.id)
    })
  })

  const institucionesFiltradas = institucionesDisponibles.filter((institucion) => (
    normalizeKey(institucion.nivel_educativo) === miNivel &&
    !institucionesAsignadas.has(institucion.id) &&
    (!departamentoSeleccionado || normalizeKey(institucion.departamento) === normalizeKey(departamentoSeleccionado))
  ))

  const terminoBusquedaEscuela = normalizeSearch(busquedaEscuela)
  const institucionesBuscadas = terminoBusquedaEscuela
    ? institucionesFiltradas
      .filter((institucion) => {
        const nombre = normalizeSearch(institucion.nombre)
        const cue = normalizeSearch(institucion.cue)
        return (nombre.includes(terminoBusquedaEscuela) || cue.includes(terminoBusquedaEscuela))
          && !institucionesSeleccionadas.includes(institucion.id)
      })
      .sort((a, b) => normalizeText(a.nombre).localeCompare(normalizeText(b.nombre), 'es'))
      .slice(0, 25)
    : []

  const institucionesSeleccionadasDetalle = institucionesDisponibles
    .filter((institucion) => institucionesSeleccionadas.includes(institucion.id))
    .sort((a, b) => normalizeText(a.nombre).localeCompare(normalizeText(b.nombre), 'es'))

  const zoneFormProps = {
    nombreZona,
    setNombreZona,
    setSuccess,
    departamentoSeleccionado,
    setDepartamentoSeleccionado,
    departamentos,
    institucionesFiltradas,
    institucionesSeleccionadasDetalle,
    toggleInstitucion,
    busquedaEscuela,
    setBusquedaEscuela,
    terminoBusquedaEscuela,
    institucionesBuscadas,
    institucionesSeleccionadas,
    editingZoneId,
    handleGuardarZona,
    creando,
    resetForm,
  }

  if (loading) {
    return (
      <div style={{ padding: 24, textAlign: 'center' }}>
        <h3>Gestión de Zonas</h3>
        <p style={{ color: 'var(--muted)' }}>Cargando datos del sistema...</p>
      </div>
    )
  }

  if (!miNivel) {
    return (
      <div style={{ padding: 24 }}>
        <h3>Gestión de Zonas</h3>
        <p style={{ color: '#dc2626', fontWeight: 600 }}>Advertencia: no tienes definido un nivel educativo en tu perfil.</p>
      </div>
    )
  }

  return (
    <>
      <style>{`
        @media (min-width: 1024px) {
          .responsive-split-zones {
            grid-template-columns: 4.5fr 5.5fr !important;
          }
          .btn-label-text {
            display: inline !important;
          }
        }
        @media (max-width: 1023px) {
          .btn-label-text {
            display: none !important;
          }
        }
      `}</style>

      <div className="responsive-split-zones" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '28px', alignItems: 'flex-start' }}>
        {/* Columna Izquierda: Formulario de Creación/Edición */}
        {user?.role !== 'master' && (
        <section style={{ border: '1px solid var(--border)', borderRadius: 16, padding: 28, background: '#fff', boxShadow: 'var(--shadow-premium)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, borderBottom: '1px solid #f1f5f9', paddingBottom: 12 }}>
            <h3 style={{ margin: 0, fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              {editingZoneId ? <><ActionIcon name="editar" size={20} /> Editar Zona</> : <><ActionIcon name="agregar" size={20} /> Nueva Zona</>}
            </h3>
            <span style={{
              background: '#fff7ed',
              color: '#ea580c',
              padding: '4px 12px',
              borderRadius: '20px',
              fontSize: '0.8rem',
              fontWeight: 700,
              border: '1px solid #ffedd5'
            }}>
              Nivel: {miNivel}
            </span>
          </div>

          {error && <div className="msg show msg-error" style={{ marginBottom: 16 }}>{error}</div>}
          {success && !error && (
            <div className="msg show msg-success" style={{ marginBottom: 16 }}>
              {success}
            </div>
          )}

          {!editingZoneId && <ZoneFormSection {...zoneFormProps} />}
          {editingZoneId && (
            <div style={{ color: 'var(--muted)', textAlign: 'center', padding: '12px 0' }}>
              <p style={{ margin: '0 0 12px 0', fontSize: '0.9rem' }}>Editando la zona seleccionada a la derecha.</p>
              <button type="button" className="secondary" onClick={resetForm} style={{ width: '100%' }}>
                Cancelar edición para crear una nueva
              </button>
            </div>
          )}
        </section>
        )}

        {/* Columna Derecha: Listado de Zonas Registradas */}
        <ZonesListSection
          isMaster={user?.role === 'master'}
          zonas={zonas}
          editingZoneId={editingZoneId}
          startEditZone={startEditZone}
          openSupervisorModal={openSupervisorModal}
          handleDeleteZone={handleDeleteZone}
          deletingZoneId={deletingZoneId}
          expandedZonas={expandedZonas}
          toggleEscuelas={toggleEscuelas}
          departamentos={departamentos}
          error={error}
          zoneFormProps={zoneFormProps}
        />
      </div>

      <AssignSupervisorModal
        modalOpen={modalOpen}
        modalLoading={modalLoading}
        modalSupervisores={modalSupervisores}
        selectedSupervisores={selectedSupervisores}
        setSelectedSupervisores={setSelectedSupervisores}
        setModalOpen={setModalOpen}
        setZonaIdCreada={setZonaIdCreada}
        handleAssignSupervisores={handleAssignSupervisores}
      />
    </>
  )
}
