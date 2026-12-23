import SelectorTrigger from '../ui/SelectorTrigger'
import { DEPENDENCIAS_CENTRO_CIVICO, OTRA_DEPENDENCIA } from '../../utils/dependenciasCentroCivico'
import { CARGOS, CARGOS_CENTRO_CIVICO } from './movimientosHelpers'

export default function EgresoCivicoDestino({
  egresoTipoDestinoCivico,
  setEgresoTipoDestinoCivico,
  setMsg,
  instituciones,
  egresoInst,
  setEgresoInst,
  egresoNivel,
  setEgresoNivel,
  setEgresoInstModalOpen,
  egresoPersonaRecibe,
  setEgresoPersonaRecibe,
  egresoCargo,
  setEgresoCargo,
  egresoFechaPedido,
  setEgresoFechaPedido,
  egresoDependencia,
  setEgresoDependencia,
  egresoDependenciaOtra,
  setEgresoDependenciaOtra,
  egresoPisoOficina,
  setEgresoPisoOficina,
}) {
  const inputStyle = { width: '100%', padding: '9px 12px', borderRadius: 8, border: '1.5px solid #e2e8f0', fontSize: '0.875rem', background: '#fff', minHeight: 40 }
  const labelStyle = { display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 5 }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Selector Tipo de Destino (Áreas vs Escuelas) */}
      <div style={{ display: 'flex', gap: 8, background: '#e2e8f0', padding: 4, borderRadius: 10 }}>
        {[
          { key: 'dependencia', icon: '🏛️', label: 'Áreas / Dependencias' },
          { key: 'escuela', icon: '🏫', label: 'Escuelas / Instituciones' },
        ].map(opt => {
          const active = egresoTipoDestinoCivico === opt.key
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => { setEgresoTipoDestinoCivico(opt.key); setMsg({ text: '', type: '' }) }}
              style={{
                flex: 1, padding: '9px 14px', borderRadius: 8, border: 'none',
                background: active ? '#ffffff' : 'transparent',
                color: active ? '#0f172a' : '#64748b',
                fontWeight: active ? 700 : 500,
                fontSize: '0.85rem',
                boxShadow: active ? '0 2px 6px rgba(0,0,0,0.08)' : 'none',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
                transition: 'all 0.15s ease',
              }}
            >
              <span>{opt.icon}</span>
              <span>{opt.label}</span>
            </button>
          )
        })}
      </div>

      {egresoTipoDestinoCivico === 'escuela' ? (
        <>
          <div>
            <SelectorTrigger
              label="Escuela o Institución Destino"
              placeholder="Buscar escuela por CUE o nombre..."
              selectedItem={instituciones.find(i => i.nombre.toLowerCase() === egresoInst.trim().toLowerCase()) || (egresoInst ? { nombre: egresoInst, departamento: egresoNivel ? `Nivel: ${egresoNivel}` : '' } : null)}
              onClick={() => setEgresoInstModalOpen(true)}
              onClear={() => { setEgresoInst(''); setEgresoNivel('') }}
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={labelStyle}>Persona que retira / recibe</label>
              <input
                type="text"
                value={egresoPersonaRecibe}
                onChange={e => setEgresoPersonaRecibe(e.target.value)}
                placeholder="Ej: Lic. Martín Díaz (DNI o legajo)"
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Cargo de quien recibe *</label>
              <select value={egresoCargo} onChange={e => setEgresoCargo(e.target.value)} required style={inputStyle}>
                <option value="">Seleccionar cargo institucional...</option>
                {CARGOS.map(c => (
                  <option key={c} value={c}>{c.charAt(0).toUpperCase() + c.slice(1)}</option>
                ))}
                <option value="docente">Docente</option>
                <option value="administrativo/a">Administrativo/a</option>
                <option value="otro">Otro</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={labelStyle}>Nivel Educativo</label>
              <input
                type="text"
                value={egresoNivel}
                placeholder="Se cargará automáticamente al elegir la escuela"
                readOnly
                disabled
                style={{ ...inputStyle, background: '#f1f5f9' }}
              />
            </div>
            <div>
              <label style={labelStyle}>Fecha de Entrega / Despacho</label>
              <input type="date" value={egresoFechaPedido} onChange={e => setEgresoFechaPedido(e.target.value)} style={inputStyle} />
            </div>
          </div>
        </>
      ) : (
        <>
          <div>
            <label style={labelStyle}>Dependencia o Área Destino *</label>
            <select value={egresoDependencia} onChange={e => setEgresoDependencia(e.target.value)} required style={inputStyle}>
              <option value="">Seleccione dependencia o área del Centro Cívico...</option>
              {DEPENDENCIAS_CENTRO_CIVICO.map(dep => (
                <option key={dep} value={dep}>{dep}</option>
              ))}
            </select>
          </div>

          {egresoDependencia === OTRA_DEPENDENCIA && (
            <div>
              <label style={labelStyle}>Nombre de la Dependencia o Área *</label>
              <input
                type="text"
                value={egresoDependenciaOtra}
                onChange={e => setEgresoDependenciaOtra(e.target.value)}
                placeholder="Ej: Dirección de Educación Inicial - Supervisión"
                required
                style={inputStyle}
              />
            </div>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={labelStyle}>Persona que retira / recibe *</label>
              <input
                type="text"
                value={egresoPersonaRecibe}
                onChange={e => setEgresoPersonaRecibe(e.target.value)}
                placeholder="Ej: Lic. María González (DNI / Legajo)"
                required
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Cargo / Función en la Dependencia</label>
              <select value={egresoCargo} onChange={e => setEgresoCargo(e.target.value)} style={inputStyle}>
                <option value="">Seleccionar cargo/función...</option>
                {CARGOS_CENTRO_CIVICO.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={labelStyle}>Ubicación interna (Piso / Núcleo / Oficina)</label>
              <input
                type="text"
                value={egresoPisoOficina}
                onChange={e => setEgresoPisoOficina(e.target.value)}
                placeholder="Ej: Piso 2 - Núcleo 3 - Of. 204"
                style={inputStyle}
              />
            </div>
            <div>
              <label style={labelStyle}>Fecha de Entrega / Despacho</label>
              <input type="date" value={egresoFechaPedido} onChange={e => setEgresoFechaPedido(e.target.value)} style={inputStyle} />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
