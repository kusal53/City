CREATE DATABASE IF NOT EXISTS complainkendra CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE complainkendra;

DROP TABLE IF EXISTS email_verifications;
DROP TABLE IF EXISTS comment_upvotes;
DROP TABLE IF EXISTS comments;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS report_upvotes;
DROP TABLE IF EXISTS report_photos;
DROP TABLE IF EXISTS report_status_history;
DROP TABLE IF EXISTS reports;
DROP TABLE IF EXISTS user_settings;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS wards;

CREATE TABLE wards (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(40) NOT NULL,
  city VARCHAR(80) NOT NULL DEFAULT 'Kathmandu',
  center_lat DECIMAL(10, 7) NOT NULL,
  center_lng DECIMAL(10, 7) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_wards_name (name)
) ENGINE = InnoDB;

CREATE TABLE users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  first_name VARCHAR(60) NOT NULL,
  last_name VARCHAR(60) NOT NULL,
  email VARCHAR(160) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  mobile VARCHAR(30) NOT NULL,
  role ENUM('resident', 'authority') NOT NULL DEFAULT 'resident',
  organisation VARCHAR(120) NULL,
  bio VARCHAR(200) NOT NULL DEFAULT '',
  area VARCHAR(100) NOT NULL DEFAULT '',
  city VARCHAR(80) NOT NULL DEFAULT 'Kathmandu',
  ward_id INT UNSIGNED NOT NULL,
  avatar_url VARCHAR(255) NULL,
  two_factor_pin_hash VARCHAR(255) NULL,
  email_verified_at DATETIME NULL,
  password_changed_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_ward (ward_id),
  CONSTRAINT fk_users_ward FOREIGN KEY (ward_id) REFERENCES wards (id) ON DELETE RESTRICT
) ENGINE = InnoDB;

CREATE TABLE user_settings (
  user_id INT UNSIGNED NOT NULL,
  push_notifications TINYINT(1) NOT NULL DEFAULT 1,
  email_updates TINYINT(1) NOT NULL DEFAULT 1,
  sms_alerts TINYINT(1) NOT NULL DEFAULT 0,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_settings_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB;

-- One pending code per account. The row is replaced whenever a new code is sent and
-- deleted once the address is confirmed, so an unverified account has at most one
-- live code at a time. Only the hash of the code is kept, never the digits.
CREATE TABLE email_verifications (
  user_id INT UNSIGNED NOT NULL,
  code_hash VARCHAR(255) NOT NULL,
  expires_at DATETIME NOT NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  sends TINYINT UNSIGNED NOT NULL DEFAULT 1,
  sent_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id),
  CONSTRAINT fk_email_verifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB;

CREATE TABLE reports (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  ticket_id VARCHAR(12) NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  ward_id INT UNSIGNED NOT NULL,
  category ENUM('road', 'water', 'power', 'waste', 'lighting', 'others') NOT NULL,
  title VARCHAR(80) NOT NULL,
  description VARCHAR(500) NOT NULL DEFAULT '',
  location VARCHAR(200) NOT NULL,
  latitude DECIMAL(10, 7) NOT NULL,
  longitude DECIMAL(10, 7) NOT NULL,
  status ENUM('pending', 'in_progress', 'resolved') NOT NULL DEFAULT 'pending',
  resolution_summary VARCHAR(200) NULL,
  resolved_by VARCHAR(120) NULL,
  resolved_at DATETIME NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reports_ticket (ticket_id),
  KEY idx_reports_user (user_id),
  KEY idx_reports_ward_created (ward_id, created_at),
  KEY idx_reports_status (status),
  KEY idx_reports_category (category),
  CONSTRAINT chk_reports_latitude CHECK (latitude BETWEEN -90 AND 90),
  CONSTRAINT chk_reports_longitude CHECK (longitude BETWEEN -180 AND 180),
  CONSTRAINT fk_reports_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_reports_ward FOREIGN KEY (ward_id) REFERENCES wards (id) ON DELETE RESTRICT
) ENGINE = InnoDB;

CREATE TABLE report_status_history (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  report_id INT UNSIGNED NOT NULL,
  from_status ENUM('pending', 'in_progress', 'resolved') NULL,
  to_status ENUM('pending', 'in_progress', 'resolved') NOT NULL,
  resolution_summary VARCHAR(200) NULL,
  actor_user_id INT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_report_history_report (report_id, created_at),
  CONSTRAINT fk_report_history_report FOREIGN KEY (report_id) REFERENCES reports (id) ON DELETE CASCADE,
  CONSTRAINT fk_report_history_actor FOREIGN KEY (actor_user_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE = InnoDB;

CREATE TABLE report_photos (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  report_id INT UNSIGNED NOT NULL,
  url VARCHAR(255) NOT NULL,
  position TINYINT UNSIGNED NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_photos_report (report_id, position),
  CONSTRAINT fk_photos_report FOREIGN KEY (report_id) REFERENCES reports (id) ON DELETE CASCADE
) ENGINE = InnoDB;

CREATE TABLE report_upvotes (
  report_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (report_id, user_id),
  KEY idx_report_upvotes_user (user_id),
  CONSTRAINT fk_report_upvotes_report FOREIGN KEY (report_id) REFERENCES reports (id) ON DELETE CASCADE,
  CONSTRAINT fk_report_upvotes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB;

CREATE TABLE comments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  report_id INT UNSIGNED NOT NULL,
  parent_comment_id INT UNSIGNED NULL,
  user_id INT UNSIGNED NOT NULL,
  body VARCHAR(1000) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_comments_report (report_id, created_at),
  KEY idx_comments_parent (parent_comment_id),
  KEY idx_comments_user (user_id),
  CONSTRAINT fk_comments_report FOREIGN KEY (report_id) REFERENCES reports (id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_parent FOREIGN KEY (parent_comment_id) REFERENCES comments (id) ON DELETE CASCADE,
  CONSTRAINT fk_comments_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB;

CREATE TABLE comment_upvotes (
  comment_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (comment_id, user_id),
  KEY idx_comment_upvotes_user (user_id),
  CONSTRAINT fk_comment_upvotes_comment FOREIGN KEY (comment_id) REFERENCES comments (id) ON DELETE CASCADE,
  CONSTRAINT fk_comment_upvotes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE = InnoDB;

CREATE TABLE notifications (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  type ENUM('status', 'comment', 'report') NOT NULL,
  actor_id INT UNSIGNED NULL,
  report_id INT UNSIGNED NULL,
  title VARCHAR(160) NOT NULL,
  body VARCHAR(400) NOT NULL,
  is_read TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_notifications_user (user_id, created_at),
  KEY idx_notifications_report (report_id),
  CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_report FOREIGN KEY (report_id) REFERENCES reports (id) ON DELETE CASCADE,
  CONSTRAINT fk_notifications_actor FOREIGN KEY (actor_id) REFERENCES users (id) ON DELETE SET NULL
) ENGINE = InnoDB;
