const { all, pool } = require("../../db.pg");
const { badRequest, ensureEntregasSchema } = require("./entregaHelpers");

async function listarEnSede(userId, userRole) {
  await ensureEntregasSchema();
  const client = await pool.connect();
  try {
    let institutionClause = "";
    const params = [];
    if (userRole === "directivo") {
      const userRes = await client.query("SELECT id_institucion FROM usuario WHERE id_usuario = $1", [userId]);
      if (!userRes.rows[0]?.id_institucion) return [];
      institutionClause = "AND d.id_institucion = $1";
      params.push(userRes.rows[0].id_institucion);
    }

    const query = `
      SELECT sr.*,
             i.nombre as institucion_nombre,
             d.nombre as sede_nombre,
             d.id_institucion as sede_id_institucion
      FROM solicitud_retiro sr
      JOIN institucion i ON i.id_institucion = sr.id_institucion
      JOIN distribucion_lote dl ON dl.departamento = sr.departamento_envio
      JOIN deposito d ON d.id_deposito = dl.id_deposito AND d.tipo_deposito = 'ESCUELA_SEDE'
      WHERE sr.estado = 'en_sede' ${institutionClause}
      ORDER BY sr.fecha_retiro DESC
    `;
    const res = await client.query(query, params);

    for (const sr of res.rows) {
      const itemsRes = await client.query(`
        SELECT srd.*, p.nombre as producto_nombre, p.unidad_medida
        FROM solicitud_retiro_detalle srd
        JOIN producto p ON p.id_producto = srd.id_producto
        WHERE srd.id_solicitud_retiro = $1
      `, [sr.id]);
      sr.items = itemsRes.rows;
    }

    return res.rows;
  } finally {
    client.release();
  }
}

async function entregarDesdeSede(userId, solicitudId) {
  await ensureEntregasSchema();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const solRes = await client.query(`
      SELECT sr.*,
             d.id_deposito as sede_deposito_id
      FROM solicitud_retiro sr
      JOIN distribucion_lote dl ON dl.departamento = sr.departamento_envio AND dl.origen = 'solicitud_envio'
      JOIN deposito d ON d.id_deposito = dl.id_deposito AND d.tipo_deposito = 'ESCUELA_SEDE'
      WHERE sr.id = $1 AND sr.estado = 'en_sede'
      FOR UPDATE
    `, [solicitudId]);

    if (solRes.rows.length === 0) {
      throw badRequest("La solicitud no está en estado 'en_sede' o no existe.");
    }

    const solicitud = solRes.rows[0];

    const itemsRes = await client.query(`
      SELECT * FROM solicitud_retiro_detalle WHERE id_solicitud_retiro = $1
    `, [solicitudId]);

    for (const item of itemsRes.rows) {
      const cantidadEntregada = Number(item.cantidad_entregada || 0);
      if (cantidadEntregada > 0) {
        await client.query(`
          UPDATE stock_deposito
          SET cantidad = cantidad - $1
          WHERE id_deposito = $2 AND id_producto = $3
        `, [cantidadEntregada, solicitud.sede_deposito_id, item.id_producto]);

        await client.query(`
          INSERT INTO movimiento_stock
            (id_producto, tipo, cantidad, estado_producto, id_institucion, id_usuario, motivo, fecha_movimiento, id_deposito)
          VALUES ($1, 'egreso', $2, 'nuevo', $3, $4, $5, NOW(), $6)
        `, [
          item.id_producto,
          cantidadEntregada,
          solicitud.id_institucion,
          userId,
          `Entrega final desde Escuela Sede - Solicitud #${solicitudId}`,
          solicitud.sede_deposito_id
        ]);
      }
    }

    await client.query(`
      UPDATE solicitud_retiro
      SET estado = 'entregado',
          fecha_entrega = NOW(),
          id_usuario_entrega = $1
      WHERE id = $2
    `, [userId, solicitudId]);

    await client.query("COMMIT");
    return { success: true, message: "Entregado desde Sede correctamente" };
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function getTodosDepartamentos() {
  const dbDeptos = await all(`
    SELECT DISTINCT NULLIF(TRIM(departamento), '') AS departamento
    FROM (
      SELECT departamento FROM institucion WHERE departamento IS NOT NULL
      UNION
      SELECT departamento FROM edificio WHERE departamento IS NOT NULL
      UNION
      SELECT departamento FROM direccion WHERE departamento IS NOT NULL
      UNION
      SELECT departamento_envio AS departamento FROM solicitud_retiro WHERE departamento_envio IS NOT NULL
      UNION
      SELECT departamento FROM distribucion_lote WHERE departamento IS NOT NULL
    ) sub
    ORDER BY departamento ASC
  `);

  const sanJuanDeptos = [
    "Capital", "Rawson", "Chimbas", "Rivadavia", "Santa Lucía",
    "Pocito", "Caucete", "Jáchal", "Albardón", "Sarmiento",
    "25 de Mayo", "San Martín", "Calingasta", "Iglesia",
    "Valle Fértil", "9 de Julio", "Angaco", "Ullum", "Zonda"
  ];

  const set = new Set(sanJuanDeptos);
  for (const d of dbDeptos) {
    if (d.departamento) set.add(d.departamento);
  }

  return [...set].sort((a, b) => a.localeCompare(b, "es", { sensitivity: "base" }));
}

module.exports = {
  listarEnSede,
  entregarDesdeSede,
  getTodosDepartamentos
};
