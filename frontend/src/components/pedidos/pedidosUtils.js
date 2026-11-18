export function normalizeLabelText(value) {
  const text = String(value || '').replace(/\s+/g, ' ').trim()
  if (!text) return ''
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function formatUnidad(unidad) {
  const value = String(unidad || '').trim().toLowerCase()
  if (!value || value === 'unidad') return 'Unidades'
  if (value === 'kg') return 'Kilogramos'
  if (value === 'l' || value === 'lt' || value === 'litro') return 'Litros'
  return normalizeLabelText(unidad)
}

export function formatProductoOptionLabel(producto) {
  const nombre = normalizeLabelText(producto?.nombre) || 'Producto sin nombre'
  const marca = producto?.marca ? ` - ${producto.marca}` : ''
  const unidad = formatUnidad(producto?.unidad_medida)
  return `${nombre}${marca} (${unidad})`
}

export function handleImprimirPedido(pedido) {
  const printWindow = window.open('', '_blank')
  printWindow.document.write(`
    <html>
      <head>
        <title>Pedido #${pedido.id}</title>
        <style>
          body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; padding: 40px; color: #333; }
          .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #333; padding-bottom: 10px; margin-bottom: 20px; }
          .header-left { font-weight: bold; font-size: 1.2rem; }
          .header-right { text-align: right; font-size: 0.9rem; color: #666; }
          .title { text-align: center; font-size: 1.8rem; font-weight: bold; margin: 30px 0; letter-spacing: 2px; text-decoration: underline; }
          .date { text-align: right; margin-bottom: 30px; font-style: italic; }
          .content { margin-bottom: 30px; line-height: 1.6; }
          .content p { margin: 5px 0; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
          th { background-color: #f8fafc; font-weight: bold; }
          .text-center { text-align: center; }
          .footer { margin-top: 50px; text-align: center; font-size: 0.8rem; color: #aaa; }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="header-left" style="display: flex; align-items: center; gap: 12px;">
            <img src="/faviconmin.png" alt="Logo San Juan" style="height: 45px; width: auto; object-fit: contain;" />
            <div>
              <div style="font-weight: bold; font-size: 1.1rem;">San Juan Gobierno</div>
              <div style="font-size: 0.9rem; color: #666;">Ministerio de Educación</div>
            </div>
          </div>
          <div class="header-right">Pedido #${pedido.id}</div>
        </div>
        
        <div class="title">PEDIDO</div>
        
        <div class="date">San Juan, ${new Date(pedido.created_at).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
        
        <div class="content">
          <p><b>Institución:</b> ${pedido.institucion || '-'}</p>
          <p><b>Solicitado por:</b> ${pedido.usuario_nombre || '-'}</p>
          <p><b>Estado:</b> ${pedido.estado}</p>
          <p><b>Notas:</b> ${pedido.notas || '-'}</p>
        </div>
        
        <p>Sírvase remitir a éste Ministerio, lo siguiente:</p>
        
        <table>
          <thead>
            <tr>
              <th class="text-center" style="width: 50px;">Reng</th>
              <th class="text-center" style="width: 80px;">Cant.</th>
              <th>Descripción</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="text-center">1</td>
              <td class="text-center">${pedido.cantidad}</td>
              <td>${pedido.producto_nombre || '-'}</td>
            </tr>
          </tbody>
        </table>
        
        <div class="footer">
          Documento generado por el sistema Depo.
        </div>
        
        <script>window.print(); window.close();</script>
      </body>
    </html>
  `)
  printWindow.document.close()
}

export function getEstadoVisiblePedido(pedido) {
  if (pedido.estado === 'pendiente' && pedido.respuesta_supervisor_tipo === 'aclaracion') {
    return 'aclaracion'
  }
  return pedido.estado
}

export function formatEstadoPedido(pedido) {
  const { estado, logistica } = pedido
  if (estado === 'aclaracion') return 'Aclaración solicitada'
  if (estado === 'pendiente_director') return 'Aprob. Supervisor (En revisión Director)'

  if ((pedido.tipo || 'anual') === 'refuerzo' && estado === 'aprobado') {
    if (pedido.requiere_licitacion || pedido.estado_abastecimiento === 'requiere_licitacion') {
      return 'Aprobado - Derivado a compra'
    }
    return 'Habilitada para retiro'
  }

  if (estado === 'aprobado') {
    if (logistica?.porcentaje_entrega >= 100) return 'Entregado (100%)'
    if (logistica?.total_entregada > 0) return `Entrega Parcial (${logistica.porcentaje_entrega}%)`
    if (logistica?.estado_licitacion === 'en_deposito') return 'En Depósito Central'
    if (logistica?.estado_licitacion === 'adjudicada') return 'Licitación Adjudicada'
    if (logistica?.estado_licitacion === 'publicada') return 'En Proceso de Licitación'
    return 'Habilitada para retiro'
  }

  if (estado === 'entregado') return 'Entregado'
  if (estado === 'rechazado') return 'Rechazado'
  if (estado === 'cancelado') return 'Cancelado'
  return 'Pendiente de Supervisor'
}
