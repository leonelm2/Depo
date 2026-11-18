import ActionIcon from '../ui/ActionIcon'

export default function ProductosTable({
  productosVista,
  vencimientosProximos,
  loadDetail,
  hasEditPermission,
  handleEdit,
  canDeleteProductos,
  handleDelete,
  printRef
}) {
  return (
    <div ref={printRef}>
      <h3>Inventario de Productos</h3>
      <table className="productos-table">
        <thead>
          <tr>
            <th>SKU / ID</th>
            <th>Nombre</th>
            <th>Marca</th>
            <th>Categoría</th>
            <th>Ubicación</th>
            <th>Stock Total</th>
            <th>Estado</th>
            <th style={{ background: '#f8fafc', width: '130px' }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {productosVista.map(p => (
            <tr key={p.id}>
              <td>
                <span style={{ fontWeight: 600, color: 'var(--dark)' }}>{p.codigo_sku || `#${p.id}`}</span>
              </td>
              <td>
                {p.nombre}
                {p.requiere_autorizacion && (
                  <span style={{ marginLeft: 6, background: '#fffbeb', color: '#92400e', border: '1px solid #fcd34d', padding: '2px 6px', borderRadius: 4, fontSize: '0.7rem', fontWeight: 600 }}>
                    🔒 Cápsula
                  </span>
                )}
              </td>
              <td>{p.marca || '-'}</td>
              <td>{p.categoria_nombre || '-'}</td>
              <td>{p.ubicacion_estante || '-'}</td>
              <td><strong>{p.stock_total ?? 0}</strong> <span style={{ color: 'var(--muted)', fontSize: '0.8rem' }}>{p.unidad_medida || 'un'}</span></td>
              <td>
                {(() => {
                  const stock = p.stock_total ?? p.stock_actual ?? 0
                  const minimo = p.stock_minimo ?? 0
                  const stockBajo = stock <= 0 || (minimo > 0 && stock <= minimo)
                  const venceProximo = vencimientosProximos.has(Number(p.id))
                  if (stockBajo) {
                    return (
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 5,
                        background: '#fef2f2', color: '#b91c1c', border: '1px solid #fca5a5',
                        borderRadius: 4, padding: '2px 8px', fontWeight: 600, fontSize: 11
                      }}>
                        Stock bajo
                      </span>
                    )
                  }
                  if (venceProximo) {
                    return (
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 5,
                        background: '#fffbeb', color: '#92400e', border: '1px solid #fcd34d',
                        borderRadius: 4, padding: '2px 8px', fontWeight: 600, fontSize: 11
                      }}>
                        Próximo a vencer
                      </span>
                    )
                  }
                  return (
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', gap: 5,
                      background: '#ecfdf5', color: '#065f46', border: '1px solid #6ee7b7',
                      borderRadius: 4, padding: '2px 8px', fontWeight: 600, fontSize: 11
                    }}>
                      OK
                    </span>
                  )
                })()}
              </td>
              <td>
                <div className="inline-actions" style={{ display: 'flex', gap: 6 }}>
                  <button onClick={() => loadDetail(p.id)} className="secondary" title="Ver detalle" aria-label="Ver detalle" style={{ width: 'auto', margin: 0, minWidth: 36, padding: '4px 8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <ActionIcon name="verdetalle" alt="Ver detalle" size={17} />
                  </button>
                  {hasEditPermission && (
                    <button onClick={() => handleEdit(p.id)} className="secondary" title="Editar producto" aria-label="Editar producto" style={{ width: 'auto', margin: 0, minWidth: 36, padding: '4px 8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <ActionIcon name="editar" alt="Editar producto" size={17} />
                    </button>
                  )}
                  {canDeleteProductos && (
                    <button onClick={() => handleDelete(p.id)} className="secondary" title="Eliminar producto" aria-label="Eliminar producto" style={{ width: 'auto', margin: 0, minWidth: 36, padding: '4px 8px', borderColor: '#fca5a5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <ActionIcon name="eliminar" alt="Eliminar producto" size={17} />
                    </button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
