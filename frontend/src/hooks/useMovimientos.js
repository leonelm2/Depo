import { useState, useEffect, useRef, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import { getTodayStr, isCivico } from '../components/movimientos/movimientosHelpers'
import {
  executeEgresoSubmit,
  executeIngresoSubmit,
  executeDevolucionSubmit,
  executeDeleteMovimiento,
  fetchList,
  fetchFiltered,
} from '../components/movimientos/movimientosActions'

export function useMovimientos() {
  const { token, hasPermission, user } = useAuth()
  const [movimientos, setMovimientos] = useState([])
  const [productos, setProductos] = useState([])
  const [instituciones, setInstituciones] = useState([])
  const [depositos, setDepositos] = useState([])
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [ingresoModalOpen, setIngresoModalOpen] = useState(false)
  const [egresoModalOpen, setEgresoModalOpen] = useState(false)
  const [devolucionModalOpen, setDevolucionModalOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  // Floating selector modals states
  const [egresoInstModalOpen, setEgresoInstModalOpen] = useState(false)
  const [egresoProdModalOpen, setEgresoProdModalOpen] = useState(false)
  const [ingresoProdModalOpen, setIngresoProdModalOpen] = useState(false)
  const [devolucionProdModalOpen, setDevolucionProdModalOpen] = useState(false)
  const [devolucionInstModalOpen, setDevolucionInstModalOpen] = useState(false)

  // Edición de movimiento
  const [editMovimiento, setEditMovimiento] = useState(null)

  // Detalle modal
  const [detalleModalOpen, setDetalleModalOpen] = useState(false)
  const [detalleData, setDetalleData] = useState(null)
  const [detalleImagenes, setDetalleImagenes] = useState([])

  // Egreso state
  const [egresoInst, setEgresoInst] = useState('')
  const [egresoCargo, setEgresoCargo] = useState('')
  const [egresoNivel, setEgresoNivel] = useState('')
  const [egresoMotivo, setEgresoMotivo] = useState('')
  const [egresoFechaPedido, setEgresoFechaPedido] = useState(getTodayStr)
  const [egresoFechaSalidaCamion, setEgresoFechaSalidaCamion] = useState(getTodayStr)
  const [loteEgreso, setLoteEgreso] = useState([])
  const [egresoItem, setEgresoItem] = useState({ productoNombre: '', cantidad: '', estado: 'nuevo' })

  // Egreso Centro Cívico state
  const [egresoTipoDestinoCivico, setEgresoTipoDestinoCivico] = useState('dependencia')
  const [egresoDependencia, setEgresoDependencia] = useState('')
  const [egresoDependenciaOtra, setEgresoDependenciaOtra] = useState('')
  const [egresoPisoOficina, setEgresoPisoOficina] = useState('')
  const [egresoPersonaRecibe, setEgresoPersonaRecibe] = useState('')

  // Ingreso state
  const [ingresoMotivo, setIngresoMotivo] = useState('')
  const [ingresoFoto, setIngresoFoto] = useState(null)
  const [loteIngreso, setLoteIngreso] = useState([])
  const [ingresoItem, setIngresoItem] = useState({ productoId: '', cantidad: '', estado: 'nuevo', fechaVencimiento: '', proveedorId: '' })
  const [proveedores, setProveedores] = useState([])

  // Devolucion state
  const [devolucionInst, setDevolucionInst] = useState('')
  const [devolucionMotivo, setDevolucionMotivo] = useState('')
  const [devolucionMantenerReserva, setDevolucionMantenerReserva] = useState(false)
  const [loteDevolucion, setLoteDevolucion] = useState([])
  const [devolucionItem, setDevolucionItem] = useState({ productoNombre: '', cantidad: '', estado: 'bueno' })
  const [devolucionImagenes, setDevolucionImagenes] = useState([])

  // Filtros para la lista de movimientos
  const [filterDesde, setFilterDesde] = useState('')
  const [filterHasta, setFilterHasta] = useState('')
  const [filterTipo, setFilterTipo] = useState('')
  const [filterUsuario, setFilterUsuario] = useState('')
  const [filterProveedor, setFilterProveedor] = useState('')

  // Historial tab
  const [historialTab, setHistorialTab] = useState('movimientos')
  const [bajas, setBajas] = useState([])
  const [filterBajaDesde, setFilterBajaDesde] = useState('')
  const [filterBajaHasta, setFilterBajaHasta] = useState('')
  const [filterBajaDeposito, setFilterBajaDeposito] = useState('')
  const [fotoModalUrl, setFotoModalUrl] = useState(null)

  // Depositos
  const [ingresoDeposito, setIngresoDeposito] = useState('')
  const [egresoDeposito, setEgresoDeposito] = useState('')
  const [devolucionDeposito, setDevolucionDeposito] = useState('')
  const [transfer, setTransfer] = useState({ productoId: '', origenId: '', destinoId: '', cantidad: '' })

  const printRef = useRef(null)
  const canCreate = hasPermission('movimientos.create') && user?.role !== 'master'
  const isOperadorCivico = user?.role === 'operador_civico'
  const isOperadorDeposito = user?.role === 'operador'
  const esJefeDeposito = user?.role === 'jefe_deposito' || user?.role === 'admin' || user?.role === 'master'

  const loadProductos = async () => {
    const items = await fetchList('/api/productos', 'productos', token)
    if (items) setProductos(items)
  }

  const loadMovimientos = async (opts = {}) => {
    const items = await fetchFiltered('/api/movimientos', {
      tipo: opts.tipo ?? filterTipo,
      desde: opts.desde ?? filterDesde,
      hasta: opts.hasta ?? filterHasta,
      usuario: opts.usuario ?? filterUsuario,
      proveedor: opts.proveedor ?? filterProveedor,
    }, 'movimientos', token)
    if (items) setMovimientos(items)
  }

  const handleDeleteMovimiento = (idMovimiento) =>
    executeDeleteMovimiento({
      token, idMovimiento, setMsg,
      onSuccess: () => { setDetalleModalOpen(false); loadMovimientos() }
    })

  const handleEditSaved = (data) => {
    setDetalleModalOpen(false)
    const sinCambios = data?.cambios && Object.keys(data.cambios).length === 0
    setMsg({ text: sinCambios ? 'No se detectaron cambios en el movimiento' : 'Movimiento actualizado correctamente', type: 'success' })
    loadMovimientos(); loadProductos()
  }

  const loadInstituciones = async () => {
    const items = await fetchList('/api/instituciones/public/list', 'instituciones')
    if (items) setInstituciones(items)
  }

  const loadDepositos = async () => {
    const items = await fetchList('/api/depositos', 'depositos', token)
    if (items) setDepositos(items)
  }

  const loadProveedores = async () => {
    const items = await fetchList('/api/proveedores', 'proveedores', token)
    if (items) setProveedores(items)
  }

  const loadBajas = async (opts = {}) => {
    const items = await fetchFiltered('/api/movimientos/bajas', {
      desde: opts.desde ?? filterBajaDesde,
      hasta: opts.hasta ?? filterBajaHasta,
      id_deposito: opts.id_deposito ?? filterBajaDeposito,
    }, 'bajas', token)
    if (items) setBajas(items)
  }

  useEffect(() => {
    loadProductos()
    loadMovimientos()
    loadInstituciones()
    loadDepositos()
    loadProveedores()
    loadBajas()
  }, [])

  const depositosDisponibles = useMemo(() => {
    if (isOperadorCivico) {
      const civ = depositos.filter(isCivico)
      return civ.length > 0 ? civ : [{ id: 2, nombre: 'Depósito Centro Cívico', ubicacion: 'Centro Cívico', tipo: 'centro_civico' }]
    }
    if (esJefeDeposito) {
      return depositos.length > 0 ? depositos : [{ id: 1, nombre: 'Depósito Central', ubicacion: 'Casa Central', tipo: 'central' }]
    }
    const centr = depositos.filter(d =>
      (d.tipo || d.tipo_deposito) === 'central' || String(d.id) === '1' || String(d.nombre).toLowerCase().includes('central')
    )
    return centr.length > 0 ? centr : [{ id: 1, nombre: 'Depósito Central', ubicacion: 'Casa Central', tipo: 'central' }]
  }, [depositos, isOperadorCivico, esJefeDeposito])

  useEffect(() => {
    const defaultId = String(depositosDisponibles[0]?.id || (isOperadorCivico ? 2 : 1))
    if (!depositosDisponibles.some(d => String(d.id) === String(egresoDeposito))) setEgresoDeposito(defaultId)
    if (!depositosDisponibles.some(d => String(d.id) === String(ingresoDeposito))) setIngresoDeposito(defaultId)
    if (!depositosDisponibles.some(d => String(d.id) === String(devolucionDeposito))) setDevolucionDeposito(defaultId)
  }, [depositosDisponibles, egresoModalOpen, ingresoModalOpen, devolucionModalOpen, isOperadorCivico])

  const egresoDepositoObj = useMemo(
    () => depositosDisponibles.find(d => String(d.id) === String(egresoDeposito)),
    [depositosDisponibles, egresoDeposito]
  )
  const usaFlujoCivico = isOperadorCivico || (esJefeDeposito && isCivico(egresoDepositoObj))

  useEffect(() => {
    setDetalleImagenes([])
    if (!detalleModalOpen || !detalleData?.productos) return
    const ingresos = detalleData.productos.filter(p => p.tipo === 'ingreso' && p.id)
    if (ingresos.length === 0) return
    let cancelado = false
    Promise.all(ingresos.map(p =>
      apiFetch(`/api/movimientos/${p.id}`, { token })
        .then(r => (r.ok ? r.json() : null))
        .then(d => d?.movimiento?.imagenes || [])
        .catch(() => [])
    )).then(listas => { if (!cancelado) setDetalleImagenes(listas.flat()) })
    return () => { cancelado = true }
  }, [detalleModalOpen, detalleData, token])

  useEffect(() => {
    const match = instituciones.find(i => i.nombre.toLowerCase() === egresoInst.trim().toLowerCase())
    setEgresoNivel(match?.nivel_educativo || '')
  }, [egresoInst, instituciones])

  const findProducto = (nombre) =>
    productos.find(p => p.nombre.toLowerCase().trim() === (nombre || '').toLowerCase().trim())

  const getStockDisponibleProducto = (prod, depId) => {
    if (!prod) return 0
    if (isOperadorCivico) return Number(prod.stock_centro_civico ?? 0)
    if (depId) {
      const dep = depositos.find(d => String(d.id) === String(depId))
      if (isCivico(dep)) return Number(prod.stock_centro_civico ?? 0)
      if (dep?.tipo === 'capsula') return Number(prod.stock_capsula ?? 0)
    }
    return Number(prod.stock_central ?? prod.stock_actual ?? 0)
  }

  const productosParaEgreso = useMemo(() => {
    if (isOperadorCivico) {
      return productos.filter(p => Number(p.stock_centro_civico ?? p.stock_total ?? 0) > 0)
    }
    return productos
  }, [productos, isOperadorCivico])

  const addToEgreso = () => {
    const producto = findProducto(egresoItem.productoNombre)
    if (!producto) return setMsg({ text: 'Seleccione un producto válido de la lista', type: 'error' })
    const stockDisp = getStockDisponibleProducto(producto, egresoDeposito)
    const nombreDep = usaFlujoCivico
      ? 'Centro Cívico'
      : (depositos.find(d => String(d.id) === String(egresoDeposito))?.nombre || 'Depósito Central')
    if (stockDisp <= 0) {
      return setMsg({ text: `🚨 ATENCIÓN: No hay stock disponible de "${producto.nombre}" en ${nombreDep} (Stock: 0)`, type: 'error' })
    }
    const cantidad = parseInt(egresoItem.cantidad, 10)
    if (!cantidad || cantidad <= 0) return setMsg({ text: 'Ingrese una cantidad válida mayor a 0', type: 'error' })
    const yaAgregado = loteEgreso
      .filter(item => item.producto_id === producto.id)
      .reduce((sum, item) => sum + Number(item.cantidad || 0), 0)
    if (cantidad + yaAgregado > stockDisp) {
      return setMsg({ text: `⚠️ La cantidad total a egresar (${cantidad + yaAgregado}) supera el stock disponible en ${nombreDep} (${stockDisp} ${producto.unidad_medida || 'unidades'})`, type: 'error' })
    }
    setLoteEgreso(prev => [...prev, {
      producto_id: producto.id,
      nombre: producto.nombre,
      cantidad,
      estado: egresoItem.estado,
      stock_disponible: stockDisp,
      unidad_medida: producto.unidad_medida || 'unidad'
    }])
    setEgresoItem({ productoNombre: '', cantidad: '', estado: 'nuevo' })
    setMsg({ text: '', type: '' })
  }

  const removeFromEgreso = (index) => setLoteEgreso(prev => prev.filter((_, i) => i !== index))

  const handleEgresoSubmit = async (e) => {
    e.preventDefault()
    setMsg({ text: '', type: '' })
    if (loteEgreso.length === 0) { setMsg({ text: 'Agregue al menos un producto al egreso', type: 'error' }); return }
    setIsLoading(true)
    try {
      await executeEgresoSubmit({
        token, loteEgreso, depositos, egresoInst, egresoDeposito, instituciones,
        egresoCargo, egresoFechaPedido, egresoFechaSalidaCamion, egresoMotivo,
        isOperadorCivico, usaFlujoCivico, egresoTipoDestinoCivico, egresoDependencia, egresoDependenciaOtra,
        egresoPisoOficina, egresoPersonaRecibe, setMsg,
        onSuccessCivicoEscuela: (instNombre) => {
          setEgresoInst(''); setEgresoNivel(''); setEgresoCargo(''); setEgresoPersonaRecibe('')
          setEgresoMotivo(''); setEgresoFechaPedido(getTodayStr()); setEgresoFechaSalidaCamion(getTodayStr())
          setLoteEgreso([]); setEgresoModalOpen(false)
          setMsg({ text: `Egreso a escuela "${instNombre}" registrado correctamente`, type: 'success' })
          loadMovimientos(); loadProductos()
        },
        onSuccessCivicoDependencia: () => {
          setEgresoDependencia(''); setEgresoDependenciaOtra(''); setEgresoPisoOficina('')
          setEgresoPersonaRecibe(''); setEgresoCargo(''); setEgresoMotivo('')
          setEgresoFechaPedido(getTodayStr()); setLoteEgreso([]); setEgresoModalOpen(false)
          setMsg({ text: 'Egreso a dependencia registrado correctamente', type: 'success' })
          loadMovimientos(); loadProductos()
        },
        onSuccessEgreso: (clearDep) => {
          setEgresoInst(''); setEgresoCargo(''); setEgresoNivel(''); setEgresoMotivo('')
          setEgresoFechaPedido(getTodayStr()); setEgresoFechaSalidaCamion(getTodayStr()); setLoteEgreso([])
          if (clearDep) setEgresoDeposito('')
          setEgresoModalOpen(false)
          setMsg({ text: 'Egreso registrado correctamente', type: 'success' })
          loadMovimientos(); loadProductos()
        },
        onSuccessTraslado: () => {
          setEgresoInst(''); setEgresoMotivo(''); setLoteEgreso([]); setEgresoDeposito('')
          setEgresoModalOpen(false)
          setMsg({ text: 'Traslado registrado correctamente', type: 'success' })
          loadMovimientos(); loadProductos()
        }
      })
    } finally {
      setIsLoading(false)
    }
  }

  const handleEstadoEgresoChange = async (idMovimiento, nuevoEstado) => {
    if (!confirm(`¿Estás seguro de cambiar el estado del egreso a ${nuevoEstado}?`)) return
    setIsLoading(true)
    try {
      const res = await apiFetch(`/api/depositos/egreso/${idMovimiento}/estado`, {
        method: 'PUT', token, body: JSON.stringify({ nuevo_estado: nuevoEstado })
      })
      if (res.ok) {
        setMsg({ text: `Estado cambiado a ${nuevoEstado}`, type: 'success' })
        loadMovimientos(); loadProductos()
      } else {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'Error al cambiar estado', type: 'error' })
      }
    } catch {
      setMsg({ text: 'Error de red', type: 'error' })
    } finally {
      setIsLoading(false)
    }
  }

  const addToIngreso = () => {
    const productoId = parseInt(ingresoItem.productoId, 10)
    const producto = productos.find(p => p.id === productoId)
    if (!producto) return setMsg({ text: 'Seleccione un producto válido', type: 'error' })
    const cantidad = parseInt(ingresoItem.cantidad)
    if (!cantidad || cantidad <= 0) return setMsg({ text: 'Ingrese una cantidad válida', type: 'error' })
    setLoteIngreso(prev => [...prev, {
      producto_id: producto.id, nombre: producto.nombre, cantidad,
      estado: ingresoItem.estado, fecha_vencimiento: ingresoItem.fechaVencimiento || null,
      proveedor_id: ingresoItem.proveedorId || null
    }])
    setIngresoItem({ productoId: '', cantidad: '', estado: 'nuevo', fechaVencimiento: '', proveedorId: '' })
    setMsg({ text: '', type: '' })
  }

  const removeFromIngreso = (index) => setLoteIngreso(prev => prev.filter((_, i) => i !== index))

  const handleIngresoSubmit = async (e) => {
    e.preventDefault()
    setMsg({ text: '', type: '' })
    if (loteIngreso.length === 0) { setMsg({ text: 'Agregue al menos un producto al ingreso', type: 'error' }); return }
    setIsLoading(true)
    try {
      await executeIngresoSubmit({
        token, loteIngreso, ingresoDeposito, ingresoMotivo, ingresoFoto, setMsg,
        onSuccess: () => {
          setIngresoMotivo(''); setIngresoFoto(null); setLoteIngreso([]); setIngresoDeposito(''); setIngresoModalOpen(false)
          setMsg({ text: 'Ingreso registrado correctamente', type: 'success' })
          loadMovimientos(); loadProductos()
        }
      })
    } finally {
      setIsLoading(false)
    }
  }

  const addToDevolucion = () => {
    const producto = findProducto(devolucionItem.productoNombre.trim())
    if (!producto) return setMsg({ text: 'Seleccione un producto válido del catálogo', type: 'error' })
    const cantidad = parseInt(devolucionItem.cantidad)
    if (!cantidad || cantidad <= 0) return setMsg({ text: 'Ingrese una cantidad válida', type: 'error' })
    setLoteDevolucion(prev => [...prev, {
      producto_id: producto.id, nombre: producto.nombre, cantidad, estado: devolucionItem.estado
    }])
    setDevolucionItem({ productoNombre: '', cantidad: '', estado: 'bueno' })
    setMsg({ text: '', type: '' })
  }

  const removeFromDevolucion = (index) => setLoteDevolucion(prev => prev.filter((_, i) => i !== index))
  const updateDevolucionItem = (index, field, value) =>
    setLoteDevolucion(prev => prev.map((item, i) => i === index ? { ...item, [field]: value } : item))

  const handleDevolucionSubmit = async (e) => {
    e.preventDefault()
    setMsg({ text: '', type: '' })
    if (loteDevolucion.length === 0) { setMsg({ text: 'Agregue al menos un producto a la devolución', type: 'error' }); return }
    const instMatch = instituciones.find(i => i.nombre.toLowerCase() === devolucionInst.trim().toLowerCase())
    setIsLoading(true)
    try {
      await executeDevolucionSubmit({
        token, loteDevolucion, devolucionDeposito, devolucionMotivo, devolucionMantenerReserva, instMatch, devolucionImagenes, setMsg,
        onSuccess: () => {
          setDevolucionMotivo(''); setDevolucionInst(''); setDevolucionMantenerReserva(false)
          setLoteDevolucion([]); setDevolucionImagenes([]); setDevolucionDeposito(''); setDevolucionModalOpen(false)
          setMsg({ text: 'Devolución registrada correctamente', type: 'success' })
          loadMovimientos(); loadProductos()
        }
      })
    } finally {
      setIsLoading(false)
    }
  }

  const openDevolucionModal = (group) => {
    const first = group.items[0]
    setDevolucionInst(first.institucion_nombre || '')
    setDevolucionDeposito(String(first.id_deposito || depositosDisponibles[0]?.id || 1))
    setDevolucionMantenerReserva(false)
    setLoteDevolucion(group.items.map(item => ({
      producto_id: item.id_producto, nombre: item.producto_nombre, cantidad: item.cantidad, estado: 'bueno'
    })))
    setDevolucionModalOpen(true)
  }

  return {
    user, movimientos, productos, productosParaEgreso, instituciones, depositos, depositosDisponibles, proveedores, bajas,
    msg, setMsg, isLoading, canCreate, isOperadorCivico, isOperadorDeposito, usaFlujoCivico, printRef,
    ingresoModalOpen, setIngresoModalOpen, egresoModalOpen, setEgresoModalOpen,
    devolucionModalOpen, setDevolucionModalOpen,
    egresoInstModalOpen, setEgresoInstModalOpen, egresoProdModalOpen, setEgresoProdModalOpen,
    ingresoProdModalOpen, setIngresoProdModalOpen, devolucionProdModalOpen, setDevolucionProdModalOpen,
    devolucionInstModalOpen, setDevolucionInstModalOpen,
    detalleModalOpen, setDetalleModalOpen, detalleData, setDetalleData, detalleImagenes,
    egresoInst, setEgresoInst, egresoCargo, setEgresoCargo, egresoNivel, setEgresoNivel,
    egresoMotivo, setEgresoMotivo, egresoFechaPedido, setEgresoFechaPedido,
    egresoFechaSalidaCamion, setEgresoFechaSalidaCamion, loteEgreso, egresoItem, setEgresoItem,
    egresoTipoDestinoCivico, setEgresoTipoDestinoCivico, egresoDependencia, setEgresoDependencia,
    egresoDependenciaOtra, setEgresoDependenciaOtra, egresoPisoOficina, setEgresoPisoOficina,
    egresoPersonaRecibe, setEgresoPersonaRecibe,
    egresoDeposito, setEgresoDeposito, addToEgreso, removeFromEgreso, handleEgresoSubmit, handleEstadoEgresoChange,
    ingresoMotivo, setIngresoMotivo, ingresoFoto, setIngresoFoto, loteIngreso, ingresoItem, setIngresoItem,
    ingresoDeposito, setIngresoDeposito, addToIngreso, removeFromIngreso, handleIngresoSubmit,
    devolucionInst, setDevolucionInst, devolucionMotivo, setDevolucionMotivo,
    devolucionMantenerReserva, setDevolucionMantenerReserva, loteDevolucion,
    devolucionItem, setDevolucionItem, devolucionDeposito, setDevolucionDeposito,
    devolucionImagenes, setDevolucionImagenes,
    addToDevolucion, removeFromDevolucion, updateDevolucionItem, handleDevolucionSubmit, openDevolucionModal,
    filterDesde, setFilterDesde, filterHasta, setFilterHasta, filterTipo, setFilterTipo,
    filterUsuario, setFilterUsuario, filterProveedor, setFilterProveedor,
    historialTab, setHistorialTab, filterBajaDesde, setFilterBajaDesde,
    filterBajaHasta, setFilterBajaHasta, filterBajaDeposito, setFilterBajaDeposito,
    fotoModalUrl, setFotoModalUrl, transfer, setTransfer,
    loadProductos, loadMovimientos, loadBajas, findProducto, getStockDisponibleProducto, handleDeleteMovimiento,
    editMovimiento, setEditMovimiento, handleEditSaved, token
  }
}
