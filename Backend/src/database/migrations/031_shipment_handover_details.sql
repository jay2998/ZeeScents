ALTER TABLE shipments
  ADD COLUMN IF NOT EXISTS courier_branch VARCHAR(120) NULL AFTER note,
  ADD COLUMN IF NOT EXISTS handover_at DATETIME NULL AFTER courier_branch,
  ADD COLUMN IF NOT EXISTS courier_receipt_path VARCHAR(255) NULL AFTER handover_at;
