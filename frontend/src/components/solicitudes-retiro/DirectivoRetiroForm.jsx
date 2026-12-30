import { formatDate, SolicitudesTable } from './ComprobanteAndPrint'

export default function DirectivoRetiroForm({
  pedidos,
  selectedPedidoId,
  setSelectedPedidoId,
  setCantidades,
  selectedPedido,
  isDirectivo,
  cantidades,
  handleCantidadChange,
  fechaRetiro,
  setFechaRetiro,
  retiraTipo,
  setRetiraTipo,
  retiraDni,
  setRetiraDni,
  retiraNombre,
  setRetiraNombre,
  solicitarEnvio,
  setSolicitarEnvio,
  observaciones,
  setObservaciones,
  creando,
  handleCreate,
  solicitudes,
  setComprobante,
}) {
  return (
    <>
      {pedidos.length === 0 && (
        <div className="msg show" style={{ background: '#fffbeb', color: '#b45309', border: '1px solid #fcd34d', marginBottom: 16 }}>
          ℹ️ No tenés pedidos aprobados con saldo pendiente para solicitar retiro en este momento.
        </div>
      )}

      <form onSubmit={handleCreate} className="grid" style={{ marginTop: 16 }}>
        <div style={{ gridColumn: '1 / -1' }}>
          <label>Pedido aprobado</label>
          <select
            value={selectedPedidoId}
            onChange={(event) => {
              setSelectedPedidoId(event.target.value)
              setCantidades({})
            }}
            required
          >
            <option value="">Seleccionar pedido...</option>
            {pedidos.map((pedido) => (
              <option key={pedido.id} value={pedido.id}>
                Pedido #{pedido.id} - {formatDate(pedido.fecha_creacion)}
              </option>
            ))}
          </select>
        </div>

        {selectedPedido && (
          <div className="table-scroll-wrap" style={{ gridColumn: '1 / -1' }}>
            <table>
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Saldo kit</th>
                  {!isDirectivo && <th>Stock</th>}
                  <th>Cantidad a retirar</th>
                </tr>
              </thead>
              <tbody>
                {selectedPedido.items.map((item) => (
                  <tr key={item.producto_id}>
                    <td>{item.producto_nombre}</td>
                    <td>{item.cantidad_disponible_kit}</td>
                    {!isDirectivo && <td>{item.stock_actual}</td>}
                    <td>
                      <input
                        type="number"
                        min="0"
                        max={isDirectivo ? item.cantidad_disponible_kit : (item.cantidad_disponible_kit != null ? Math.min(item.cantidad_disponible_kit, item.stock_actual ?? Infinity) : (item.stock_actual ?? Infinity))}
                        value={cantidades[item.producto_id] || ''}
                        onChange={(event) => handleCantidadChange(item.producto_id, event.target.value)}
                        placeholder="0"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div>
          <label>Fecha de retiro</label>
          <input
            type="date"
            value={fechaRetiro}
            onChange={(event) => setFechaRetiro(event.target.value)}
            required
          />
        </div>
        <div>
          <label>Quien retira</label>
          <select value={retiraTipo} onChange={(event) => setRetiraTipo(event.target.value)}>
            <option value="directivo">Directivo</option>
            <option value="otro">Otro</option>
          </select>
        </div>

        {retiraTipo === 'otro' && (
          <>
            <div>
              <label>DNI</label>
              <input value={retiraDni} onChange={(event) => setRetiraDni(event.target.value)} required />
            </div>
            <div>
              <label>Nombre y apellido</label>
              <input value={retiraNombre} onChange={(event) => setRetiraNombre(event.target.value)} required />
            </div>
          </>
        )}

        <div style={{ gridColumn: '1 / -1' }}>
          <label style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
            <input
              type="checkbox"
              checked={solicitarEnvio}
              onChange={(event) => setSolicitarEnvio(event.target.checked)}
            />
            Solicitar envío
          </label>
          <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>
            Esta opción está disponible para escuelas de zona alejada.
          </div>
        </div>

        <div style={{ gridColumn: '1 / -1' }}>
          <label>Observaciones</label>
          <input value={observaciones} onChange={(event) => setObservaciones(event.target.value)} />
        </div>

        <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
          <button type="submit" disabled={creando} style={{ width: 'auto', margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8, opacity: creando ? 0.7 : 1 }}>
            {creando && (
              <span style={{
                display: 'inline-block', width: 16, height: 16,
                border: '2.5px solid rgba(255,255,255,0.3)',
                borderTopColor: '#fff',
                borderRadius: '50%',
                animation: 'spin 0.7s linear infinite'
              }} />
            )}
            {creando ? 'Enviando solicitud...' : 'Crear solicitud de retiro'}
          </button>
        </div>
      </form>

      <h3>Mis solicitudes pendientes</h3>
      <SolicitudesTable
        solicitudes={solicitudes.filter(s => s.estado !== 'entregado')}
        onSelectComprobante={setComprobante}
      />
    </>
  )
}
