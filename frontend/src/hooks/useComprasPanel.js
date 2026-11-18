import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import { computeListadoPendienteAnual, computeListadoPendienteRefuerzo, exportConsolidadoCSV, getHeaderBySection } from '../components/compras/comprasUtils'
import { fetchAdjudicacionBundle, fetchWorkflowBundle, aceptarPlanillaRequest, devolverPlanillaRequest, publicarLicitacionRequest, guardarAdjudicacionRequest } from '../components/compras/comprasApiActions'

export function useComprasPanel({ section = 'pedidos', onNavigate }) {
  const { token, user, masterDirectorAreaId } = useAuth()
  const printRef = useRef(null)

  const [filters, setFilters] = useState({ director_area_id: '', nivel: '', estado: '' })
  const [catalogPlanillas, setCatalogPlanillas] = useState([])
  const [planillas, setPlanillas] = useState([])
  const [detalle, setDetalle] = useState(null)
  const [consolidado, setConsolidado] = useState([])
  const [estadoDirectores, setEstadoDirectores] = useState([])
  const [adjudicacion, setAdjudicacion] = useState([])
  const [refuerzoPendientes, setRefuerzoPendientes] = useState([])
  const [historialAdjudicaciones, setHistorialAdjudicaciones] = useState([])
  const [historialExpandido, setHistorialExpandido] = useState({})
  const [proveedores, setProveedores] = useState([])
  const [formByProduct, setFormByProduct] = useState({})
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [updatingId, setUpdatingId] = useState(null)
  const [itemsFinales, setItemsFinales] = useState([])
  const [publicacionStatus, setPublicacionStatus] = useState({ publicada: false, data: null })
  const [selectedLicitacionId, setSelectedLicitacionId] = useState('')
  const [devolucionState, setDevolucionState] = useState({})
  const [devolucionModal, setDevolucionModal] = useState(null)
  const [detalleSearch, setDetalleSearch] = useState('')
  const [consolidadoSearch, setConsolidadoSearch] = useState('')
  const [editQty, setEditQty] = useState({})
  const [showConfirmPublicar, setShowConfirmPublicar] = useState(false)
  const [motivoLicitacion, setMotivoLicitacion] = useState(`Licitación Anual ${new Date().getFullYear()}`)

  const licitacionStorageKey = 'compras.selectedLicitacionId'

  useEffect(() => {
    if (user?.role === 'master' && masterDirectorAreaId) {
      setFilters((prev) =>
        prev.director_area_id === masterDirectorAreaId ? prev : { ...prev, director_area_id: masterDirectorAreaId }
      )
    }
  }, [user?.role, masterDirectorAreaId])

  const loadCatalogData = async () => {
    const proveedoresRes = await apiFetch('/api/proveedores', { token })
    const proveedoresData = proveedoresRes.ok ? await proveedoresRes.json() : { proveedores: [] }
    setProveedores(proveedoresData.proveedores || [])
  }

  const loadAdjudicacionData = async (licitacionId = selectedLicitacionId) => {
    const licitacionIdNum = Number(licitacionId || 0)
    if (!licitacionIdNum) {
      setAdjudicacion([])
      return
    }
    try {
      const adjudicacionData = await fetchAdjudicacionBundle({ token, licitacionIdNum })
      setAdjudicacion(adjudicacionData.items || [])
      if (adjudicacionData.proveedores) {
        setProveedores(adjudicacionData.proveedores || [])
      }
      setFormByProduct((prev) => {
        const next = { ...prev }
        for (const item of adjudicacionData.items || []) {
          const key = String(item.producto_id)
          next[key] = {
            proveedor_id: next[key]?.proveedor_id || String(item.proveedor_actual_id || ''),
            precio_compra_real: next[key]?.precio_compra_real || (item.precio_actual ? String(item.precio_actual) : '')
          }
        }
        return next
      })
    } catch (err) {
      setAdjudicacion([])
      setMsg({ text: err.message || 'No se pudo cargar la adjudicación', type: 'error' })
    }
  }

  // eslint-disable-next-line no-unused-vars
  const loadWorkflowData = async (activeFilters = filters) => {
    setLoading(true)
    try {
      const {
        anio,
        consolidadoData,
        statusData,
        finalData,
        pubData,
        planillasData,
        refuerzosData,
        historialData,
      } = await fetchWorkflowBundle({ token, section })

      setConsolidado(consolidadoData.items || [])
      setEstadoDirectores(statusData.directores || [])
      setItemsFinales(finalData.items || [])
      setPublicacionStatus(pubData)
      setPlanillas(planillasData.planillas || [])
      setRefuerzoPendientes(refuerzosData.items || [])
      setHistorialAdjudicaciones(historialData.licitaciones || [])
      setMotivoLicitacion(String(pubData?.data?.motivo || pubData?.data?.titulo || `Licitación Anual ${anio}`).trim())

      const licitaciones = pubData?.licitaciones || []
      const licitacionesActivas = licitaciones.filter((licitacion) => !['en_deposito', 'completada'].includes(licitacion.estado))
      const rememberedId = typeof window !== 'undefined' ? window.sessionStorage.getItem(licitacionStorageKey) : ''
      const preferredId = selectedLicitacionId || rememberedId || ''
      const nextSelectedId = licitacionesActivas.some((licitacion) => String(licitacion.id) === String(preferredId))
        ? String(preferredId)
        : (licitacionesActivas[0] ? String(licitacionesActivas[0].id) : '')

      if (String(nextSelectedId) !== String(selectedLicitacionId)) {
        setSelectedLicitacionId(nextSelectedId)
        if (typeof window !== 'undefined') {
          if (nextSelectedId) window.sessionStorage.setItem(licitacionStorageKey, String(nextSelectedId))
          else window.sessionStorage.removeItem(licitacionStorageKey)
        }
      } else if (nextSelectedId) {
        await loadAdjudicacionData(nextSelectedId)
      } else {
        setAdjudicacion([])
      }

      const initialEdit = {}
      ;(consolidadoData.items || []).forEach(item => {
        initialEdit[item.producto_id] = item.cantidad_total
      })
      setEditQty(initialEdit)
    } catch (err) {
      setMsg({ text: err.message || 'No se pudo cargar la informacion', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadCatalogData()
    loadWorkflowData()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token])

  useEffect(() => {
    loadWorkflowData(filters)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.director_area_id, filters.nivel, filters.estado])

  useEffect(() => {
    if (!selectedLicitacionId) {
      if (typeof window !== 'undefined') window.sessionStorage.removeItem(licitacionStorageKey)
      setAdjudicacion([])
      return
    }
    if (typeof window !== 'undefined') window.sessionStorage.setItem(licitacionStorageKey, String(selectedLicitacionId))
    loadAdjudicacionData(selectedLicitacionId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLicitacionId])

  const directores = useMemo(() => {
    const map = new Map()
    for (const planilla of catalogPlanillas) {
      if (!planilla.director_area_id) continue
      map.set(String(planilla.director_area_id), {
        id: String(planilla.director_area_id),
        nombre: `${planilla.director_nombre || ''} ${planilla.director_apellido || ''}`.trim()
      })
    }
    return Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  }, [catalogPlanillas])

  const groupedDetalle = useMemo(() => {
    if (!detalle?.detalles) return []
    const grouped = detalle.detalles.reduce((acc, item) => {
      if (!acc[item.institucion]) {
        acc[item.institucion] = { institucion: item.institucion, cue: item.cue, nivel: item.nivel, items: [] }
      }
      acc[item.institucion].items.push(item)
      return acc
    }, {})
    return Object.values(grouped)
  }, [detalle])

  const filteredConsolidado = useMemo(() => {
    const q = String(consolidadoSearch || '').toLowerCase().trim()
    if (!q) return consolidado
    return consolidado.filter(item => String(item.producto || '').toLowerCase().includes(q))
  }, [consolidado, consolidadoSearch])

  const filteredDetalleItems = useMemo(() => {
    if (!detalle?.detalles) return []
    const q = String(detalleSearch || '').toLowerCase().trim()
    if (!q) return detalle.detalles
    return detalle.detalles.filter(item =>
      String(item.producto || '').toLowerCase().includes(q) ||
      String(item.institucion || '').toLowerCase().includes(q) ||
      String(item.cue || '').toLowerCase().includes(q)
    )
  }, [detalle, detalleSearch])

  const licitaciones = useMemo(() => publicacionStatus.licitaciones || [], [publicacionStatus])
  const licitacionesActivas = useMemo(
    () => licitaciones.filter((licitacion) => !['en_deposito', 'completada'].includes(licitacion.estado)),
    [licitaciones]
  )
  const selectedLicitacion = useMemo(() => {
    if (!licitacionesActivas.length) return null
    return licitacionesActivas.find((licitacion) => String(licitacion.id) === String(selectedLicitacionId)) || licitacionesActivas[0]
  }, [licitacionesActivas, selectedLicitacionId])
  const licitacionesHistoricas = useMemo(
    () => historialAdjudicaciones.filter((licitacion) => ['adjudicada', 'en_deposito', 'completada'].includes(licitacion.estado)),
    [historialAdjudicaciones]
  )
  const licitacionesAnualesActivas = useMemo(
    () => licitaciones.filter((licitacion) => String(licitacion.tipo || 'anual') === 'anual'),
    [licitaciones]
  )
  const licitacionesRefuerzoActivas = useMemo(
    () => licitaciones.filter((licitacion) => String(licitacion.tipo || 'anual') === 'refuerzo'),
    [licitaciones]
  )
  const listadoPendienteAnual = useMemo(
    () => computeListadoPendienteAnual(consolidado, licitacionesAnualesActivas),
    [consolidado, licitacionesAnualesActivas]
  )
  const listadoPendienteRefuerzo = useMemo(
    () => computeListadoPendienteRefuerzo(refuerzoPendientes, licitacionesRefuerzoActivas),
    [refuerzoPendientes, licitacionesRefuerzoActivas]
  )

  const handleVerDetalle = async (id) => {
    if (detalle?.planilla?.id === id) {
      setDetalle(null)
      return
    }
    try {
      const res = await apiFetch(`/api/compras/planillas/${id}`, { token })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'No se pudo cargar el detalle')
      setDetalle(data)
    } catch (err) {
      setMsg({ text: err.message, type: 'error' })
    }
  }

  const handleAceptarPlanilla = async (id) => {
    setUpdatingId(id)
    try {
      await aceptarPlanillaRequest({ token, id })
      setMsg({ text: `Planilla #${id} aceptada y disponible para la licitacion.`, type: 'success' })
      if (detalle?.planilla?.id === id) setDetalle(null)
      await loadCatalogData()
      await loadWorkflowData(filters)
    } catch (err) {
      setMsg({ text: err.message, type: 'error' })
    } finally {
      setUpdatingId(null)
    }
  }

  const handleDevolverPlanilla = async (planillaId) => {
    const motivo = devolucionState[planillaId]?.motivo || ''
    setDevolucionState(prev => ({ ...prev, [planillaId]: { ...prev[planillaId], loading: true } }))
    try {
      await devolverPlanillaRequest({ token, planillaId, motivo })
      setMsg({ text: `Planilla devuelta al director de área.`, type: 'success' })
      setDevolucionState(prev => {
        const next = { ...prev }
        delete next[planillaId]
        return next
      })
      await loadWorkflowData(filters)
    } catch (err) {
      setMsg({ text: err.message, type: 'error' })
      setDevolucionState(prev => ({ ...prev, [planillaId]: { ...prev[planillaId], loading: false } }))
    }
  }

  const handleConfirmDevolucionModal = async () => {
    if (!devolucionModal) return
    setDevolucionModal(prev => ({ ...prev, loading: true }))
    try {
      await devolverPlanillaRequest({ token, planillaId: devolucionModal.planillaId, motivo: devolucionModal.motivo })
      setMsg({ text: `Planilla devuelta al director de área.`, type: 'success' })
      setDevolucionModal(null)
      await loadWorkflowData(filters)
    } catch (err) {
      setMsg({ text: err.message, type: 'error' })
      setDevolucionModal(prev => ({ ...prev, loading: false }))
    }
  }

  const handleExportCSV = () => exportConsolidadoCSV(consolidado)
  const handleFormChange = (productoId, field, value) => {
    setFormByProduct((prev) => ({ ...prev, [productoId]: { ...prev[productoId], [field]: value } }))
  }
  const handleEditQty = (idProducto, val) => {
    setEditQty(prev => ({ ...prev, [idProducto]: Number(val) }))
  }
  const toggleHistorialDetalle = (licitacionId) => {
    setHistorialExpandido((prev) => ({ ...prev, [licitacionId]: !prev[licitacionId] }))
  }

  const handlePublicar = async () => {
    setSaving(true)
    try {
      const data = await publicarLicitacionRequest({ token, section, motivoLicitacion, listadoPendienteRefuerzo, listadoPendienteAnual, editQty })
      setShowConfirmPublicar(false)
      if (data?.licitacion?.id) {
        setSelectedLicitacionId(String(data.licitacion.id))
        if (typeof window !== 'undefined') window.sessionStorage.setItem(licitacionStorageKey, String(data.licitacion.id))
      }
      await loadWorkflowData()
      if (onNavigate) onNavigate('compras-adjudicacion')
      setMsg({ text: 'Nueva licitación creada. Continúa en Adjudicación y Cierre.', type: 'success' })
    } catch (err) {
      setMsg({ text: err.message, type: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const handleReabrir = async () => {
    if (!selectedLicitacion?.id) return
    if (!window.confirm('¿Estás seguro que deseas eliminar esta licitación? La adjudicación de esa licitación se perderá.')) return
    setLoading(true)
    try {
      const res = await apiFetch(`/api/compras/licitacion/anual/publicar/${selectedLicitacion.id}`, { token, method: 'DELETE' })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || 'Error al reabrir')
      }
      setSelectedLicitacionId('')
      await loadWorkflowData()
      setMsg({ text: 'Licitación eliminada. Puedes generar otra desde el listado final.', type: 'success' })
    } catch (err) {
      setMsg({ text: err.message, type: 'error' })
      setLoading(false)
    }
  }

  const handleEnviarADeposito = async () => {
    if (!selectedLicitacion?.id) return
    setSaving(true)
    try {
      const res = await apiFetch('/api/compras/licitacion/anual/enviar-deposito', { token, method: 'POST', body: JSON.stringify({ id: selectedLicitacion.id }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'No se pudo enviar la licitación a depósito')
      setMsg({ text: 'La licitación se envió a depósito correctamente.', type: 'success' })
      await loadWorkflowData(filters)
    } catch (err) {
      setMsg({ text: err.message, type: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const handleGuardarAdjudicacion = async () => {
    if (!selectedLicitacion?.id) {
      setMsg({ text: 'Debes seleccionar una licitación para adjudicar.', type: 'error' })
      return
    }
    const incomplete = adjudicacion.find((item) => {
      const current = formByProduct[String(item.producto_id)] || {}
      return !current.proveedor_id || !current.precio_compra_real
    })
    if (incomplete) {
      setMsg({ text: `Completa proveedor y precio para ${incomplete.producto}.`, type: 'error' })
      return
    }
    setSaving(true)
    try {
      await guardarAdjudicacionRequest({ token, licitacionId: selectedLicitacion.id, adjudicacion, formByProduct })
      setMsg({ text: 'La adjudicacion se guardo correctamente.', type: 'success' })
      await loadCatalogData()
      await loadWorkflowData(filters)
    } catch (err) {
      setMsg({ text: err.message, type: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const header = getHeaderBySection(section, licitacionesAnualesActivas)

  return {
    printRef, header, msg, loading, saving,
    filters, setFilters, directores, setCatalogPlanillas, updatingId, itemsFinales, groupedDetalle,
    estadoDirectores, planillas, consolidado, filteredConsolidado, consolidadoSearch, setConsolidadoSearch,
    licitacionesAnualesActivas, listadoPendienteAnual,
    licitacionesRefuerzoActivas, listadoPendienteRefuerzo,
    licitacionesActivas, selectedLicitacionId, setSelectedLicitacionId, selectedLicitacion,
    adjudicacion, proveedores, formByProduct,
    licitacionesHistoricas, historialExpandido,
    editQty, showConfirmPublicar, setShowConfirmPublicar, motivoLicitacion, setMotivoLicitacion,
    devolucionModal, setDevolucionModal,
    detalle, setDetalle, detalleSearch, setDetalleSearch, filteredDetalleItems,
    handleVerDetalle, handleAceptarPlanilla, handleDevolverPlanilla, handleConfirmDevolucionModal,
    handleExportCSV, handleFormChange, handleEditQty, toggleHistorialDetalle,
    handlePublicar, handleReabrir, handleEnviarADeposito, handleGuardarAdjudicacion,
  }
}
