import ActionIcon from '../ui/ActionIcon'
import SelectorTrigger from '../ui/SelectorTrigger'
import { ESTADOS_PRODUCTO, comprimirImagen, isCivico } from './movimientosHelpers'

export default function IngresoModal({
  ingresoModalOpen,
  setIngresoModalOpen,
  depositosDisponibles,
  ingresoDeposito,
  setIngresoDeposito,
  productos,
  ingresoItem,
  setIngresoItem,
  setIngresoProdModalOpen,
  proveedores,
  depositos,
  addToIngreso,
  loteIngreso,
  removeFromIngreso,
  updateIngresoItemCantidad,
  ingresoMotivo,
  setIngresoMotivo,
  ingresoFoto,
  setIngresoFoto,
  handleIngresoSubmit,
  isOperadorCivico,
  isOperadorDeposito,
  cloneSourceInfo,
  msg,
  setMsg,
}) {
  if (!ingresoModalOpen) return null

  return (
    <div
      className="custom-modal-overlay"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.60)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: 16,
        overflowY: 'auto',
      }}
      onClick={e => { if (e.target === e.currentTarget) setIngresoModalOpen(false) }}
    >
      <div className="custom-modal-sheet" style={{
        background: '#ffffff',
        borderRadius: 20,
        width: 'min(900px, 100%)',
        maxHeight: '92vh',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        boxShadow: '0 25px 60px -12px rgba(15,23,42,0.25)',
        border: '1px solid #e2e8f0',
        animation: 'modalSlideUp 0.25s ease-out',
      }}>

        {/* Header */}
        <div className="custom-modal-header" style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '18px 24px',
          borderBottom: '1px solid #e2e8f0',
          background: 'linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%)',
          borderRadius: '20px 20px 0 0',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 12,
              background: 'linear-gradient(135deg, #10b981, #059669)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 4px 12px rgba(16,185,129,0.30)',
            }}>
              <ActionIcon name="agregar" size={20} />
            </div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a', lineHeight: 1.2 }}>Registrar Ingreso</div>
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>Depósito:</span>
                {depositosDisponibles.length > 1 ? (
                  <select
                    value={ingresoDeposito}
                    onChange={e => setIngresoDeposito(e.target.value)}
                    style={{ padding: '2px 6px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 600 }}
                  >
                    {depositosDisponibles.map(d => (
                      <option key={d.id} value={d.id}>{d.nombre}</option>
                    ))}
                  </select>
                ) : (
                  <strong>{depositosDisponibles.find(d => String(d.id) === String(ingresoDeposito))?.nombre || (isOperadorCivico ? 'Centro Cívico' : 'Central')}</strong>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIngresoModalOpen(false)}
            style={{
              background: 'transparent', border: 'none', color: '#64748b',
              width: 32, height: 32, borderRadius: '50%', cursor: 'pointer',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '1.2rem', padding: 0, margin: 0, minHeight: 0,
            }}
          >✕</button>
        </div>

        {/* Body */}
        <div className="custom-modal-body" style={{ padding: '20px 24px', flex: 1 }}>
          {cloneSourceInfo?.tipo === 'ingreso' && (
            <div style={{
              marginBottom: 16,
              padding: '10px 14px',
              background: '#f0fdfa',
              border: '1px solid #99f6e4',
              borderRadius: 10,
              color: '#115e59',
              fontSize: '0.82rem',
              fontWeight: 500,
            }}>
              📋 <strong>Clonando ingreso #{cloneSourceInfo.id}</strong> — Modificá los productos, cantidades o motivo y registrá para generar un nuevo movimiento.
            </div>
          )}
          {/* Add item section */}
          <div style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: 14,
            padding: '18px 20px',
            marginBottom: 20,
          }}>
            <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>
              Agregar producto
            </div>

            {/* Row 1: Producto + Origen */}
            <div className="responsive-grid-2-sm" style={{ marginBottom: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Producto *</label>
                <SelectorTrigger
                  placeholder="Buscar en catálogo..."
                  selectedItem={productos.find(p => String(p.id) === String(ingresoItem.productoId))}
                  onClick={() => setIngresoProdModalOpen(true)}
                  onClear={() => setIngresoItem({ ...ingresoItem, productoId: '' })}
                />
                {(() => {
                  const sel = productos.find(p => String(p.id) === String(ingresoItem.productoId))
                  if (!sel) return null
                  const stock = Number(sel.stock_central ?? sel.stock_actual ?? 0)
                  return (
                    <div style={{
                      marginTop: 6, padding: '5px 10px',
                      background: stock === 0 ? '#fffbe6' : '#f0fdf4',
                      border: `1px solid ${stock === 0 ? '#ffe58f' : '#bbf7d0'}`,
                      borderRadius: 8, fontSize: '0.78rem',
                      color: stock === 0 ? '#d48806' : '#166534', fontWeight: 600,
                      display: 'flex', alignItems: 'center', gap: 6,
                    }}>
                      <span>📦</span>
                      <span>Stock actual: <strong>{stock}</strong> {sel.unidad_medida || 'u.'}</span>
                      {stock === 0 && <span style={{ color: '#d48806' }}>⚠️ Sin stock</span>}
                    </div>
                  )
                })()}
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Origen</label>
                <select
                  value={ingresoItem.proveedorId}
                  onChange={e => setIngresoItem({ ...ingresoItem, proveedorId: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', background: '#fff', minHeight: 40 }}
                >
                  <option value="">Sin proveedor / Sin origen</option>
                  <optgroup label="Proveedores">
                    {proveedores.length === 0 && <option disabled>No hay proveedores</option>}
                    {proveedores.map(prov => (
                      <option key={`prov-${prov.id}`} value={`prov-${prov.id}`}>{prov.nombre}</option>
                    ))}
                  </optgroup>
                  {!isOperadorCivico && (() => {
                    const trasladosDisponibles = depositos.filter(d => {
                      if (String(d.id) === String(ingresoDeposito)) return false
                      // Si es operador de depósito, quitar traslados desde Centro Cívico
                      if (isOperadorDeposito && isCivico(d)) return false
                      return true
                    })
                    if (trasladosDisponibles.length === 0) return null
                    return (
                      <optgroup label="Depósitos (traslado)">
                        {trasladosDisponibles.map(d => (
                          <option key={`dep-${d.id}`} value={`dep-${d.id}`}>{d.nombre}</option>
                        ))}
                      </optgroup>
                    )
                  })()}
                </select>
              </div>
            </div>

            {/* Row 2: Cantidad + Estado + Vencimiento + Botón */}
            <div className="mov-add-row-ingreso">
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Cantidad *</label>
                <input
                  type="number"
                  value={ingresoItem.cantidad}
                  onChange={e => setIngresoItem({ ...ingresoItem, cantidad: e.target.value })}
                  placeholder="0"
                  min="1"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', minHeight: 40 }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Estado</label>
                <select
                  value={ingresoItem.estado}
                  onChange={e => setIngresoItem({ ...ingresoItem, estado: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', background: '#fff', minHeight: 40 }}
                >
                  {ESTADOS_PRODUCTO.map(est => (
                    <option key={est} value={est}>{est.charAt(0).toUpperCase() + est.slice(1)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Vencimiento</label>
                <input
                  type="date"
                  value={ingresoItem.fechaVencimiento || ''}
                  onChange={e => setIngresoItem({ ...ingresoItem, fechaVencimiento: e.target.value })}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', minHeight: 40 }}
                />
              </div>
              <button
                type="button"
                onClick={addToIngreso}
                style={{
                  margin: 0, width: 'auto', padding: '9px 18px', minHeight: 40,
                  background: 'linear-gradient(135deg, #10b981, #059669)',
                  border: '1.5px solid rgba(5,150,105,0.50)',
                  borderRadius: 10, color: '#fff', fontWeight: 700, fontSize: '0.875rem',
                  display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(16,185,129,0.25)',
                  whiteSpace: 'nowrap',
                }}
              >
                <span style={{ fontSize: 16, lineHeight: 1 }}>+</span> Agregar
              </button>
            </div>
          </div>

          {/* Item list */}
          {loteIngreso.length > 0 ? (
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>Lista de productos</span>
                <span style={{ background: '#10b981', color: '#fff', borderRadius: 99, padding: '1px 8px', fontSize: '0.72rem', fontWeight: 700 }}>{loteIngreso.length}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {loteIngreso.map((item, idx) => (
                  <div key={idx} className="mov-lote-item" style={{
                    padding: '11px 16px',
                    background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10,
                    borderLeft: '3px solid #10b981',
                  }}>
                    <div style={{ flex: 1, fontWeight: 600, fontSize: '0.9rem', color: '#0f172a', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.nombre}
                    </div>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <input
                          type="number"
                          min="1"
                          value={item.cantidad}
                          onChange={e => updateIngresoItemCantidad?.(idx, e.target.value)}
                          aria-label={`Cantidad de ${item.nombre}`}
                          style={{ width: 72, padding: '4px 8px', borderRadius: 8, border: '1.5px solid #a7f3d0', fontSize: '0.8rem', fontWeight: 700, color: '#047857', textAlign: 'right', minHeight: 30, margin: 0, background: '#fff' }}
                        />
                        <span style={{ fontSize: '0.75rem', color: '#047857', fontWeight: 600 }}>u.</span>
                      </div>
                      <span style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0', borderRadius: 99, padding: '2px 10px', fontSize: '0.75rem', fontWeight: 600 }}>
                        {item.estado}
                      </span>
                      {item.fecha_vencimiento && (
                        <span style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a', borderRadius: 99, padding: '2px 10px', fontSize: '0.75rem', fontWeight: 600 }}>
                          📅 {item.fecha_vencimiento}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFromIngreso(idx)}
                      style={{
                        background: 'transparent', border: 'none', color: '#94a3b8',
                        width: 28, height: 28, borderRadius: '50%', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontSize: '1rem', padding: 0, margin: 0, minHeight: 0,
                        flexShrink: 0, transition: 'all 0.15s',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.background = '#fef2f2'; e.currentTarget.style.color = '#ef4444' }}
                      onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#94a3b8' }}
                      title="Quitar"
                    >✕</button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div style={{
              textAlign: 'center', padding: '28px 20px',
              border: '2px dashed #e2e8f0', borderRadius: 14,
              color: '#94a3b8', marginBottom: 20, background: '#fafbfc',
            }}>
              <div style={{ fontSize: '1.6rem', marginBottom: 8, opacity: 0.5 }}>📦</div>
              <div style={{ fontWeight: 600, color: '#475569', fontSize: '0.9rem' }}>Sin productos agregados</div>
              <div style={{ fontSize: '0.8rem', marginTop: 4 }}>Completá los campos arriba y hacé clic en "+ Agregar"</div>
            </div>
          )}

          {/* Motivo */}
          <div style={{ marginBottom: 4 }}>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Motivo del ingreso</label>
            <input
              type="text"
              value={ingresoMotivo}
              onChange={e => setIngresoMotivo(e.target.value)}
              placeholder="Ej: Compra ordinaria, donación, devolución..."
              style={{ width: '100%', padding: '9px 14px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', minHeight: 40 }}
            />
          </div>

          {/* Foto (opcional) */}
          <div style={{ marginTop: 12 }}>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Foto del ingreso (Opcional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                const file = e.target.files?.[0]
                if (!file) return
                try {
                  setIngresoFoto(await comprimirImagen(file))
                } catch (err) {
                  setIngresoFoto(null)
                  setMsg({ text: err.message, type: 'error' })
                }
                e.target.value = ''
              }}
              style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px dashed #cbd5e1', fontSize: '0.875rem', background: '#fff' }}
            />
            {ingresoFoto && (
              <div style={{ position: 'relative', width: 72, height: 72, marginTop: 10, borderRadius: 8, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
                <img src={ingresoFoto.datos} alt="Foto del ingreso" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                <button
                  type="button"
                  aria-label="Quitar foto"
                  onClick={() => setIngresoFoto(null)}
                  style={{ position: 'absolute', top: 2, right: 2, background: 'rgba(255,0,0,0.7)', color: 'white', border: 'none', borderRadius: '50%', width: 20, height: 20, fontSize: 12, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 0 }}
                >×</button>
              </div>
            )}
          </div>
          {msg?.type === 'error' && msg?.text && (
            <div className="msg show msg-error" style={{ marginTop: 14, marginBottom: 0 }}>
              {msg.text}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="custom-modal-footer" style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '16px 24px', borderTop: '1px solid #e2e8f0',
          background: '#f8fafc', borderRadius: '0 0 20px 20px', flexShrink: 0, gap: 12,
        }}>
          <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
            {loteIngreso.length > 0
              ? <span>🟢 <strong>{loteIngreso.length}</strong> producto{loteIngreso.length !== 1 ? 's' : ''} listos para ingresar</span>
              : <span>Agregá al menos un producto para continuar</span>
            }
          </div>
          <div className="custom-modal-footer-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setIngresoModalOpen(false)}
              style={{ margin: 0, width: 'auto' }}
            >Cancelar</button>
            <button
              type="button"
              onClick={handleIngresoSubmit}
              disabled={loteIngreso.length === 0}
              style={{
                margin: 0, width: 'auto', padding: '9px 22px',
                background: loteIngreso.length === 0 ? '#cbd5e1' : 'linear-gradient(135deg, #10b981, #059669)',
                border: loteIngreso.length === 0 ? '1.5px solid #cbd5e1' : '1.5px solid rgba(5,150,105,0.50)',
                borderRadius: 10, color: '#fff', fontWeight: 700,
                fontSize: '0.875rem', cursor: loteIngreso.length === 0 ? 'not-allowed' : 'pointer',
                boxShadow: loteIngreso.length === 0 ? 'none' : '0 4px 12px rgba(16,185,129,0.30)',
              }}
            >
              ✓ Registrar Ingreso
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
