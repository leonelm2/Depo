import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch, API_URL } from '../api'
import ProductSelectorModal from './ui/ProductSelectorModal'
import ActionIcon from './ui/ActionIcon'
import BajaRegistroModal from './bajas/BajaRegistroModal'
import BajasHistoryTable from './bajas/BajasHistoryTable'
import {
  BajaFotoModal,
  BajaHistorialModal,
  printBajasReport,
} from './bajas/BajaDetailModals'

export default function Bajas() {
  const { token, hasPermission, user } = useAuth()
  const [bajas, setBajas] = useState([])
  const [productos, setProductos] = useState([])
  const [depositos, setDepositos] = useState([])
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [loading, setLoading] = useState(false)

  const isOperadorCivico = user?.role === 'operador_civico'
  const isOperadorDeposito = user?.role === 'operador'
  const esJefeDeposito = (user?.role === 'jefe_deposito' || user?.role === 'admin') && user?.role !== 'master'

  const isCivico = (d) => {
    if (!d) return false
    const tipo = (d.tipo || d.tipo_deposito || '').toLowerCase()
    const nombre = (d.nombre || '').toLowerCase()
    return tipo === 'centro_civico' || nombre.includes('civico') || nombre.includes('cívico')
  }

  const depositosBajaDisponibles = depositos.filter(d => {
    if (isOperadorCivico) return isCivico(d)
    if (isOperadorDeposito) return !isCivico(d)
    return true
  })

  // Selector modal
  const [prodModalOpen, setProdModalOpen] = useState(false)

  // Filtros
  const [filterDeposito, setFilterDeposito] = useState('')
  const [filterProducto, setFilterProducto] = useState('')
  const [filterDesde, setFilterDesde] = useState('')
  const [filterHasta, setFilterHasta] = useState('')

  // Modal
  const [modalOpen, setModalOpen] = useState(false)
  const [form, setForm] = useState({
    depositoId: '',
    productoId: '',
    totalInspeccionado: '',
    unidadesDanadas: '',
    motivo: '',
    fotoFile: null,
  })
  const [stockDisponible, setStockDisponible] = useState(null)
  const [loadingStock, setLoadingStock] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  // Preview de foto
  const [fotoModalOpen, setFotoModalOpen] = useState(false)
  const [fotoModalSrc, setFotoModalSrc] = useState('')
  const [fotoModalError, setFotoModalError] = useState('')

  // Historial
  const [historyModalOpen, setHistoryModalOpen] = useState(false)
  const [historialBaja, setHistorialBaja] = useState([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  const canCreate = hasPermission('movimientos.create') && user?.role !== 'master'
  const canAuthorize = hasPermission('bajas.authorize') && user?.role !== 'master'

  // ─── Loaders ───
  const loadBajas = useCallback(async (opts = {}) => {
    setLoading(true)
    try {
      const q = new URLSearchParams()
      const dep = opts.id_deposito ?? filterDeposito
      const prod = opts.producto_id ?? filterProducto
      const desde = opts.desde ?? filterDesde
      const hasta = opts.hasta ?? filterHasta

      if (dep) q.append('id_deposito', dep)
      if (prod) q.append('producto_id', prod)
      if (desde) q.append('desde', desde)
      if (hasta) q.append('hasta', hasta)

      const qs = q.toString() ? `?${q.toString()}` : ''
      const res = await apiFetch(`/api/movimientos/bajas${qs}`, { token })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setBajas([])
        setMsg({ text: data.error || 'No se pudo cargar el historial de bajas', type: 'error' })
        return
      }
      const data = await res.json()
      setBajas(data.bajas || [])
      setMsg(prev => prev.type === 'error' ? { text: '', type: '' } : prev)
    } catch {
      setBajas([])
      setMsg({ text: 'Error de red al cargar el historial de bajas', type: 'error' })
    } finally {
      setLoading(false)
    }
  }, [token, filterDeposito, filterProducto, filterDesde, filterHasta])

  const loadProductos = useCallback(async () => {
    try {
      const res = await apiFetch('/api/productos', { token })
      if (res.ok) {
        const data = await res.json()
        setProductos(data.productos || [])
      }
    } catch { /* ignore */ }
  }, [token])

  const loadDepositos = useCallback(async () => {
    try {
      const res = await apiFetch('/api/depositos', { token })
      if (res.ok) {
        const data = await res.json()
        setDepositos(data.depositos || data || [])
      }
    } catch { /* ignore */ }
  }, [token])

  useEffect(() => {
    loadBajas()
    loadProductos()
    loadDepositos()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Cargar stock del depósito cuando cambian depósito o producto
  useEffect(() => {
    if (!form.depositoId || !form.productoId) {
      setStockDisponible(null)
      return
    }
    let cancelled = false
    ;(async () => {
      setLoadingStock(true)
      try {
        const res = await apiFetch(`/api/depositos/${form.depositoId}/stock`, { token })
        if (res.ok && !cancelled) {
          const data = await res.json()
          const items = data.stock || []
          const found = items.find(i => String(i.id) === String(form.productoId))
          setStockDisponible(found ? Number(found.cantidad) : 0)
        }
      } catch { if (!cancelled) setStockDisponible(null) }
      if (!cancelled) setLoadingStock(false)
    })()
    return () => { cancelled = true }
  }, [form.depositoId, form.productoId, token])

  // ─── Handlers ───
  const handleFilterApply = () => loadBajas()
  const handleFilterClear = () => {
    setFilterDeposito('')
    setFilterProducto('')
    setFilterDesde('')
    setFilterHasta('')
    loadBajas({ id_deposito: '', producto_id: '', desde: '', hasta: '' })
  }

  const openModal = () => {
    const defaultDep = depositosBajaDisponibles[0]?.id ? String(depositosBajaDisponibles[0].id) : (isOperadorCivico ? '2' : '1')
    setForm({ depositoId: defaultDep, productoId: '', totalInspeccionado: '', unidadesDanadas: '', motivo: '', fotoFile: null })
    setStockDisponible(null)
    setMsg({ text: '', type: '' })
    setModalOpen(true)
  }

  const unidadesBuenas = () => {
    const total = parseInt(form.totalInspeccionado, 10) || 0
    const danadas = parseInt(form.unidadesDanadas, 10) || 0
    return Math.max(0, total - danadas)
  }

  const validarFormulario = () => {
    if (!form.depositoId) return 'Seleccioná un depósito'
    if (!form.productoId) return 'Seleccioná un producto'
    const total = parseInt(form.totalInspeccionado, 10)
    const danadas = parseInt(form.unidadesDanadas, 10)
    if (!total || total <= 0) return 'El total inspeccionado debe ser mayor a 0'
    if (!danadas || danadas <= 0) return 'Las unidades dañadas deben ser mayor a 0'
    if (danadas > total) return 'Las unidades dañadas no pueden superar el total inspeccionado'
    if (stockDisponible !== null && danadas > stockDisponible) {
      return `Stock insuficiente en el depósito. Disponible: ${stockDisponible}`
    }
    if (!form.motivo.trim()) return 'Indicá el motivo de la baja'
    return null
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const error = validarFormulario()
    if (error) { setMsg({ text: error, type: 'error' }); return }

    if (!form.fotoFile) {
      setMsg({ text: 'La fotografía de evidencia es obligatoria', type: 'error' })
      return
    }

    setSubmitting(true)
    setMsg({ text: '', type: '' })

    const fd = new FormData()
    fd.append('producto_id', form.productoId)
    fd.append('cantidad', parseInt(form.unidadesDanadas, 10))
    fd.append('id_deposito', form.depositoId)
    fd.append('motivo', form.motivo)
    if (form.fotoFile) fd.append('foto', form.fotoFile)

    try {
      const res = await apiFetch('/api/movimientos/baja', {
        method: 'POST',
        token,
        body: fd
      })

      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'Error al registrar la baja', type: 'error' })
        setSubmitting(false)
        return
      }

      setModalOpen(false)
      setMsg({ text: '✅ Baja registrada correctamente', type: 'success' })
      loadBajas()
      loadProductos()
    } catch {
      setMsg({ text: 'Error de red al registrar la baja', type: 'error' })
    }
    setSubmitting(false)
  }

  const handleFotoChange = (e) => {
    setForm(prev => ({ ...prev, fotoFile: e.target.files?.[0] || null }))
  }

  const openFotoModal = (fotoPath) => {
    setFotoModalError('')
    setFotoModalSrc(`${API_URL}${fotoPath}`)
    setFotoModalOpen(true)
  }

  const handleAuthorize = async (id, accion) => {
    if (!window.confirm(`¿Estás seguro de ${accion} esta solicitud de baja?`)) return
    
    setLoading(true)
    try {
      const res = await apiFetch(`/api/movimientos/bajas/${id}/autorizar`, {
        method: 'POST',
        token,
        body: JSON.stringify({ accion }),
        headers: { 'Content-Type': 'application/json' }
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || `Error al ${accion} la baja`, type: 'error' })
      } else {
        setMsg({ text: `Baja ${accion === 'aprobar' ? 'aprobada' : 'rechazada'} correctamente`, type: 'success' })
        loadBajas()
      }
    } catch {
      setMsg({ text: 'Error de red al autorizar la baja', type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  const loadHistorial = async (bajaId) => {
    setLoadingHistory(true)
    setHistoryModalOpen(true)
    try {
      const res = await apiFetch(`/api/movimientos/bajas/${bajaId}/historial`, { token })
      if (res.ok) {
        const data = await res.json()
        setHistorialBaja(data.historial || [])
      } else {
        setHistorialBaja([])
      }
    } catch {
      setHistorialBaja([])
    } finally {
      setLoadingHistory(false)
    }
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0 }}>Bajas y Material Dañado</h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: '0.9rem' }}>
            Registro de mercadería dañada, descartada o dada de baja del stock
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="secondary"
            style={{ width: 'auto', margin: 0, padding: '10px 18px', fontSize: '0.95rem', minHeight: '40px', display: 'flex', alignItems: 'center', gap: 8 }}
            onClick={() => printBajasReport(bajas)}
          >
            <ActionIcon name="imprimir" size={16} />
            Imprimir Reporte
          </button>
          {canCreate && (
            <button
              type="button"
              className="mov-action-btn"
              style={{ width: 'auto', margin: 0, padding: '10px 18px', fontSize: '0.95rem', display: 'inline-flex', alignItems: 'center', gap: 8 }}
              onClick={openModal}
            >
              <ActionIcon name="agregar" size={16} />
              Registrar Baja
            </button>
          )}
        </div>
      </div>

      {/* Mensaje */}
      {msg.text && (
        <div style={{
          padding: '12px 16px',
          borderRadius: 8,
          marginBottom: 16,
          background: msg.type === 'error' ? '#fef2f2' : '#ecfdf5',
          color: msg.type === 'error' ? '#b91c1c' : '#065f46',
          fontWeight: 500,
          fontSize: '0.92rem',
          border: `1px solid ${msg.type === 'error' ? '#fecaca' : '#bbf7d0'}`
        }}>
          {msg.text}
        </div>
      )}

      <BajasHistoryTable
        depositos={depositos}
        productos={productos}
        filterDeposito={filterDeposito}
        setFilterDeposito={setFilterDeposito}
        filterProducto={filterProducto}
        setFilterProducto={setFilterProducto}
        filterDesde={filterDesde}
        setFilterDesde={setFilterDesde}
        filterHasta={filterHasta}
        setFilterHasta={setFilterHasta}
        handleFilterApply={handleFilterApply}
        handleFilterClear={handleFilterClear}
        loading={loading}
        bajas={bajas}
        canAuthorize={canAuthorize}
        openFotoModal={openFotoModal}
        loadHistorial={loadHistorial}
        handleAuthorize={handleAuthorize}
      />

      <BajaRegistroModal
        modalOpen={modalOpen}
        setModalOpen={setModalOpen}
        handleSubmit={handleSubmit}
        form={form}
        setForm={setForm}
        depositosBajaDisponibles={depositosBajaDisponibles}
        esJefeDeposito={esJefeDeposito}
        isOperadorCivico={isOperadorCivico}
        productos={productos}
        setProdModalOpen={setProdModalOpen}
        stockDisponible={stockDisponible}
        loadingStock={loadingStock}
        unidadesBuenas={unidadesBuenas}
        handleFotoChange={handleFotoChange}
        msg={msg}
        submitting={submitting}
      />

      <BajaFotoModal
        fotoModalOpen={fotoModalOpen}
        setFotoModalOpen={setFotoModalOpen}
        fotoModalError={fotoModalError}
        setFotoModalError={setFotoModalError}
        fotoModalSrc={fotoModalSrc}
      />

      <BajaHistorialModal
        historyModalOpen={historyModalOpen}
        setHistoryModalOpen={setHistoryModalOpen}
        loadingHistory={loadingHistory}
        historialBaja={historialBaja}
      />

      {/* Floating Product Selector Modal */}
      <ProductSelectorModal
        isOpen={prodModalOpen}
        onClose={() => setProdModalOpen(false)}
        productos={productos}
        onSelect={(prod) => {
          setForm(prev => ({ ...prev, productoId: String(prod.id) }))
        }}
        selectedId={form.productoId}
        title="Seleccionar Producto para Baja"
      />
    </div>
  )
}
