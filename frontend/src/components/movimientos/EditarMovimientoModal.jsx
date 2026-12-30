import { useEffect, useMemo, useState } from 'react'
import Modal from '../ui/Modal'
import { apiFetch } from '../../api'
import { ESTADOS_PRODUCTO } from './movimientosHelpers'
import { DEPENDENCIAS_CENTRO_CIVICO, OTRA_DEPENDENCIA } from '../../utils/dependenciasCentroCivico'

const TIPOS_CON_STOCK_EDITABLE = ['ingreso', 'egreso', 'devolucion', 'traslado']

const labelStyle = { display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }
const inputStyle = { width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', background: '#fff', minHeight: 40, boxSizing: 'border-box' }

const toDateInput = (v) => (v ? String(v).split('T')[0] : '')

async function fetchItems(url, key, token) {
  try {
    const res = await apiFetch(url, { token })
    if (!res.ok) return []
    const data = await res.json()
    return data[key] || []
  } catch {
    return []
  }
}

/**
 * Modal para editar un movimiento ya registrado.
 * Se usa desde "Movimientos" y desde "Depósitos" (actividad reciente).
 * Si no se pasan productos / proveedores / instituciones, los carga por su cuenta.
 */
export default function EditarMovimientoModal({
  movimiento,
  onClose,
  onSaved,
  token,
  productos: productosProp,
  proveedores: proveedoresProp,
  instituciones: institucionesProp,
}) {
  const isOpen = !!movimiento
  const [productos, setProductos] = useState(productosProp || [])
  const [proveedores, setProveedores] = useState(proveedoresProp || [])
  const [instituciones, setInstituciones] = useState(institucionesProp || [])
  const [form, setForm] = useState({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const tipo = movimiento?.tipo
  const stockEditable = TIPOS_CON_STOCK_EDITABLE.includes(tipo)

  // Cargar catálogos si no vinieron por props
  useEffect(() => {
    if (!isOpen) return
    if (productosProp?.length) setProductos(productosProp)
    else fetchItems('/api/productos', 'productos', token).then(setProductos)
    if (tipo === 'ingreso') {
      if (proveedoresProp?.length) setProveedores(proveedoresProp)
      else fetchItems('/api/proveedores', 'proveedores', token).then(setProveedores)
    }
    if (tipo === 'egreso' || tipo === 'devolucion') {
      if (institucionesProp?.length) setInstituciones(institucionesProp)
      else fetchItems('/api/instituciones/public/list', 'instituciones', token).then(setInstituciones)
    }
  }, [isOpen, tipo, token, productosProp, proveedoresProp, institucionesProp])

  // Inicializar el formulario con los valores del movimiento
  useEffect(() => {
    if (!movimiento) return
    setError('')
    setForm({
      id_producto: String(movimiento.id_producto ?? ''),
      cantidad: String(Math.abs(Number(movimiento.cantidad) || 0)),
      motivo: movimiento.motivo || '',
      estado_producto: movimiento.estado_producto || '',
      id_proveedor: movimiento.id_proveedor ? String(movimiento.id_proveedor) : '',
      fecha_vencimiento: toDateInput(movimiento.fecha_vencimiento),
      id_institucion: movimiento.id_institucion ? String(movimiento.id_institucion) : '',
      cargo_retira: movimiento.cargo_retira || '',
      fecha_pedido: toDateInput(movimiento.fecha_pedido),
      fecha_salida_camion: toDateInput(movimiento.fecha_salida_camion),
      dependencia_destino: movimiento.dependencia_destino || '',
    })
  }, [movimiento])

  const productosOrdenados = useMemo(
    () => [...productos].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre))),
    [productos]
  )
  const institucionesOrdenadas = useMemo(
    () => [...instituciones].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre))),
    [instituciones]
  )

  if (!isOpen) return null

  const set = (campo) => (e) => setForm(prev => ({ ...prev, [campo]: e.target.value }))
  const esEgresoDependencia = tipo === 'egreso' && !!movimiento.dependencia_destino && !movimiento.id_institucion
  const esTrasladoReparticion = tipo === 'traslado' && !!movimiento.dependencia_destino

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    const body = {
      motivo: form.motivo,
      estado_producto: form.estado_producto || null,
    }

    if (stockEditable) {
      const cantidad = parseInt(form.cantidad, 10)
      if (!cantidad || cantidad <= 0) { setError('Ingrese una cantidad válida mayor a 0'); return }
      if (!form.id_producto) { setError('Seleccione un producto'); return }
      body.cantidad = cantidad
      body.id_producto = parseInt(form.id_producto, 10)
    }

    if (tipo === 'ingreso') {
      body.id_proveedor = form.id_proveedor || null
      body.fecha_vencimiento = form.fecha_vencimiento || null
    }
    if (tipo === 'egreso' || tipo === 'devolucion') {
      if (!esEgresoDependencia) body.id_institucion = form.id_institucion || null
    }
    if (tipo === 'egreso') {
      body.cargo_retira = form.cargo_retira
      body.fecha_pedido = form.fecha_pedido || null
      body.fecha_salida_camion = form.fecha_salida_camion || null
      if (esEgresoDependencia) body.dependencia_destino = form.dependencia_destino
    }
    if (esTrasladoReparticion) body.dependencia_destino = form.dependencia_destino

    setSaving(true)
    try {
      const res = await apiFetch(`/api/movimientos/${movimiento.id}`, {
        method: 'PUT', token, body: JSON.stringify(body)
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'No se pudo actualizar el movimiento')
        return
      }
      onSaved?.(data)
      onClose()
    } catch {
      setError('Error de conexión')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Editar ${tipo || 'movimiento'}`} maxWidth={620}>
      <form onSubmit={handleSubmit}>
        <div style={{ fontSize: '0.8rem', color: '#64748b', marginBottom: 14 }}>
          Movimiento #{movimiento.id}
          {movimiento.deposito_nombre ? ` · ${movimiento.deposito_nombre}` : ''}
          {movimiento.created_at ? ` · ${new Date(movimiento.created_at).toLocaleString('es-AR')}` : ''}
        </div>

        {error && (
          <div className="msg show msg-error" style={{ marginBottom: 14 }}>{error}</div>
        )}

        <div className="responsive-grid-2-sm" style={{ gap: 14 }}>
          <div style={{ gridColumn: '1 / -1' }}>
            <label style={labelStyle}>Producto</label>
            {stockEditable ? (
              <select value={form.id_producto} onChange={set('id_producto')} style={inputStyle} required>
                <option value="">Seleccione un producto</option>
                {productosOrdenados.map(p => (
                  <option key={p.id} value={String(p.id)}>{p.nombre}</option>
                ))}
                {form.id_producto && !productos.some(p => String(p.id) === form.id_producto) && (
                  <option value={form.id_producto}>{movimiento.producto_nombre || `Producto #${form.id_producto}`}</option>
                )}
              </select>
            ) : (
              <input value={movimiento.producto_nombre || ''} disabled style={{ ...inputStyle, background: '#f8fafc' }} />
            )}
          </div>

          <div>
            <label style={labelStyle}>Cantidad</label>
            <input
              type="number"
              min="1"
              value={form.cantidad}
              onChange={set('cantidad')}
              disabled={!stockEditable}
              style={{ ...inputStyle, background: stockEditable ? '#fff' : '#f8fafc' }}
            />
          </div>

          <div>
            <label style={labelStyle}>Estado del producto</label>
            <select value={form.estado_producto} onChange={set('estado_producto')} style={inputStyle}>
              <option value="">Sin especificar</option>
              {[...new Set([...ESTADOS_PRODUCTO, 'bueno', form.estado_producto].filter(Boolean))].map(est => (
                <option key={est} value={est}>{est.charAt(0).toUpperCase() + est.slice(1)}</option>
              ))}
            </select>
          </div>

          {tipo === 'ingreso' && (
            <>
              <div>
                <label style={labelStyle}>Proveedor</label>
                <select value={form.id_proveedor} onChange={set('id_proveedor')} style={inputStyle}>
                  <option value="">Sin proveedor</option>
                  {proveedores.map(prov => (
                    <option key={prov.id} value={String(prov.id)}>{prov.nombre}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={labelStyle}>Fecha de vencimiento</label>
                <input type="date" value={form.fecha_vencimiento} onChange={set('fecha_vencimiento')} style={inputStyle} />
              </div>
            </>
          )}

          {(tipo === 'egreso' || tipo === 'devolucion') && !esEgresoDependencia && (
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Institución</label>
              <select value={form.id_institucion} onChange={set('id_institucion')} style={inputStyle}>
                <option value="">Sin institución</option>
                {institucionesOrdenadas.map(inst => (
                  <option key={inst.id} value={String(inst.id)}>{inst.nombre}</option>
                ))}
              </select>
            </div>
          )}

          {(esEgresoDependencia || esTrasladoReparticion) && (
            <div style={{ gridColumn: '1 / -1' }}>
              <label style={labelStyle}>Dependencia / Repartición de destino</label>
              <input
                list="dependencias-centro-civico"
                value={form.dependencia_destino}
                onChange={set('dependencia_destino')}
                style={inputStyle}
              />
              <datalist id="dependencias-centro-civico">
                {DEPENDENCIAS_CENTRO_CIVICO.filter(dep => dep !== OTRA_DEPENDENCIA).map(dep => (
                  <option key={dep} value={dep} />
                ))}
              </datalist>
            </div>
          )}

          {tipo === 'egreso' && (
            <>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={labelStyle}>Cargo / Persona que recibe</label>
                <input value={form.cargo_retira} onChange={set('cargo_retira')} style={inputStyle} />
              </div>
              <div>
                <label style={labelStyle}>Fecha del pedido</label>
                <input type="date" value={form.fecha_pedido} onChange={set('fecha_pedido')} style={inputStyle} />
              </div>
              {!esEgresoDependencia && (
                <div>
                  <label style={labelStyle}>Fecha salida del camión</label>
                  <input type="date" value={form.fecha_salida_camion} onChange={set('fecha_salida_camion')} style={inputStyle} />
                </div>
              )}
            </>
          )}

          <div style={{ gridColumn: '1 / -1' }}>
            <label style={labelStyle}>Motivo / Observaciones</label>
            <textarea value={form.motivo} onChange={set('motivo')} rows={3} style={{ ...inputStyle, resize: 'vertical' }} />
          </div>
        </div>

        {stockEditable ? (
          <p style={{ fontSize: '0.78rem', color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 12px', marginTop: 14 }}>
            ⚠️ Si cambiás la cantidad o el producto, el stock del depósito se recalcula automáticamente.
          </p>
        ) : (
          <p style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 14 }}>
            En movimientos de tipo "{tipo}" solo se pueden editar los datos descriptivos.
          </p>
        )}

        <div className="mobile-stack" style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 16 }}>
          <button type="button" className="secondary" onClick={onClose} disabled={saving} style={{ width: 'auto', margin: 0 }}>
            Cancelar
          </button>
          <button type="submit" className="primary" disabled={saving} style={{ width: 'auto', margin: 0 }}>
            {saving ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
