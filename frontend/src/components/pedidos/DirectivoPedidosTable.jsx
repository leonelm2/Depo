import { getEstadoVisiblePedido, formatEstadoPedido } from './pedidosUtils'

export function ApprovalStepper({ pedido }) {
  const { estado, logistica } = pedido

  // Para pedidos de tipo 'refuerzo' no mostramos el paso de Director Área
  const isAnual = (pedido.tipo || 'anual') === 'anual'
  const tieneLicitacionFormalActiva = isAnual && logistica?.estado_licitacion && ['publicada', 'adjudicada'].includes(logistica.estado_licitacion)

  let steps = []
  if (!isAnual) {
    steps = [
      { id: 'pendiente', label: 'Supervisor' },
      { id: 'aprobado', label: 'Habilitado Retiro' },
      { id: 'entregado', label: 'Entregado' }
    ]
  } else if (tieneLicitacionFormalActiva) {
    steps = [
      { id: 'pendiente', label: 'Supervisor' },
      { id: 'pendiente_director', label: 'Director Área' },
      { id: 'licitacion', label: 'Licitación' },
      { id: 'en_deposito', label: 'En Depósito' },
      { id: 'entregado', label: 'Entregado' }
    ]
  } else {
    steps = [
      { id: 'pendiente', label: 'Supervisor' },
      { id: 'pendiente_director', label: 'Director Área' },
      { id: 'aprobado', label: 'Habilitado Retiro' },
      { id: 'entregado', label: 'Entregado' }
    ]
  }

  const getStepStatus = (stepId, currentEstado, log) => {
    const order = tieneLicitacionFormalActiva
      ? ['pendiente', 'pendiente_director', 'licitacion', 'en_deposito', 'entregado']
      : (isAnual
          ? ['pendiente', 'pendiente_director', 'aprobado', 'entregado']
          : ['pendiente', 'aprobado', 'entregado'])
    let logicalEstado = currentEstado

    if (isAnual && tieneLicitacionFormalActiva && log && currentEstado === 'aprobado') {
      if (log.porcentaje_entrega >= 100) logicalEstado = 'entregado'
      else if (log.total_entregada > 0) logicalEstado = 'en_deposito'
      else if (log.estado_licitacion === 'en_deposito') logicalEstado = 'en_deposito'
      else if (log.estado_licitacion === 'adjudicada') logicalEstado = 'licitacion'
    } else if (currentEstado === 'aprobado') {
      if (log?.porcentaje_entrega >= 100) logicalEstado = 'entregado'
    }

    const currentIndex = order.indexOf(logicalEstado)
    const stepIndex = order.indexOf(stepId)

    if (currentEstado === 'rechazado' || currentEstado === 'cancelado') return 'error'
    if (stepIndex < currentIndex || logicalEstado === 'entregado') return 'completed'
    if (stepIndex === currentIndex) return 'active'
    return 'pending'
  }

  return (
    <div className="approval-stepper">
      {steps.map((step, idx) => {
        const status = getStepStatus(step.id, estado, logistica)
        return (
          <div key={step.id} className={`step ${status}`}>
            <div className="step-circle">
              {status === 'completed' ? '✓' : idx + 1}
            </div>
            <div className="step-label">{step.label}</div>
          </div>
        )
      })}
    </div>
  )
}

