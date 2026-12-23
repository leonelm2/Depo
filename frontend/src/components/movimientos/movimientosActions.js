import { apiFetch } from '../../api'
import { OTRA_DEPENDENCIA } from '../../utils/dependenciasCentroCivico'

export async function executeEgresoSubmit({
  token,
  loteEgreso,
  depositos,
  egresoInst,
  egresoDeposito,
  instituciones,
  egresoCargo,
  egresoFechaPedido,
  egresoFechaSalidaCamion,
  egresoMotivo,
  isOperadorCivico,
  usaFlujoCivico,
  egresoTipoDestinoCivico,
  egresoDependencia,
  egresoDependenciaOtra,
  egresoPisoOficina,
  egresoPersonaRecibe,
  setMsg,
  onSuccessCivicoEscuela,
  onSuccessCivicoDependencia,
  onSuccessEgreso,
  onSuccessTraslado,
}) {
  // 1. FLUJO ESPECIAL CENTRO CÍVICO (Egreso a Dependencias/Áreas o a Escuelas desde Centro Cívico)
  const aplicarFlujoCivico = Boolean(usaFlujoCivico ?? isOperadorCivico)
  if (aplicarFlujoCivico) {
    const civicoDepId = parseInt(egresoDeposito, 10) || 2
    if (egresoTipoDestinoCivico === 'escuela') {
      const instMatch = instituciones.find(i => i.nombre.toLowerCase() === egresoInst.trim().toLowerCase())
      if (!instMatch) {
        setMsg({ text: 'Debe seleccionar una escuela o institución válida de la lista', type: 'error' })
        return
      }
      if (!egresoCargo && !egresoPersonaRecibe.trim()) {
        setMsg({ text: 'Indique el cargo o nombre de la persona que recibe en la escuela', type: 'error' })
        return
      }
      const detalleReceptor = [
        egresoPersonaRecibe.trim(),
        egresoCargo ? `(${egresoCargo})` : ''
      ].filter(Boolean).join(' ')
      const payload = {
        tipo: 'egreso',
        id_deposito: civicoDepId,
        institucion_id: instMatch.id,
        cargo_retira: detalleReceptor || egresoCargo,
        fecha_pedido: egresoFechaPedido || null,
        fecha_salida_camion: egresoFechaSalidaCamion || null,
        motivo: egresoMotivo.trim() || `Entrega desde Centro Cívico a ${instMatch.nombre}`,
        productos: loteEgreso
      }
      const res = await apiFetch('/api/movimientos/directo', { token, method: 'POST', body: JSON.stringify(payload) })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'Error al registrar egreso a escuela', type: 'error' })
        return
      }
      onSuccessCivicoEscuela(instMatch.nombre)
      return
    }

    const destFinal = egresoDependencia === OTRA_DEPENDENCIA
      ? egresoDependenciaOtra.trim()
      : egresoDependencia.trim()
    if (!destFinal) {
      setMsg({ text: 'Debe seleccionar o especificar la dependencia o área de destino', type: 'error' })
      return
    }
    if (!egresoPersonaRecibe.trim()) {
      setMsg({ text: 'Ingrese el nombre de la persona que retira o recibe', type: 'error' })
      return
    }
    const detalleReceptor = [
      egresoPersonaRecibe.trim(),
      egresoCargo ? `(${egresoCargo})` : '',
      egresoPisoOficina ? `- ${egresoPisoOficina.trim()}` : ''
    ].filter(Boolean).join(' ')
    const payload = {
      tipo: 'egreso',
      id_deposito: civicoDepId,
      dependencia_destino: destFinal,
      cargo_retira: detalleReceptor,
      fecha_pedido: egresoFechaPedido || null,
      motivo: egresoMotivo.trim() || `Entrega interna a ${destFinal}`,
      productos: loteEgreso
    }
    const res = await apiFetch('/api/movimientos/directo', { token, method: 'POST', body: JSON.stringify(payload) })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.error || 'Error al registrar egreso en Centro Cívico', type: 'error' })
      return
    }
    onSuccessCivicoDependencia()
    return
  }

  // 2. FLUJO REGULAR (Depósito Central, escuelas o traslados)
  const destDeposito = depositos.find(d => d.nombre.toLowerCase() === egresoInst.trim().toLowerCase())

  if (egresoDeposito && !destDeposito) {
    const instMatch = instituciones.find(i => i.nombre.toLowerCase() === egresoInst.trim().toLowerCase())
    if (!instMatch || !egresoCargo) {
      setMsg({ text: 'Seleccione institucion y cargo', type: 'error' })
      return
    }
    for (const item of loteEgreso) {
      const res = await apiFetch(`/api/depositos/${egresoDeposito}/egreso`, {
        token,
        method: 'POST',
        body: JSON.stringify({
          id_producto: item.producto_id,
          cantidad: item.cantidad,
          id_institucion: instMatch.id,
          cargo_retira: egresoCargo,
          fecha_pedido: egresoFechaPedido || null,
          fecha_salida_camion: egresoFechaSalidaCamion || null,
          motivo: egresoCargo + ': ' + egresoMotivo.trim()
        })
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'Error al registrar egreso', type: 'error' })
        return
      }
    }
    onSuccessEgreso(true)
    return
  }

  if (destDeposito) {
    if (!egresoDeposito || destDeposito.id == egresoDeposito) {
      setMsg({ text: 'Seleccione un depósito de origen válido y distinto al destino', type: 'error' })
      return
    }
    for (const item of loteEgreso) {
      const payload = {
        id_producto: item.producto_id,
        cantidad: item.cantidad,
        origen_id: parseInt(egresoDeposito, 10),
        destino_id: destDeposito.id,
        motivo: egresoMotivo.trim() || 'Traslado entre depósitos'
      }
      const res = await apiFetch('/api/depositos/mover', { token, method: 'POST', body: JSON.stringify(payload) })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.error || 'Error en traslado', type: 'error' })
        return
      }
    }
    onSuccessTraslado()
    return
  }

  const instMatch = instituciones.find(i => i.nombre.toLowerCase() === egresoInst.trim().toLowerCase())
  if (!instMatch || !egresoCargo) {
    setMsg({ text: 'Seleccione institucion y cargo', type: 'error' })
    return
  }

  const payload = {
    tipo: 'egreso',
    institucion_id: instMatch.id,
    cargo_retira: egresoCargo,
    fecha_pedido: egresoFechaPedido || null,
    fecha_salida_camion: egresoFechaSalidaCamion || null,
    motivo: egresoMotivo.trim() || null,
    productos: loteEgreso
  }

  const res = await apiFetch('/api/movimientos/directo', {
    token,
    method: 'POST',
    body: JSON.stringify(payload)
  })

  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    setMsg({ text: data.error || 'Error al registrar egreso', type: 'error' })
    return
  }

  onSuccessEgreso(false)
}

