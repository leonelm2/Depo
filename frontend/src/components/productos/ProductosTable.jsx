import ActionIcon from '../ui/ActionIcon'

export default function ProductosTable({
  productosVista,
  vencimientosProximos,
  isOperadorCivico,
  getProductoStock,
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
            <th>{isOperadorCivico ? 'Stock Centro Cívico' : 'Stock Total'}</th>
            <th>Estado</th>
            <th style={{ background: '#f8fafc', width: '130px' }}>Acciones</th>
          </tr>
        </thead>
        <tbody>
          {productosVista.map(p => {
            const stock = getProductoStock ? getProductoStock(p) : Number(p.stock_total ?? p.stock_actual ?? 0)
            const minimo = p.stock_minimo ?? 0
            const venceProximo = vencimientosProximos?.has(Number(p.id))

            let stockColor = '#16a34a' // verde (stock suficiente)
            let stockBadge = {
              bg: '#ecfdf5',
              color: '#16a34a',
              border: '#86efac',
              label: 'OK'
            }

            if (stock <= 0) {
              stockColor = '#dc2626' // rojo (sin stock)
              stockBadge = {
                bg: '#fef2f2',
                color: '#dc2626',
                border: '#fca5a5',
                label: 'Sin stock'
              }
            } else if (minimo > 0 && stock <= minimo) {
              stockColor = '#ea580c' // naranja (stock bajo)
              stockBadge = {
                bg: '#fff7ed',
                color: '#ea580c',
                border: '#fed7aa',
                label: 'Stock bajo'
              }
            } else if (venceProximo) {
              stockBadge = {
                bg: '#fffbeb',
                color: '#92400e',
                border: '#fcd34d',
                label: 'Próximo a vencer'
              }
            }

            return (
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
                <td>
                  <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 5 }}>
                    <span style={{ fontSize: '1.25rem', fontWeight: 800, color: stockColor, letterSpacing: '-0.02em', lineHeight: 1 }}>
                      {stock}
                    </span>
                    <span style={{ color: 'var(--muted)', fontSize: '0.82rem', fontWeight: 500 }}>
                      {p.unidad_medida || 'un'}
                    </span>
                  </div>
                </td>
                <td>
                  <span style={{
                    display: 'inline-flex', alignItems: 'center', gap: 5,
                    background: stockBadge.bg, color: stockBadge.color, border: `1px solid ${stockBadge.border}`,
                    borderRadius: 4, padding: '2px 8px', fontWeight: 600, fontSize: 11
                  }}>
                    {stockBadge.label}
                  </span>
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
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