export default function DirectivoPedidosTable({
  printRef,
  tab,
  pedidosFiltrados,
  handleCancelar,
}) {
  return (
    <div ref={printRef} style={{ marginTop: 28 }}>
      <h4 style={{ margin: '0 0 14px 0', fontSize: '1.2rem', color: '#0f172a', fontWeight: 800 }}>
        {tab === 'anual' ? '📋 Historial de Solicitudes Anuales' : '📋 Solicitudes de Refuerzo Registradas'}
      </h4>
      {pedidosFiltrados.length === 0 ? (
        <div className="sv-empty-state" style={{ padding: '32px 20px', fontSize: '1.05rem' }}>
          No hay {tab === 'anual' ? 'solicitudes anuales' : 'solicitudes de refuerzos'} registradas.
        </div>
      ) : (
        <div style={{ overflowX: 'auto', background: '#ffffff', borderRadius: 14, border: '1.5px solid #e2e8f0', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                <th style={{ padding: '14px 16px', fontSize: '0.9rem', fontWeight: 800, color: '#334155', textAlign: 'left' }}># Solicitud</th>
                <th style={{ padding: '14px 16px', fontSize: '0.9rem', fontWeight: 800, color: '#334155', textAlign: 'left' }}>Kit / Insumo</th>
                <th style={{ padding: '14px 16px', fontSize: '0.9rem', fontWeight: 800, color: '#334155', textAlign: 'center' }}>Cantidad</th>
                <th style={{ padding: '14px 16px', fontSize: '0.9rem', fontWeight: 800, color: '#334155', textAlign: 'left' }}>Estado Oficial</th>
                <th style={{ padding: '14px 16px', fontSize: '0.9rem', fontWeight: 800, color: '#334155', textAlign: 'left' }}>Fecha</th>
                <th style={{ padding: '14px 16px', fontSize: '0.9rem', fontWeight: 800, color: '#334155', textAlign: 'center', minWidth: 240 }}>Seguimiento</th>
                <th style={{ padding: '14px 16px', fontSize: '0.9rem', fontWeight: 800, color: '#334155', textAlign: 'left' }}>Insumos Incluidos</th>
                <th style={{ padding: '14px 16px', fontSize: '0.9rem', fontWeight: 800, color: '#334155', textAlign: 'center' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {pedidosFiltrados.map(pedido => {
                const estadoVisible = getEstadoVisiblePedido(pedido)
                return (
                  <tr key={pedido.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '14px 16px', fontWeight: 800, color: '#1e293b', fontSize: '0.98rem' }}>
                      #{pedido.id}
                    </td>
                    <td style={{ padding: '14px 16px', fontWeight: 700, color: '#0f172a', fontSize: '0.98rem' }}>
                      {pedido.producto_nombre || '-'}
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'center', fontWeight: 800, color: '#0f172a', fontSize: '1.05rem' }}>
                      {pedido.cantidad}
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      <span className={`badge-premium badge-${estadoVisible}`}>
                        {formatEstadoPedido(pedido)}
                      </span>
                      {pedido.motivo_supervisor && (
                        <div style={{ marginTop: 6, fontSize: '0.85rem', color: estadoVisible === 'aclaracion' ? '#1d4ed8' : '#991b1b', fontWeight: 600 }}>
                          {estadoVisible === 'aclaracion' ? 'Réplica:' : 'Motivo:'} {pedido.motivo_supervisor}
                        </div>
                      )}
                      {(pedido.tipo || 'anual') === 'refuerzo' && pedido.estado === 'aprobado' && (
                        <div style={{ marginTop: 6, fontSize: '0.82rem', color: pedido.requiere_licitacion ? '#92400e' : '#166534', fontWeight: 600 }}>
                          {pedido.requiere_licitacion ? '● Derivado a Licitación' : '● Cubierto con stock'}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: '14px 16px', color: '#475569', fontSize: '0.95rem', fontWeight: 600 }}>
                      {new Date(pedido.created_at).toLocaleDateString('es-AR')}
                    </td>
                    <td style={{ padding: '10px 16px', minWidth: 240 }}>
                      <ApprovalStepper pedido={pedido} />
                    </td>
                    <td style={{ padding: '14px 16px' }}>
                      {Array.isArray(pedido.items) && pedido.items.length > 0 ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, maxWidth: 380 }}>
                          {pedido.items.map((it, idx) => (
                            <span key={idx} style={{
                              background: '#f8fafc',
                              border: '1px solid #cbd5e1',
                              borderRadius: 8,
                              padding: '3px 9px',
                              fontSize: '0.84rem',
                              fontWeight: 600,
                              color: '#1e293b',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4
                            }}>
                              <span>{it.producto_nombre}</span>
                              <strong style={{ color: '#0f172a', background: '#e2e8f0', padding: '1px 5px', borderRadius: 4 }}>x{it.cantidad}</strong>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: '#64748b', fontSize: '0.9rem' }}>{pedido.resumen_items || '-'}</span>
                      )}
                    </td>
                    <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                      {pedido.estado === 'pendiente' ? (
                        <button
                          type="button"
                          className="sv-btn-rechazar"
                          style={{ margin: 0, padding: '8px 14px', fontSize: '0.88rem', fontWeight: 700 }}
                          onClick={() => handleCancelar(pedido)}
                        >
                          Cancelar
                        </button>
                      ) : (
                        <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>-</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
