export default function DirectivoPedidoAnualHero({
  pedidoAnualVigente,
  kitAsignado,
  puedeCrearAnual,
  setModalOpen,
  setTab,
}) {
  return (
    <div>
      {!pedidoAnualVigente ? (
        <div style={{
          marginTop: 20,
          padding: '32px 28px',
          background: '#ffffff',
          border: '2px dashed #93c5fd',
          borderRadius: 16,
          boxShadow: '0 4px 12px rgba(0,0,0,0.03)',
          textAlign: 'center'
        }}>
          <div style={{ fontSize: '3rem', marginBottom: 10 }}>📦</div>
          <h3 style={{ fontSize: '1.35rem', color: '#1e3a8a', margin: '0 0 8px 0', fontWeight: 800 }}>
            Aún no enviaste la Solicitud Anual para tu escuela
          </h3>
          <p style={{ color: '#475569', fontSize: '1rem', margin: '0 auto 20px', maxWidth: 600, lineHeight: 1.5 }}>
            Tu escuela tiene asignado el <strong>{kitAsignado?.nombre || 'Kit Escolar Oficial'}</strong> con la provisión de insumos para todo el ciclo lectivo.
          </p>
          {puedeCrearAnual && (
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              style={{
                background: '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: 12,
                padding: '14px 28px',
                fontSize: '1.05rem',
                fontWeight: 800,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                boxShadow: '0 4px 12px rgba(37, 99, 235, 0.3)'
              }}
            >
              <span>📝</span> Iniciar Solicitud Anual ➔
            </button>
          )}
        </div>
      ) : (
        <div className="fade-in" style={{
          marginTop: 20,
          padding: '26px 30px',
          background: pedidoAnualVigente.estado === 'aprobado' ? '#f0fdf4' : (pedidoAnualVigente.estado === 'pendiente_director' ? '#eff6ff' : '#ffffff'),
          border: `2px solid ${pedidoAnualVigente.estado === 'aprobado' ? '#86efac' : (pedidoAnualVigente.estado === 'pendiente_director' ? '#bfdbfe' : '#fed7aa')}`,
          borderRadius: 18,
          boxShadow: '0 6px 16px rgba(0,0,0,0.04)'
        }}>
          {/* Header de la Tarjeta */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16, borderBottom: '1px solid rgba(0,0,0,0.08)', paddingBottom: 18 }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span style={{
                  background: pedidoAnualVigente.estado === 'aprobado' ? '#166534' : (pedidoAnualVigente.estado === 'pendiente_director' ? '#1e40af' : '#c2410c'),
                  color: '#ffffff',
                  padding: '5px 12px',
                  borderRadius: 8,
                  fontSize: '0.85rem',
                  fontWeight: 800,
                  letterSpacing: '0.5px'
                }}>
                  SOLICITUD ANUAL #{pedidoAnualVigente.id}
                </span>
                <span style={{ fontSize: '0.95rem', color: '#64748b', fontWeight: 600 }}>
                  Fecha: {new Date(pedidoAnualVigente.created_at).toLocaleDateString('es-AR')}
                </span>
              </div>
              <h3 style={{ margin: '10px 0 4px 0', fontSize: '1.45rem', color: '#0f172a', fontWeight: 800 }}>
                {pedidoAnualVigente.kit_nombre || 'Kit Anual Asignado'}
              </h3>
              <p style={{ margin: 0, color: '#475569', fontSize: '1rem', fontWeight: 500 }}>
                {pedidoAnualVigente.estado === 'aprobado' && 'Tu solicitud completó todas las firmas oficiales. Ya podés retirar tus insumos en el depósito central.'}
                {pedidoAnualVigente.estado === 'pendiente_director' && 'El Supervisor Zonal ya aprobó la solicitud. Actualmente se encuentra a la firma del Director de Área.'}
                {pedidoAnualVigente.estado === 'pendiente' && 'Tu solicitud está en revisión por el supervisor zonal asignado a tu escuela.'}
              </p>
            </div>

            <div>
              {pedidoAnualVigente.estado === 'aprobado' ? (
                <div style={{ background: '#dcfce7', border: '1.5px solid #86efac', padding: '10px 18px', borderRadius: 12, textAlign: 'center' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#166534', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Estado Oficial</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 900, color: '#166534' }}>✓ HABILITADA PARA RETIRO</div>
                </div>
              ) : pedidoAnualVigente.estado === 'pendiente_director' ? (
                <div style={{ background: '#dbeafe', border: '1.5px solid #93c5fd', padding: '10px 18px', borderRadius: 12, textAlign: 'center' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#1e40af', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Estado Oficial</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1e40af' }}>⏳ EN FIRMA DIRECTOR DE ÁREA</div>
                </div>
              ) : (
                <div style={{ background: '#ffedd5', border: '1.5px solid #fdba74', padding: '10px 18px', borderRadius: 12, textAlign: 'center' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#9a3412', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Estado Oficial</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#c2410c' }}>⏳ EN REVISIÓN SUPERVISOR</div>
                </div>
              )}
            </div>
          </div>

          {/* Stepper Amplio y Accesible */}
          <div style={{ margin: '22px 0 16px 0' }}>
            <div style={{ fontSize: '0.9rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>
              Circuito de Aprobación y Entrega:
            </div>
            <div className="approval-stepper-hero">
              {[
                { id: 'enviado', label: '1. Solicitud Enviada', sub: 'Por la escuela', status: 'completed' },
                {
                  id: 'supervisor',
                  label: '2. Firma Supervisor',
                  sub: pedidoAnualVigente.estado === 'pendiente' ? 'En revisión actual' : 'Aprobado ✓',
                  status: pedidoAnualVigente.estado === 'pendiente' ? 'active' : 'completed'
                },
                {
                  id: 'director',
                  label: '3. Director de Área',
                  sub: pedidoAnualVigente.estado === 'aprobado' ? 'Aprobado ✓' : (pedidoAnualVigente.estado === 'pendiente_director' ? 'En revisión actual' : 'Próximo paso'),
                  status: pedidoAnualVigente.estado === 'aprobado' ? 'completed' : (pedidoAnualVigente.estado === 'pendiente_director' ? 'active' : 'pending')
                },
                {
                  id: 'retiro',
                  label: '4. Habilitado Retiro',
                  sub: pedidoAnualVigente.estado === 'aprobado' ? '¡Listo para retirar!' : 'Paso final',
                  status: pedidoAnualVigente.estado === 'aprobado' ? 'completed' : 'pending'
                }
              ].map((st) => (
                <div key={st.id} className={`step-hero ${st.status}`}>
                  <div className="step-hero-circle">
                    {st.status === 'completed' ? '✓' : st.status === 'active' ? '⏳' : '•'}
                  </div>
                  <div className="step-hero-label">{st.label}</div>
                  <div className="step-hero-sublabel">{st.sub}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Call to Action Box si está Aprobado */}
          {pedidoAnualVigente.estado === 'aprobado' && (
            <div style={{
              background: '#ffffff',
              border: '2px solid #22c55e',
              borderRadius: 14,
              padding: '20px 24px',
              margin: '22px 0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 16,
              boxShadow: '0 4px 14px rgba(34, 197, 94, 0.18)'
            }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: '1.7rem' }}>📦</span>
                  <h4 style={{ margin: 0, fontSize: '1.25rem', color: '#15803d', fontWeight: 800 }}>
                    ¡Tus insumos están disponibles para retiro!
                  </h4>
                </div>
                <p style={{ margin: '6px 0 0 0', color: '#334155', fontSize: '0.98rem' }}>
                  Coordiná la fecha de retiro o registrá a la persona autorizada con su DNI haciendo clic aquí:
                </p>
              </div>

              <button
                type="button"
                onClick={() => setTab('retiro')}
                style={{
                  background: '#15803d',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 12,
                  padding: '14px 24px',
                  fontSize: '1.08rem',
                  fontWeight: 800,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  boxShadow: '0 4px 10px rgba(21, 128, 61, 0.3)',
                  transition: 'transform 0.15s ease'
                }}
              >
                <span>📦</span> Solicitar Retiro de Mercadería ➔
              </button>
            </div>
          )}

          {/* Insumos asignados */}
          <div style={{ marginTop: 22 }}>
            <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 12 }}>
              Insumos asignados a tu escuela en este pedido:
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
              {(pedidoAnualVigente.items || []).map((it, idx) => (
                <div key={idx} style={{
                  background: '#ffffff',
                  padding: '16px 18px',
                  borderRadius: 12,
                  border: '1.5px solid #e2e8f0',
                  boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <div>
                    <div style={{ fontWeight: 700, color: '#0f172a', fontSize: '1.02rem', lineHeight: 1.3 }}>
                      {it.producto_nombre}
                    </div>
                    <div style={{ color: '#64748b', fontSize: '0.85rem', marginTop: 3 }}>
                      {it.unidad_medida || 'unidades'}
                    </div>
                  </div>
                  <div style={{
                    background: '#dcfce7',
                    color: '#166534',
                    fontSize: '1.35rem',
                    fontWeight: 900,
                    padding: '6px 14px',
                    borderRadius: 10,
                    flexShrink: 0
                  }}>
                    {it.cantidad}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
