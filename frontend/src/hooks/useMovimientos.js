import { useState, useEffect, useRef, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import { getTodayStr, buildMockMovimientos } from '../components/movimientos/movimientosHelpers'
import {
  executeEgresoSubmit,
  executeIngresoSubmit,
  executeDevolucionSubmit
} from '../components/movimientos/movimientosActions'

export function useMovimientos() {
  const { token, hasPermission } = useAuth()
  const [movimientos, setMovimientos] = useState([])
  const [productos, setProductos] = useState([])
  const [instituciones, setInstituciones] = useState([])
  const [depositos, setDepositos] = useState([])
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [ingresoModalOpen, setIngresoModalOpen] = useState(false)
  const [egresoModalOpen, setEgresoModalOpen] = useState(false)
  const [devolucionModalOpen, setDevolucionModalOpen] = useState(false)
  const [retirarPedidoModalOpen, setRetirarPedidoModalOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)

  // Floating selector modals states
  const [egresoInstModalOpen, setEgresoInstModalOpen] = useState(false)
  const [egresoProdModalOpen, setEgresoProdModalOpen] = useState(false)
  const [ingresoProdModalOpen, setIngresoProdModalOpen] = useState(false)
  const [devolucionProdModalOpen, setDevolucionProdModalOpen] = useState(false)
  const [devolucionInstModalOpen, setDevolucionInstModalOpen] = useState(false)

  // Detalle modal
  const [detalleModalOpen, setDetalleModalOpen] = useState(false)
  const [detalleData, setDetalleData] = useState(null)

  // Egreso state
  const [egresoInst, setEgresoInst] = useState('')
  const [egresoCargo, setEgresoCargo] = useState('')
  const [egresoNivel, setEgresoNivel] = useState('')
  const [egresoMotivo, setEgresoMotivo] = useState('')
  const [egresoFechaPedido, setEgresoFechaPedido] = useState(getTodayStr)
  const [egresoFechaSalidaCamion, setEgresoFechaSalidaCamion] = useState(getTodayStr)
  const [loteEgreso, setLoteEgreso] = useState([])
  const [egresoItem, setEgresoItem] = useState({ productoNombre: '', cantidad: '', estado: 'nuevo' })

  // Ingreso state
  const [ingresoMotivo, setIngresoMotivo] = useState('')
  const [loteIngreso, setLoteIngreso] = useState([])
  const [ingresoItem, setIngresoItem] = useState({ productoId: '', cantidad: '', estado: 'nuevo', fechaVencimiento: '', proveedorId: '' })
  const [proveedores, setProveedores] = useState([])

  // Devolucion state
  const [devolucionInst, setDevolucionInst] = useState('')
  const [devolucionMotivo, setDevolucionMotivo] = useState('')
  const [devolucionMantenerReserva, setDevolucionMantenerReserva] = useState(false)
  const [loteDevolucion, setLoteDevolucion] = useState([])
  const [devolucionItem, setDevolucionItem] = useState({ productoNombre: '', cantidad: '', estado: 'bueno' })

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
  const canCreate = hasPermission('movimientos.create')

  const loadProductos = async () => {
    try {
      const res = await apiFetch('/api/productos', { token })
      if (res.ok) {
        const data = await res.json()
        setProductos(data.productos || [])
      }
    } catch { /* ignore */ }
  }

  const loadMovimientos = async (opts = {}) => {
    try {
      const q = new URLSearchParams()
      const tipoVal = opts.tipo ?? filterTipo
      const desdeVal = opts.desde ?? filterDesde
      const hastaVal = opts.hasta ?? filterHasta
      const usuarioVal = opts.usuario ?? filterUsuario
      const proveedorVal = opts.proveedor ?? filterProveedor

      if (tipoVal) q.append('tipo', tipoVal)
      if (desdeVal) q.append('desde', desdeVal)
      if (hastaVal) q.append('hasta', hastaVal)
      if (usuarioVal) q.append('usuario', usuarioVal)
      if (proveedorVal) q.append('proveedor', proveedorVal)

      const qs = q.toString() ? `?${q.toString()}` : ''
      const res = await apiFetch(`/api/movimientos${qs}`, { token })
      if (res.ok) {
        const data = await res.json()
        const realMovimientos = data.movimientos || []
        const mockMovimientos = buildMockMovimientos()
        const combinados = [...mockMovimientos, ...realMovimientos].sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
        setMovimientos(combinados)
      }
    } catch { /* ignore */ }
  }

  const loadInstituciones = async () => {
    try {
      const res = await apiFetch('/api/instituciones/public/list')
      if (res.ok) {
        const data = await res.json()
        setInstituciones(data.instituciones || [])
      }
    } catch { /* ignore */ }
  }

  const loadDepositos = async () => {
    try {
      const res = await apiFetch('/api/depositos', { token })
      if (res.ok) {
        const data = await res.json()
        setDepositos(data.depositos || [])
      }
    } catch { /* ignore */ }
  }

  const loadProveedores = async () => {
    try {
      const res = await apiFetch('/api/proveedores', { token })
      if (res.ok) {
        const data = await res.json()
        setProveedores(data.proveedores || [])
      }
    } catch { /* ignore */ }
  }

  const loadBajas = async (opts = {}) => {
    try {
      const q = new URLSearchParams()
      const desdeVal = opts.desde ?? filterBajaDesde
      const hastaVal = opts.hasta ?? filterBajaHasta
      const depVal = opts.id_deposito ?? filterBajaDeposito

      if (desdeVal) q.append('desde', desdeVal)
      if (hastaVal) q.append('hasta', hastaVal)
      if (depVal) q.append('id_deposito', depVal)

      const qs = q.toString() ? `?${q.toString()}` : ''
      const res = await apiFetch(`/api/movimientos/bajas${qs}`, { token })
      if (res.ok) {
        const data = await res.json()
        setBajas(data.bajas || [])
      }
    } catch { /* ignore */ }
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
    const filtrados = depositos.filter(d =>
      (d.tipo || d.tipo_deposito) === 'central' || String(d.id) === '1' || String(d.nombre).toLowerCase().includes('central')
    )
    return filtrados.length > 0 ? filtrados : [{ id: 1, nombre: 'Depósito Central', ubicacion: 'Casa Central' }]
  }, [depositos])

  useEffect(() => {
    const centralId = String(depositosDisponibles[0]?.id || 1)
    if (egresoDeposito !== centralId) setEgresoDeposito(centralId)
    if (ingresoDeposito !== centralId) setIngresoDeposito(centralId)
    if (devolucionDeposito !== centralId) setDevolucionDeposito(centralId)
  }, [depositosDisponibles, egresoModalOpen, ingresoModalOpen, devolucionModalOpen])

  useEffect(() => {
    const match = instituciones.find(i => i.nombre.toLowerCase() === egresoInst.trim().toLowerCase())
    setEgresoNivel(match?.nivel_educativo || '')
  }, [egresoInst, instituciones])

  const findProducto = (nombre) =>
    productos.find(p => p.nombre.toLowerCase().trim() === (nombre || '').toLowerCase().trim())

  const addToEgreso = () => {
    const producto = findProducto(egresoItem.productoNombre)
    if (!producto) return setMsg({ text: 'Seleccione un producto válido de la lista', type: 'error' })
    const stockDisp = Number(producto.stock_central ?? producto.stock_actual ?? 0)
    if (stockDisp <= 0) {
      return setMsg({ text: `🚨 ATENCIÓN: No hay stock disponible de "${producto.nombre}" en Depósito Central (Stock: 0)`, type: 'error' })
    }
    const cantidad = parseInt(egresoItem.cantidad, 10)
    if (!cantidad || cantidad <= 0) return setMsg({ text: 'Ingrese una cantidad válida mayor a 0', type: 'error' })
    if (cantidad > stockDisp) {
      return setMsg({ text: `⚠️ La cantidad a egresar (${cantidad}) supera el stock disponible en Depósito Central (${stockDisp} ${producto.unidad_medida || 'unidades'})`, type: 'error' })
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
        egresoCargo, egresoFechaPedido, egresoFechaSalidaCamion, egresoMotivo, setMsg,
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
        token, loteIngreso, ingresoDeposito, ingresoMotivo, setMsg,
        onSuccess: () => {
          setIngresoMotivo(''); setLoteIngreso([]); setIngresoDeposito(''); setIngresoModalOpen(false)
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
        token, loteDevolucion, devolucionDeposito, devolucionMotivo, devolucionMantenerReserva, instMatch, setMsg,
        onSuccess: () => {
          setDevolucionMotivo(''); setDevolucionInst(''); setDevolucionMantenerReserva(false)
          setLoteDevolucion([]); setDevolucionDeposito(''); setDevolucionModalOpen(false)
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
    movimientos, productos, instituciones, depositos, depositosDisponibles, proveedores, bajas,
    msg, setMsg, isLoading, canCreate, printRef,
    ingresoModalOpen, setIngresoModalOpen, egresoModalOpen, setEgresoModalOpen,
    devolucionModalOpen, setDevolucionModalOpen, retirarPedidoModalOpen, setRetirarPedidoModalOpen,
    egresoInstModalOpen, setEgresoInstModalOpen, egresoProdModalOpen, setEgresoProdModalOpen,
    ingresoProdModalOpen, setIngresoProdModalOpen, devolucionProdModalOpen, setDevolucionProdModalOpen,
    devolucionInstModalOpen, setDevolucionInstModalOpen,
    detalleModalOpen, setDetalleModalOpen, detalleData, setDetalleData,
    egresoInst, setEgresoInst, egresoCargo, setEgresoCargo, egresoNivel, setEgresoNivel,
    egresoMotivo, setEgresoMotivo, egresoFechaPedido, setEgresoFechaPedido,
    egresoFechaSalidaCamion, setEgresoFechaSalidaCamion, loteEgreso, egresoItem, setEgresoItem,
    egresoDeposito, addToEgreso, removeFromEgreso, handleEgresoSubmit, handleEstadoEgresoChange,
    ingresoMotivo, setIngresoMotivo, loteIngreso, ingresoItem, setIngresoItem, ingresoDeposito,
    addToIngreso, removeFromIngreso, handleIngresoSubmit,
    devolucionInst, setDevolucionInst, devolucionMotivo, setDevolucionMotivo,
    devolucionMantenerReserva, setDevolucionMantenerReserva, loteDevolucion,
    devolucionItem, setDevolucionItem, devolucionDeposito,
    addToDevolucion, removeFromDevolucion, updateDevolucionItem, handleDevolucionSubmit, openDevolucionModal,
    filterDesde, setFilterDesde, filterHasta, setFilterHasta, filterTipo, setFilterTipo,
    filterUsuario, setFilterUsuario, filterProveedor, setFilterProveedor,
    historialTab, setHistorialTab, filterBajaDesde, setFilterBajaDesde,
    filterBajaHasta, setFilterBajaHasta, filterBajaDeposito, setFilterBajaDeposito,
    fotoModalUrl, setFotoModalUrl, transfer, setTransfer,
    loadProductos, loadMovimientos, loadBajas, findProducto
  }
}
