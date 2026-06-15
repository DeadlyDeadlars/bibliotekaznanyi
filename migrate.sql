-- Run this once to add session columns to users table
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS session_token VARCHAR(255) NULL,
  ADD COLUMN IF NOT EXISTS session_expires DATETIME NULL,
  ADD INDEX IF NOT EXISTS idx_session_token (session_token);
