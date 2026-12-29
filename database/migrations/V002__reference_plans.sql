-- V002: datos de referencia necesarios en produccion (planes comerciales).
-- 1 GB = 1024^3 bytes. NULL = ilimitado.
INSERT INTO plans (code, name, monthly_document_limit, storage_limit_bytes, user_limit) VALUES
  ('basic',      'Básico',      20,   1073741824,   3),
  ('pro',        'Profesional', 200,  21474836480,  15),
  ('enterprise', 'Corporativo', NULL, 214748364800, NULL);
