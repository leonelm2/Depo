import SelectorTrigger from '../ui/SelectorTrigger'
import EgresoCivicoDestino from './EgresoCivicoDestino'
import { ESTADOS_PRODUCTO, CARGOS } from './movimientosHelpers'

export default function EgresoModal(props) {
  const {
    egresoModalOpen,
    setEgresoModalOpen,
    depositosDisponibles,
    egresoDeposito,
    setEgresoDeposito,
    handleEgresoSubmit,
    instituciones,
    depositos,
    egresoInst,
    setEgresoInst,
    egresoNivel,
    setEgresoNivel,
    setEgresoInstModalOpen,
    egresoCargo,
    setEgresoCargo,
    egresoFechaPedido,
    setEgresoFechaPedido,
    egresoFechaSalidaCamion,
    setEgresoFechaSalidaCamion,
    productos,
    egresoItem,
    setEgresoItem,
    setEgresoProdModalOpen,
    findProducto,
    getStockDisponibleProducto,
    addToEgreso,
    loteEgreso,
    removeFromEgreso,
    updateEgresoItemCantidad,
    egresoMotivo,
    setEgresoMotivo,
    isOperadorCivico,
    usaFlujoCivico,
    egresoTipoDestinoCivico,
    cloneSourceInfo,
    msg,
  } = props
  if (!egresoModalOpen) return null
  const esFlujoCivico = Boolean(usaFlujoCivico ?? isOperadorCivico)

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
      onClick={e => { if (e.target === e.currentTarget) setEgresoModalOpen(false) }}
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
          background: 'linear-gradient(135deg, #fff1f2 0%, #ffe4e6 100%)',
          borderRadius: '20px 20px 0 0',
          flexShrink: 0,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 40, height: 40, borderRadius: 12,
              background: 'linear-gradient(135deg, #f43f5e, #e11d48)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 18, flexShrink: 0,
              boxShadow: '0 4px 12px rgba(225,29,72,0.30)',
            }}>➖</div>
            <div>
              <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#0f172a', lineHeight: 1.2 }}>
                {esFlujoCivico
                  ? (egresoTipoDestinoCivico === 'escuela' ? '🏫 Egreso a Escuelas - Centro Cívico' : '🏛️ Egreso a Dependencias - Centro Cívico')
                  : 'Egreso de Productos'}
              </div>
              <div style={{ fontSize: '0.78rem', color: '#64748b', marginTop: 2, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>Depósito de origen:</span>
                {depositosDisponibles.length > 1 ? (
                  <select
                    value={egresoDeposito}
                    onChange={e => setEgresoDeposito(e.target.value)}
                    style={{ padding: '2px 6px', borderRadius: 6, border: '1px solid #cbd5e1', fontSize: '0.8rem', fontWeight: 600 }}
                  >
                    {depositosDisponibles.map(d => (
                      <option key={d.id} value={d.id}>{d.nombre}</option>
                    ))}
                  </select>
                ) : (
                  <strong>{depositosDisponibles.find(d => String(d.id) === String(egresoDeposito))?.nombre || (esFlujoCivico ? 'Centro Cívico' : 'Central')}</strong>
                )}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setEgresoModalOpen(false)}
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
          {cloneSourceInfo?.tipo === 'egreso' && (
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
              📋 <strong>Clonando egreso #{cloneSourceInfo.id}</strong> — Modificá el destino, los productos o las cantidades y registrá para generar una nueva Orden de Dispensación.
            </div>
          )}
          <form id="egreso-form" onSubmit={handleEgresoSubmit}>
            {/* Destino section */}
            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 14,
              padding: '18px 20px',
              marginBottom: 20,
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  {esFlujoCivico
                    ? (egresoTipoDestinoCivico === 'escuela' ? '🏫 Destino del Egreso (Escuelas / Instituciones)' : '🏛️ Destino del Egreso (Dependencias Centro Cívico)')
                    : 'Destino del Egreso'}
                </div>
                {esFlujoCivico && (
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    Seleccioná si entregás a un área interna o a una escuela
                  </span>
                )}
              </div>

              {esFlujoCivico ? (
                <EgresoCivicoDestino {...props} />
              ) : (
                <>
                  <div style={{ marginBottom: 12 }}>
                    <SelectorTrigger
                      label="Institución o Depósito Destino"
                      placeholder="Buscar escuela o depósito..."
                      selectedItem={instituciones.find(i => i.nombre.toLowerCase() === egresoInst.trim().toLowerCase()) || (egresoInst ? { nombre: egresoInst, departamento: egresoNivel ? `Nivel: ${egresoNivel}` : '' } : null)}
                      onClick={() => setEgresoInstModalOpen(true)}
                      onClear={() => { setEgresoInst(''); setEgresoNivel('') }}
                      required
                    />
                  </div>
                  <div className="responsive-grid-2-sm">
                    <div>
                      <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Cargo de quien recibe</label>
                      <select
                        value={egresoCargo}
                        onChange={e => setEgresoCargo(e.target.value)}
                        required={!depositos.some(d => d.nombre.toLowerCase() === egresoInst.trim().toLowerCase())}
                        style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', background: '#fff', minHeight: 40 }}
                      >
                        <option value="">Seleccionar cargo...</option>
                        {CARGOS.map(c => (
                          <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Nivel Educativo</label>
                      <input
                        type="text"
                        value={egresoNivel}
                        placeholder="Se cargará automáticamente"
                        readOnly
                        disabled
                        style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', minHeight: 40, background: '#f1f5f9' }}
                      />
                    </div>
                  </div>
                  <div className="responsive-grid-2-sm" style={{ marginTop: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Fecha de Creación del Pedido</label>
                      <input
                        type="date"
                        value={egresoFechaPedido}
                        onChange={e => setEgresoFechaPedido(e.target.value)}
                        style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', background: '#fff', minHeight: 40 }}
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Fecha Salida del Camión</label>
                      <input
                        type="date"
                        value={egresoFechaSalidaCamion}
                        onChange={e => setEgresoFechaSalidaCamion(e.target.value)}
                        style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', background: '#fff', minHeight: 40 }}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Add item section */}
            <div style={{
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              borderRadius: 14,
              padding: '18px 20px',
              marginBottom: 20,
            }}>
              <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 14 }}>
                Agregar producto a egresar
              </div>

              <div style={{ marginBottom: 12 }}>
                <SelectorTrigger
                  label="Producto"
                  placeholder="Buscar producto en catálogo..."
                  selectedItem={productos.find(p => p.nombre.toLowerCase() === egresoItem.productoNombre.trim().toLowerCase()) || (egresoItem.productoNombre ? { nombre: egresoItem.productoNombre } : null)}
                  onClick={() => setEgresoProdModalOpen(true)}
                  onClear={() => setEgresoItem({ ...egresoItem, productoNombre: '' })}
                />
                {(() => {
                  const inputVal = egresoItem.productoNombre.trim()
                  if (!inputVal) {
                    return (
                      <div style={{ marginTop: 6, fontSize: '0.78rem', color: '#64748b' }}>
                        ℹ️ Busque un producto para verificar su stock en {esFlujoCivico ? 'Centro Cívico' : (depositos.find(d => String(d.id) === String(egresoDeposito))?.nombre || 'Depósito Central')}.
                      </div>
                    )
                  }
                  const selectedProd = findProducto(inputVal)
                  if (!selectedProd) {
                    return (
                      <div style={{ marginTop: 6, fontSize: '0.78rem', color: '#ef4444' }}>
                        ⚠️ Producto no encontrado en el catálogo.
                      </div>
                    )
                  }
                  const stockDisp = getStockDisponibleProducto(selectedProd, egresoDeposito)
                  const nombreDep = esFlujoCivico ? 'Centro Cívico' : (depositos.find(d => String(d.id) === String(egresoDeposito))?.nombre || 'Depósito Central')
                  if (stockDisp > 0) {
                    return (
                      <div style={{
                        marginTop: 6, padding: '5px 10px',
                        background: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        borderRadius: 8, fontSize: '0.78rem',
                        color: '#166534', fontWeight: 600,
                        display: 'flex', alignItems: 'center', gap: 6,
                      }}>
                        <span>📦</span>
                        <span>Stock disponible ({nombreDep}): <strong>{stockDisp}</strong> {selectedProd.unidad_medida || 'u.'}</span>
                      </div>
                    )
                  }
                  return (
                    <div style={{
                      marginTop: 6, padding: '5px 10px',
                      background: '#fffbe6',
                      border: '1px solid #ffe58f',
                      borderRadius: 8, fontSize: '0.78rem',
                      color: '#d48806', fontWeight: 600,
                      display: 'flex', alignItems: 'center', gap: 6,
                    }}>
                      <span>⚠️</span>
                      <span>Sin stock disponible en {nombreDep}</span>
                    </div>
                  )
                })()}
              </div>

              <div className="mov-add-row-egreso">
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Cantidad *</label>
                  <input
                    type="number"
                    value={egresoItem.cantidad}
                    onChange={e => setEgresoItem({ ...egresoItem, cantidad: e.target.value })}
                    placeholder="0"
                    min="1"
                    style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', minHeight: 40 }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Estado</label>
                  <select value={egresoItem.estado} onChange={e => setEgresoItem({ ...egresoItem, estado: e.target.value })} style={{ width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', background: '#fff', minHeight: 40 }}>
                    {ESTADOS_PRODUCTO.map(est => (
                      <option key={est} value={est}>{est.charAt(0).toUpperCase() + est.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <button
                  type="button"
                  onClick={addToEgreso}
                  style={{
                    margin: 0, width: 'auto', padding: '9px 18px', minHeight: 40,
                    background: 'linear-gradient(135deg, #f43f5e, #e11d48)',
                    border: '1.5px solid rgba(225,29,72,0.50)',
                    borderRadius: 10, color: '#fff', fontWeight: 700, fontSize: '0.875rem',
                    display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer',
                    boxShadow: '0 2px 8px rgba(225,29,72,0.25)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{ fontSize: 16, lineHeight: 1 }}>+</span> Agregar
                </button>
              </div>
            </div>

            {/* Item list */}
            {loteEgreso.length > 0 ? (
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span>Productos a Egresar</span>
                  <span style={{ background: '#f43f5e', color: '#fff', borderRadius: 99, padding: '1px 8px', fontSize: '0.72rem', fontWeight: 700 }}>{loteEgreso.length}</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {loteEgreso.map((item, idx) => (
                    <div key={idx} className="mov-lote-item" style={{
                      padding: '11px 16px',
                      background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 10,
                      borderLeft: '3px solid #f43f5e',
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
                            onChange={e => updateEgresoItemCantidad?.(idx, e.target.value)}
                            aria-label={`Cantidad de ${item.nombre}`}
                            style={{ width: 72, padding: '4px 8px', borderRadius: 8, border: '1.5px solid #fecdd3', fontSize: '0.8rem', fontWeight: 700, color: '#be123c', textAlign: 'right', minHeight: 30, margin: 0, background: '#fff' }}
                          />
                          <span style={{ fontSize: '0.75rem', color: '#be123c', fontWeight: 600 }}>u.</span>
                        </div>
                        <span style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0', borderRadius: 99, padding: '2px 10px', fontSize: '0.75rem', fontWeight: 600 }}>
                          {item.estado}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromEgreso(idx)}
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
              <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }}>Motivo del egreso</label>
              <input
                type="text"
                value={egresoMotivo}
                onChange={e => setEgresoMotivo(e.target.value)}
                placeholder={esFlujoCivico
                  ? (egresoTipoDestinoCivico === 'escuela' ? 'Ej: Entrega de útiles a escuela, retiro directivo...' : 'Ej: Solicitud interna de suministros, insumos para reunión...')
                  : 'Ej: Entrega a escuela, donación, traslado...'}
                style={{ width: '100%', padding: '9px 14px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', minHeight: 40 }}
              />
            </div>
            {msg?.type === 'error' && msg?.text && (
              <div className="msg show msg-error" style={{ marginTop: 14, marginBottom: 0 }}>
                {msg.text}
              </div>
            )}
          </form>
        </div>

        {/* Footer */}
        <div className="custom-modal-footer" style={{
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          padding: '16px 24px', borderTop: '1px solid #e2e8f0',
          background: '#f8fafc', borderRadius: '0 0 20px 20px', flexShrink: 0, gap: 12,
        }}>
          <div style={{ fontSize: '0.82rem', color: '#64748b' }}>
            {loteEgreso.length > 0
              ? <span>🔴 <strong>{loteEgreso.length}</strong> producto{loteEgreso.length !== 1 ? 's' : ''} listos para egresar</span>
              : <span>Agregá al menos un producto para continuar</span>
            }
          </div>
          <div className="custom-modal-footer-actions">
            <button
              type="button"
              className="secondary"
              onClick={() => setEgresoModalOpen(false)}
              style={{ margin: 0, width: 'auto' }}
            >Cancelar</button>
            <button
              type="submit"
              form="egreso-form"
              disabled={loteEgreso.length === 0}
              style={{
                margin: 0, width: 'auto', padding: '9px 22px',
                background: loteEgreso.length === 0 ? '#cbd5e1' : 'linear-gradient(135deg, #f43f5e, #e11d48)',
                border: loteEgreso.length === 0 ? '1.5px solid #cbd5e1' : '1.5px solid rgba(225,29,72,0.50)',
                borderRadius: 10, color: '#fff', fontWeight: 700,
                fontSize: '0.875rem', cursor: loteEgreso.length === 0 ? 'not-allowed' : 'pointer',
                boxShadow: loteEgreso.length === 0 ? 'none' : '0 4px 12px rgba(225,29,72,0.30)',
              }}
            >
              {esFlujoCivico
                ? (egresoTipoDestinoCivico === 'escuela' ? '✓ Registrar Egreso a Escuela' : '✓ Registrar Egreso a Dependencia')
                : '✓ Registrar Egreso'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
