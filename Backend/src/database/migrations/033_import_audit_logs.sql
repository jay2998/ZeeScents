-- Import audit log: who imported what, when, and with what outcome.
-- One row per import run; per-row outcomes are returned in the API response
-- and can be downloaded as an error report from the admin panel.
CREATE TABLE IF NOT EXISTS import_audit_logs (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  admin_id BIGINT UNSIGNED NOT NULL,
  admin_email VARCHAR(255) NULL,
  filename VARCHAR(500) NOT NULL,
  rows_total INT NOT NULL DEFAULT 0,
  rows_created INT NOT NULL DEFAULT 0,
  rows_updated INT NOT NULL DEFAULT 0,
  rows_skipped INT NOT NULL DEFAULT 0,
  rows_failed INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_import_audit_admin (admin_id, created_at),
  FOREIGN KEY (admin_id) REFERENCES users(id) ON DELETE CASCADE
);
