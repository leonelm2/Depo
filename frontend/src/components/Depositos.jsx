import { useState, useEffect, useCallback, useMemo } from 'react'
import { useAuth } from '../context/AuthContext'
import { apiFetch } from '../api'
import ActionIcon from './ui/ActionIcon'
import { OTRA_DEPENDENCIA } from '../utils/dependenciasCentroCivico'
import {
  DEPOSITOS_STYLES,
  getTipoLabel,
  isCivico,
  isCentral,
  DepositoTrasladosCard,
  DepositoMovimientoModal,
} from './depositos/DepositoModalsAndPrint'
import EditarMovimientoModal from './movimientos/EditarMovimientoModal'

const FORM_INICIAL = { id_producto: '', cantidad: '', destino: '', dependencia_otra: '', motivo: '' }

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
  // destino (traslado): 'dep:<id>' para otro depósito o 'rep:<nombre>' para una repartición del Centro Cívico
  const [form, setForm] = useState(FORM_INICIAL)
  const [productoBusqueda, setProductoBusqueda] = useState(null)
  const [editMovimiento, setEditMovimiento] = useState(null)
  useEffect(() => { setProductoBusqueda(null) }, [modalType])

  const isOperadorCivico = user?.role === 'operador_civico'
  const isOperadorDeposito = user?.role === 'operador'
  const esJefeDeposito = user?.role === 'jefe_deposito'
  const esAdmin = (user?.role === 'admin' || esJefeDeposito) && user?.role !== 'master'
  const canMove = user?.role !== 'master' && (hasPermission('stock.movement.create') || esAdmin || isOperadorCivico || isOperadorDeposito)
  const canEditMov = user?.role !== 'master' && hasPermission('movimientos.create')

  const puedeOperarEnDeposito = useMemo(() => {
    if (!depositoSeleccionado) return false
    // Si es operador cívico, SOLO puede operar en Centro Cívico. En Central es solo consulta/ver
    if (isOperadorCivico) return isCivico(depositoSeleccionado)
    if (isOperadorDeposito && isCivico(depositoSeleccionado)) return false
    if (depositoSeleccionado.tipo === 'capsula' && !esAdmin) return false
    return canMove
  }, [depositoSeleccionado, isOperadorCivico, isOperadorDeposito, esAdmin, canMove])

  const depositosMostrar = useMemo(() => {
    if (isOperadorCivico) {
      // El operador cívico puede ver su Centro Cívico (operativo) y Depósito Central (solo consulta)
      return [...depositos.filter(isCivico), ...depositos.filter(isCentral)]
    }
    if (isOperadorDeposito) {
      // Al operador de depósito se le quita el centro cívico
      return depositos.filter(d => !isCivico(d))
    }
    // Jefe de depósito, admin y master ven todos los depósitos
    return depositos
  }, [depositos, isOperadorCivico, isOperadorDeposito])

  const loadData = useCallback(async () => {
    try {
      const res = await apiFetch('/api/depositos', { token })
      if (res.ok) {
        const data = await res.json()
        const allDeps = data.depositos || []
        setDepositos(allDeps)

        const permitidos = isOperadorCivico
          ? allDeps.filter(d => isCivico(d) || isCentral(d))
          : isOperadorDeposito
            ? allDeps.filter(d => !isCivico(d))
            : allDeps

        if (permitidos.length > 0) {
          setDepositoSeleccionado(prev => {
            const prevId = prev?.id || prev?.id_deposito
            if (!prev || !permitidos.some(d => (d.id || d.id_deposito) === prevId)) {
              if (isOperadorCivico) {
                return permitidos.find(isCivico) || permitidos[0]
              }
              return permitidos[0]
            }
            return prev
          })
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
  }, [token, isOperadorCivico, isOperadorDeposito])

  const loadStockYMovimientos = useCallback(async () => {
    const depId = depositoSeleccionado?.id || depositoSeleccionado?.id_deposito
    if (!depId) return
    setLoading(true)
    try {
      const [stockRes, movRes, trasladosRes] = await Promise.all([
        apiFetch(`/api/depositos/${depId}/stock`, { token }),
        apiFetch(`/api/movimientos?id_deposito=${depId}&limit=10`, { token }),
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

  const stockMostrar = useMemo(() => {
    if (isCivico(depositoSeleccionado)) {
      return stock.filter(s => Number(s.cantidad) > 0 || s.en_civico)
    }
    return stock
  }, [stock, depositoSeleccionado])

  const productosOpciones = useMemo(() => {
    if (modalType === 'egreso' || modalType === 'traslado') {
      return stockMostrar.filter(s => Number(s.cantidad) > 0)
    }
    if (isCivico(depositoSeleccionado)) {
      return productos.length > 0 ? productos : stockMostrar
    }
    return productos
  }, [modalType, stockMostrar, productos, depositoSeleccionado])

  useEffect(() => {
    loadStockYMovimientos()
  }, [loadStockYMovimientos])

  const handleAction = async (e) => {
    e.preventDefault()
    setMsg({ text: '', type: '' })

    const depId = depositoSeleccionado?.id || depositoSeleccionado?.id_deposito
    if (!depId) {
      setMsg({ text: 'No hay depósito seleccionado', type: 'error' })
      return
    }

    if (!puedeOperarEnDeposito) {
      setMsg({ text: 'No tiene permisos para operar en este depósito (modo solo consulta)', type: 'error' })
      return
    }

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
      let endpoint = `/api/depositos/${depId}/${modalType}`
      let body = {
        id_producto: parseInt(form.id_producto),
        cantidad: parseInt(form.cantidad),
        motivo: form.motivo || `${modalType.charAt(0).toUpperCase() + modalType.slice(1)} manual`
      }

      if (modalType === 'traslado') {
        endpoint = '/api/depositos/mover'
        if (!form.destino) {
          setMsg({ text: 'Seleccione el destino del traslado', type: 'error' })
          return
        }
        if (form.destino.startsWith('rep:')) {
          const rep = form.destino.slice(4)
          const dependencia = (rep === OTRA_DEPENDENCIA ? form.dependencia_otra : rep).trim()
          if (!dependencia) {
            setMsg({ text: 'Especifique la repartición de destino', type: 'error' })
            return
          }
          body = {
            ...body,
            motivo: form.motivo || `Traslado a ${dependencia}`,
            origen_id: depId,
            dependencia_destino: dependencia
          }
        } else {
          body = {
            ...body,
            origen_id: depId,
            destino_id: parseInt(form.destino.replace('dep:', ''))
          }
        }
      }

      const res = await apiFetch(endpoint, {
        token,
        method: 'POST',
        body: JSON.stringify(body)
      })

      if (res.ok) {
        setMsg({ text: 'Operación realizada con éxito', type: 'success' })
        setForm(FORM_INICIAL)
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
        {depositosMostrar.map(d => {
          const dId = d.id || d.id_deposito
          const selId = depositoSeleccionado?.id || depositoSeleccionado?.id_deposito
          const isSelected = selId === dId
          return (
            <button
              key={dId}
              onClick={() => setDepositoSeleccionado(d)}
              style={{
                padding: '12px 20px',
                borderRadius: '12px',
                border: '2px solid',
                borderColor: isSelected ? 'var(--primary)' : 'transparent',
                background: isSelected ? 'var(--primary-light, #eff6ff)' : 'white',
                color: isSelected ? 'var(--primary)' : 'var(--dark)',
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
              <span>{getTipoLabel(d.tipo, d.nombre)}</span>
            </button>
          )
        })}
      </div>

      {depositoSeleccionado && (
        <div className="grid-depositos" style={{ display: 'grid', gridTemplateColumns: '3fr 1.2fr', gap: '24px' }}>
          {/* Panel Principal: Stock */}
          <div className="card depositos-card" style={{ padding: '24px', minWidth: 0 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', gap: '12px', flexWrap: 'wrap' }}>
              <h3 style={{ margin: 0 }}>Inventario Actual</h3>
              <div className="depositos-actions">
                {puedeOperarEnDeposito && (
                  <>
                    <button className="primary" onClick={() => { setModalType('ingreso'); setForm({ ...form, id_producto: '', cantidad: '' }) }} style={{ width: 'auto', padding: '8px 14px', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
                      <ActionIcon name="agregar" size={14} /> Ingreso
                    </button>
                    <button className="primary" onClick={() => { setModalType('egreso'); setForm({ ...form, id_producto: '', cantidad: '' }) }} style={{ width: 'auto', padding: '8px 14px', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
                      <span style={{ fontSize: '1.1rem', fontWeight: 800, lineHeight: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 14, height: 14 }}>−</span> Egreso
                    </button>
                    <button className="primary" onClick={() => { setModalType('traslado'); setForm({ ...form, id_producto: '', cantidad: '' }) }} style={{ width: 'auto', padding: '8px 14px', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', flex: '0 0 auto' }}>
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
              <div className="table-scroll-wrap">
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
                    {stockMostrar.map(s => {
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
                    {stockMostrar.length === 0 && (
                      <tr>
                        <td colSpan={4} style={{ textAlign: 'center', padding: '40px', color: 'var(--muted)' }}>
                          No se encontraron productos registrados en este depósito.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Panel Lateral: Información y Actividad */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', minWidth: 0 }}>
            <div className="card depositos-card" style={{ padding: '20px', background: 'linear-gradient(to bottom, #ffffff, #f8fafc)' }}>
              <h4 style={{ margin: '0 0 12px 0' }}>Detalles del Nodo</h4>
              <div style={{ fontSize: '0.85rem', lineHeight: '1.6' }}>
                <div style={{ marginBottom: '8px' }}><strong>📍 Ubicación:</strong> {depositoSeleccionado.ubicacion}</div>
                <div style={{ marginBottom: '8px' }}><strong>📝 Descripción:</strong> {depositoSeleccionado.descripcion}</div>
                <div><strong>🏷️ Tipo:</strong> <span style={{ textTransform: 'capitalize' }}>{depositoSeleccionado.tipo ? depositoSeleccionado.tipo.replace('_', ' ') : 'Otro'}</span></div>
              </div>
            </div>

            <div className="card depositos-card" style={{ padding: '20px' }}>
              <h4 style={{ margin: '0 0 16px 0' }}>Actividad Reciente</h4>
              <div className="activity-list" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                {movimientos.map((m, i) => (
                  <div key={i} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start' }}>
                    <div style={{ 
                      width: '8px', height: '8px', borderRadius: '50%', marginTop: '6px',
                      background: m.tipo === 'ingreso' ? '#22c55e' : (m.tipo === 'egreso' ? '#ef4444' : '#f59e0b')
                    }}></div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: 600 }}>{m.producto_nombre}</div>
                        {canEditMov && puedeOperarEnDeposito && m.id && (
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => setEditMovimiento(m)}
                            title="Editar movimiento"
                            style={{ width: 'auto', margin: 0, padding: '2px 8px', fontSize: '0.72rem', flex: '0 0 auto', color: '#1d4ed8', borderColor: '#bfdbfe', background: '#eff6ff' }}
                          >
                            ✏️ Editar
                          </button>
                        )}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                        {m.tipo ? m.tipo.charAt(0).toUpperCase() + m.tipo.slice(1) : 'Movimiento'} de {m.cantidad} unidades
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

      {canEditMov && (
        <EditarMovimientoModal
          movimiento={editMovimiento}
          onClose={() => setEditMovimiento(null)}
          onSaved={(data) => {
            const sinCambios = data?.cambios && Object.keys(data.cambios).length === 0
            setMsg({ text: sinCambios ? 'No se detectaron cambios en el movimiento' : 'Movimiento actualizado correctamente', type: 'success' })
            loadStockYMovimientos()
          }}
          token={token}
          productos={productos}
        />
      )}

      <DepositoMovimientoModal
        modalType={modalType}
        setModalType={setModalType}
        stock={stock}
        form={form}
        setForm={setForm}
        depositoSeleccionado={depositoSeleccionado}
        msg={msg}
        handleAction={handleAction}
        productosOpciones={productosOpciones}
        productoBusqueda={productoBusqueda}
        setProductoBusqueda={setProductoBusqueda}
        isOperadorCivico={isOperadorCivico}
        depositos={depositos}
      />

      <style>{DEPOSITOS_STYLES}</style>
    </div>
  )
}
