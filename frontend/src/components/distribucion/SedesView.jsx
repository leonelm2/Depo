export default function SedesView({
  loadingSedes,
  solicitudesSede,
  handleEntregarSede,
  savingEnvio,
  isMaster,
}) {
  return (
    <section>
      <div style={{ marginBottom: 16 }}>
        <h3>Solicitudes en Escuela Sede</h3>
        <p style={{ color: 'var(--muted)', fontSize: '0.9rem', marginTop: 4 }}>
          Estas solicitudes se encuentran físicamente en un Sub-depósito Sede. Haz clic en "Confirmar Entrega" cuando el responsable de la escuela periférica retire su pedido.
        </p>
      </div>

      {loadingSedes ? (
        <div className="spinner" style={{ margin: '40px auto' }}></div>
      ) : solicitudesSede.length === 0 ? (
        <div className="sv-empty-state">No hay solicitudes actualmente en estado "En Sede".</div>
      ) : (
        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Solicitud #</th>
                <th>Institución Destino</th>
                <th>Sede Cabecera</th>
                <th>Fecha En Sede</th>
                <th style={{ textAlign: 'right' }}>Acción</th>
              </tr>
            </thead>
            <tbody>
              {solicitudesSede.map((sol) => (
                <tr key={sol.id}>
                  <td>#{sol.id}</td>
                  <td><strong style={{ display: 'block' }}>{sol.institucion_nombre}</strong></td>
                  <td>{sol.sede_nombre}</td>
                  <td>{new Date(sol.created_at).toLocaleDateString()}</td>
                  <td style={{ textAlign: 'right' }}>
                    {!isMaster && (
                      <button className="primary" onClick={() => handleEntregarSede(sol.id)} disabled={savingEnvio}>
                        Confirmar Entrega
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