export async function executeIngresoSubmit({
  token,
  loteIngreso,
  ingresoDeposito,
  ingresoMotivo,
  ingresoFoto,
  setMsg,
  onSuccess,
}) {
  let fotoPendiente = ingresoFoto
  for (const item of loteIngreso) {
    const isTransfer = String(item.proveedor_id).startsWith('dep-')
    const targetId = String(item.proveedor_id).split('-')[1]

    if (isTransfer) {
      const res = await apiFetch('/api/depositos/mover', {
        token,
        method: 'POST',
        body: JSON.stringify({
          id_producto: item.producto_id,
          cantidad: item.cantidad,
          origen_id: targetId,
          destino_id: ingresoDeposito,
          motivo: ingresoMotivo.trim() || 'Traslado entre depósitos'
        })
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.details || data.error || 'No se pudo registrar traslado', type: 'error' })
        return
      }
    } else {
      const provId = targetId || null
      const res = await apiFetch(`/api/depositos/${ingresoDeposito}/ingreso`, {
        token,
        method: 'POST',
        body: JSON.stringify({
          id_producto: item.producto_id,
          cantidad: item.cantidad,
          motivo: ingresoMotivo.trim() || null,
          fecha_vencimiento: item.fecha_vencimiento,
          id_proveedor: provId,
          ...(fotoPendiente ? { imagen: fotoPendiente } : {})
        })
      })
      if (!res.ok) {
        const data = await res.json().catch(() => ({}))
        setMsg({ text: data.details || data.error || 'No se pudo registrar ingreso', type: 'error' })
        return
      }
      fotoPendiente = null // la foto se adjunta solo al primer ingreso del lote
    }
  }
  onSuccess()
}

export async function executeDevolucionSubmit({
  token,
  loteDevolucion,
  devolucionDeposito,
  devolucionMotivo,
  devolucionMantenerReserva,
  instMatch,
  devolucionImagenes,
  setMsg,
  onSuccess,
}) {
  for (const item of loteDevolucion) {
    const res = await apiFetch(`/api/depositos/${devolucionDeposito}/devolucion`, {
      token,
      method: 'POST',
      body: JSON.stringify({
        id_producto: item.producto_id,
        cantidad: item.cantidad,
        motivo: devolucionMotivo.trim() || null,
        mantener_reserva: devolucionMantenerReserva,
        id_institucion: instMatch ? instMatch.id : null,
        imagenes: devolucionImagenes
      })
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.details || data.error || 'No se pudo registrar la devolución', type: 'error' })
      return
    }
  }
  onSuccess()
}

export async function fetchList(url, key, token) {
  try {
    const res = await apiFetch(url, token ? { token } : undefined)
    if (res.ok) {
      const data = await res.json()
      return data[key] || []
    }
  } catch { /* ignore */ }
  return null
}

export async function fetchFiltered(baseUrl, params, key, token) {
  const q = new URLSearchParams()
  Object.entries(params).forEach(([k, v]) => { if (v) q.append(k, v) })
  const qs = q.toString() ? `?${q.toString()}` : ''
  return fetchList(`${baseUrl}${qs}`, key, token)
}

export async function executeDeleteMovimiento({ token, idMovimiento, setMsg, onSuccess }) {
  if (!window.confirm('¿Seguro que deseas eliminar este movimiento? Esta acción revertirá el stock y no se puede deshacer.')) return
  try {
    const res = await apiFetch(`/api/movimientos/${idMovimiento}`, { method: 'DELETE', token })
    if (res.ok) {
      setMsg({ text: 'Movimiento eliminado exitosamente', type: 'success' })
      onSuccess()
    } else {
      const data = await res.json().catch(() => ({}))
      setMsg({ text: data.error || 'No se pudo eliminar el movimiento', type: 'error' })
    }
  } catch {
    setMsg({ text: 'Error de red al eliminar el movimiento', type: 'error' })
  }
}
