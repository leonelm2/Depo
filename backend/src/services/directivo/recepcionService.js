const { pool } = require("../../db.pg");
const { RequestValidationError, badRequest, getDirectivoContext } = require("./contextService");

async function confirmarRecepcion(userId, loteId, items) {
  const context = await getDirectivoContext(userId);
  const institucionId = Number(context.usuario.id_institucion);

  if (!loteId || items.length === 0) {
    throw badRequest("Debe informar el lote y al menos un ítem");
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const loteRows = await client.query(
      `SELECT li.id, li.id_producto, li.cantidad_planificada, p.nombre AS producto_nombre
       FROM distribucion_lote_item li
       JOIN producto p ON p.id_producto = li.id_producto
       WHERE li.lote_id = $1 AND li.id_institucion = $2
       FOR UPDATE`,
      [loteId, institucionId]
    );

    if (!loteRows.rowCount) {
      throw new RequestValidationError("No hay ítems pendientes para este lote/institución", 404);
    }

    const planificado = new Map(
      loteRows.rows.map((r) => [
        Number(r.id_producto),
        {
          lote_item_id: Number(r.id),
          cantidad_planificada: Number(r.cantidad_planificada || 0),
          producto_nombre: r.producto_nombre,
        },
      ])
    );

    for (const item of items) {
      const productoId = Number(item.id_producto);
      if (!planificado.has(productoId)) continue;

      const loteItemData = planificado.get(productoId);
      const cantidadPlanificada = Number(loteItemData.cantidad_planificada || 0);
      const cantidadRecibida = Math.max(0, Number(item.cantidad_recibida || 0));
      const cantidadDanada = Math.max(0, Number(item.cantidad_danada || 0));
      const observaciones = String(item.observaciones_directivo || "").trim();
      const reclamo = String(item.reclamo_directivo || "").trim();
      const detalleDanio = String(item.detalle_danio || "").trim();
      const coincideEsperado = item.coincide_esperado === false ? false : true;
      const imagenes = Array.isArray(item.imagenes) ? item.imagenes : [];

      const totalConfirmado = cantidadRecibida + cantidadDanada;

      if (totalConfirmado > cantidadPlanificada) {
        throw badRequest(`Cantidad inválida para producto ${productoId}: recibido + dañado supera lo planificado`);
      }

      if (cantidadRecibida > 0 || cantidadDanada > 0) {
        const prodName = loteItemData.producto_nombre || `Producto #${productoId}`;
        if (!observaciones) {
          throw badRequest(`Las observaciones son obligatorias para el producto "${prodName}".`);
        }
        if (imagenes.length === 0) {
          throw badRequest(`Debe adjuntar al menos una foto de evidencia para el producto "${prodName}".`);
        }
      }

      let estadoRecepcion = "pendiente";
      if (reclamo || cantidadDanada > 0 || !coincideEsperado) {
        estadoRecepcion = "reclamo";
      } else if (totalConfirmado >= cantidadPlanificada) {
        estadoRecepcion = "recibido";
      } else if (totalConfirmado > 0) {
        estadoRecepcion = "parcial";
      }

      await client.query(
        `UPDATE distribucion_lote_item
         SET cantidad_recibida = $1,
             cantidad_danada = $2,
             estado_recepcion = $3,
             observaciones_directivo = $4,
             reclamo_directivo = $5,
             detalle_danio = $6,
             coincide_esperado = $7,
             directivo_usuario_id = $8,
             recibido_at = NOW(),
             updated_at = NOW()
         WHERE lote_id = $9
           AND id_institucion = $10
           AND id_producto = $11`,
         [
           cantidadRecibida,
           cantidadDanada,
           estadoRecepcion,
           observaciones || null,
           reclamo || null,
           detalleDanio || null,
           coincideEsperado,
           userId,
           loteId,
           institucionId,
           productoId,
         ]
      );

      if (imagenes.length > 0) {
        await client.query(
          `DELETE FROM distribucion_lote_item_imagen
           WHERE lote_item_id = $1`,
          [loteItemData.lote_item_id]
        );

        for (const imagen of imagenes) {
          const mimeType = String(imagen?.mime_type || imagen?.mimeType || "").trim().toLowerCase();
          const datos = String(imagen?.datos || imagen?.data || "").trim();
          const nombre = String(imagen?.nombre || imagen?.name || "evidencia.jpg").trim().slice(0, 255);

          if (!datos) continue;
          if (!mimeType.startsWith("image/")) {
            throw badRequest(`Formato de imagen inválido para producto ${productoId}`);
          }

          await client.query(
            `INSERT INTO distribucion_lote_item_imagen
              (lote_item_id, id_institucion, id_producto, nombre, mime_type, datos, directivo_usuario_id)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              loteItemData.lote_item_id,
              institucionId,
              productoId,
              nombre || null,
              mimeType,
              datos,
              userId,
            ]
          );
        }
      }
    }

    const resumen = await client.query(
      `SELECT
         COUNT(*) AS total,
         COUNT(*) FILTER (WHERE estado_recepcion = 'recibido') AS recibidos,
         COUNT(*) FILTER (WHERE estado_recepcion = 'reclamo') AS reclamos,
         COUNT(*) FILTER (WHERE estado_recepcion = 'parcial') AS parciales,
         COUNT(*) FILTER (WHERE estado_recepcion = 'pendiente') AS pendientes
       FROM distribucion_lote_item
       WHERE lote_id = $1`,
      [loteId]
    );

    const s = resumen.rows[0] || {};
    const total = Number(s.total || 0);
    const recibidos = Number(s.recibidos || 0);
    const reclamos = Number(s.reclamos || 0);
    const parciales = Number(s.parciales || 0);

    let estadoLote = "en_transito";
    if (total > 0 && recibidos === total) {
      estadoLote = "recibido_total";
    } else if (reclamos > 0) {
      estadoLote = "con_reclamos";
    } else if (parciales > 0 || recibidos > 0) {
      estadoLote = "parcialmente_recibido";
    }

    await client.query(`UPDATE distribucion_lote SET estado = $1 WHERE id = $2`, [estadoLote, loteId]);

    await client.query("COMMIT");
    return { lote_id: loteId, estado: estadoLote };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  confirmarRecepcion
};
