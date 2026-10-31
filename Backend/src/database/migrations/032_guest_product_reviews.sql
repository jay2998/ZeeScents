ALTER TABLE reviews
  ADD COLUMN IF NOT EXISTS reviewer_email VARCHAR(255) NULL AFTER reviewer_name,
  ADD UNIQUE KEY uq_reviews_guest_email_product (reviewer_email, product_id);
