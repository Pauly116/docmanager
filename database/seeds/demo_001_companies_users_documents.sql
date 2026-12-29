-- Datos de DEMOSTRACION (solo si SEED_DEMO=true). Separados de migraciones y datos de produccion.
-- Los archivos fisicos de 'demo/%' son marcadores generados por el backend al sembrar.
INSERT INTO companies (id, name, plan_id) VALUES
  (1, 'Acme (Básico)',            (SELECT id FROM plans WHERE code='basic')),
  (2, 'Globex (Profesional)',     (SELECT id FROM plans WHERE code='pro')),
  (3, 'Initech (Corporativo)',    (SELECT id FROM plans WHERE code='enterprise')),
  (4, 'Último Cupo S.A. (Básico)',(SELECT id FROM plans WHERE code='basic'));

INSERT INTO users (id, company_id, name, email, role) VALUES
  (1, 1, 'Ana Admin Acme',     'ana@acme.demo',      'admin'),
  (2, 1, 'Beto Miembro Acme',  'beto@acme.demo',     'member'),
  (3, 2, 'Carla Admin Globex', 'carla@globex.demo',  'admin'),
  (4, 2, 'Diego Miembro Globex','diego@globex.demo', 'member'),
  (5, 2, 'Elena Miembro Globex','elena@globex.demo', 'member'),
  (6, 3, 'Fabio Admin Initech','fabio@initech.demo', 'admin'),
  (7, 4, 'Gina Admin Cupo',    'gina@ultimocupo.demo','admin'),
  (8, 4, 'Hugo Miembro Cupo',  'hugo@ultimocupo.demo','member');

-- (empresa, usuario subidor base, cantidad de documentos)
INSERT INTO documents (company_id, user_id, original_name, size_bytes, mime_type, storage_key, created_at)
WITH RECURSIVE n AS (SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 5)
SELECT 1, 1 + (i % 2), CONCAT('Informe-', LPAD(i, 2, '0'), '.pdf'), 1048576 * i, 'application/pdf',
       CONCAT('demo/c1-', i), UTC_TIMESTAMP(3) - INTERVAL i MINUTE FROM n;

INSERT INTO documents (company_id, user_id, original_name, size_bytes, mime_type, storage_key, created_at)
WITH RECURSIVE n AS (SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 12)
SELECT 2, 3 + (i % 3), CONCAT('Contrato-', LPAD(i, 2, '0'), '.pdf'), 2097152 * i, 'application/pdf',
       CONCAT('demo/c2-', i), UTC_TIMESTAMP(3) - INTERVAL i MINUTE FROM n;

INSERT INTO documents (company_id, user_id, original_name, size_bytes, mime_type, storage_key, created_at)
WITH RECURSIVE n AS (SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 6)
SELECT 3, 6, CONCAT('Politica-', LPAD(i, 2, '0'), '.docx'), 524288 * i,
       'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
       CONCAT('demo/c3-', i), UTC_TIMESTAMP(3) - INTERVAL i MINUTE FROM n;

-- Empresa con UN SOLO cupo mensual libre: 19 de 20 documentos usados.
INSERT INTO documents (company_id, user_id, original_name, size_bytes, mime_type, storage_key, created_at)
WITH RECURSIVE n AS (SELECT 1 AS i UNION ALL SELECT i + 1 FROM n WHERE i < 19)
SELECT 4, 7 + (i % 2), CONCAT('Factura-', LPAD(i, 2, '0'), '.pdf'), 102400 * i, 'application/pdf',
       CONCAT('demo/c4-', i), UTC_TIMESTAMP(3) - INTERVAL i MINUTE FROM n;

UPDATE companies c SET storage_bytes_used =
  (SELECT COALESCE(SUM(d.size_bytes), 0) FROM documents d WHERE d.company_id = c.id)
WHERE c.id IN (1, 2, 3, 4);

INSERT INTO company_monthly_usage (company_id, period_start, documents_uploaded)
SELECT company_id, DATE_FORMAT(UTC_TIMESTAMP(), '%Y-%m-01'), COUNT(*)
FROM documents WHERE company_id IN (1, 2, 3, 4) GROUP BY company_id;
