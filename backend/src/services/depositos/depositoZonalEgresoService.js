const { pool } = require("../../db.pg");
const { tableExists } = require("../../utils/schemaCache");
const { ensureDepositosSchema } = require("./depositoHelpers");

async function registrarEgresoMultipleZona({ zona_id, anio, id_deposito, observaciones, entregas, user }) {
  if (!zona_id || !id_deposito || !Array.isArray(entregas) || entregas.length === 0) {
    throw { status: 400, message: "Faltan datos obligatorios para egreso múltiple" };
  }

  await ensureDepositosSchema();
  const zonaId = Number(zona_id);
  const depositoId = Number(id_deposito);
  const anioNum = Number(anio || new Date().getFullYear());

  const hasZonas = (await tableExists("zona")) && (await tableExists("zona_institucion"));
  if (!hasZonas) {
    throw { status: 400, message: "No existe configuración de zonas para distribución" };
  }

  const client = await pool.connect();
  try {
    const zona = await client.query(`SELECT id, name AS nombre FROM zona WHERE id = $1`, [zonaId]);
    if (!zona.rowCount) throw { status: 404, message: "Zona no encontrada" };
    const zonaNombre = zona.rows[0].nombre;

    const institucionesSolicitadas = [];
    const porInstitucion = new Map();
    const totalPorProducto = new Map();

    for (const entregaEscuela of entregas) {
      const institucionId = Number(entregaEscuela.id_institucion);
      const items = Array.isArray(entregaEscuela.items) ? entregaEscuela.items : [];
      if (!institucionId || items.length === 0) continue;

      institucionesSolicitadas.push(institucionId);
      if (!porInstitucion.has(institucionId)) porInstitucion.set(institucionId, []);

      for (const item of items) {
        const productoId = Number(item.id_producto);
        const cantidad = Number(item.cantidad);
        if (!productoId || !cantidad || cantidad <= 0) continue;

        porInstitucion.get(institucionId).push({ id_producto: productoId, cantidad });
        totalPorProducto.set(productoId, (totalPorProducto.get(productoId) || 0) + cantidad);
      }
    }

    const institucionesUnicas = [...new Set(institucionesSolicitadas)];
    if (institucionesUnicas.length === 0) {
      throw { status: 400, message: "No hay entregas válidas para procesar" };
    }

    await client.query("BEGIN");

    const institucionesZona = await client.query(
      `SELECT institucion_id
       FROM zona_institucion
       WHERE zona_id = $1
         AND institucion_id = ANY($2::int[])`,
      [zonaId, institucionesUnicas]
    );
    const permitidas = new Set(institucionesZona.rows.map((r) => Number(r.institucion_id)));
    const fueraDeZona = institucionesUnicas.filter((id) => !permitidas.has(id));
    if (fueraDeZona.length > 0) {
      throw new Error(`Hay instituciones fuera de la zona seleccionada: ${fueraDeZona.join(", ")}`);
    }

    const pendientesRows = await client.query(
      `SELECT
         pad.id_institucion,
         pad.id_producto,
         GREATEST(pad.cantidad - COALESCE(e.entregado, 0), 0) AS cantidad_pendiente
       FROM planilla_pedido_anual_detalle pad
       JOIN planilla_pedido_anual pa ON pa.id = pad.planilla_id
       LEFT JOIN (
         SELECT id_institucion, id_producto, SUM(cantidad_entregada) AS entregado
         FROM entrega_anual
         WHERE anio = $1
         GROUP BY id_institucion, id_producto
       ) e ON e.id_institucion = pad.id_institucion AND e.id_producto = pad.id_producto
       WHERE pa.anio = $1
         AND pa.estado = 'adjudicada'
         AND pad.id_institucion = ANY($2::int[])
         AND pad.id_producto = ANY($3::int[])`,
      [anioNum, institucionesUnicas, [...totalPorProducto.keys()]]
    );

    const pendienteMap = new Map();
    for (const row of pendientesRows.rows) {
      pendienteMap.set(`${row.id_institucion}:${row.id_producto}`, Number(row.cantidad_pendiente || 0));
    }

    for (const [institucionId, items] of porInstitucion.entries()) {
      for (const item of items) {
        const key = `${institucionId}:${item.id_producto}`;
        const pendiente = Number(pendienteMap.get(key) || 0);
        if (item.cantidad > pendiente) {
          throw new Error(`La cantidad para institución ${institucionId}, producto ${item.id_producto} supera pendiente (${pendiente})`);
        }
      }
    }

    const stockRows = await client.query(
      `SELECT id_producto, cantidad
       FROM stock_deposito
       WHERE id_deposito = $1
         AND id_producto = ANY($2::int[])
       FOR UPDATE`,
      [depositoId, [...totalPorProducto.keys()]]
    );
    const stockMap = new Map(stockRows.rows.map((r) => [Number(r.id_producto), Number(r.cantidad || 0)]));

    for (const [productoId, total] of totalPorProducto.entries()) {
      const disponible = Number(stockMap.get(productoId) || 0);
      if (disponible < total) {
        throw new Error(`Stock insuficiente para producto ${productoId}. Disponible: ${disponible}`);
      }
    }

    const loteRes = await client.query(
      `INSERT INTO distribucion_lote (anio, zona_id, id_deposito, estado, observaciones, usuario_id)
       VALUES ($1, $2, $3, 'en_transito', $4, $5)
       RETURNING id`,
      [anioNum, zonaId, depositoId, observaciones || null, user.sub]
    );
    const loteId = Number(loteRes.rows[0].id);

    for (const [institucionId, items] of porInstitucion.entries()) {
      for (const item of items) {
        await client.query(
          `INSERT INTO entrega_anual (id_institucion, anio, id_producto, cantidad_entregada, id_deposito, id_usuario, observaciones)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [institucionId, anioNum, item.id_producto, item.cantidad, depositoId, user.sub, observaciones || null]
        );

        await client.query(
          `INSERT INTO movimiento_stock (id_producto, cantidad, tipo, motivo, id_usuario, id_deposito, id_institucion)
           VALUES ($1, $2, 'egreso', $3, $4, $5, $6)`,
          [
            item.id_producto,
            item.cantidad,
            `Distribución Zonal #${loteId} (${zonaNombre})`,
            user.sub,
            depositoId,
            institucionId,
          ]
        );

        await client.query(
          `INSERT INTO distribucion_lote_item (lote_id, id_institucion, id_producto, cantidad_planificada)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (lote_id, id_institucion, id_producto)
           DO UPDATE SET cantidad_planificada = EXCLUDED.cantidad_planificada, updated_at = NOW()`,
          [loteId, institucionId, item.id_producto, item.cantidad]
        );
      }
    }

    for (const [productoId, total] of totalPorProducto.entries()) {
      await client.query(
        `UPDATE stock_deposito
         SET cantidad = cantidad - $1
         WHERE id_deposito = $2
           AND id_producto = $3`,
        [total, depositoId, productoId]
      );
    }

    await client.query("COMMIT");
    return {
      ok: true,
      lote_id: loteId,
      zona: zonaNombre,
      escuelas: institucionesUnicas.length,
      productos: [...totalPorProducto.keys()].length,
      message: "Egreso múltiple zonal registrado con éxito",
    };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  registrarEgresoMultipleZona
};
