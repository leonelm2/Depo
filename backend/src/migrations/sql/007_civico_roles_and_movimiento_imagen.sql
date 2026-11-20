-- 007_civico_roles_and_movimiento_imagen.sql
-- Migración versionada: roles operador_civico / jefe_deposito, movimiento_imagen y compatibilidad edificio/producto

ALTER TABLE IF EXISTS producto ADD COLUMN IF NOT EXISTS codigo_sku VARCHAR(120);
ALTER TABLE IF EXISTS producto ADD COLUMN IF NOT EXISTS precio_unitario NUMERIC(12,2) DEFAULT 0;
ALTER TABLE IF EXISTS producto ADD COLUMN IF NOT EXISTS ubicacion_estante VARCHAR(120);
ALTER TABLE IF EXISTS producto ADD COLUMN IF NOT EXISTS descripcion TEXT;
ALTER TABLE IF EXISTS producto ADD COLUMN IF NOT EXISTS es_perecedero BOOLEAN DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS movimiento_imagen (
  id SERIAL PRIMARY KEY,
  id_movimiento INT NOT NULL REFERENCES movimiento_stock(id_movimiento) ON DELETE CASCADE,
  nombre VARCHAR(255),
  mime_type VARCHAR(80),
  datos TEXT NOT NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE IF EXISTS edificio ADD COLUMN IF NOT EXISTS direccion VARCHAR(200);
ALTER TABLE IF EXISTS edificio ADD COLUMN IF NOT EXISTS calle VARCHAR(150);
ALTER TABLE IF EXISTS edificio ADD COLUMN IF NOT EXISTS numero_puerta VARCHAR(20);
ALTER TABLE IF EXISTS edificio ADD COLUMN IF NOT EXISTS departamento VARCHAR(100);

ALTER TABLE IF EXISTS usuario DROP CONSTRAINT IF EXISTS usuario_role_check;
ALTER TABLE IF EXISTS usuario ADD CONSTRAINT usuario_role_check CHECK (
  role IN (
    'admin',
    'master',
    'directivo',
    'director_area',
    'supervisor',
    'operador',
    'operador_civico',
    'jefe_deposito',
    'operador_escolar',
    'control_ministerio',
    'area_compras',
    'secretario_administrativo',
    'ministro_financiero',
    'consulta'
  )
);

INSERT INTO rol (nombre) VALUES ('operador_civico') ON CONFLICT (nombre) DO NOTHING;
INSERT INTO rol (nombre) VALUES ('jefe_deposito') ON CONFLICT (nombre) DO NOTHING;

ALTER TABLE IF EXISTS movimiento_stock ADD COLUMN IF NOT EXISTS dependencia_destino VARCHAR(255);
ALTER TABLE IF EXISTS movimiento_stock ADD COLUMN IF NOT EXISTS area_destino VARCHAR(255);
