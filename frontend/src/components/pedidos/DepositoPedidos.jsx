import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../api'
import PrintButton from '../PrintButton'
import ActionIcon from '../ui/ActionIcon'
import DepositoPedidosModals from './DepositoPedidosModals'
import { handleImprimirPedido } from './pedidosUtils'

// ============================================================
// Vista Depósito: Gestión de pedidos (admin, operador, directivo)
// ============================================================
export default function DepositoPedidos() {
  const { token, user, hasPermission } = useAuth()
  const [pedidos, setPedidos] = useState([])
  const [productos, setProductos] = useState([])
  const [kits, setKits] = useState([])
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [form, setForm] = useState({ producto_id: '', cantidad: '', notas: '' })
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const [viewingPedido, setViewingPedido] = useState(null)
  const [pedidoACancelar, setPedidoACancelar] = useState(null)
  const [cancelando, setCancelando] = useState(false)

  const loadProductos = async () => {
    try {
      const res = await apiFetch('/api/productos', { token })
      if (res.ok) {
        const data = await res.json()
        setProductos(data.productos || [])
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
    loadProductos()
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

    const payload = {
      producto_id: parseInt(form.producto_id, 10),
      cantidad: parseInt(form.cantidad, 10),
      notas: form.notas.trim() || null
    }

    const res = await apiFetch('/api/pedidos', {
      token,
      method: 'POST',
      body: JSON.stringify(payload)
    })

    const data = await res.json().catch(() => ({ }))
    if (!res.ok) {
      setMsg({ text: data.error || 'No se pudo crear el pedido', type: 'error' })
      return
    }

    setForm({ producto_id: '', cantidad: '', notas: '' })
    setCreateModalOpen(false)
    setMsg({ text: 'Pedido creado correctamente', type: 'success' })
    loadPedidos()
  }

  const handleAction = async (id, action) => {
    setMsg({ text: '', type: '' })

    let url = null
    let options = null

    if (action === 'cancelar') {
      url = `/api/pedidos/${id}/cancelar`
      options = { token, method: 'PATCH' }
    }
    if (action === 'aprobar') {
      url = `/api/pedidos/${id}/estado`
      options = { token, method: 'PATCH', body: JSON.stringify({ estado: 'aprobado' }) }
    }
    if (action === 'rechazar') {
      url = `/api/pedidos/${id}/estado`
      options = { token, method: 'PATCH', body: JSON.stringify({ estado: 'rechazado' }) }
    }
    if (action === 'entregar') {
      url = `/api/pedidos/${id}/estado`
      options = { token, method: 'PATCH', body: JSON.stringify({ estado: 'entregado' }) }
    }

    if (!url || !options) return

    const res = await apiFetch(url, options)
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      setMsg({ text: data.error || 'No se pudo actualizar el pedido', type: 'error' })
      return
    }

    loadPedidos()
    loadProductos()
  }

  const canCreatePedido = hasPermission('pedidos.create') && user?.role === 'directivo'
  const canManage = hasPermission('pedidos.manage')
  const canSupervisorDecision = canManage && user?.role === 'supervisor'
  const canEntregar = canManage && user?.role !== 'supervisor' && user?.role !== 'director_area'
  const productosOrdenados = [...productos].sort((a, b) =>
    String(a?.nombre || '').localeCompare(String(b?.nombre || ''), 'es', { sensitivity: 'base' })
  )

  const printRef = useRef(null)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h2 style={{ margin: 0 }}>{user?.role === 'director_area' ? 'Historial Pedidos' : 'Gestión de Pedidos'}</h2>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {canCreatePedido && (
            <button
              type="button"
              className="mov-action-btn"
              style={{ width: 'auto', margin: 0, padding: '14px 22px', fontSize: '1rem' }}
              onClick={() => {
                setCreateModalOpen(true)
                setMsg({ text: '', type: '' })
              }}
            >
              <span aria-hidden="true" style={{ marginRight: 8, fontSize: '1.2rem' }}>📝</span>
              Crear pedido
            </button>
          )}
          <PrintButton targetRef={printRef} title="Reporte de Pedidos" />
        </div>
      </div>

      <DepositoPedidosModals
        canCreatePedido={canCreatePedido}
        createModalOpen={createModalOpen}
        setCreateModalOpen={setCreateModalOpen}
        handleCreate={handleCreate}
        form={form}
        setForm={setForm}
        productosOrdenados={productosOrdenados}
        viewingPedido={viewingPedido}
        setViewingPedido={setViewingPedido}
        pedidoACancelar={pedidoACancelar}
        setPedidoACancelar={setPedidoACancelar}
        cancelando={cancelando}
        setCancelando={setCancelando}
        handleAction={handleAction}
      />

      {msg.text && (
        <div className={`msg show ${msg.type === 'success' ? 'msg-success' : 'msg-error'}`}>{msg.text}</div>
      )}

      <div ref={printRef}>
        <table>
          <thead>
            <tr>
              <th>Producto</th>
              <th>Cantidad</th>
              {canManage && <th>Stock Actual</th>}
              <th>Institución</th>
              <th>Estado</th>
              <th>Solicitado por</th>
              <th>Notas</th>
              <th>Fecha</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {pedidos.map(pedido => {
              const stockActual = Number(pedido.stock_actual || 0)
              const stockSuficiente = stockActual >= Number(pedido.cantidad || 0)
              const canCancel = hasPermission('pedidos.create') && pedido.estado === 'pendiente' && !canManage

              return (
                <tr key={pedido.id}>
                  <td>{pedido.producto_nombre || '-'}</td>
                  <td>{pedido.cantidad}</td>
                  {canManage && <td>{stockActual}</td>}
                  <td>{pedido.institucion || '-'}</td>
                  <td><span className={`badge badge-estado-${pedido.estado}`}>{pedido.estado}</span></td>
                  <td>{pedido.usuario_nombre || '-'}</td>
                  <td>{pedido.notas || '-'}</td>
                  <td>{new Date(pedido.created_at).toLocaleDateString()}</td>
                  <td>
                    <div className="inline-actions">
                      {canSupervisorDecision && pedido.estado === 'pendiente' && (
                        <>
                          <button onClick={() => handleAction(pedido.id, 'aprobar')} disabled={!stockSuficiente} title={!stockSuficiente ? 'Stock insuficiente para aprobar' : ''}>Aprobar</button>
                          <button onClick={() => handleAction(pedido.id, 'rechazar')}>Rechazar</button>
                        </>
                      )}
                      {canEntregar && user?.role !== 'master' && pedido.estado !== 'entregado' && pedido.estado !== 'rechazado' && pedido.estado !== 'cancelado' && (
                        <button onClick={() => handleAction(pedido.id, 'entregar')}>Entregar</button>
                      )}
                      {canCancel && user?.role !== 'master' && (
                        <button type="button" onClick={() => setPedidoACancelar(pedido)}>Cancelar</button>
                      )}
                      {user?.role === 'director_area' && (
                        <>
                          <button onClick={() => setViewingPedido(pedido)} style={{ color: 'white', backgroundColor: '#2563eb', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <ActionIcon name="verdetalle" size={14} />
                            Ver
                          </button>
                          <button onClick={() => handleImprimirPedido(pedido)} style={{ color: 'white', backgroundColor: '#2563eb', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                            <ActionIcon name="imprimir" size={14} />
                            Imprimir
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
