import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../api'
import PrintButton from '../PrintButton'
import SolicitudesRetiro from '../SolicitudesRetiro'
import DirectivoPedidoAnualHero from './DirectivoPedidoAnualHero'
import DirectivoPedidosModals from './DirectivoPedidosModals'
import DirectivoPedidosTable from './DirectivoPedidosTable'
import { getEstadoVisiblePedido } from './pedidosUtils'

// ============================================================
// Vista Directivo: Solicitud Anual y Solicitud de Refuerzos
// ============================================================
export default function DirectivoPedidos() {
  const { token } = useAuth()
  const [tab, setTab] = useState('anual')
  const [pedidos, setPedidos] = useState([])
  const [kits, setKits] = useState([])
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [form, setForm] = useState({ kit_id: '', cantidad: '1', notas: '', items: {} })
  const [modalOpen, setModalOpen] = useState(false)
  const [pedidoACancelar, setPedidoACancelar] = useState(null)
  const [cancelando, setCancelando] = useState(false)
  const printRef = useRef(null)

  const loadKits = async () => {
    try {
      const res = await apiFetch('/api/pedidos/kits', { token })
      if (res.ok) {
        const data = await res.json()
        setKits(data.kits || [])
      }
    } catch { /* ignore */ }
  }

  const loadPedidos = async () => {
    try {
      const res = await apiFetch('/api/pedidos', { token })
      if (res.ok) {
        const data = await res.json()
        const nextPedidos = data.pedidos || []
        setPedidos(prev => JSON.stringify(prev) === JSON.stringify(nextPedidos) ? prev : nextPedidos)
      }
    } catch { /* ignore */ }
  }

  useEffect(() => {
    let isMounted = true
    loadKits()
    loadPedidos()

    const interval = setInterval(() => {
      if (isMounted && document.visibilityState === 'visible') {
        loadPedidos()
      }
    }, 3000)

    const onFocus = () => {
      if (isMounted) loadPedidos()
    }
    const onVisibility = () => {
      if (isMounted && document.visibilityState === 'visible') loadPedidos()
    }

    window.addEventListener('focus', onFocus)
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      isMounted = false
      clearInterval(interval)
      window.removeEventListener('focus', onFocus)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [token])

  const handleCreate = async (e) => {
    e.preventDefault()
    setMsg({ text: '', type: '' })

    let payload = {
      notas: form.notas.trim() || null,
      tipo: tab,
    }

    if (tab === 'refuerzo') {
      const items = Object.entries(form.items || {})
        .map(([productoId, cantidad]) => ({
          producto_id: parseInt(productoId, 10),
          cantidad: Number(cantidad)
        }))
        .filter((item) => Number.isInteger(item.producto_id) && item.producto_id > 0 && item.cantidad > 0)

      if (items.length === 0) {
        setMsg({ text: 'Debés indicar cantidad para al menos un producto', type: 'error' })
        return
      }

      payload = {
        ...payload,
        items
      }
    } else {
      payload = {
        ...payload,
        kit_id: parseInt(form.kit_id, 10),
        cantidad: parseInt(form.cantidad, 10),
      }
    }

    const res = await apiFetch('/api/pedidos', { token, method: 'POST', body: JSON.stringify(payload) })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      setMsg({ text: data.error || 'No se pudo crear el pedido', type: 'error' })
      return
    }
    setForm({ kit_id: '', cantidad: '1', notas: '', items: {} })
    setModalOpen(false)
    const mensajeCreacion = tab === 'refuerzo'
      ? (data.requiere_licitacion
          ? 'Solicitud creada. Los productos sin stock quedarán derivados a Licitaciones Refuerzos cuando se apruebe.'
          : 'Solicitud creada. El refuerzo podrá atenderse con stock disponible.')
      : 'Pedido creado correctamente'
    setMsg({ text: mensajeCreacion, type: 'success' })
    loadPedidos()
  }

  const handleCancelar = (pedido) => {
    setPedidoACancelar(pedido)
  }

  const confirmarCancelar = async () => {
    if (!pedidoACancelar) return
    setCancelando(true)
    setMsg({ text: '', type: '' })
    try {
      const res = await apiFetch(`/api/pedidos/${pedidoACancelar.id}/cancelar`, { token, method: 'PATCH' })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setMsg({ text: data.error || 'No se pudo cancelar el pedido', type: 'error' })
        return
      }
      setMsg({ text: `Pedido #${pedidoACancelar.id} cancelado correctamente`, type: 'success' })
      setPedidoACancelar(null)
      loadPedidos()
    } catch {
      setMsg({ text: 'Error de conexión al cancelar el pedido', type: 'error' })
    } finally {
      setCancelando(false)
    }
  }

  const pedidosFiltrados = pedidos.filter(p => (p.tipo || 'anual') === tab)
  const tieneKits = kits.length > 0
  const kitSeleccionado = kits.find((kit) => Number(kit.id) === Number(form.kit_id))
  const cantidadKits = Math.max(1, parseInt(form.cantidad, 10) || 1)
  const cargandoCupos = false
  const tieneProductosKit = tieneKits
  const pedidoActivoBloqueante = pedidos.find((pedido) => {
    const estadoVisible = getEstadoVisiblePedido(pedido)
    return estadoVisible === 'pendiente' || estadoVisible === 'aclaracion'
  }) || null
  const puedeCrearAnual = tieneKits && !pedidoActivoBloqueante
  const puedeCrearRefuerzo = tieneKits && !pedidoActivoBloqueante
  const kitAsignado = kits.length === 1 ? kits[0] : kitSeleccionado
  const textoBloqueoSolicitud = pedidoActivoBloqueante
    ? `Ya tenes la solicitud #${pedidoActivoBloqueante.id} en revision. Vas a poder generar otra cuando sea aprobada o rechazada.`
    : ''

  const pedidoAnualVigente = pedidos.find(p => (p.tipo || 'anual') === 'anual' && p.estado !== 'cancelado') || null
  const tieneRetiroDisponible = pedidos.some(p => p.estado === 'aprobado' && p.habilitado_retiro !== false)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16, flexWrap: 'wrap', marginBottom: 6 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: '1.85rem', color: '#0f172a', fontWeight: 800 }}>Mis Pedidos</h2>
          <p style={{ margin: '4px 0 0 0', color: '#475569', fontSize: '1.02rem', fontWeight: 500 }}>
            Consultá el estado de los pedidos de tu escuela y gestioná el retiro de tus insumos escolares.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          {((tab === 'refuerzo' && tieneKits) || (tab === 'anual' && tieneKits)) && (
            <button
              type="button"
              className="mov-action-btn"
              disabled={(tab === 'anual' && !puedeCrearAnual) || (tab === 'refuerzo' && !puedeCrearRefuerzo)}
              title={pedidoActivoBloqueante ? textoBloqueoSolicitud : undefined}
              style={{
                width: 'auto',
                margin: 0,
                padding: '12px 24px',
                fontSize: '1.05rem',
                fontWeight: 700,
                borderRadius: 12,
                opacity: pedidoActivoBloqueante ? 0.6 : 1,
                cursor: pedidoActivoBloqueante ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                boxShadow: '0 4px 10px rgba(234, 88, 12, 0.25)'
              }}
              onClick={() => {
                if (pedidoActivoBloqueante) return
                setModalOpen(true)
                setMsg({ text: '', type: '' })
              }}
            >
              <span aria-hidden="true" style={{ fontSize: '1.25rem' }}>📝</span>
              Nueva solicitud
            </button>
          )}
          <PrintButton targetRef={printRef} title="Reporte de Pedidos" />
        </div>
      </div>

      {/* Pestañas Accesibles con Alto Contraste (Estilo Carpeta) */}
      <div style={{
        display: 'flex',
        gap: 10,
        marginTop: 20,
        padding: '6px',
        background: '#f8fafc',
        borderRadius: 14,
        border: '1.5px solid #e2e8f0',
        flexWrap: 'wrap'
      }}>
        {[
          { key: 'anual', icon: '📋', label: '1. Pedido Anual', desc: 'Kit oficial del año' },
          { key: 'retiro', icon: '📦', label: '2. Retirar Mercadería', desc: 'Gestionar retiro en depósito' },
          { key: 'refuerzo', icon: '➕', label: '3. Pedir Refuerzo', desc: 'Insumos extra por urgencia' }
        ].map(({ key, icon, label, desc }) => {
          const isActive = tab === key
          const isRetiroListo = key === 'retiro' && tieneRetiroDisponible
          const countPendientes = pedidos.filter(p => (p.tipo || 'anual') === key && getEstadoVisiblePedido(p) === 'pendiente').length

          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              style={{
                flex: '1 1 210px',
                minHeight: 56,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '10px 18px',
                borderRadius: 10,
                border: isActive ? '2px solid #1d4ed8' : '1px solid #cbd5e1',
                background: isActive ? '#1d4ed8' : '#ffffff',
                color: isActive ? '#ffffff' : '#1e293b',
                fontWeight: isActive ? 800 : 600,
                fontSize: '1.02rem',
                cursor: 'pointer',
                boxShadow: isActive ? '0 4px 14px -2px rgba(29, 78, 216, 0.35)' : '0 1px 2px rgba(0,0,0,0.03)',
                transition: 'all 0.15s ease'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left' }}>
                <span style={{ fontSize: '1.4rem' }}>{icon}</span>
                <div>
                  <div style={{ lineHeight: 1.2 }}>{label}</div>
                  <div style={{ fontSize: '0.8rem', color: isActive ? '#bfdbfe' : '#64748b', fontWeight: 500, marginTop: 2 }}>
                    {desc}
                  </div>
                </div>
              </div>
              <div>
                {isRetiroListo && !isActive && (
                  <span style={{ background: '#16a34a', color: '#ffffff', fontSize: '0.75rem', fontWeight: 800, padding: '4px 9px', borderRadius: 99, boxShadow: '0 2px 4px rgba(22, 163, 74, 0.3)' }}>
                    ● Listo para retirar
                  </span>
                )}
                {countPendientes > 0 && !isRetiroListo && (
                  <span style={{ background: isActive ? '#f97316' : '#ef4444', color: '#fff', fontSize: '0.78rem', fontWeight: 800, padding: '3px 8px', borderRadius: 99 }}>
                    {countPendientes}
                  </span>
                )}
              </div>
            </button>
          )
        })}
      </div>

      {tab === 'retiro' && (
        <SolicitudesRetiro embedded />
      )}

      {tab !== 'retiro' && pedidoActivoBloqueante && (
        <div className="msg show msg-error" style={{ fontSize: '1rem', padding: '14px 18px', marginTop: 14 }}>
          {textoBloqueoSolicitud}
        </div>
      )}

      {!cargandoCupos && !tieneProductosKit && (
        <div className="msg show msg-error" style={{ fontSize: '1rem', padding: '14px 18px', marginTop: 14 }}>
          Tu escuela no tiene kits asignados. Contactá al director de área o al administrador para configurarlos.
        </div>
      )}

      {msg.text && (
        <div className={`msg show ${msg.type === 'success' ? 'msg-success' : 'msg-error'}`} style={{ fontSize: '1rem', padding: '14px 18px', marginTop: 14 }}>
          {msg.text}
        </div>
      )}

      {/* Hero Card del Pedido Anual Vigente */}
      {tab === 'anual' && (
        <DirectivoPedidoAnualHero
          pedidoAnualVigente={pedidoAnualVigente}
          kitAsignado={kitAsignado}
          puedeCrearAnual={puedeCrearAnual}
          setModalOpen={setModalOpen}
          setTab={setTab}
        />
      )}

      <DirectivoPedidosModals
        modalOpen={modalOpen}
        setModalOpen={setModalOpen}
        tab={tab}
        handleCreate={handleCreate}
        form={form}
        setForm={setForm}
        kits={kits}
        kitSeleccionado={kitSeleccionado}
        cantidadKits={cantidadKits}
        kitAsignado={kitAsignado}
        pedidoACancelar={pedidoACancelar}
        setPedidoACancelar={setPedidoACancelar}
        cancelando={cancelando}
        confirmarCancelar={confirmarCancelar}
      />

      {tab !== 'retiro' && (
        <DirectivoPedidosTable
          printRef={printRef}
          tab={tab}
          pedidosFiltrados={pedidosFiltrados}
          handleCancelar={handleCancelar}
        />
      )}
    </div>
  )
}
