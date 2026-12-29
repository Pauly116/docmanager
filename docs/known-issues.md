# Correcciones pendientes

Detectadas al probar la interfaz tras la entrega. Ninguna está corregida todavía.

## 1. Eliminar documentos no libera el cupo mensual

**Síntoma.** En la empresa Acme (plan Básico, 20 documentos al mes) se eliminan documentos, pero al subir uno nuevo el backend responde `409 MONTHLY_DOCUMENT_LIMIT_EXCEEDED` («Límite mensual alcanzado: … permite 20 documentos por mes y ya se subieron 20»).

**Causa.** Es la decisión de diseño actual, no un fallo de ejecución. El cupo mensual se calcula con `company_monthly_usage.documents_uploaded`, que cuenta *subidas* del mes UTC y nunca se decrementa (`services/documents.ts` → `deleteDocument` solo ajusta `companies.storage_bytes_used`). Se eligió así para que subir y borrar no permita eludir la cuota. En la práctica contradice lo que espera el usuario («limpiar la cuenta») y el enunciado de RF05.

**Corrección propuesta (recomendada).** Al eliminar un documento, decrementar `documents_uploaded` del periodo actual **solo si el documento se creó en el mes UTC en curso** (`doc.created_at >= periodStart`). Se hace dentro de la misma transacción, con la fila de `companies` ya bloqueada.
- `repositories/documents.ts`: añadir `decrementMonthly(conn, companyId, period)` con `documents_uploaded = GREATEST(documents_uploaded - 1, 0)`.
- `services/documents.ts` (`deleteDocument`): llamarla si el documento pertenece al periodo actual.
- Alternativa más simple: calcular el uso mensual con `COUNT(*)` sobre `documents` del mes y eliminar la tabla de contadores. El índice `idx_documents_company_created` lo cubre. Es equivalente en efecto, pero pierde la distinción entre subidas y documentos existentes.
- Riesgo asumido: un usuario puede subir y borrar de forma repetida. Si se quiere evitar, añadir un límite de subidas por día.

**Pruebas a actualizar/añadir.**
- `tests/limits.test.ts` (downgrade) afirma hoy que `documents.exceeded` sigue en `true` tras borrar. Debe pasar a `false` cuando se borra lo suficiente.
- Nueva prueba: con plan de 2 documentos, subir 2, borrar 1 y subir otro debe dar 201.
- Mantener la prueba de concurrencia sin cambios.

**Documentación a corregir.** `README.md` (decisión «Cuota mensual» y «Downgrade»), `docs/architecture.md` (política de downgrade) y `docs/database.md` (descripción de `company_monthly_usage`).

## 2. No se pueden modificar ni eliminar usuarios

**Síntoma.** En la pantalla Usuarios solo se puede listar y agregar. La captura muestra «4 de 3 usuarios · cupos disponibles: 0» (el uso supera el límite del plan), y no hay forma de reducirlo ni de cambiar el rol de un usuario existente.

**Causa.** La API solo expone `GET /api/users` y `POST /api/users`. Se dejó fuera la gestión porque `documents.user_id` tiene FK sin borrado en cascada (se conserva quién subió cada documento), y quedó anotado como pendiente en el README.

**Corrección propuesta.**
- **Migración `V003__users_deactivation.sql`:** columna `users.deactivated_at DATETIME(3) NULL`. En lugar de borrar la fila (la FK de `documents` lo impide y se perdería la autoría), se *desactiva* al usuario.
- **Endpoints (rol admin):**
  - `PATCH /api/users/:id` con `{ name?, role? }`.
  - `DELETE /api/users/:id` (desactivación; 204).
  - Opcional: `POST /api/users/:id/reactivate`, que debe validar el límite del plan.
- **Reglas (en transacción, tomando primero `lockCompany`, igual que el resto):**
  - Filtrar siempre por `company_id` del solicitante; un id de otra empresa responde 404.
  - No permitir quitar el rol o desactivar al **último administrador activo** (409).
  - No permitir que un administrador se desactive a sí mismo.
  - Un usuario desactivado no autentica (`authenticate` responde 401) y deja de contar en `countUsers`.
  - Su email sigue ocupado (único global) salvo que se defina liberar o reutilizar.
- **Efecto sobre límites:** `countUsers` y `listUsers` consideran solo usuarios activos (`deactivated_at IS NULL`). Así un downgrade que deja 4 de 3 usuarios se puede corregir desactivando uno, sin eliminar datos.
- **Frontend (`pages/Users.tsx`):** por fila, selector de rol y botón «Desactivar» (con confirmación en línea, sin diálogos del navegador), visibles solo para administradores. Mostrar los desactivados en una sección aparte o con una etiqueta.
- **Índices:** `idx_users_company_created` sigue sirviendo; no hace falta uno nuevo.

**Pruebas a añadir.** Rol de miembro rechazado (403); aislamiento entre empresas (404); no se puede desactivar al último administrador ni a uno mismo; desactivar libera un cupo de usuario y permite agregar otro; el usuario desactivado recibe 401; el cambio de rol se refleja en los permisos.

**Documentación a corregir.** `docs/api.md` (nuevos endpoints), `docs/database.md` (columna `deactivated_at`), `README.md` (quitar «Desactivar/eliminar usuarios» de pendientes).

## Orden sugerido
1. Corrección 1 (cambio pequeño, un archivo de servicio y su prueba).
2. Corrección 2 (migración, API, UI y pruebas).
3. Volver a ejecutar la suite: `docker compose --profile test run --rm --build backend-test` (con `--build`, para no usar una imagen cacheada).
