# Base de datos

Migraciones versionadas en `database/migrations` (`V001__schema.sql`, `V002__reference_plans.sql`), aplicadas por el backend al arrancar bajo `GET_LOCK` (seguro con varias instancias) y registradas en `schema_migrations`. Datos de demo en `database/seeds` (solo con `SEED_DEMO=true`, registrados en `schema_seeds`). Fechas en UTC (`--default-time-zone=+00:00`).

## Tablas
| Tabla | Rol |
|---|---|
| `plans` | Límites por plan. `NULL` = ilimitado. Almacenamiento en bytes (1 GB = 1024³). |
| `companies` | Empresa, `plan_id`, `storage_bytes_used` (contador) y **fila-mutex** de la empresa. |
| `users` | Usuarios, `role` enum (`admin`,`member`), email único global. |
| `documents` | Metadatos del archivo; `storage_key` único. |
| `company_monthly_usage` | Subidas por empresa y mes UTC (`period_start`). No se decrementa al borrar. |

Restricciones: PK en todas, FK (`companies.plan_id`, `users.company_id`, `documents.company_id/user_id`, `company_monthly_usage.company_id`), `CHECK` de límites positivos y `size_bytes > 0`, unicidad de `plans.code`, `users.email`, `documents.storage_key`.

## Índices
| Índice | Consulta que optimiza |
|---|---|
| `uq_plans_code` | Buscar plan por código (`PATCH plan`, `POST companies`). |
| `idx_companies_plan` | Requerido por la FK a `plans`; permite contar/consultar empresas por plan. |
| `uq_users_email` | Garantiza email único. |
| `idx_users_company_created` | `GET /users` (empresa ordenada por alta) y `COUNT(*)` de usuarios por empresa (prefijo `company_id`); sirve a la FK. |
| `idx_documents_company_created (company_id, created_at, id)` | Listado paginado por empresa, rango de fechas y orden por fecha (asc/desc, desempate por `id`); sirve a la FK `company_id`. |
| `idx_documents_user` | Requerido por la FK a `users`. |
| `uq_documents_storage_key` | Unicidad de la referencia al archivo. |
| PK `(company_id, period_start)` | Lectura/actualización del contador mensual. |

El filtro por nombre usa `LIKE '%x%'` (no indexable); queda acotado por el prefijo `company_id`. Para volúmenes grandes: índice `FULLTEXT` o búsqueda externa.
