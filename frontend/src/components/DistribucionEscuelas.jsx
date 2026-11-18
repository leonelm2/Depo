import ActionIcon from './ui/ActionIcon'
import { useDistribucionEscuelas } from '../hooks/useDistribucionEscuelas'
import ZonasDistribucionView from './distribucion/ZonasDistribucionView'
import EnviosDepartamentoView from './distribucion/EnviosDepartamentoView'
import OperadorDirectoView from './distribucion/OperadorDirectoView'
import SedesView from './distribucion/SedesView'
import { DespachoLoteModal, ResultadoEntregaModal } from './distribucion/DistribucionModals'

export default function DistribucionEscuelas() {
  const d = useDistribucionEscuelas()

  return (
    <div className="card" style={{ padding: 24, minHeight: 'auto' }}>
      <h2 style={{ marginTop: 0 }}>Distribución por Zonas (Egreso Múltiple)</h2>
      <p style={{ color: 'var(--muted)', marginTop: 0 }}>
        Gestiona entregas por zona o por solicitudes de envío agrupadas por departamento.
      </p>

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        <button
          type="button"
          className={d.vista === 'envios' ? 'primary' : 'secondary'}
          onClick={() => d.setVista('envios')}
          style={{ width: 'auto', margin: 0 }}
        >
          Envíos por Departamento
        </button>
        <button
          type="button"
          className={d.vista === 'operador' ? 'primary' : 'secondary'}
          onClick={() => d.setVista('operador')}
          style={{ width: 'auto', margin: 0 }}
        >
          📦 Armar Envío Directo (Operador)
        </button>
        <button
          type="button"
          className={d.vista === 'zonas' ? 'primary' : 'secondary'}
          onClick={() => d.setVista('zonas')}
          style={{ width: 'auto', margin: 0 }}
        >
          Distribución por Zonas
        </button>
        <button
          type="button"
          className={d.vista === 'sedes' ? 'primary' : 'secondary'}
          onClick={() => d.setVista('sedes')}
          style={{ width: 'auto', margin: 0 }}
        >
          Entregas desde Sede
        </button>
      </div>

      {d.msg.text && (
        <div className={`msg show ${d.msg.type === 'success' ? 'msg-success' : 'msg-error'}`} style={{ marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
          <span>{d.msg.text}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            {d.msg.type === 'success' && d.loteImprimible && (
              <button
                type="button"
                className="secondary"
                onClick={() => d.handlePrintLote(d.loteImprimible)}
                style={{ width: 'auto', margin: 0, padding: '6px 14px', fontSize: '0.85rem', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <ActionIcon name="imprimir" size={15} />
                Comprobante de Lote
              </button>
            )}
            {d.msg.type === 'success' && d.valeImprimible && (
              <button
                type="button"
                className="primary"
                onClick={() => d.handlePrintVale(d.valeImprimible)}
                style={{ width: 'auto', margin: 0, padding: '6px 14px', fontSize: '0.85rem', whiteSpace: 'nowrap', background: '#dc2626', borderColor: '#dc2626', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <ActionIcon name="imprimir" size={15} />
                Imprimir Vale de Reposición
              </button>
            )}
          </div>
        </div>
      )}

      {d.vista === 'zonas' && <ZonasDistribucionView {...d} />}
      {d.vista === 'envios' && <EnviosDepartamentoView {...d} />}
      {d.vista === 'operador' && <OperadorDirectoView {...d} />}
      {d.vista === 'sedes' && <SedesView {...d} />}
      <DespachoLoteModal {...d} />
      <ResultadoEntregaModal {...d} />
    </div>
  )
}
