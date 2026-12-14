import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import { printLoteComprobante, printValeReposicion } from '../components/distribucion/distribucionPrintHelpers'
import {
  countEntriesWithPositiveQty,
  computeEscuelasSede,
  computeResumenEgresos,
  fetchModalResultadoData,
  executeGuardarResultadoEntrega,
  executeConfirmarDespachoLote,
  executeConfirmarEnvioOperadorDirecto,
  executeConfirmarEgresoMultiple,
  executeConfirmarEgresoDepartamento,
  executeEntregarSede,
} from '../components/distribucion/distribucionActions'

export function useDistribucionEscuelas() {
  const { token, user } = useAuth()
  const [vista, setVista] = useState('envios')
  const [zonas, setZonas] = useState([])
  const [detalleZona, setDetalleZona] = useState(null)
  const [departamentosEnvio, setDepartamentosEnvio] = useState([])
  const [detalleDepartamento, setDetalleDepartamento] = useState(null)
  const [seguimientoEnvio, setSeguimientoEnvio] = useState([])
  const [resumenSeguimiento, setResumenSeguimiento] = useState(null)
  const [detalleSeguimiento, setDetalleSeguimiento] = useState(null)
  const [depositos, setDepositos] = useState([])
  const [selectedDeposito, setSelectedDeposito] = useState('')
  const [entregas, setEntregas] = useState({})
  const [entregasEnvio, setEntregasEnvio] = useState({})
  const [loading, setLoading] = useState(false)
  const [loadingEnvio, setLoadingEnvio] = useState(false)
  const [loadingSeguimiento, setLoadingSeguimiento] = useState(false)
  const [saving, setSaving] = useState(false)
  const [savingEnvio, setSavingEnvio] = useState(false)
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [tipoEnvio, setTipoEnvio] = useState('directo')
  const [selectedSede, setSelectedSede] = useState('')
  const [solicitudesSede, setSolicitudesSede] = useState([])
  const [loadingSedes, setLoadingSedes] = useState(false)
  const [loteImprimible, setLoteImprimible] = useState(null)
  const [valeImprimible, setValeImprimible] = useState(null)
  const [expandedSols, setExpandedSols] = useState({})

  // Modal de resultado de entrega (Exitosa / Rotura / Retorno)
  const [loteResultadoModal, setLoteResultadoModal] = useState(null)
  const [loteItemsResultado, setLoteItemsResultado] = useState([])
  const [resultadoTipo, setResultadoTipo] = useState('exitosa')
  const [itemsDanosMap, setItemsDanosMap] = useState({})
  const [observacionesResultado, setObservacionesResultado] = useState('')

  // Armado directo por operador
  const [todosDepartamentos, setTodosDepartamentos] = useState([])
  const [opDepartamento, setOpDepartamento] = useState('')
  const [opEscuelaBusqueda, setOpEscuelaBusqueda] = useState('')
  const [opFechaSalida, setOpFechaSalida] = useState(new Date().toISOString().split('T')[0])
  const [opDetalleDepto, setOpDetalleDepto] = useState(null)
  const [opEntregas, setOpEntregas] = useState({})
  const [loadingOp, setLoadingOp] = useState(false)
  const [savingOp, setSavingOp] = useState(false)

  // Modal para despacho con fecha real de salida del camión (Doble fecha)
  const [loteDespachoModal, setLoteDespachoModal] = useState(null)
  const [fechaDespachoReal, setFechaDespachoReal] = useState(new Date().toISOString().split('T')[0])
  const [obsDespacho, setObsDespacho] = useState('')

  const anioActual = new Date().getFullYear()
  const totalEscuelasConCarga = useMemo(() => countEntriesWithPositiveQty(entregas), [entregas])
  const totalSolicitudesConCarga = useMemo(() => countEntriesWithPositiveQty(entregasEnvio), [entregasEnvio])
  const escuelasSede = useMemo(() => computeEscuelasSede(detalleDepartamento), [detalleDepartamento])
  const resumenEgresos = useMemo(() => computeResumenEgresos(detalleDepartamento), [detalleDepartamento])

  const toggleSolicitudDetalle = (solicitudId) =>
    setExpandedSols(prev => ({ ...prev, [solicitudId]: !prev[solicitudId] }))

  const handlePrintLote = (loteId) => printLoteComprobante({ loteId, token, setMsg })
  const handlePrintVale = (valeId) => printValeReposicion({ valeId, token, setMsg })

  const abrirModalResultado = (lote) => {
    fetchModalResultadoData({
      loteId: lote.lote_id, token, setMsg,
      onLoaded: (loteData, institucionesData, initialMap) => {
        setLoteResultadoModal(loteData)
        setLoteItemsResultado(institucionesData)
        setResultadoTipo('exitosa')
        setObservacionesResultado('')
        setItemsDanosMap(initialMap)
      }
    })
  }

  const handleGuardarResultadoEntrega = () => {
    executeGuardarResultadoEntrega({
      loteId: loteResultadoModal?.lote_id, token, resultadoTipo, observacionesResultado, itemsDanosMap, setSavingEnvio, setMsg,
      onSuccess: (valeId) => {
        if (valeId) setValeImprimible(valeId)
        setLoteResultadoModal(null); setLoteItemsResultado([])
        loadSeguimientoEnvio()
      }
    })
  }

  const handleConfirmarDespachoLote = () => {
    executeConfirmarDespachoLote({
      loteId: loteDespachoModal?.lote_id, token, fechaDespachoReal, obsDespacho, setSavingEnvio, setMsg,
      onSuccess: () => { setLoteDespachoModal(null); loadSeguimientoEnvio() }
    })
  }

  const handleConfirmarEnvioOperadorDirecto = () => {
    executeConfirmarEnvioOperadorDirecto({
      selectedDeposito, opEntregas, token, anioActual, opDepartamento, opFechaSalida, setSavingOp, setMsg,
      onSuccess: (loteId) => {
        setLoteImprimible(loteId); setOpDetalleDepto(null); setOpEntregas({})
        loadSeguimientoEnvio()
      }
    })
  }

  const loadZonas = async () => {
    setLoading(true)
    try {
      const res = await apiFetch(`/api/depositos/distribucion/zonas-pendientes?anio=${anioActual}`, { token })
      if (res.ok) {
        const data = await res.json()
        setZonas(data.zonas || [])
      } else {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'No se pudieron cargar zonas pendientes', type: 'error' })
      }
    } catch {
      setMsg({ text: 'Error de conexión al cargar zonas pendientes', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const loadDepositos = async () => {
    const res = await apiFetch('/api/depositos', { token })
    if (res.ok) {
      const data = await res.json()
      const list = [...(data.depositos || [])]
      list.sort((a, b) => {
        const nameA = String(a.nombre || '').toLowerCase()
        const nameB = String(b.nombre || '').toLowerCase()
        if (nameA.includes('central')) return -1
        if (nameB.includes('central')) return 1
        return a.id - b.id
      })
      setDepositos(list)
      if (list.length > 0) setSelectedDeposito(String(list[0].id))
    }
  }

  const loadTodosDepartamentos = async () => {
    try {
      const res = await apiFetch('/api/entregas/departamentos-todos', { token })
      if (res.ok) {
        const data = await res.json()
        setTodosDepartamentos(data.departamentos || [])
      }
    } catch { /* ignore */ }
  }

  const buscarEscuelasOperador = async (dept = opDepartamento, search = opEscuelaBusqueda) => {
    setLoadingOp(true); setOpEntregas({})
    try {
      const params = new URLSearchParams({ anio: String(anioActual) })
      if (dept) params.append('departamento', dept)
      if (search) params.append('search', search)
      const res = await apiFetch(`/api/entregas/escuelas-envio-directo?${params.toString()}`, { token })
      if (res.ok) {
        const data = await res.json()
        setOpDetalleDepto({ solicitudes: data.escuelas || [] })
      } else {
        setMsg({ text: 'No se pudieron cargar escuelas para envío directo', type: 'error' })
      }
    } catch {
      setMsg({ text: 'Error al cargar escuelas', type: 'error' })
    } finally {
      setLoadingOp(false)
    }
  }

  const loadDepartamentosEnvio = async () => {
    setLoadingEnvio(true)
    try {
      const res = await apiFetch(`/api/entregas/solicitudes-envio/departamentos?anio=${anioActual}`, { token })
      if (res.ok) {
        const data = await res.json()
        setDepartamentosEnvio(data.departamentos || [])
      } else {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'No se pudieron cargar departamentos con envíos pendientes', type: 'error' })
      }
    } catch {
      setMsg({ text: 'Error de conexión al cargar envíos por departamento', type: 'error' })
    } finally {
      setLoadingEnvio(false)
    }
  }

  const loadSeguimientoEnvio = async () => {
    setLoadingSeguimiento(true)
    try {
      const res = await apiFetch(`/api/entregas/solicitudes-envio/seguimiento?anio=${anioActual}`, { token })
      if (res.ok) {
        const data = await res.json()
        setSeguimientoEnvio(data.lotes || [])
        setResumenSeguimiento(data.resumen || null)
      } else {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'No se pudo cargar seguimiento de envíos', type: 'error' })
      }
    } catch {
      setMsg({ text: 'Error de conexión al cargar seguimiento de envíos', type: 'error' })
    } finally {
      setLoadingSeguimiento(false)
    }
  }

  const verDetalleSeguimiento = async (loteId) => {
    setLoadingSeguimiento(true)
    try {
      const res = await apiFetch(`/api/entregas/solicitudes-envio/seguimiento/${loteId}`, { token })
      if (res.ok) {
        const data = await res.json()
        setDetalleSeguimiento(data)
      } else {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'No se pudo cargar el detalle del lote', type: 'error' })
      }
    } catch {
      setMsg({ text: 'Error de conexión al cargar detalle de seguimiento', type: 'error' })
    } finally {
      setLoadingSeguimiento(false)
    }
  }

  const loadSedes = async () => {
    setLoadingSedes(true)
    try {
      const res = await apiFetch('/api/entregas/sedes/en-sede', { token })
      if (res.ok) {
        const data = await res.json()
        setSolicitudesSede(data.solicitudes || [])
      } else {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'No se pudieron cargar las solicitudes en Sede', type: 'error' })
      }
    } catch {
      setMsg({ text: 'Error de conexión al cargar solicitudes en Sede', type: 'error' })
    } finally {
      setLoadingSedes(false)
    }
  }

  useEffect(() => {
    if (vista === 'envios') {
      loadDepartamentosEnvio(); loadSeguimientoEnvio()
    } else if (vista === 'operador') {
      loadTodosDepartamentos(); loadSeguimientoEnvio(); buscarEscuelasOperador('', '')
    } else if (vista === 'sedes') {
      loadSedes()
    } else {
      loadZonas()
    }
    loadDepositos()
  }, [vista])

  const verDetalleZona = async (zona) => {
    setLoading(true); setEntregas({})
    try {
      const res = await apiFetch(`/api/depositos/distribucion/zonas/${zona.zona_id}/detalle?anio=${anioActual}`, { token })
      if (res.ok) {
        const data = await res.json()
        setDetalleZona(data)
      } else {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'No se pudo cargar detalle zonal', type: 'error' })
      }
    } catch {
      setMsg({ text: 'Error de conexión al cargar detalle zonal', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const handleQtyChange = (institucionId, productoId, value) => {
    setEntregas((prev) => ({
      ...prev,
      [institucionId]: { ...(prev[institucionId] || {}), [productoId]: value },
    }))
  }

  const handleConfirmarEgresoMultiple = () => {
    executeConfirmarEgresoMultiple({
      detalleZona, selectedDeposito, entregas, token, anioActual, setSaving, setMsg,
      onSuccess: () => { setDetalleZona(null); setEntregas({}); loadZonas() }
    })
  }

  const verDetalleDepartamento = async (departamento) => {
    setLoadingEnvio(true); setEntregasEnvio({})
    try {
      const encoded = encodeURIComponent(departamento)
      const res = await apiFetch(`/api/entregas/solicitudes-envio/departamentos/${encoded}/detalle?anio=${anioActual}`, { token })
      if (res.ok) {
        const data = await res.json()
        setDetalleDepartamento(data)
      } else {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'No se pudo cargar el detalle de envíos por departamento', type: 'error' })
      }
    } catch {
      setMsg({ text: 'Error de conexión al cargar el detalle del departamento', type: 'error' })
    } finally {
      setLoadingEnvio(false)
    }
  }

  const handleConfirmarEgresoDepartamento = () => {
    executeConfirmarEgresoDepartamento({
      detalleDepartamento, selectedDeposito, tipoEnvio, selectedSede, token, setSavingEnvio, setMsg,
      onSuccess: (loteId) => {
        setLoteImprimible(loteId); setDetalleDepartamento(null); setEntregasEnvio({})
        loadDepartamentosEnvio(); loadSeguimientoEnvio()
      }
    })
  }

  const handleEntregarSede = (solicitudId) => {
    executeEntregarSede({
      solicitudId, token, setSavingEnvio, setMsg,
      onSuccess: () => loadSedes()
    })
  }

  return {
    isMaster: user?.role === 'master',
    vista, setVista, zonas, detalleZona, setDetalleZona, departamentosEnvio,
    detalleDepartamento, setDetalleDepartamento, seguimientoEnvio, resumenSeguimiento,
    detalleSeguimiento, setDetalleSeguimiento, depositos, selectedDeposito, setSelectedDeposito,
    entregas, loading, loadingEnvio, loadingSeguimiento, saving, savingEnvio, msg,
    tipoEnvio, setTipoEnvio, selectedSede, setSelectedSede, solicitudesSede, loadingSedes,
    loteImprimible, valeImprimible, expandedSols, toggleSolicitudDetalle,
    loteResultadoModal, setLoteResultadoModal, loteItemsResultado, resultadoTipo, setResultadoTipo,
    itemsDanosMap, setItemsDanosMap, observacionesResultado, setObservacionesResultado,
    todosDepartamentos, opDepartamento, setOpDepartamento, opEscuelaBusqueda, setOpEscuelaBusqueda,
    opFechaSalida, setOpFechaSalida, opDetalleDepto, setOpDetalleDepto, opEntregas, setOpEntregas,
    loadingOp, savingOp, loteDespachoModal, setLoteDespachoModal,
    fechaDespachoReal, setFechaDespachoReal, obsDespacho, setObsDespacho,
    anioActual, totalEscuelasConCarga, totalSolicitudesConCarga, escuelasSede, resumenEgresos,
    handlePrintLote, handlePrintVale, abrirModalResultado, handleGuardarResultadoEntrega,
    handleConfirmarDespachoLote, handleConfirmarEnvioOperadorDirecto, buscarEscuelasOperador,
    verDetalleSeguimiento, verDetalleZona, handleQtyChange, handleConfirmarEgresoMultiple,
    verDetalleDepartamento, handleConfirmarEgresoDepartamento, handleEntregarSede,
  }
}
