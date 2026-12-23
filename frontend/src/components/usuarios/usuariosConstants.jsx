export const FALLBACK_NIVELES = ['INICIAL', 'PRIMARIO', 'SECUNDARIO', 'SUPERIOR']

export const DIRECCIONES_DE_AREA = [
  {
    label: 'Dirección de Educación Inicial',
    value: 'Inicial',
    subniveles: ['INICIAL']
  },
  {
    label: 'Dirección de Educación Primaria',
    value: 'Primario',
    subniveles: ['PRIMARIO', 'ALBERGUE']
  },
  {
    label: 'Dirección de Educación Secundaria',
    value: 'Secundario',
    subniveles: ['SECUNDARIO', 'AGROTECNICA', 'TECNICO', 'MONOTECNICA', 'FOR. PROF. EDUC. NO FORMAL', 'TEC. CAP. LABORAL', 'NO FORMAL']
  },
  {
    label: 'Dirección de Educación de Adultos',
    value: 'Adultos',
    subniveles: ['CENS', 'UEPA', 'PROPAA']
  },
  {
    label: 'Dirección de Educación Especial',
    value: 'Especial',
    subniveles: ['EDUCACION ESPECIAL', 'EDUCACION HOSPITALARIA']
  },
  {
    label: 'Dirección de Educación Superior',
    value: 'Superior',
    subniveles: ['SUPERIOR']
  }
]

export const ALL_SYSTEM_ROLES = [
  'admin',
  'master',
  'directivo',
  'director_area',
  'supervisor',
  'jefe_deposito',
  'operador',
  'operador_civico',
  'operador_escolar',
  'area_compras',
  'control_ministerio',
  'secretario_administrativo',
  'ministro_financiero',
  'consulta'
]

export const INITIAL_FORM = {
  nombre: '',
  apellido: '',
  dni: '',
  telefono: '',
  email: '',
  password: '',
  confirmPassword: '',
  role: 'consulta',
  institucion: '',
  cue: '',
  nivel: '',
  director_area_id: ''
}

export function normalizeText(value) {
  return String(value || '').trim()
}

export function normalizeLevel(value) {
  return normalizeText(value).toUpperCase()
}

export function formatRoleLabel(roleName) {
  const normalized = String(roleName || '').toLowerCase()
  const labels = {
    admin: 'Administrador',
    master: 'Auditor',
    supervisor: 'Supervisor',
    director_area: 'Director de Área',
    directivo: 'Directivo',
    jefe_deposito: 'Jefe de Depósito',
    operador: 'Operador Depósito',
    operador_civico: 'Operador Cívico',
    operador_escolar: 'Operador Escolar',
    control_ministerio: 'Control Ministerio',
    area_compras: 'Área Compras / Licitaciones',
    secretario_administrativo: 'Secretario Administrativo',
    ministro_financiero: 'Ministro Financiero / Hacienda',
    consulta: 'Consulta'
  }
  return labels[normalized] || normalized.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

export function renderDireccionAreaSelectOptions(role) {
  if (role === 'director_area') {
    return (
      <>
        <option value="">-- Seleccionar Dirección de Área --</option>
        {DIRECCIONES_DE_AREA.map((d) => (
          <option key={d.value} value={d.value}>
            {d.label} ({d.value})
          </option>
        ))}
      </>
    )
  }

  return (
    <>
      <option value="">-- Seleccionar Dirección de Área / Nivel --</option>
      {DIRECCIONES_DE_AREA.map((group) => (
        <optgroup key={group.value} label={group.label}>
          <option value={group.value}>👉 {group.label} ({group.value})</option>
          {group.subniveles.map((sub) => (
            <option key={sub} value={sub}>
              &nbsp;&nbsp;• {sub}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  )
}
