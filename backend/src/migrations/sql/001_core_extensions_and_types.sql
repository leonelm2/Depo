-- 001_core_extensions_and_types.sql
-- Migración versionada: tipos ENUM base, alteraciones de usuario, proveedor, depósito y movimiento_stock

ALTER TABLE IF EXISTS producto ADD COLUMN IF NOT EXISTS marca VARCHAR(120);
ALTER TABLE IF EXISTS zona ADD COLUMN IF NOT EXISTS nombre VARCHAR(120);
UPDATE zona SET nombre = name WHERE nombre IS NULL AND name IS NOT NULL;
ALTER TABLE IF EXISTS usuario DROP CONSTRAINT IF EXISTS usuario_dni_key;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'estado_tramite') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_type t
      JOIN pg_enum e ON e.enumtypid = t.oid
      WHERE t.typname = 'estado_tramite' AND e.enumlabel = 'cancelado'
    ) THEN
      ALTER TYPE estado_tramite ADD VALUE 'cancelado';
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_type t
      JOIN pg_enum e ON e.enumtypid = t.oid
      WHERE t.typname = 'estado_tramite' AND e.enumlabel = 'pendiente_director'
    ) THEN
      ALTER TYPE estado_tramite ADD VALUE 'pendiente_director';
    END IF;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_movimiento') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_type t
      JOIN pg_enum e ON e.enumtypid = t.oid
      WHERE t.typname = 'tipo_movimiento' AND e.enumlabel = 'traslado'
    ) THEN
      ALTER TYPE tipo_movimiento ADD VALUE 'traslado';
    END IF;
  END IF;
END
$$;

ALTER TABLE IF EXISTS usuario ADD COLUMN IF NOT EXISTS nivel_educativo VARCHAR(120);
ALTER TABLE IF EXISTS usuario ADD COLUMN IF NOT EXISTS director_area_id INT REFERENCES usuario(id_usuario);

ALTER TABLE IF EXISTS proveedor ADD COLUMN IF NOT EXISTS razon_social VARCHAR(255);
ALTER TABLE IF EXISTS proveedor ADD COLUMN IF NOT EXISTS direccion VARCHAR(255);
ALTER TABLE IF EXISTS proveedor ADD COLUMN IF NOT EXISTS rubro VARCHAR(100);
ALTER TABLE IF EXISTS proveedor ADD COLUMN IF NOT EXISTS email_secundario VARCHAR(100);
ALTER TABLE IF EXISTS proveedor ADD COLUMN IF NOT EXISTS sitio_web VARCHAR(255);
ALTER TABLE IF EXISTS proveedor ADD COLUMN IF NOT EXISTS observaciones TEXT;

ALTER TABLE IF EXISTS movimiento_stock ADD COLUMN IF NOT EXISTS fecha_vencimiento DATE;
ALTER TABLE IF EXISTS movimiento_stock ADD COLUMN IF NOT EXISTS id_deposito INT;
ALTER TABLE IF EXISTS movimiento_stock ADD COLUMN IF NOT EXISTS id_deposito_destino INT;
ALTER TABLE IF EXISTS movimiento_stock ADD COLUMN IF NOT EXISTS estado_egreso VARCHAR(30);
ALTER TABLE IF EXISTS movimiento_stock ADD COLUMN IF NOT EXISTS fecha_pedido DATE;
ALTER TABLE IF EXISTS movimiento_stock ADD COLUMN IF NOT EXISTS fecha_salida_camion DATE;

UPDATE movimiento_stock SET estado_egreso = 'despachado' WHERE tipo = 'egreso' AND estado_egreso IS NULL;

ALTER TABLE IF EXISTS producto ADD COLUMN IF NOT EXISTS stock_reservado INT DEFAULT 0;
ALTER TABLE IF EXISTS stock_deposito ADD COLUMN IF NOT EXISTS reservado INT DEFAULT 0;
ALTER TABLE IF EXISTS deposito ADD COLUMN IF NOT EXISTS tipo_deposito VARCHAR(40) DEFAULT 'central';

INSERT INTO deposito (nombre, tipo)
SELECT 'Depósito de Desguace (Scrap)', 'desguace'
WHERE NOT EXISTS (
  SELECT 1 FROM deposito WHERE COALESCE(tipo, tipo_deposito) = 'desguace'
);
