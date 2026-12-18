USE complainkendra;

ALTER TABLE user_settings
  ALTER COLUMN email_updates SET DEFAULT 1;

UPDATE user_settings
SET email_updates = 1
WHERE email_updates = 0;
