-- 003_zonas_and_planillas.sql
-- Migración versionada: supervisores, zonas y planillas de pedidos anuales

CREATE TABLE IF NOT EXISTS supervisor_escuela_asignacion (
  id SERIAL PRIMARY KEY,
  supervisor_id INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
  institucion_id INT NOT NULL REFERENCES institucion(id_institucion) ON DELETE CASCADE,
  director_area_id INT REFERENCES usuario(id_usuario),
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE (supervisor_id, institucion_id)
);

CREATE TABLE IF NOT EXISTS zona (
  id SERIAL PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  nivel_educativo VARCHAR(120) NOT NULL,
  departamento VARCHAR(120),
  director_area_id INT NOT NULL REFERENCES usuario(id_usuario),
  activo BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS zona_institucion (
  zona_id INT NOT NULL REFERENCES zona(id) ON DELETE CASCADE,
  institucion_id INT NOT NULL REFERENCES institucion(id_institucion) ON DELETE CASCADE,
  PRIMARY KEY (zona_id, institucion_id)
);

CREATE TABLE IF NOT EXISTS zona_supervisor (
  zona_id INT NOT NULL REFERENCES zona(id) ON DELETE CASCADE,
  supervisor_id INT NOT NULL REFERENCES usuario(id_usuario) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  PRIMARY KEY (zona_id, supervisor_id)
);

CREATE TABLE IF NOT EXISTS planilla_pedido_anual (
  id SERIAL PRIMARY KEY,
  director_area_id INT NOT NULL REFERENCES usuario(id_usuario),
  anio INT NOT NULL,
  estado VARCHAR(20) NOT NULL DEFAULT 'borrador',
  observaciones TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  enviada_at TIMESTAMP
);

ALTER TABLE IF EXISTS planilla_pedido_anual ADD COLUMN IF NOT EXISTS aceptada_at TIMESTAMP;
ALTER TABLE IF EXISTS planilla_pedido_anual ADD COLUMN IF NOT EXISTS aceptada_por INT REFERENCES usuario(id_usuario);
ALTER TABLE IF EXISTS planilla_pedido_anual ADD COLUMN IF NOT EXISTS direccion_area VARCHAR(100);
ALTER TABLE IF EXISTS planilla_pedido_anual ADD COLUMN IF NOT EXISTS motivo_devolucion TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS uq_planilla_anio_direccion
ON planilla_pedido_anual (anio, direccion_area)
WHERE estado IN ('enviada', 'aceptada', 'adjudicada', 'cerrada')
  AND direccion_area IS NOT NULL;

CREATE TABLE IF NOT EXISTS planilla_pedido_anual_detalle (
  id SERIAL PRIMARY KEY,
  planilla_id INT NOT NULL REFERENCES planilla_pedido_anual(id) ON DELETE CASCADE,
  id_pedido INT NOT NULL REFERENCES pedido(id_pedido),
  id_institucion INT NOT NULL REFERENCES institucion(id_institucion),
  id_producto INT NOT NULL REFERENCES producto(id_producto),
  cantidad INT NOT NULL,
  notas TEXT
);

UPDATE planilla_pedido_anual
SET estado = 'aceptada'
WHERE estado = 'procesada';
