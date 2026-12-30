import { ProgressBar } from './MiStockCommon'

export default function MiStockInventarioTab({
  searchQuery,
  setSearchQuery,
  stockStatusFilter,
  setStockStatusFilter,
  setActiveTab,
  filteredStockItems,
  depositoItems,
  handleQuickConsumir,
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Filtros */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 10,
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 10,
        padding: '10px 14px',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '1 1 200px', minWidth: 0 }}>
          <input
            type="text"
            placeholder="Buscar producto por nombre..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ width: '100%', maxWidth: 320, padding: '7px 10px', fontSize: '0.88rem' }}
          />
          {searchQuery && (
            <button
              type="button"
              className="secondary"
              onClick={() => setSearchQuery('')}
              style={{ padding: '5px 8px', fontSize: '0.75rem' }}
            >
              Limpiar
            </button>
          )}
        </div>

        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          {[
            { key: 'todos', label: 'Todos' },
            { key: 'con_stock', label: 'En stock' },
            { key: 'sin_stock', label: 'Sin stock' },
          ].map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setStockStatusFilter(f.key)}
              style={{
                background: stockStatusFilter === f.key ? '#0f172a' : '#f1f5f9',
                color: stockStatusFilter === f.key ? '#ffffff' : '#475569',
                border: 'none',
                borderRadius: 6,
                padding: '5px 12px',
                fontSize: '0.8rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {f.label}
            </button>
          ))}
          <button
            type="button"
            className="primary"
            onClick={() => setActiveTab('consumo')}
            style={{ padding: '6px 14px', fontSize: '0.82rem', marginLeft: 4 }}
          >
            Registrar consumo
          </button>
        </div>
      </div>

      {/* Tabla */}
      <div style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: 10,
        overflow: 'hidden',
      }}>
        {filteredStockItems.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px 16px', color: '#64748b' }}>
            <p style={{ margin: 0, fontSize: '0.9rem' }}>
              {depositoItems.length === 0
                ? 'No hay mercadería recibida en la escuela aún.'
                : 'No se encontraron productos con el filtro aplicado.'}
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table>
              <thead>
                <tr style={{ background: '#f8fafc' }}>
                  <th>Producto</th>
                  <th style={{ textAlign: 'center', width: 100 }}>Recibido</th>
                  <th style={{ textAlign: 'center', width: 100 }}>Consumido</th>
                  <th style={{ textAlign: 'center', width: 120 }}>En Stock</th>
                  <th style={{ width: 140 }}>Uso</th>
                  <th style={{ textAlign: 'center', width: 90 }}>Acción</th>
                </tr>
              </thead>
              <tbody>
                {filteredStockItems.map((item) => {
                  const pct = item.total_recibido > 0 ? Math.round((item.total_consumido / item.total_recibido) * 100) : 0
                  const sinStock = Number(item.stock_actual) <= 0
                  const stockBajo = !sinStock && Number(item.stock_actual) < Number(item.total_recibido) * 0.25

                  return (
                    <tr key={item.producto_id}>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '0.9rem', color: '#0f172a' }}>
                          {item.producto_nombre}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {item.unidad_medida || 'u.'}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center', color: '#475569' }}>
                        {item.total_recibido}
                      </td>
                      <td style={{ textAlign: 'center', color: '#475569' }}>
                        {item.total_consumido}
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <span style={{
                          fontWeight: 800,
                          fontSize: '0.98rem',
                          color: sinStock ? '#991b1b' : '#0f172a',
                        }}>
                          {item.stock_actual}
                        </span>
                        {stockBajo && (
                          <div style={{ fontSize: '0.7rem', color: '#b45309', fontWeight: 600 }}>
                            Stock bajo
                          </div>
                        )}
                      </td>
                      <td>
                        <ProgressBar value={item.total_consumido} total={item.total_recibido} showText={false} />
                        <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: 2 }}>
                          {pct}%
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          className="secondary"
                          disabled={sinStock}
                          onClick={() => handleQuickConsumir(item.producto_id)}
                          style={{
                            padding: '4px 10px',
                            fontSize: '0.78rem',
                            opacity: sinStock ? 0.4 : 1,
                          }}
                        >
                          Usar
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
