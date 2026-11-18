-- 002_kits_and_pedidos.sql
-- Migración versionada: kits de productos, instituciones y pedidos

CREATE TABLE IF NOT EXISTS producto_kit (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(180) NOT NULL,
  tipo_escuela VARCHAR(40) NOT NULL,
  descripcion TEXT,
  cantidad_alumnos INT,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_by INT REFERENCES usuario(id_usuario),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE IF EXISTS producto_kit ADD COLUMN IF NOT EXISTS cantidad_alumnos INT;

ALTER TABLE IF EXISTS institucion ADD COLUMN IF NOT EXISTS tipo_escuela VARCHAR(40);
ALTER TABLE IF EXISTS institucion ADD COLUMN IF NOT EXISTS matriculados INT DEFAULT 0;
ALTER TABLE IF EXISTS institucion ADD COLUMN IF NOT EXISTS kit_id INT REFERENCES producto_kit(id);
ALTER TABLE IF EXISTS institucion ADD COLUMN IF NOT EXISTS kit_cantidad INT;
ALTER TABLE IF EXISTS institucion ADD COLUMN IF NOT EXISTS direccion_area VARCHAR(100);

UPDATE institucion
SET tipo_escuela = CASE
  WHEN COALESCE(tipo_escuela, '') <> '' THEN tipo_escuela
  WHEN LOWER(COALESCE(categoria, '')) LIKE '%alberg%' OR LOWER(COALESCE(ambito, '')) LIKE '%alberg%' THEN 'albergue'
  WHEN LOWER(COALESCE(categoria, '')) LIKE '%jornada%' OR LOWER(COALESCE(ambito, '')) LIKE '%jornada%' THEN 'jornada_extendida'
  ELSE 'normal'
END
WHERE tipo_escuela IS NULL OR tipo_escuela = '';

UPDATE institucion
SET direccion_area = CASE
  WHEN UPPER(COALESCE(nivel_educativo, '')) IN ('CENS', 'PROPAA', 'UEPA') THEN 'Adultos'
  WHEN UPPER(COALESCE(nivel_educativo, '')) IN ('EDUCACION ESPECIAL', 'EDUCACION HOSPITALARIA') THEN 'Especial'
  WHEN UPPER(COALESCE(nivel_educativo, '')) IN ('INICIAL') THEN 'Inicial'
  WHEN UPPER(COALESCE(nivel_educativo, '')) IN ('SECUNDARIO', 'NO FORMAL', 'AGROTECNICA', 'FOR. PROF. EDUC. NO FORMAL', 'MONOTECNICA', 'TECNICA', 'TECNICO', 'TEC. CAP. LABORAL') THEN 'Secundario'
  WHEN UPPER(COALESCE(nivel_educativo, '')) IN ('SUPERIOR') THEN 'Superior'
  WHEN UPPER(COALESCE(nivel_educativo, '')) IN ('PRIMARIO', 'ALBERGUE') THEN 'Primario'
  ELSE 'Otra'
END
WHERE direccion_area IS NULL OR direccion_area = '';

ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS tipo VARCHAR(20) DEFAULT 'anual';
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS aprobado_por_supervisor_id INT REFERENCES usuario(id_usuario);
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS fecha_aprobacion_supervisor TIMESTAMP;
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS motivo_supervisor TEXT;
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS respuesta_supervisor_tipo VARCHAR(30);
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS kit_id INT;
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS kit_nombre VARCHAR(180);
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS kit_cantidad NUMERIC(12,2);
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS aprobado_por_director_id INT REFERENCES usuario(id_usuario);
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS fecha_aprobacion_director TIMESTAMP;
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS requiere_licitacion BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS estado_abastecimiento VARCHAR(40) NOT NULL DEFAULT 'stock_disponible';
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS aprobado_director_area BOOLEAN DEFAULT FALSE;
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS codigo_retiro VARCHAR(20);
ALTER TABLE IF EXISTS pedido ADD COLUMN IF NOT EXISTS habilitado_retiro BOOLEAN DEFAULT FALSE;

UPDATE pedido
SET habilitado_retiro = TRUE
WHERE aprobado_director_area = TRUE AND (habilitado_retiro IS NULL OR habilitado_retiro = FALSE);

ALTER TABLE IF EXISTS detalle_pedido ADD COLUMN IF NOT EXISTS requiere_licitacion BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE IF EXISTS detalle_pedido ADD COLUMN IF NOT EXISTS stock_disponible_relevado NUMERIC(12,2);

CREATE TABLE IF NOT EXISTS producto_kit_detalle (
  id SERIAL PRIMARY KEY,
  kit_id INT NOT NULL REFERENCES producto_kit(id) ON DELETE CASCADE,
  id_producto INT NOT NULL REFERENCES producto(id_producto) ON DELETE CASCADE,
  cantidad NUMERIC(12,2) NOT NULL,
  UNIQUE (kit_id, id_producto)
);

CREATE TABLE IF NOT EXISTS kit_producto_anual (
  id SERIAL PRIMARY KEY,
  tipo_escuela VARCHAR(40) NOT NULL,
  id_producto INT NOT NULL REFERENCES producto(id_producto) ON DELETE CASCADE,
  cantidad_base INT NOT NULL DEFAULT 0,
  alumnos_por_unidad INT NOT NULL DEFAULT 100,
  cantidad_por_unidad INT NOT NULL DEFAULT 0,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (tipo_escuela, id_producto)
);

INSERT INTO kit_producto_anual (tipo_escuela, id_producto, cantidad_base, alumnos_por_unidad, cantidad_por_unidad)
SELECT
  tipos.tipo_escuela,
  p.id_producto,
  CASE
    WHEN tipos.tipo_escuela = 'albergue' THEN 14
    WHEN tipos.tipo_escuela = 'jornada_extendida' THEN 12
    ELSE 10
  END,
  100,
  CASE
    WHEN tipos.tipo_escuela = 'albergue' THEN 3
    ELSE 2
  END
FROM producto p
CROSS JOIN (VALUES ('normal'), ('albergue'), ('jornada_extendida')) AS tipos(tipo_escuela)
ON CONFLICT (tipo_escuela, id_producto) DO NOTHING;
