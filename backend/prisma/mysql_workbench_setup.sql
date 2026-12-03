-- Run this once in MySQL Workbench to create the CampusSlot Pro database & app user
CREATE DATABASE IF NOT EXISTS `campusslot_pro`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'campusslot'@'localhost' IDENTIFIED BY 'campusslot_dev_password';
CREATE USER IF NOT EXISTS 'campusslot'@'127.0.0.1' IDENTIFIED BY 'campusslot_dev_password';
GRANT ALL PRIVILEGES ON `campusslot_pro`.* TO 'campusslot'@'localhost';
GRANT ALL PRIVILEGES ON `campusslot_pro`.* TO 'campusslot'@'127.0.0.1';
FLUSH PRIVILEGES;
