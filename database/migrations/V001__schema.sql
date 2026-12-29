-- V001: esquema base. Fechas en UTC (el servidor MySQL corre con --default-time-zone=+00:00).
-- Almacenamiento SIEMPRE en bytes. Limites NULL = ilimitado.

CREATE TABLE plans (
  id                     TINYINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code                   VARCHAR(30)      NOT NULL,
  name                   VARCHAR(60)      NOT NULL,
  monthly_document_limit INT UNSIGNED     NULL COMMENT 'NULL = ilimitado',
  storage_limit_bytes    BIGINT UNSIGNED  NULL COMMENT 'bytes (1 GB = 1024^3); NULL = ilimitado',
  user_limit             INT UNSIGNED     NULL COMMENT 'NULL = ilimitado',
  created_at             DATETIME(3)      NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  updated_at             DATETIME(3)      NOT NULL DEFAULT (UTC_TIMESTAMP(3)) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_plans_code (code),
  CONSTRAINT chk_plans_docs    CHECK (monthly_document_limit IS NULL OR monthly_document_limit > 0),
  CONSTRAINT chk_plans_storage CHECK (storage_limit_bytes IS NULL OR storage_limit_bytes > 0),
  CONSTRAINT chk_plans_users   CHECK (user_limit IS NULL OR user_limit > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- La fila de companies es el "mutex" transaccional de todas las operaciones de la empresa
-- (subida, borrado, alta de usuarios, cambio de plan). storage_bytes_used es un contador
-- que solo se modifica con esa fila bloqueada.
CREATE TABLE companies (
  id                 BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT,
  name               VARCHAR(150)     NOT NULL,
  plan_id            TINYINT UNSIGNED NOT NULL,
  storage_bytes_used BIGINT UNSIGNED  NOT NULL DEFAULT 0,
  created_at         DATETIME(3)      NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  updated_at         DATETIME(3)      NOT NULL DEFAULT (UTC_TIMESTAMP(3)) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  KEY idx_companies_plan (plan_id),
  CONSTRAINT fk_companies_plan FOREIGN KEY (plan_id) REFERENCES plans (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE users (
  id         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  company_id BIGINT UNSIGNED NOT NULL,
  name       VARCHAR(120)    NOT NULL,
  email      VARCHAR(190)    NOT NULL,
  role       ENUM('admin','member') NOT NULL DEFAULT 'member',
  created_at DATETIME(3)     NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  updated_at DATETIME(3)     NOT NULL DEFAULT (UTC_TIMESTAMP(3)) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_company_created (company_id, created_at),
  CONSTRAINT fk_users_company FOREIGN KEY (company_id) REFERENCES companies (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE documents (
  id            BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  company_id    BIGINT UNSIGNED NOT NULL,
  user_id       BIGINT UNSIGNED NOT NULL,
  original_name VARCHAR(255)    NOT NULL,
  size_bytes    BIGINT UNSIGNED NOT NULL,
  mime_type     VARCHAR(127)    NOT NULL,
  storage_key   VARCHAR(255)    NOT NULL COMMENT 'ruta relativa dentro de STORAGE_DIR',
  created_at    DATETIME(3)     NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  PRIMARY KEY (id),
  UNIQUE KEY uq_documents_storage_key (storage_key),
  KEY idx_documents_company_created (company_id, created_at, id),
  KEY idx_documents_user (user_id),
  CONSTRAINT chk_documents_size CHECK (size_bytes > 0),
  CONSTRAINT fk_documents_company FOREIGN KEY (company_id) REFERENCES companies (id),
  CONSTRAINT fk_documents_user    FOREIGN KEY (user_id)    REFERENCES users (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Contador de SUBIDAS por mes calendario UTC. No se decrementa al borrar documentos
-- (la cuota mensual cuenta subidas, no documentos existentes).
CREATE TABLE company_monthly_usage (
  company_id        BIGINT UNSIGNED NOT NULL,
  period_start      DATE            NOT NULL COMMENT 'primer dia del mes UTC',
  documents_uploaded INT UNSIGNED   NOT NULL DEFAULT 0,
  updated_at        DATETIME(3)     NOT NULL DEFAULT (UTC_TIMESTAMP(3)) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (company_id, period_start),
  CONSTRAINT fk_monthly_company FOREIGN KEY (company_id) REFERENCES companies (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
