export const ROLE_LABELS = {
  admin: 'Administrador General',
  master: 'Administrador Master',
  supervisor: 'Supervisor Escolar',
  director_area: 'Director de Área',
  directivo: 'Directivo Escolar',
  operador_escolar: 'Operador Escolar',
  operador: 'Operador de Depósito',
  operador_civico: 'Operador Cívico',
  jefe_deposito: 'Jefe de Depósito',
  area_compras: 'Área de Compras',
  consulta: 'Usuario de Consulta',
  control_ministerio: 'Control Ministerio',
  secretario_administrativo: 'Secretario Administrativo',
  ministro_financiero: 'Ministro Financiero',
}

export function getUserAssignment(user, profile) {
  const role = user?.role || 'consulta'
  const nivelRaw = profile.nivel_educativo || user?.nivel_educativo || user?.institucion?.nivel_educativo
  const nivelVal = nivelRaw ? (nivelRaw.toLowerCase().startsWith('nivel') ? nivelRaw : `Nivel ${nivelRaw}`) : null
  const instNombre = profile.institucion_nombre || user?.institucion?.nombre
  const instCue = profile.institucion_cue || user?.institucion?.cue

  // 1. Escuela (Directivo / Operador Escolar o usuario con escuela asignada)
  if (instNombre || role === 'directivo' || role === 'operador_escolar') {
    return {
      subtitle: [instNombre && `${instNombre}${instCue ? ` (CUE: ${instCue})` : ''}`, nivelVal].filter(Boolean).join(' • ') || 'Establecimiento Educativo — San Juan',
      cardTitle: 'Establecimiento Educativo Asignado',
      cardIcon: '🏫',
      items: [
        instNombre && { label: 'Institución escolar', value: instNombre },
        instCue && { label: 'Número de CUE', value: instCue },
        nivelVal && { label: 'Nivel educativo', value: nivelVal },
      ].filter(Boolean),
      footer: 'Estos datos corresponden a la asignación oficial de tu escuela por el Ministerio de Educación. Si requieres modificarlos, consulta con tu Supervisor o Director de Área.',
    }
  }

  // 2. Director de Área
  if (role === 'director_area') {
    return {
      subtitle: `Dirección de Área${nivelVal ? ` • ${nivelVal}` : ''} — Ministerio de Educación`,
      cardTitle: 'Jurisdicción y Nivel Coordinado',
      cardIcon: '🏛️',
      items: [
        nivelVal && { label: 'Nivel educativo coordinado', value: nivelVal },
        { label: 'Dependencia oficial', value: 'Ministerio de Educación de San Juan' },
        { label: 'Ámbito de gestión', value: 'Coordinación y aprobación de pedidos escolares' },
      ].filter(Boolean),
      footer: 'Tu perfil coordina y aprueba las solicitudes de las instituciones y zonas escolares de tu nivel.',
    }
  }

  // 3. Supervisor Escolar
  if (role === 'supervisor') {
    return {
      subtitle: `Supervisión Escolar${nivelVal ? ` • ${nivelVal}` : ''} — Ministerio de Educación`,
      cardTitle: 'Ámbito de Supervisión Escolar',
      cardIcon: '📋',
      items: [
        nivelVal && { label: 'Nivel educativo asignado', value: nivelVal },
        { label: 'Dependencia oficial', value: 'Ministerio de Educación de San Juan' },
        { label: 'Ámbito de gestión', value: 'Supervisión de escuelas y patrimonio escolar' },
      ].filter(Boolean),
      footer: 'Esta cuenta supervisa los pedidos, kits asignados y patrimonio escolar de las escuelas de tu zona.',
    }
  }

  // 4. Operador de Depósito
  if (role === 'operador') {
    return {
      subtitle: 'Depósito Central de Distribución — Ministerio de Educación',
      cardTitle: 'Área Operativa Asignada',
      cardIcon: '📦',
      items: [
        { label: 'Área operativa', value: 'Depósito Central de Distribución y Stock' },
        { label: 'Dependencia oficial', value: 'Ministerio de Educación de San Juan' },
        { label: 'Funciones habilitadas', value: 'Recepción de mercadería, armado de remitos y entregas' },
      ],
      footer: 'Perfil habilitado para registrar ingresos, egresos, traslados y distribución física de materiales.',
    }
  }

  // 4.b. Operador Cívico
  if (role === 'operador_civico') {
    return {
      subtitle: 'Depósito Centro Cívico — Ministerio de Educación',
      cardTitle: 'Área Operativa Asignada',
      cardIcon: '🏛️',
      items: [
        { label: 'Área operativa', value: 'Depósito Satélite Centro Cívico' },
        { label: 'Dependencia oficial', value: 'Ministerio de Educación de San Juan' },
        { label: 'Funciones habilitadas', value: 'Gestión exclusiva de inventario y traslados de Centro Cívico' },
      ],
      footer: 'Perfil habilitado para registrar movimientos y traslados del Depósito Centro Cívico.',
    }
  }

  // 4.c. Jefe de Depósito
  if (role === 'jefe_deposito') {
    return {
      subtitle: 'Jefatura de Depósitos y Almacenes — Ministerio de Educación',
      cardTitle: 'Área de Jefatura Asignada',
      cardIcon: '🏢',
      items: [
        { label: 'Área de jefatura', value: 'Supervisión de todos los depósitos provinciales' },
        { label: 'Dependencia oficial', value: 'Ministerio de Educación de San Juan' },
        { label: 'Funciones habilitadas', value: 'Visibilidad total, gestión integral de existencias y traslados multidepósito' },
      ],
      footer: 'Perfil con autorización y control sobre todos los depósitos del sistema.',
    }
  }

  // 5. Área de Compras
  if (role === 'area_compras') {
    return {
      subtitle: 'Área de Compras y Suministros — Ministerio de Educación',
      cardTitle: 'Área de Compras y Licitaciones',
      cardIcon: '📑',
      items: [
        { label: 'Área operativa', value: 'Compras, Contrataciones y Suministros' },
        { label: 'Dependencia oficial', value: 'Ministerio de Educación de San Juan' },
        { label: 'Funciones habilitadas', value: 'Planillas anuales, armado de licitaciones y proveedores' },
      ],
      footer: 'Perfil encargado de consolidar demandas anuales, generar pliegos y seguir adjudicaciones.',
    }
  }

  // 6. Administrador / Master
  if (role === 'master') {
    return {
      subtitle: 'Auditoría y Supervisión Global — Ministerio de Educación',
      cardTitle: 'Visualización y Auditoría Global',
      cardIcon: '👁️',
      items: [
        { label: 'Nivel de acceso', value: 'Super Administrador (Solo Lectura)' },
        { label: 'Dependencia oficial', value: 'Ministerio de Educación de San Juan' },
        { label: 'Funciones habilitadas', value: 'Visualización integral de todos los módulos, reportes y auditoría' },
      ],
      footer: 'Esta cuenta posee acceso completo de visualización a todos los módulos sin facultades de edición o modificación.',
    }
  }

  if (role === 'admin') {
    return {
      subtitle: 'Administración Central del Sistema — Ministerio de Educación',
      cardTitle: 'Administración y Gestión Global',
      cardIcon: '⚙️',
      items: [
        { label: 'Nivel de acceso', value: 'Administrador del Sistema' },
        { label: 'Dependencia oficial', value: 'Ministerio de Educación de San Juan' },
        { label: 'Funciones habilitadas', value: 'Gestión de usuarios, auditoría, configuración y seguridad' },
      ],
      footer: 'Esta cuenta posee facultades completas de administración, configuración del sistema y gestión de accesos.',
    }
  }

  // 7. General / Otros
  return {
    subtitle: 'Ministerio de Educación — Gobierno de San Juan',
    cardTitle: 'Dependencia y Rol Institucional',
    cardIcon: '🏛️',
    items: [
      { label: 'Rol institucional', value: ROLE_LABELS[role] || role },
      { label: 'Dependencia oficial', value: 'Ministerio de Educación de San Juan' },
      { label: 'Ámbito de acceso', value: 'Monitoreo y consulta de gestión escolar' },
    ],
    footer: 'Perfil habilitado para seguimiento y consulta de información en el sistema DEPO.',
  }
}

export function EyeIcon({ visible }) {
  if (visible) {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}>
        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
        <line x1="1" y1="1" x2="23" y2="23" />
      </svg>
    )
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" style={{ display: 'block', flexShrink: 0 }}>
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}
