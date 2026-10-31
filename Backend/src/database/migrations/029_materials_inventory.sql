-- Raw materials and ingredients are tracked separately from sellable products.
-- These tables are only exposed through admin-authenticated inventory routes.
CREATE TABLE IF NOT EXISTS materials (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(180) NOT NULL,
  description VARCHAR(500) NULL,
  unit VARCHAR(24) NOT NULL DEFAULT 'pcs',
  quantity DECIMAL(12, 3) NOT NULL DEFAULT 0,
  low_stock_threshold DECIMAL(12, 3) NOT NULL DEFAULT 0,
  unit_cost DECIMAL(12, 2) NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_materials_name (name),
  CONSTRAINT chk_materials_quantity CHECK (quantity >= 0),
  CONSTRAINT chk_materials_threshold CHECK (low_stock_threshold >= 0),
  CONSTRAINT chk_materials_cost CHECK (unit_cost >= 0)
);

CREATE TABLE IF NOT EXISTS material_movements (
  id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
  material_id BIGINT UNSIGNED NOT NULL,
  type ENUM('opening', 'adjustment') NOT NULL,
  quantity_change DECIMAL(12, 3) NOT NULL,
  quantity_after DECIMAL(12, 3) NOT NULL,
  unit_cost DECIMAL(12, 2) NOT NULL DEFAULT 0,
  reason VARCHAR(80) NULL,
  note VARCHAR(255) NULL,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_material_movements (material_id, id),
  CONSTRAINT fk_material_movements_material FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE
);
