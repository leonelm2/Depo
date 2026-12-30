import ActionIcon from '../ui/ActionIcon'
import { printMovimiento } from '../../utils/printHelpers'
import { getMovimientoGroupId, groupMovimientos } from './movimientosHelpers'

export default function MovimientosTimelineTab({
  filterDesde,
  setFilterDesde,
  filterHasta,
  setFilterHasta,
  filterTipo,
  setFilterTipo,
  filterUsuario,
  setFilterUsuario,
  filterProveedor,
  setFilterProveedor,
  loadMovimientos,
  movimientos,
  groupedMovimientos,
  selectedGroupIds = [],
  onToggleGroup,
  onSelectAllGroups,
  onClearSelectedGroups,
  productos,
  instituciones,
  canCreate,
  setDetalleData,
  setDetalleModalOpen,
  openDevolucionModal,
  openCloneModal,
  handleEstadoEgresoChange,
  setEditMovimiento,
}) {
  const grouped = groupedMovimientos || groupMovimientos(movimientos)
  const selectedSet = new Set(selectedGroupIds)
  const allSelected = grouped.length > 0 && grouped.every((g, idx) => selectedSet.has(getMovimientoGroupId(g, idx)))

  return (
    <>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <label style={{ display: 'block', fontSize: '0.8rem' }}>Desde</label>
          <input type="date" value={filterDesde} onChange={e => setFilterDesde(e.target.value)} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '0.8rem' }}>Hasta</label>
          <input type="date" value={filterHasta} onChange={e => setFilterHasta(e.target.value)} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '0.8rem' }}>Tipo</label>
          <select value={filterTipo} onChange={e => setFilterTipo(e.target.value)}>
            <option value="">Todos</option>
            <option value="ingreso">Ingreso</option>
            <option value="egreso">Egreso</option>
            <option value="ajuste">Ajuste</option>
            <option value="devolucion">Devolución</option>
          </select>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '0.8rem' }}>Usuario</label>
          <input placeholder="Nombre o id" value={filterUsuario} onChange={e => setFilterUsuario(e.target.value)} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '0.8rem' }}>Proveedor</label>
          <input placeholder="Nombre o id" value={filterProveedor} onChange={e => setFilterProveedor(e.target.value)} />
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
          <button type="button" onClick={() => loadMovimientos()}>Buscar</button>
          <button
            type="button"
            onClick={() => {
              setFilterDesde('')
              setFilterHasta('')
              setFilterTipo('')
              setFilterUsuario('')
              setFilterProveedor('')
              loadMovimientos({})
            }}
            className="secondary"
          >
            Limpiar
          </button>
        </div>
      </div>

      {grouped.length > 0 && typeof onToggleGroup === 'function' && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 10,
            padding: '8px 14px',
            marginBottom: 12,
            background: selectedGroupIds.length > 0 ? '#eff6ff' : '#f8fafc',
            border: `1px solid ${selectedGroupIds.length > 0 ? '#bfdbfe' : '#e2e8f0'}`,
            borderRadius: 10,
            fontSize: '0.85rem',
          }}
        >
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', margin: 0, fontWeight: 600, color: '#334155', textTransform: 'none' }}>
            <input
              type="checkbox"
              checked={allSelected}
              onChange={() => (allSelected ? onClearSelectedGroups?.() : onSelectAllGroups?.())}
              style={{ width: 16, height: 16, minHeight: 'auto', margin: 0, cursor: 'pointer' }}
            />
            {allSelected ? 'Deseleccionar todos' : 'Seleccionar todos'}
          </label>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ color: selectedGroupIds.length > 0 ? '#1d4ed8' : '#64748b', fontWeight: selectedGroupIds.length > 0 ? 600 : 400 }}>
              {selectedGroupIds.length > 0
                ? `${selectedGroupIds.length} movimiento(s) seleccionado(s) para descargar`
                : 'Sin selección: se descargarán todos los movimientos visibles'}
            </span>
            {selectedGroupIds.length > 0 && (
              <button
                type="button"
                className="secondary"
                onClick={() => onClearSelectedGroups?.()}
                style={{ width: 'auto', margin: 0, padding: '4px 10px', fontSize: '0.78rem' }}
              >
                Limpiar selección
              </button>
            )}
          </div>
        </div>
      )}

      <div style={{ position: 'relative', paddingLeft: 12, marginTop: 24, marginBottom: 40 }}>
        {/* Línea vertical conectora */}
        <div style={{ position: 'absolute', top: 0, bottom: 0, left: 104, width: 2, background: '#e2e8f0', zIndex: 0 }}></div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          {grouped.map((group, i) => {
            const groupId = getMovimientoGroupId(group, i)
            const isSelected = selectedSet.has(groupId)
            const first = group.items[0]
            const isMulti = group.items.length > 1
            const totalCantidad = group.items.reduce((sum, item) => sum + Number(item.cantidad || 0), 0)
            const proveedoresResumen = [...new Set(group.items.map(item => item.proveedor_nombre).filter(Boolean))]

            let proveedorDisplay = '-'
            if (first.tipo === 'egreso') {
              proveedorDisplay = first.dependencia_destino ? `🏛️ ${first.dependencia_destino}` : (first.institucion_nombre ? `🏫 ${first.institucion_nombre}` : '-')
            } else if (first.tipo === 'ingreso') {
              proveedorDisplay = proveedoresResumen.length > 0 ? proveedoresResumen.join(', ') : 'Sin proveedor'
            } else {
              proveedorDisplay = proveedoresResumen.length > 0 ? proveedoresResumen.join(', ') : '-'
            }

            const productosDisplay = isMulti
              ? [...new Set(group.items.map(item => item.producto_nombre).filter(Boolean))].join(', ')
              : (first.producto_nombre || '-')

            let iconColor = '#64748b'; let iconBg = '#f1f5f9'; let iconChar = '•'; let borderColor = '#cbd5e1'
            if (first.tipo === 'ingreso') { iconColor = '#16a34a'; iconBg = '#dcfce7'; iconChar = '↓'; borderColor = '#bbf7d0' }
            else if (first.tipo === 'egreso') { iconColor = '#dc2626'; iconBg = '#fee2e2'; iconChar = '↑'; borderColor = '#fecaca' }
            else if (first.tipo === 'devolucion') { iconColor = '#2563eb'; iconBg = '#dbeafe'; iconChar = '↺'; borderColor = '#bfdbfe' }
            else if (first.tipo === 'ajuste') { iconColor = '#d97706'; iconBg = '#fef3c7'; iconChar = '±'; borderColor = '#fde68a' }

            const openDetalle = () => {
              setDetalleData({
                proveedor: proveedoresResumen.length > 0 ? proveedoresResumen.join(', ') : (first.tipo === 'egreso' ? (first.dependencia_destino ? `🏛️ ${first.dependencia_destino}` : first.institucion_nombre) : null),
                deposito: first.deposito_nombre,
                institucion: first.dependencia_destino ? `Centro Cívico - ${first.dependencia_destino}` : first.institucion_nombre,
                dependencia_destino: first.dependencia_destino,
                cargo_retira: first.cargo_retira,
                fecha_pedido: first.fecha_pedido,
                fecha_salida_camion: first.fecha_salida_camion,
                productos: group.items
              })
              setDetalleModalOpen(true)
            }

            return (
              <div key={first.id || i} style={{ display: 'flex', gap: 24, position: 'relative', zIndex: 1, animation: `fadeInUp 0.4s ease-out ${Math.min(i * 0.05, 0.5)}s backwards` }}>
                {/* Fecha a la izquierda */}
                <div style={{ width: 65, flexShrink: 0, textAlign: 'right', paddingTop: 6 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 800, color: '#334155' }}>
                    {first.created_at ? new Date(first.created_at).toLocaleDateString('es-AR', { day: '2-digit', month: 'short' }) : '-'}
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: 2, fontWeight: 600 }}>
                    {first.created_at ? new Date(first.created_at).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' }) : ''}
                  </div>
                </div>

                {/* Nodo Central */}
                <div style={{
                  width: 34, height: 34, borderRadius: '50%', background: iconBg, border: `2px solid ${borderColor}`,
                  display: 'flex', alignItems: 'center', justifyContent: 'center', color: iconColor, fontWeight: 'bold', fontSize: '1.1rem',
                  boxShadow: '0 0 0 5px #f8fafc', flexShrink: 0, marginTop: 4
                }}>
                  {iconChar}
                </div>

                {/* Tarjeta de Contenido */}
                <div
                  style={{
                    flex: 1, background: '#fff', border: `1px solid ${isSelected ? '#3b82f6' : '#e2e8f0'}`, borderRadius: 16, padding: '16px 20px',
                    boxShadow: isSelected ? '0 0 0 2px rgba(59, 130, 246, 0.15)' : '0 4px 6px -1px rgba(0, 0, 0, 0.05)', transition: 'transform 0.2s, box-shadow 0.2s, border-color 0.2s',
                    cursor: 'pointer'
                  }}
                  onMouseOver={e => { e.currentTarget.style.transform = 'translateY(-3px)'; e.currentTarget.style.boxShadow = '0 10px 15px -3px rgba(0, 0, 0, 0.1)'; e.currentTarget.style.borderColor = isSelected ? '#2563eb' : '#cbd5e1' }}
                  onMouseOut={e => { e.currentTarget.style.transform = 'translateY(0)'; e.currentTarget.style.boxShadow = isSelected ? '0 0 0 2px rgba(59, 130, 246, 0.15)' : '0 4px 6px -1px rgba(0, 0, 0, 0.05)'; e.currentTarget.style.borderColor = isSelected ? '#3b82f6' : '#e2e8f0' }}
                  onClick={openDetalle}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                        {typeof onToggleGroup === 'function' && (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onClick={e => e.stopPropagation()}
                            onChange={() => onToggleGroup(groupId)}
                            title="Seleccionar movimiento para descargar"
                            aria-label="Seleccionar movimiento para descargar"
                            style={{ width: 16, height: 16, minHeight: 'auto', margin: 0, cursor: 'pointer' }}
                          />
                        )}
                        <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: iconColor, background: iconBg, padding: '3px 10px', borderRadius: 12, letterSpacing: '0.5px' }}>
                          {first.tipo}
                        </span>
                        {first.estado_egreso && first.tipo === 'egreso' && (
                          <span style={{ fontSize: '0.7rem', color: '#64748b', border: '1px solid #cbd5e1', padding: '3px 10px', borderRadius: 12, fontWeight: 600 }}>
                            {first.estado_egreso.toUpperCase()}
                          </span>
                        )}
                      </div>
                      <h4 style={{ margin: 0, fontSize: '1.05rem', color: '#0f172a', fontWeight: 800, lineHeight: 1.3 }}>
                        {productosDisplay}
                      </h4>
                      <div style={{ fontSize: '0.85rem', color: '#64748b', marginTop: 6, display: 'flex', alignItems: 'center', gap: 8, fontWeight: 500 }}>
                        <span>👤 {first.usuario_nombre}</span>
                        <span style={{ color: '#cbd5e1' }}>•</span>
                        <span>🏢 {proveedorDisplay}</span>
                      </div>
                      {first.motivo && (
                        <div style={{ fontSize: '0.85rem', color: '#475569', marginTop: 8, fontStyle: 'italic', background: '#f8fafc', padding: '6px 12px', borderRadius: 6 }}>
                          "{first.motivo}"
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontSize: '1.5rem', fontWeight: 800, color: iconColor }}>
                        {first.tipo === 'egreso' || (first.tipo === 'ajuste' && totalCantidad < 0) ? '-' : '+'}{Math.abs(isMulti ? totalCantidad : first.cantidad)}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Unidades
                      </div>
                    </div>
                  </div>

                  {/* ACCIONES DEL MOVIMIENTO */}
                  <div style={{ marginTop: 16, paddingTop: 12, borderTop: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="secondary"
                        onClick={(e) => { e.stopPropagation(); printMovimiento(group.items, instituciones, productos) }}
                        title="Imprimir movimiento"
                        style={{ width: 'auto', margin: 0, minWidth: 32, padding: '4px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6 }}
                      >
                        <ActionIcon name="imprimir" size={15} /> Imprimir
                      </button>
                      {canCreate && openCloneModal && ['ingreso', 'egreso', 'devolucion'].includes(String(first.tipo || '').toLowerCase()) && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={(e) => { e.stopPropagation(); openCloneModal(group) }}
                          title="Clonar movimiento para editar y crear uno nuevo"
                          style={{ width: 'auto', margin: 0, padding: '4px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6, color: '#0f766e', borderColor: '#99f6e4', background: '#f0fdfa' }}
                        >
                          📋 Clonar
                        </button>
                      )}
                      {canCreate && setEditMovimiento && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={(e) => {
                            e.stopPropagation()
                            if (isMulti) {
                              // Varios productos: abrir el detalle para elegir cuál editar
                              openDetalle()
                            } else {
                              setEditMovimiento(first)
                            }
                          }}
                          title={isMulti ? 'Elegir el producto a editar' : 'Editar movimiento'}
                          style={{ width: 'auto', margin: 0, padding: '4px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6, color: '#1d4ed8', borderColor: '#bfdbfe', background: '#eff6ff' }}
                        >
                          ✏️ Editar
                        </button>
                      )}
                      {canCreate && first.tipo === 'egreso' && first.estado_egreso !== 'entregado' && (
                        <button
                          type="button"
                          className="secondary"
                          onClick={(e) => { e.stopPropagation(); openDevolucionModal(group) }}
                          title="Registrar Devolución"
                          style={{ width: 'auto', margin: 0, padding: '4px 10px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6, color: '#d97706', borderColor: '#fde68a', background: '#fffbeb' }}
                        >
                          ↩️ Devolver
                        </button>
                      )}
                    </div>

                    <div>
                      {canCreate && first.tipo === 'egreso' && first.estado_egreso !== 'entregado' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            const nextState = first.estado_egreso === 'aceptado' ? 'despachado' : 'entregado'
                            handleEstadoEgresoChange(first.id, nextState)
                          }}
                          style={{
                            fontSize: '0.75rem',
                            padding: '4px 10px',
                            borderRadius: '6px',
                            border: 'none',
                            background: 'rgba(59, 130, 246, 0.1)',
                            color: '#2563eb',
                            cursor: 'pointer',
                            fontWeight: 600,
                            width: 'fit-content'
                          }}
                        >
                          {first.estado_egreso === 'aceptado' ? 'Marcar Despachado' : 'Marcar Entregado'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
