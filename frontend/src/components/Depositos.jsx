import { useState, useEffect, useCallback } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import ActionIcon from './ui/ActionIcon'
import {
  getTipoLabel,
  DepositoTrasladosCard,
  DepositoMovimientoModal,
} from './depositos/DepositoModalsAndPrint'

export default function Depositos() {
  const { token, user, hasPermission } = useAuth()
  const [depositos, setDepositos] = useState([])
  const [depositoSeleccionado, setDepositoSeleccionado] = useState(null)
  const [stock, setStock] = useState([])
  const [movimientos, setMovimientos] = useState([])
  const [traslados, setTraslados] = useState([])
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState({ text: '', type: '' })
  
  // Modales
  const [modalType, setModalType] = useState(null) // 'ingreso', 'egreso', 'traslado'
  const [productos, setProductos] = useState([])
  const [form, setForm] = useState({ id_producto: '', cantidad: '', destino_id: '', motivo: '' })

  const canMove = hasPermission('stock.movement.create') || user?.role === 'admin' || user?.role === 'master'
  const esAdmin = user?.role === 'admin' || user?.role === 'master'
  const depositosMostrar = depositos

  const loadData = useCallback(async () => {
    try {
      const res = await apiFetch('/api/depositos', { token })
      if (res.ok) {
        const data = await res.json()
        setDepositos(data.depositos || [])
        if (data.depositos?.length > 0 && !depositoSeleccionado) {
          setDepositoSeleccionado(data.depositos[0])
        }
      }
      
      const prodRes = await apiFetch('/api/productos', { token })
      if (prodRes.ok) {
        const prodData = await prodRes.json()
        setProductos(prodData.productos || [])
      }
    } catch (err) {
      console.error('Error loading initial data:', err)
    }
  }, [token, depositoSeleccionado])

  const loadStockYMovimientos = useCallback(async () => {
    if (!depositoSeleccionado?.id) return
    setLoading(true)
    try {
      const [stockRes, movRes, trasladosRes] = await Promise.all([
        apiFetch(`/api/depositos/${depositoSeleccionado.id}/stock`, { token }),
        apiFetch(`/api/movimientos?id_deposito=${depositoSeleccionado.id}&limit=10`, { token }),
        apiFetch(`/api/depositos/traslados`, { token })
      ])
      
      if (stockRes.ok) {
        const data = await stockRes.json()
        setStock(data.stock || [])
      }
      
      if (movRes.ok) {
        const data = await movRes.json()
        setMovimientos(data.movimientos || [])
      }

      if (trasladosRes.ok) {
        const data = await trasladosRes.json()
        setTraslados(data.traslados || [])
      }
    } catch (err) {
      console.error('Error loading stock/movimientos:', err)
    }
    setLoading(false)
  }, [token, depositoSeleccionado])

  useEffect(() => {
    loadData()
  }, [loadData])

  useEffect(() => {
    loadStockYMovimientos()
  }, [loadStockYMovimientos])

  const handleAction = async (e) => {
    e.preventDefault()
    setMsg({ text: '', type: '' })

    if (!form.id_producto || !form.cantidad) {
      setMsg({ text: 'Producto y cantidad requeridos', type: 'error' })
      return
    }

    if (modalType === 'traslado' || modalType === 'egreso') {
      const disp = stock.find(s => s.id === parseInt(form.id_producto))?.cantidad || 0
      if (disp < parseInt(form.cantidad)) {
        setMsg({ text: `Stock insuficiente en depósito origen. Disponible: ${disp}`, type: 'error' })
        return
      }
    }

    try {
      let endpoint = `/api/depositos/${depositoSeleccionado.id}/${modalType}`
      let body = {
        id_producto: parseInt(form.id_producto),
        cantidad: parseInt(form.cantidad),
        motivo: form.motivo || `${modalType.charAt(0).toUpperCase() + modalType.slice(1)} manual`
      }

      if (modalType === 'traslado') {
        endpoint = '/api/depositos/mover'
        body = {
          ...body,
          origen_id: depositoSeleccionado.id,
          destino_id: parseInt(form.destino_id)
        }
        if (!form.destino_id) {
          setMsg({ text: 'Depósito de destino requerido', type: 'error' })
          return
        }
      }

      const res = await apiFetch(endpoint, {
        token,
        method: 'POST',
        body: JSON.stringify(body)
      })

      if (res.ok) {
        setMsg({ text: 'Operación realizada con éxito', type: 'success' })
        setForm({ id_producto: '', cantidad: '', destino_id: '', motivo: '' })
        setModalType(null)
        loadStockYMovimientos()
      } else {
        const data = await res.json()
        setMsg({ text: data.error || 'Error en la operación', type: 'error' })
      }
    } catch {
      setMsg({ text: 'Error de conexión', type: 'error' })
    }
  }

  return (
    <div className="depositos-container">
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
        <div>
          <h2 style={{ margin: 0 }}>Gestión de Depósitos</h2>
          <p style={{ color: 'var(--muted)', margin: '4px 0 0 0' }}>Estado del inventario por ubicación</p>
        </div>
      </header>

      {/* Selector de Depósitos con Diseño Premium */}
      <div className="deposito-tabs" style={{ display: 'flex', gap: '12px', marginBottom: '24px', overflowX: 'auto', paddingBottom: '8px' }}>
        {depositosMostrar.map(d => (
          <button
            key={d.id}
            onClick={() => setDepositoSeleccionado(d)}
            style={{
              padding: '12px 20px',
              borderRadius: '12px',
              border: '2px solid',
              borderColor: depositoSeleccionado?.id === d.id ? 'var(--primary)' : 'transparent',
              background: depositoSeleccionado?.id === d.id ? 'var(--primary-light, #eff6ff)' : 'white',
              color: depositoSeleccionado?.id === d.id ? 'var(--primary)' : 'var(--dark)',
              fontWeight: 600,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              boxShadow: '0 2px 4px rgba(0,0,0,0.05)',
              transition: 'all 0.2s ease',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}
          >
            {getTipoLabel(d.tipo, d.nombre)}
          </button>
        ))}
      </div>

      {depositoSeleccionado && (
        <div className="grid-depositos" style={{ display: 'grid', gridTemplateColumns: '3fr 1.2fr', gap: '24px' }}>
          {/* Panel Principal: Stock */}
          <div className="card" style={{ padding: '24px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0 }}>Inventario Actual</h3>
              <div style={{ display: 'flex', gap: '8px' }}>
                {canMove && (depositoSeleccionado.tipo !== 'capsula' || esAdmin) && (
                  <>
                    <button className="primary" onClick={() => { setModalType('ingreso'); setForm({ ...form, id_producto: '', cantidad: '' }) }} style={{ padding: '8px 14px', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <ActionIcon name="agregar" size={14} /> Ingreso
                    </button>
                    <button className="secondary" onClick={() => { setModalType('egreso'); setForm({ ...form, id_producto: '', cantidad: '' }) }} style={{ padding: '8px 14px', fontSize: '0.85rem' }}>- Egreso</button>
                    <button className="secondary" onClick={() => { setModalType('traslado'); setForm({ ...form, id_producto: '', cantidad: '' }) }} style={{ padding: '8px 14px', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <ActionIcon name="recargar" size={14} /> Traslado
                    </button>
                  </>
                )}
              </div>
            </div>

            {msg.text && (
              <div className={`msg show ${msg.type === 'success' ? 'msg-success' : 'msg-error'}`} style={{ marginBottom: '20px' }}>
                {msg.text}
              </div>
            )}

            {loading ? (
              <div style={{ textAlign: 'center', padding: '40px' }}>Cargando inventario...</div>
            ) : (
              <div className="table-responsive">
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '2px solid #f1f5f9', textAlign: 'left' }}>
                      <th style={{ padding: '12px 8px' }}>Producto</th>
                      <th style={{ padding: '12px 8px', textAlign: 'center' }}>Cantidad</th>
                      <th style={{ padding: '12px 8px' }}>Unidad</th>
                      <th style={{ padding: '12px 8px', textAlign: 'right' }}>Alertas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stock.map(s => {
                      const isLow = s.cantidad < 10 && s.cantidad > 0
                      const isZero = s.cantidad === 0
                      return (
                        <tr key={s.id} style={{ borderBottom: '1px solid #f1f5f9', opacity: isZero ? 0.6 : 1 }}>
                          <td style={{ padding: '12px 8px', fontWeight: isZero ? 400 : 500 }}>{s.nombre}</td>
                          <td style={{ padding: '12px 8px', textAlign: 'center' }}>
                            <span style={{ 
                              background: isZero ? '#f3f4f6' : (isLow ? '#fef2f2' : '#f0fdf4'), 
                              color: isZero ? '#6b7280' : (isLow ? '#b91c1c' : '#166534'),
                              padding: '4px 10px',
                              borderRadius: '20px',
                              fontWeight: 700,
                              fontSize: '0.9rem'
                            }}>
                              {s.cantidad}
                            </span>
                          </td>
                          <td style={{ padding: '12px 8px', color: 'var(--muted)', fontSize: '0.85rem' }}>{s.unidad_medida}</td>
                          <td style={{ padding: '12px 8px', textAlign: 'right' }}>
                            {isLow && <span style={{ color: '#ef4444', fontSize: '0.75rem', fontWeight: 600 }}>⚠️ STOCK BAJO</span>}
                            {isZero && <span style={{ color: '#94a3b8', fontSize: '0.75rem' }}>SIN STOCK</span>}
                            {s.requiere_autorizacion && <span style={{ marginLeft: '8px', background: '#fffbeb', color: '#92400e', padding: '2px 6px', borderRadius: '4px', fontSize: '0.7rem' }}>🔒 Cápsula</span>}
                          </td>
                        </tr>
                      )
                    })}
                    {stock.length === 0 && (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', padding: '40px', color: 'var(--muted)' }}>
                          No se encontraron productos vinculados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Panel Lateral: Información y Actividad */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            <div className="card" style={{ padding: '20px', background: 'linear-gradient(to bottom, #ffffff, #f8fafc)' }}>
              <h4 style={{ margin: '0 0 12px 0' }}>Detalles del Nodo</h4>
              <div style={{ fontSize: '0.85rem', lineHeight: '1.6' }}>
                <div style={{ marginBottom: '8px' }}><strong>📍 Ubicación:</strong> {depositoSeleccionado.ubicacion}</div>
                <div style={{ marginBottom: '8px' }}><strong>📝 Descripción:</strong> {depositoSeleccionado.descripcion}</div>
                <div><strong>🏷️ Tipo:</strong> <span style={{ textTransform: 'capitalize' }}>{depositoSeleccionado.tipo ? depositoSeleccionado.tipo.replace('_', ' ') : 'Otro'}</span></div>
              </div>
            </div>

            <div className="card" style={{ padding: '20px' }}>
              <h4 style={{ margin: '0 0 16px 0' }}>Actividad Reciente</h4>
              <div className="activity-list" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {movimientos.map((m, i) => (
                  <div key={i} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                    <div style={{ 
                      width: '8px', height: '8px', borderRadius: '50%', marginTop: '6px',
                      background: m.tipo === 'ingreso' ? '#22c55e' : (m.tipo === 'egreso' ? '#ef4444' : '#f59e0b')
                    }}></div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{m.producto_nombre}</div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                        {m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'} de {m.cantidad} unidades
                      </div>
                      {m.proveedor_nombre && (
                        <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '2px' }}>
                          Proveedor: {m.proveedor_nombre}
                        </div>
                      )}
                      <div style={{ fontSize: '0.7rem', color: '#94a3b8', marginTop: '2px' }}>
                        {new Date(m.created_at).toLocaleDateString('es-AR')}
                      </div>
                    </div>
                  </div>
                ))}
                {movimientos.length === 0 && <p style={{ fontSize: '0.8rem', color: 'var(--muted)', textAlign: 'center' }}>Sin actividad reciente</p>}
              </div>
            </div>
          </div>
        </div>
      )}

      <DepositoTrasladosCard traslados={traslados} />

      <DepositoMovimientoModal
        modalType={modalType}
        setModalType={setModalType}
        stock={stock}
        form={form}
        setForm={setForm}
        depositoSeleccionado={depositoSeleccionado}
        msg={msg}
        handleAction={handleAction}
        productos={productos}
        depositos={depositos}
      />

      <style>{`
        .depositos-container {
          animation: fadeIn 0.3s ease-out;
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .deposito-tabs::-webkit-scrollbar {
          height: 4px;
        }
        .deposito-tabs::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .card {
          background: white;
          border-radius: 16px;
          border: 1px solid #f1f5f9;
          box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
        }
        tr:hover {
          background-color: #f8fafc;
        }
      `}</style>
    </div>
  )
}
