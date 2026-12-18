USE complainkendra;

CREATE TABLE IF NOT EXISTS report_status_history (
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
