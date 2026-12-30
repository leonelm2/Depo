-- 008_productos_delete_operador_roles.sql
-- Habilita el permiso productos.delete para los roles operador, operador_civico y jefe_deposito

INSERT INTO permiso (codigo, descripcion)
VALUES ('productos.delete', 'productos.delete')
ON CONFLICT (codigo) DO NOTHING;

INSERT INTO rol_permiso (id_rol, id_permiso)
SELECT r.id_rol, p.id_permiso
FROM rol r
JOIN permiso p ON p.codigo = 'productos.delete'
WHERE LOWER(r.nombre) IN ('jefe_deposito', 'operador', 'operador_civico')
ON CONFLICT (id_rol, id_permiso) DO NOTHING;
