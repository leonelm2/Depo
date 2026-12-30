-- 009_producto_timestamps.sql
-- Asegura las columnas created_at y updated_at en la tabla producto para filtrado y ordenamiento por fecha

ALTER TABLE IF EXISTS producto ADD COLUMN IF NOT EXISTS created_at TIMESTAMP DEFAULT NOW();
ALTER TABLE IF EXISTS producto ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP DEFAULT NOW();
