-- Social and staff-entered reviews need attribution without a customer login.
ALTER TABLE reviews
  MODIFY user_id BIGINT UNSIGNED NULL,
  ADD COLUMN reviewer_name VARCHAR(160) NULL AFTER user_id,
  ADD COLUMN source ENUM('website', 'instagram', 'facebook', 'whatsapp', 'other') NOT NULL DEFAULT 'website' AFTER reviewer_name,
  ADD COLUMN screenshot_path VARCHAR(255) NULL AFTER source;
