import ActionIcon from '../ui/ActionIcon'
import { fmtBajaDate } from './BajaDetailModals'

export default function BajasHistoryTable({
  depositos,
  productos,
  filterDeposito,
  setFilterDeposito,
  filterProducto,
  setFilterProducto,
  filterDesde,
  setFilterDesde,
  filterHasta,
  setFilterHasta,
  handleFilterApply,
  handleFilterClear,
  loading,
  bajas,
  canAuthorize,
  openFotoModal,
  loadHistorial,
  handleAuthorize,
}) {
  return (
    <>
      {/* Filtros */}
      <div
        className="mov-filters-bar"
        style={{
          padding: 16,
          background: '#f8fafc',
          borderRadius: 10,
          marginBottom: 20,
          border: '1px solid var(--border)'
        }}
      >
        <div className="mov-filter-field">
          <label style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600, letterSpacing: 0.3 }}>Depósito</label>
          <select value={filterDeposito} onChange={e => setFilterDeposito(e.target.value)} style={{ margin: 0 }}>
            <option value="">Todos</option>
            {depositos.map(d => (
              <option key={d.id} value={d.id}>{d.nombre}</option>
            ))}
          </select>
        </div>
        <div className="mov-filter-field">
          <label style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600, letterSpacing: 0.3 }}>Producto</label>
          <select value={filterProducto} onChange={e => setFilterProducto(e.target.value)} style={{ margin: 0 }}>
            <option value="">Todos</option>
            {productos.map(p => (
              <option key={p.id} value={p.id}>{p.nombre}</option>
            ))}
          </select>
        </div>
        <div className="mov-filter-field">
          <label style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600, letterSpacing: 0.3 }}>Desde</label>
          <input type="date" value={filterDesde} onChange={e => setFilterDesde(e.target.value)} style={{ margin: 0 }} />
        </div>
        <div className="mov-filter-field">
          <label style={{ fontSize: '0.78rem', textTransform: 'uppercase', color: 'var(--muted)', fontWeight: 600, letterSpacing: 0.3 }}>Hasta</label>
          <input type="date" value={filterHasta} onChange={e => setFilterHasta(e.target.value)} style={{ margin: 0 }} />
        </div>
        <div className="mov-filter-actions">
          <button type="button" onClick={handleFilterApply} style={{ margin: 0, padding: '10px 16px', width: 'auto' }}>Filtrar</button>
          <button type="button" className="secondary" onClick={handleFilterClear} style={{ margin: 0, padding: '10px 16px', width: 'auto' }}>Limpiar</button>
        </div>
      </div>

      {/* Tabla de historial */}
      <div className="table-scroll-wrap">
        <table>
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Producto</th>
              <th>Cantidad</th>
              <th>Depósito</th>
              <th>Motivo</th>
              <th>Operador</th>
              <th>Foto</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={canAuthorize ? "9" : "8"} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>Cargando...</td></tr>
            ) : bajas.length === 0 ? (
              <tr><td colSpan={canAuthorize ? "9" : "8"} style={{ textAlign: 'center', padding: 32, color: 'var(--muted)' }}>No hay bajas registradas</td></tr>
            ) : (
              bajas.map(b => (
                <tr key={b.id}>
                  <td style={{ whiteSpace: 'nowrap' }}>{fmtBajaDate(b.created_at)}</td>
                  <td>
                    <span style={{ fontWeight: 600 }}>{b.producto_nombre || '-'}</span>
                    {b.unidad_medida && <span style={{ color: 'var(--muted)', fontSize: '0.85rem', marginLeft: 4 }}>({b.unidad_medida})</span>}
                  </td>
                  <td>
                    <span className="badge" style={{ background: '#fef2f2', color: '#b91c1c', fontWeight: 700 }}>
                      −{b.cantidad}
                    </span>
                  </td>
                  <td>{b.deposito_nombre || '-'}</td>
                  <td style={{ maxWidth: 240, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{b.motivo || '-'}</td>
                  <td>{b.usuario_nombre || '-'}</td>
                  <td>
                    {b.foto_path ? (
                      <button
                        type="button"
                        onClick={() => openFotoModal(b.foto_path)}
                        style={{
                          background: 'none', border: '1px solid var(--border)', borderRadius: 6,
                          padding: '4px 10px', cursor: 'pointer', fontSize: '0.85rem', color: 'var(--orange)',
                          fontWeight: 600, margin: 0, width: 'auto', minHeight: 0, display: 'inline-flex', alignItems: 'center', gap: 6
                        }}
                      >
                        <ActionIcon name="foto" size={15} /> Ver
                      </button>
                    ) : (
                      <span style={{ color: '#cbd5e1', fontSize: '0.85rem' }}>—</span>
                    )}
                  </td>
                  <td>
                    <span className="badge" style={{
                      background: b.estado === 'pendiente' ? '#fffbeb' : b.estado === 'aprobada' ? '#ecfdf5' : '#fef2f2',
                      color: b.estado === 'pendiente' ? '#b45309' : b.estado === 'aprobada' ? '#065f46' : '#b91c1c',
                      fontWeight: 700, textTransform: 'uppercase', fontSize: '0.75rem'
                    }}>
                      {b.estado || 'aprobada'}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        onClick={() => loadHistorial(b.id)}
                        title="Ver Historial"
                        style={{ background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: 4, padding: '4px 8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600, width: 'auto', margin: 0, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                      >
                        <ActionIcon name="historial" size={15} />
                      </button>
                      {canAuthorize && b.estado === 'pendiente' && (
                        <>
                          <button
                            type="button"
                            title="Aprobar"
                            onClick={() => handleAuthorize(b.id, 'aprobar')}
                            style={{ background: '#059669', color: '#fff', border: 'none', borderRadius: 4, padding: '4px 8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600, width: 'auto', margin: 0, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <ActionIcon name="aprobar" size={15} />
                          </button>
                          <button
                            type="button"
                            title="Rechazar"
                            onClick={() => handleAuthorize(b.id, 'rechazar')}
                            style={{ background: '#dc2626', color: '#fff', border: 'none', borderRadius: 4, padding: '4px 8px', cursor: 'pointer', fontSize: '0.8rem', fontWeight: 600, width: 'auto', margin: 0, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <ActionIcon name="rechazar" size={15} />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
