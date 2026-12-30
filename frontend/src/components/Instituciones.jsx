import { useState, useEffect, useMemo } from 'react'
import { apiFetch } from '../api.js'
import { useAuth } from '../context/AuthContext'
import { MapPin, List } from 'lucide-react'
import FilterSortButton from './FilterSortButton'
import {
  InstitucionesListadoTable,
  InstitucionesMapView,
  AssignKitModal,
} from './instituciones/InstitucionesMapAndModal'

export default function Instituciones({ supervisorMode = false }) {
  const { user } = useAuth()
  const [activeTab, setActiveTab] = useState('listado')
  const [instituciones, setInstituciones] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [searchNombre, setSearchNombre] = useState('')
  const [searchCUE, setSearchCUE] = useState('')
  const [searchCUI, setSearchCUI] = useState('')
  const [searchText, setSearchText] = useState('')
  const [filterDepartamento, setFilterDepartamento] = useState('')
  const [filterNivel, setFilterNivel] = useState('')
  const [filterPedido, setFilterPedido] = useState('')
  const [sortBy, setSortBy] = useState('nombre_asc')
  const [selectedEdificioKey, setSelectedEdificioKey] = useState(null)
  const [expandedInstitucionId, setExpandedInstitucionId] = useState(null)
  const [pedidosByInstitucion, setPedidosByInstitucion] = useState({})
  const [loadingPedidosId, setLoadingPedidosId] = useState(null)
  const [pedidosError, setPedidosError] = useState('')
  const [kits, setKits] = useState([])
  const [assignKitModal, setAssignKitModal] = useState({ open: false, instId: null, kit_id: '', kit_cantidad: '', instNombre: '' })
  const [savingKit, setSavingKit] = useState(false)

  useEffect(() => {
    const fetchInstituciones = async () => {
      try {
        const token = localStorage.getItem('token')
        const response = await apiFetch(supervisorMode ? '/api/supervisor/instituciones' : '/api/instituciones', { token })
        const data = await response.json()
        if (!response.ok) {
          throw new Error((data.error || 'Error HTTP ' + response.status) + (data.details ? ' - ' + data.details : ''))
        }
        let list = data.instituciones || []

        if (supervisorMode) {
          list = list.filter(i =>
            !(i.tipo || i.categoria || '').toLowerCase().includes('comedor')
          )
        }

        if (user?.role === 'director_area' && user?.nivel_educativo) {
          const userNivel = String(user.nivel_educativo).toLowerCase().trim()
          list = list.filter(i => {
            const instNivel = String(i.nivel || '').toLowerCase().trim()
            if (userNivel === 'primario') return instNivel.includes('primari') || instNivel.includes('albergue')
            if (userNivel === 'secundario') return instNivel.includes('secundari') || instNivel.includes('tecnic') || instNivel.includes('agro')
            if (userNivel === 'inicial') return instNivel.includes('inicial')
            if (userNivel === 'especial') return instNivel.includes('especial')
            if (userNivel === 'adultos') return instNivel.includes('adult') || instNivel.includes('cens')
            return instNivel.includes(userNivel)
          })
        }

        setInstituciones(list)
      } catch (err) {
        console.error('Instituciones fetch error:', err)
        setError('Error al cargar instituciones: ' + (err.message || 'Desconocido'))
      } finally {
        setLoading(false)
      }
    }
    fetchInstituciones()

    if (user?.role === 'master') {
      const token = localStorage.getItem('token')
      apiFetch('/api/pedidos/kits', { token })
        .then(r => r.json())
        .then(data => setKits(data.kits || []))
        .catch(err => console.error('Error loading kits:', err))
    }
  }, [supervisorMode, user?.role, user?.nivel_educativo])

  const departamentos = Array.from(new Set(
    instituciones
      .map(inst => String(inst.departamento || '').trim())
      .filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))

  const niveles = Array.from(new Set(
    instituciones
      .map(inst => String(inst.nivel || '').trim())
      .filter(Boolean)
  )).sort((a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }))

  const filteredInstituciones = useMemo(() => {
    const search = searchText.trim().toLowerCase()

    return [...instituciones]
      .filter(inst => {
        const matchesSearch = !search || [
          inst.nombre,
          inst.cue,
          inst.cui,
          inst.departamento,
          inst.nivel,
        ].some((value) => String(value || '').toLowerCase().includes(search))

        return matchesSearch &&
          String(inst.nombre || '').toLowerCase().includes(searchNombre.toLowerCase()) &&
          String(inst.cue || '').toLowerCase().includes(searchCUE.toLowerCase()) &&
          (inst.cui || '').toLowerCase().includes(searchCUI.toLowerCase()) &&
          (!filterDepartamento || String(inst.departamento || '').trim() === filterDepartamento) &&
          (!filterNivel || String(inst.nivel || '').trim() === filterNivel) &&
          (!filterPedido || inst.pedido_status === filterPedido)
      })
      .sort((a, b) => {
        if (sortBy === 'departamento_asc') return String(a.departamento || '').localeCompare(String(b.departamento || ''), 'es', { sensitivity: 'base' })
        if (sortBy === 'nivel_asc') return String(a.nivel || '').localeCompare(String(b.nivel || ''), 'es', { sensitivity: 'base' })
        if (sortBy === 'cue_asc') return String(a.cue || '').localeCompare(String(b.cue || ''), 'es', { sensitivity: 'base', numeric: true })
        if (sortBy === 'cui_asc') return String(a.cui || '').localeCompare(String(b.cui || ''), 'es', { sensitivity: 'base', numeric: true })
        return String(a.nombre || '').localeCompare(String(b.nombre || ''), 'es', { sensitivity: 'base' })
      })
  }, [instituciones, searchText, searchNombre, searchCUE, searchCUI, filterDepartamento, filterNivel, filterPedido, sortBy])

  const filtrosActivos = [searchText.trim(), searchNombre.trim(), searchCUE.trim(), searchCUI.trim(), filterDepartamento, filterNivel, filterPedido].filter(Boolean).length

  const validInstituciones = filteredInstituciones.filter(inst =>
    Number.isFinite(Number(inst.latitud)) && Number.isFinite(Number(inst.longitud))
  )

  const groupedByEdificio = validInstituciones.reduce((acc, inst) => {
    const edificioId = inst.edificio_id ? String(inst.edificio_id) : ''
    const fallbackCoords = `${inst.latitud},${inst.longitud}`
    const buildingKey = edificioId || fallbackCoords
    if (!buildingKey) return acc
    if (!acc[buildingKey]) acc[buildingKey] = []
    acc[buildingKey].push(inst)
    return acc
  }, {})

  const selectedInstituciones = selectedEdificioKey ? (groupedByEdificio[selectedEdificioKey] || []) : []
  const cuesDelEdificio = Array.from(new Set(selectedInstituciones.map(i => String(i.cue || '').trim()).filter(Boolean))).sort()

  const pinLegendItems = useMemo(() => {
    if (supervisorMode) {
      return [
        { color: '#e74c3c', label: 'Rojo: sin kit' },
        { color: '#f1c40f', label: 'Amarillo: sin solicitud' },
        { color: '#f39c12', label: 'Naranja: solicitud enviada' },
        { color: '#2ecc71', label: 'Verde: solicitud aprobada' },
      ]
    }

    return [
      { color: '#2ecc71', label: 'Verde: retiraron mercaderia' },
      { color: '#f1c40f', label: 'Amarillo: con pedido' },
      { color: '#e74c3c', label: 'Rojo: sin retiro / pendiente' },
    ]
  }, [supervisorMode])

  const handleSelectEdificio = (buildingKey) => {
    setSelectedEdificioKey(buildingKey)
    setExpandedInstitucionId(null)
    setPedidosError('')
  }

  const handleToggleInstitucion = async (inst) => {
    const institucionId = inst.id

    if (expandedInstitucionId === institucionId) {
      setExpandedInstitucionId(null)
      return
    }

    setExpandedInstitucionId(institucionId)
    setPedidosError('')

    if (pedidosByInstitucion[institucionId]) return

    try {
      setLoadingPedidosId(institucionId)
      const token = localStorage.getItem('token')
      const res = await apiFetch(`/api/pedidos/institucion/${institucionId}`, { token })
      const data = await res.json().catch(() => ({}))

      if (!res.ok) {
        setPedidosError(data.error || 'No se pudo cargar el historial de egresos')
        return
      }

      setPedidosByInstitucion(prev => ({
        ...prev,
        [institucionId]: data.pedidos || []
      }))
    } catch {
      setPedidosError('No se pudo cargar el historial de egresos')
    } finally {
      setLoadingPedidosId(null)
    }
  }

  const handleSaveAssignKit = async (e) => {
    e.preventDefault()
    setSavingKit(true)
    try {
      const token = localStorage.getItem('token')
      const res = await apiFetch(`/api/supervisor/instituciones/${assignKitModal.instId}/tipo-kit`, {
        token,
        method: 'PATCH',
        body: JSON.stringify({ 
          kit_id: assignKitModal.kit_id ? Number(assignKitModal.kit_id) : 0, 
          kit_cantidad: assignKitModal.kit_cantidad ? Number(assignKitModal.kit_cantidad) : 0 
        })
      })
      if (!res.ok) throw new Error('Error al asignar el kit')
      const data = await res.json()

      setInstituciones(prev => prev.map(inst => 
        inst.id === assignKitModal.instId 
          ? { ...inst, kit_id: data.kit_id, kit_cantidad: assignKitModal.kit_cantidad, kit_nombre: data.kit_nombre } 
          : inst
      ))
      setAssignKitModal({ open: false, instId: null, kit_id: '', kit_cantidad: '', instNombre: '' })
    } catch {
      alert('Hubo un error al intentar asignar el kit. Revisa los permisos o intenta más tarde.')
    } finally {
      setSavingKit(false)
    }
  }

  if (loading) return <div>Cargando mapa...</div>
  if (error) return <div>Error: {error}</div>

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', position: 'relative', zIndex: 100 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0 }}>{supervisorMode ? 'Mis Escuelas' : 'Mapa de Instituciones - San Juan'}</h2>
          {user?.role === 'director_area' && user?.nivel_educativo && (
            <span style={{
              fontSize: '0.82rem',
              padding: '4px 12px',
              borderRadius: '999px',
              background: 'rgba(59, 130, 246, 0.12)',
              color: '#2563eb',
              fontWeight: 600,
              border: '1px solid rgba(59, 130, 246, 0.25)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4
            }}>
              <span>Dirección de Área:</span>
              <strong style={{ textTransform: 'capitalize' }}>{user.nivel_educativo}</strong>
            </span>
          )}
          {(supervisorMode || user?.role === 'supervisor') && (
            <span style={{
              fontSize: '0.82rem',
              padding: '4px 12px',
              borderRadius: '999px',
              background: 'rgba(16, 185, 129, 0.12)',
              color: '#059669',
              fontWeight: 600,
              border: '1px solid rgba(16, 185, 129, 0.25)',
              display: 'inline-flex',
              alignItems: 'center'
            }}>
              Zonas Asignadas
            </span>
          )}
        </div>
        <FilterSortButton
          searchValue={searchText}
          searchPlaceholder="Buscar nombre, CUE, CUI o departamento..."
          onSearchChange={setSearchText}
          filters={[
            {
              key: 'departamento',
              label: 'Departamento',
              value: filterDepartamento,
              onChange: setFilterDepartamento,
              emptyLabel: 'Todos',
              options: departamentos.map((dep) => ({ value: dep, label: dep })),
            },
            {
              key: 'nivel',
              label: 'Nivel',
              value: filterNivel,
              onChange: setFilterNivel,
              emptyLabel: 'Todos',
              options: niveles.map((nivel) => ({ value: nivel, label: nivel })),
            },
          ]}
          sortValue={sortBy}
          sortOptions={[
            { value: 'nombre_asc', label: 'Nombre (A-Z)' },
            { value: 'departamento_asc', label: 'Departamento' },
            { value: 'nivel_asc', label: 'Nivel educativo' },
            { value: 'cue_asc', label: 'CUE' },
            { value: 'cui_asc', label: 'CUI' },
          ]}
          onSortChange={setSortBy}
          onClear={() => {
            setSearchText('')
            setSearchNombre('')
            setSearchCUE('')
            setSearchCUI('')
            setFilterDepartamento('')
            setFilterNivel('')
            setFilterPedido('')
            setSortBy('nombre_asc')
          }}
          activeCount={filtrosActivos}
        />
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16 }}>
        <span className="badge">Instituciones cargadas: {filteredInstituciones.length}</span>
        <span className="badge">Con coordenadas: {validInstituciones.length}</span>
        <span className="badge">Edificios en mapa: {Object.keys(groupedByEdificio).length}</span>
      </div>

      <div style={{ border: '1px solid var(--border)', borderRadius: 8, background: '#fff', padding: 12, marginBottom: 16 }}>
        <div style={{ fontWeight: 700, color: 'var(--dark)', marginBottom: 8 }}>Referencia de colores del pin</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {pinLegendItems.map((item) => (
            <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: 8, border: '1px solid #e5e7eb', borderRadius: 999, padding: '6px 10px', background: '#fafafa' }}>
              <span style={{ width: 10, height: 10, borderRadius: '50%', background: item.color, display: 'inline-block' }} />
              <span style={{ fontSize: '0.85rem', color: 'var(--dark)' }}>{item.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 16, borderBottom: '1px solid var(--border)' }}>
        <button 
          className={activeTab === 'listado' ? '' : 'secondary'}
          style={{ borderRadius: '8px 8px 0 0', margin: 0, padding: '10px 20px', borderBottom: activeTab === 'listado' ? '2px solid var(--blue)' : 'none' }}
          onClick={() => setActiveTab('listado')}
        >
          <List size={16} /> Listado
        </button>
        <button 
          className={activeTab === 'mapa' ? '' : 'secondary'}
          style={{ borderRadius: '8px 8px 0 0', margin: 0, padding: '10px 20px', borderBottom: activeTab === 'mapa' ? '2px solid var(--blue)' : 'none' }}
          onClick={() => setActiveTab('mapa')}
        >
          <MapPin size={16} /> Mapa
        </button>
      </div>

      {activeTab === 'listado' && (
        <InstitucionesListadoTable
          filteredInstituciones={filteredInstituciones}
          userRole={user?.role}
          setAssignKitModal={setAssignKitModal}
        />
      )}

      {activeTab === 'mapa' && (
        <InstitucionesMapView
          validInstituciones={validInstituciones}
          groupedByEdificio={groupedByEdificio}
          supervisorMode={supervisorMode}
          handleSelectEdificio={handleSelectEdificio}
          selectedEdificioKey={selectedEdificioKey}
          selectedInstituciones={selectedInstituciones}
          cuesDelEdificio={cuesDelEdificio}
          pedidosError={pedidosError}
          expandedInstitucionId={expandedInstitucionId}
          pedidosByInstitucion={pedidosByInstitucion}
          handleToggleInstitucion={handleToggleInstitucion}
          loadingPedidosId={loadingPedidosId}
        />
      )}

      <p>Mostrando {Object.keys(groupedByEdificio).length} edificio(s) en mapa con {filteredInstituciones.length} instituciones</p>

      <AssignKitModal
        assignKitModal={assignKitModal}
        setAssignKitModal={setAssignKitModal}
        handleSaveAssignKit={handleSaveAssignKit}
        kits={kits}
        savingKit={savingKit}
      />
    </div>
  )
}
