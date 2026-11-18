const { all, get, run } = require("../../db.pg");
const { columnExists } = require("../../utils/schemaCache");
const { evaluateRefuerzoRouting, ensurePedidosSchema } = require("./helpers");
const {
  getInstitucionPerfil,
  getReglaKit,
  getPedidoActivoBloqueante
} = require("./cuposService");
const { getKitById } = require("./kitsService");

async function createPedido(data, user) {
  await ensurePedidosSchema();
  const { producto_id, kit_id, cantidad, notas, tipo, items } = data;
  const tipoValido = ['anual', 'refuerzo'].includes(tipo) ? tipo : 'anual';
  const cantidadSolicitada = Number(cantidad);

  const hasItemsArray = Array.isArray(items) && items.length > 0;

  if (!hasItemsArray) {
    if ((!producto_id && !kit_id) || !cantidadSolicitada || cantidadSolicitada <= 0) {
      throw { status: 400, message: "Debés seleccionar un kit o producto y una cantidad válida" };
    }
  } else if (tipoValido !== 'refuerzo') {
    throw { status: 400, message: "Los items múltiples solo están disponibles para solicitudes de refuerzo" };
  }

  const usuario = await get(
    "SELECT id_institucion FROM usuario WHERE id_usuario = ?",
    [user.sub]
  );

  if (!usuario || !usuario.id_institucion) {
    throw { status: 400, message: "Tu usuario no tiene institución asignada" };
  }

  const perfilInstitucion = await getInstitucionPerfil(usuario.id_institucion);
  if (!perfilInstitucion) {
    throw { status: 404, message: "Institución no encontrada" };
  }

  if (user.role === "directivo") {
    const pedidoBloqueante = await getPedidoActivoBloqueante(usuario.id_institucion);

    if (pedidoBloqueante) {
      throw {
        status: 409,
        message: "Tu institucion ya tiene una solicitud en revision. Vas a poder cargar otra cuando la anterior sea aprobada o rechazada.",
        detalle: {
          pedido_id: Number(pedidoBloqueante.id),
          estado: pedidoBloqueante.estado,
          tipo: pedidoBloqueante.tipo,
          respuesta_supervisor_tipo: pedidoBloqueante.respuesta_supervisor_tipo || null,
          motivo_supervisor: pedidoBloqueante.motivo_supervisor || null,
          created_at: pedidoBloqueante.created_at
        }
      };
    }
  }

  let kit = null;
  let detalleItems = [];
  let routingData = {
    detalleEvaluado: [],
    requiereLicitacion: false,
    estadoAbastecimiento: 'stock_disponible',
    itemsSinStock: []
  };

  if (hasItemsArray) {
    const parsedItems = items
      .map((item) => ({
        producto_id: Number(item?.producto_id),
        cantidad: Number(item?.cantidad)
      }))
      .filter((item) => Number.isInteger(item.producto_id) && item.producto_id > 0 && item.cantidad > 0);

    if (parsedItems.length === 0) {
      throw { status: 400, message: "Debés seleccionar al menos un producto con cantidad válida" };
    }

    const productoIds = [...new Set(parsedItems.map((item) => item.producto_id))];
    const productos = await all(
      "SELECT id_producto AS id FROM producto WHERE id_producto = ANY($1::int[])",
      [productoIds]
    );
    if (productos.length !== productoIds.length) {
      throw { status: 404, message: "Uno o más productos no existen" };
    }

    for (const item of parsedItems) {
      const reglaKit = await getReglaKit(perfilInstitucion.tipo_escuela, item.producto_id);
      if (!reglaKit) {
        throw { status: 400, message: "Hay productos seleccionados que no forman parte del kit asignado a tu escuela." };
      }
    }

    detalleItems = parsedItems;
  } else if (kit_id) {
    kit = await getKitById(Number(kit_id));
    if (!kit) {
      const perfil = perfilInstitucion;
      const kitsFallback = await all(
        "SELECT id FROM producto_kit WHERE (LOWER(tipo_escuela) = LOWER(?) OR activo = TRUE) ORDER BY id ASC LIMIT 1",
        [perfil?.tipo_escuela || "normal"]
      );
      if (kitsFallback.length > 0) {
        kit = await getKitById(kitsFallback[0].id);
      }
    }
    if (!kit) {
      throw { status: 404, message: "Kit no encontrado o inactivo." };
    }
    if (!kit.items.length) {
      throw { status: 400, message: "El kit seleccionado no tiene productos configurados." };
    }

    detalleItems = kit.items.map((item) => ({
      producto_id: item.producto_id,
      cantidad: Number(item.cantidad) * cantidadSolicitada
    }));
  } else {
    const producto = await get("SELECT id_producto as id FROM producto WHERE id_producto = ?", [producto_id]);
    if (!producto) {
      throw { status: 404, message: "Producto no encontrado" };
    }

    const reglaKit = await getReglaKit(perfilInstitucion.tipo_escuela, producto_id);
    if (!reglaKit) {
      throw { status: 400, message: "El producto seleccionado no forma parte del kit asignado a tu escuela." };
    }

    detalleItems = [{ producto_id: Number(producto_id), cantidad: cantidadSolicitada }];
  }

  if (tipoValido === 'refuerzo') {
    routingData = await evaluateRefuerzoRouting(detalleItems);
    detalleItems = routingData.detalleEvaluado;
  }

  const hasRequiereLicitacion = await columnExists('pedido', 'requiere_licitacion');
  const hasEstadoAbastecimiento = await columnExists('pedido', 'estado_abastecimiento');
  const insertFields = ["id_usuario_solicitante", "id_institucion", "observaciones_generales", "tipo", "kit_id", "kit_nombre", "kit_cantidad"];
  const insertValues = [
    user.sub,
    usuario.id_institucion,
    notas || null,
    tipoValido,
    kit?.id || null,
    kit?.nombre || null,
    kit ? cantidadSolicitada : null
  ];

  if (hasRequiereLicitacion) {
    insertFields.push("requiere_licitacion");
    insertValues.push(Boolean(routingData?.requiereLicitacion));
  }

  if (hasEstadoAbastecimiento) {
    insertFields.push("estado_abastecimiento");
    insertValues.push(routingData?.estadoAbastecimiento || 'stock_disponible');
  }

  const placeholders = insertValues.map(() => "?").join(", ");

  const pedidoResult = await run(
    `INSERT INTO pedido (${insertFields.join(", ")}) VALUES (${placeholders})`,
    insertValues
  );

  const newPedidoId = Number(pedidoResult?.lastID);
  if (!Number.isInteger(newPedidoId) || newPedidoId <= 0) {
    throw { status: 500, message: "No se pudo generar la orden de pedido en la base de datos." };
  }

  const hasRequiereLicitacionDetalle = await columnExists('detalle_pedido', 'requiere_licitacion');
  const hasStockRelevadoDetalle = await columnExists('detalle_pedido', 'stock_disponible_relevado');

  for (const item of detalleItems) {
    const cantidadEntera = Math.round(Number(item.cantidad || 0));
    if (!Number.isFinite(cantidadEntera) || cantidadEntera <= 0) {
      throw { status: 400, message: "Cada ítem del pedido debe tener una cantidad entera mayor a cero" };
    }

    const detFields = ["id_pedido", "id_producto", "cantidad_solicitada", "observacion"];
    const detValues = [newPedidoId, item.producto_id, cantidadEntera, null];

    if (hasRequiereLicitacionDetalle) {
      detFields.push("requiere_licitacion");
      detValues.push(Boolean(item.requiere_licitacion));
    }
    if (hasStockRelevadoDetalle) {
      detFields.push("stock_disponible_relevado");
      detValues.push(item.stock_disponible_relevado ?? null);
    }

    const detPlaceholders = detValues.map(() => "?").join(", ");
    await run(
      `INSERT INTO detalle_pedido (${detFields.join(", ")}) VALUES (${detPlaceholders})`,
      detValues
    );
  }

  return {
    id: newPedidoId,
    estado: "pendiente",
    requiere_licitacion: routingData.requiereLicitacion,
    estado_abastecimiento: routingData.estadoAbastecimiento,
    items_sin_stock: routingData.itemsSinStock.map((item) => ({
      producto_id: item.producto_id,
      stock_disponible_relevado: item.stock_disponible_relevado
    }))
  };
}

module.exports = {
  createPedido
};
