import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../../context/AuthContext'
import { apiFetch } from '../../api'
import PrintButton from '../PrintButton'

// ============================================================
// Vista Supervisor: Bandeja de aprobación de pedidos
// ============================================================
export default function SupervisorPedidos() {
  const { token, user } = useAuth()
  const printRef = useRef(null)

  const [instituciones, setInstituciones] = useState([])
  const [pedidosPendientes, setPedidosPendientes] = useState([])
  const [procesados, setProcesados] = useState([])
  const [msg, setMsg] = useState({ text: '', type: '' })
  const [rechazandoId, setRechazandoId] = useState(null)
  const [motivoRechazo, setMotivoRechazo] = useState('')
  const [historialVisible, setHistorialVisible] = useState(null)
  const [historialData, setHistorialData] = useState([])
  const [historialConsumoVisible, setHistorialConsumoVisible] = useState(null)
  const [historialConsumoData, setHistorialConsumoData] = useState(null)
  const [loadingHistorial, setLoadingHistorial] = useState(false)
  const [busqueda, setBusqueda] = useState('')

  const loadData = async () => {
    try {
      const [instRes, pedRes] = await Promise.all([
        apiFetch(`/api/supervisor/instituciones`, { token }),
        apiFetch(`/api/supervisor/pedidos-pendientes`, { token }),
      ])
      if (instRes.ok) {
        const instData = await instRes.json()
        const nextInst = instData.instituciones || []
        setInstituciones(prev => JSON.stringify(prev) === JSON.stringify(nextInst) ? prev : nextInst)
      }
      if (pedRes.ok) {
        const pedData = await pedRes.json()
        const nextPed = pedData.pedidos || []
        setPedidosPendientes(prev => JSON.stringify(prev) === JSON.stringify(nextPed) ? prev : nextPed)
      }
    } catch (err) {
      console.error('Error cargando datos del supervisor:', err)
    }
  }

  useEffect(() => {
    let isMounted = true
    loadData()

    const interval = setInterval(() => {
      if (isMounted && document.visibilityState === 'visible') {
        loadData()
      }
    }, 3000)

    const onFocus = () => {
      if (isMounted) loadData()
    }
    const onVisibility = () => {
      if (isMounted && document.visibilityState === 'visible') loadData()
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

  const handleAprobar = async (pedidoId) => {
    try {
      const res = await apiFetch(`/api/pedidos/${pedidoId}/estado`, { token, method: 'PATCH', body: JSON.stringify({ estado: 'aprobado' }) })
      if (!res.ok) {
        const err = await res.json()
        setMsg({ text: err.error || 'Error al aprobar pedido', type: 'error' })
        setTimeout(() => setMsg({ text: '', type: '' }), 3000)
        return
      }
      const pedido = pedidosPendientes.find(p => p.id === pedidoId)
      setPedidosPendientes(prev => prev.filter(p => p.id !== pedidoId))
      setProcesados(prev => [...prev, { ...pedido, estado: 'aprobado', fechaProcesado: new Date().toISOString() }])
      setMsg({ text: `Pedido #${pedidoId} aprobado correctamente`, type: 'success' })
    } catch (err) {
      setMsg({ text: 'Error de conexión al aprobar pedido', type: 'error' })
    }
    setTimeout(() => setMsg({ text: '', type: '' }), 3000)
  }

  const iniciarRechazo = (id) => { setRechazandoId(id); setMotivoRechazo('') }
  const cancelarRechazo = () => { setRechazandoId(null); setMotivoRechazo('') }

  const confirmarRechazo = async (pedidoId) => {
    if (!motivoRechazo.trim()) {
      setMsg({ text: 'Debe ingresar un motivo de rechazo', type: 'error' })
      setTimeout(() => setMsg({ text: '', type: '' }), 3000)
      return
    }
    try {
      const res = await apiFetch(`/api/pedidos/${pedidoId}/estado`, { token, method: 'PATCH', body: JSON.stringify({ estado: 'rechazado', motivo: motivoRechazo.trim() }) })
      if (!res.ok) {
        const err = await res.json()
        setMsg({ text: err.error || 'Error al rechazar pedido', type: 'error' })
        setTimeout(() => setMsg({ text: '', type: '' }), 3000)
        return
      }
      const pedido = pedidosPendientes.find(p => p.id === pedidoId)
      setPedidosPendientes(prev => prev.filter(p => p.id !== pedidoId))
      setProcesados(prev => [...prev, { ...pedido, estado: 'rechazado', motivo: motivoRechazo.trim(), fechaProcesado: new Date().toISOString() }])
      setMsg({ text: `Pedido #${pedidoId} rechazado`, type: 'success' })
    } catch (err) {
      setMsg({ text: 'Error de conexión al rechazar pedido', type: 'error' })
    }
    setRechazandoId(null); setMotivoRechazo('')
    setTimeout(() => setMsg({ text: '', type: '' }), 3000)
  }

  const verHistorial = async (institucionId, institucionNombre) => {
    if (historialConsumoVisible === institucionId) {
      setHistorialConsumoVisible(null)
      setHistorialConsumoData(null)
      return
    }
    setLoadingHistorial(true)
    try {
      const res = await apiFetch(`/api/supervisor/instituciones/${institucionId}/historial-consumo`, { token })
      if (res.ok) {
        const data = await res.json()
        setHistorialConsumoData({ ...data, institucionNombre })
      } else {
        setHistorialConsumoData(null)
      }
    } catch {
      setHistorialConsumoData(null)
    }
    setLoadingHistorial(false)
    setHistorialConsumoVisible(institucionId)
  }

  const pedidosFiltrados = busqueda.trim()
    ? pedidosPendientes.filter(p => p.institucion.toLowerCase().includes(busqueda.toLowerCase()) || p.producto.toLowerCase().includes(busqueda.toLowerCase()))
    : pedidosPendientes

  return (
    <div className="supervisor-dashboard">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <h2>Pedidos — Supervisor</h2>
        <PrintButton targetRef={printRef} title="Reporte Pedidos Supervisor" />
      </div>

      <div className="sv-jurisdiction-banner">
        <span className="sv-jurisdiction-dot"></span>
        <span>Nivel Educativo: <strong>{user?.nivel_educativo || '-'}</strong></span>
        <span className="sv-jurisdiction-count">{instituciones.length} escuelas</span>
      </div>

      {msg.text && <div className={`msg show ${msg.type === 'success' ? 'msg-success' : 'msg-error'}`}>{msg.text}</div>}

      <div ref={printRef}>
        <h3>Pedidos Pendientes de Aprobación</h3>

        <div style={{ marginBottom: 16, maxWidth: 400 }}>
          <input type="text" placeholder="Buscar por institución o producto..." value={busqueda} onChange={e => setBusqueda(e.target.value)} style={{ marginBottom: 0 }} />
        </div>

        {pedidosFiltrados.length === 0 ? (
          <div className="sv-empty-state">No hay pedidos pendientes en tu jurisdicción</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Institución</th>
                <th>Fecha</th>
                <th>Pedido</th>
                <th>Cantidad</th>
                <th>Solicitante</th>
                <th>Notas</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pedidosFiltrados.map(pedido => (
                <tr key={pedido.id}>
                  <td><strong>{pedido.institucion}</strong></td>
                  <td>{new Date(pedido.fecha).toLocaleDateString('es-AR')}</td>
                  <td>{pedido.producto}</td>
                  <td style={{ textAlign: 'center', fontWeight: 600 }}>{pedido.cantidad}</td>
                  <td>{pedido.solicitante}</td>
                  <td>{pedido.notas || '-'}</td>
                  <td>
                    {rechazandoId === pedido.id ? (
                      <div className="sv-rechazo-box">
                        <textarea className="sv-rechazo-input" placeholder="Motivo del rechazo..." value={motivoRechazo} onChange={e => setMotivoRechazo(e.target.value)} rows={2} />
                        <div className="inline-actions" style={{ marginTop: 6 }}>
                          <button onClick={() => confirmarRechazo(pedido.id)} className="sv-btn-confirmar-rechazo">Confirmar</button>
                          <button onClick={cancelarRechazo} className="secondary" style={{ margin: 0, minHeight: 'auto', padding: '6px 12px', fontSize: '0.75rem' }}>Cancelar</button>
                        </div>
                      </div>
                    ) : (
                      <div className="inline-actions">
                        <button onClick={() => handleAprobar(pedido.id)}>Aprobar</button>
                        <button onClick={() => iniciarRechazo(pedido.id)} className="sv-btn-rechazar">Rechazar</button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {procesados.length > 0 && (
          <>
            <h3>Procesados en esta sesión</h3>
            <table>
              <thead><tr><th>Institución</th><th>Producto</th><th>Cantidad</th><th>Estado</th><th>Motivo</th></tr></thead>
              <tbody>
                {procesados.map(p => (
                  <tr key={p.id}>
                    <td>{p.institucion}</td>
                    <td>{p.producto}</td>
                    <td style={{ textAlign: 'center' }}>{p.cantidad}</td>
                    <td><span className={`badge badge-estado-${p.estado}`}>{p.estado}</span></td>
                    <td>{p.motivo || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}

        <h3>Escuelas de la Jurisdicción</h3>
        <div className="sv-instituciones-grid">
          {instituciones.map(inst => (
            <div key={inst.id} className="sv-inst-card">
              <div className="sv-inst-header">
                <span className="badge sv-badge-tipo-escuela">Escuela</span>
                <span className="sv-inst-cue">CUE: {inst.cue}</span>
              </div>
              <div className="sv-inst-nombre">{inst.nombre}</div>
              <button 
                className="secondary sv-btn-historial" 
                onClick={() => verHistorial(inst.id, inst.nombre)}
              >
                {historialConsumoVisible === inst.id ? 'Ocultar historial' : 'Ver historial de consumo'}
              </button>
              {historialConsumoVisible === inst.id && (
                <div className="sv-historial-panel" style={{ padding: 0, margin: '12px 0 0 0' }}>
                  {loadingHistorial ? (
                    <p style={{ color: 'var(--muted)', fontSize: '0.85rem', margin: '16px 0', textAlign: 'center' }}>Cargando historial...</p>
                  ) : historialConsumoData ? (
                    <div style={{ marginTop: 8 }}>
                      {/* Resumen */}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
                        <div style={{ background: '#f0f9ff', padding: 8, borderRadius: 6, textAlign: 'center' }}>
                          <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0369a1' }}>
                            {historialConsumoData.resumen?.pedidos_anuales?.total || 0}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#0369a1' }}>Pedidos Anuales</div>
                        </div>
                        <div style={{ background: '#f0fdf4', padding: 8, borderRadius: 6, textAlign: 'center' }}>
                          <div style={{ fontSize: '1.1rem', fontWeight: 700, color: '#166534' }}>
                            {historialConsumoData.resumen?.pedidos_refuerzo?.total || 0}
                          </div>
                          <div style={{ fontSize: '0.7rem', color: '#166534' }}>Pedidos Refuerzo</div>
                        </div>
                      </div>
                      
                      {/* Consumo por producto */}
                      {historialConsumoData.consumo_por_producto && historialConsumoData.consumo_por_producto.length > 0 && (
                        <div style={{ marginBottom: 12 }}>
                          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: 6 }}>Consumo por Producto:</div>
                          <table className="sv-historial-table" style={{ fontSize: '0.8rem' }}>
                            <thead>
                              <tr>
                                <th style={{ fontSize: '0.75rem' }}>Producto</th>
                                <th style={{ fontSize: '0.75rem' }}>Total</th>
                                <th style={{ fontSize: '0.75rem' }}>Entregas</th>
                              </tr>
                            </thead>
                            <tbody>
                              {historialConsumoData.consumo_por_producto.slice(0, 5).map((item, idx) => (
                                <tr key={idx}>
                                  <td>{item.producto}</td>
                                  <td style={{ textAlign: 'center', fontWeight: 600 }}>{item.total_consumido}</td>
                                  <td style={{ textAlign: 'center' }}>{item.cantidad_movimientos}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      
                      {/* Últimos movimientos */}
                      {historialConsumoData.movimientos && historialConsumoData.movimientos.length > 0 && (
                        <div>
                          <div style={{ fontSize: '0.8rem', fontWeight: 600, color: '#475569', marginBottom: 6 }}>Últimas Entregas:</div>
                          <table className="sv-historial-table" style={{ fontSize: '0.8rem' }}>
                            <thead>
                              <tr>
                                <th style={{ fontSize: '0.75rem' }}>Fecha</th>
                                <th style={{ fontSize: '0.75rem' }}>Producto</th>
                                <th style={{ fontSize: '0.75rem' }}>Cant.</th>
                              </tr>
                            </thead>
                            <tbody>
                              {historialConsumoData.movimientos.slice(0, 5).map((h, idx) => (
                                <tr key={idx}>
                                  <td>{new Date(h.fecha).toLocaleDateString('es-AR')}</td>
                                  <td>{h.producto}</td>
                                  <td style={{ textAlign: 'center', fontWeight: 600 }}>{h.cantidad}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                      
                      {(!historialConsumoData.consumo_por_producto || historialConsumoData.consumo_por_producto.length === 0) && 
                       (!historialConsumoData.movimientos || historialConsumoData.movimientos.length === 0) && (
                        <p style={{ color: 'var(--muted)', fontSize: '0.85rem', margin: '8px 0' }}>Sin registros de consumo</p>
                      )}
                    </div>
                  ) : (
                    <p style={{ color: 'var(--muted)', fontSize: '0.85rem', margin: '8px 0' }}>Error al cargar historial</p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
