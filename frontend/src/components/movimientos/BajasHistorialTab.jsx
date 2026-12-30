import ActionIcon from '../ui/ActionIcon'

export default function BajasHistorialTab({
  filterBajaDesde,
  setFilterBajaDesde,
  filterBajaHasta,
  setFilterBajaHasta,
  filterBajaDeposito,
  setFilterBajaDeposito,
  depositos,
  loadBajas,
  bajas,
  setFotoModalUrl,
}) {
  return (
    <>
      <div className="mov-filters-bar">
        <div className="mov-filter-field">
          <label style={{ display: 'block', fontSize: '0.8rem' }}>Desde</label>
          <input type="date" value={filterBajaDesde} onChange={e => setFilterBajaDesde(e.target.value)} />
        </div>
        <div className="mov-filter-field">
          <label style={{ display: 'block', fontSize: '0.8rem' }}>Hasta</label>
          <input type="date" value={filterBajaHasta} onChange={e => setFilterBajaHasta(e.target.value)} />
        </div>
        <div className="mov-filter-field">
          <label style={{ display: 'block', fontSize: '0.8rem' }}>Depósito</label>
          <select value={filterBajaDeposito} onChange={e => setFilterBajaDeposito(e.target.value)}>
            <option value="">Todos</option>
            {depositos.map(d => (
              <option key={d.id} value={d.id}>{d.nombre}</option>
            ))}
          </select>
        </div>
        <div className="mov-filter-actions">
          <button type="button" onClick={() => loadBajas()}>Buscar</button>
          <button
            type="button"
            onClick={() => {
              setFilterBajaDesde('')
              setFilterBajaHasta('')
              setFilterBajaDeposito('')
              loadBajas({})
            }}
            className="secondary"
          >
            Limpiar
          </button>
        </div>
      </div>
      <div className="table-scroll-wrap">
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th>Nº Baja</th>
            <th>Producto</th>
            <th>Cantidad</th>
            <th>Motivo</th>
            <th>Estado</th>
            <th>Depósito</th>
            <th>Foto</th>
            <th>Registrado por</th>
            <th>Fecha</th>
          </tr>
        </thead>
        <tbody>
          {bajas.length === 0 ? (
            <tr><td colSpan={9} style={{ textAlign: 'center', padding: 20, color: '#9ca3af' }}>No se encontraron bajas</td></tr>
          ) : bajas.map((b, i) => {
            const estadoColors = {
              pendiente: { bg: '#fef9c3', color: '#92400e', border: '#fde68a' },
              aprobada: { bg: '#dcfce7', color: '#166534', border: '#bbf7d0' },
              rechazada: { bg: '#fee2e2', color: '#991b1b', border: '#fecaca' },
            }
            const ec = estadoColors[b.estado] || { bg: '#f3f4f6', color: '#374151', border: '#e5e7eb' }
            return (
              <tr key={b.id || i}>
                <td>{`#${b.id}`}</td>
                <td>{b.producto_nombre || '-'}</td>
                <td>{b.cantidad}</td>
                <td style={{ maxWidth: 200, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={b.motivo || ''}>{b.motivo || '-'}</td>
                <td>
                  <span style={{
                    display: 'inline-block',
                    padding: '3px 10px',
                    borderRadius: 12,
                    fontSize: '0.8rem',
                    fontWeight: 600,
                    background: ec.bg,
                    color: ec.color,
                    border: `1px solid ${ec.border}`,
                  }}>
                    {b.estado ? b.estado.charAt(0).toUpperCase() + b.estado.slice(1) : '-'}
                  </span>
                </td>
                <td>{b.deposito_nombre || '-'}</td>
                <td style={{ textAlign: 'center' }}>
                  {b.foto_path ? (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => setFotoModalUrl(`${window.location.origin.replace(':5173', ':3000')}${b.foto_path}`)}
                      style={{ width: 'auto', margin: 0, padding: '4px 10px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    >
                      <ActionIcon name="foto" size={15} /> Ver
                    </button>
                  ) : (
                    <span style={{ color: '#9ca3af' }}>—</span>
                  )}
                </td>
                <td>{b.usuario_nombre || '-'}</td>
                <td>{b.created_at ? new Date(b.created_at).toLocaleDateString() : '-'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      </div>
    </>
  )
}
