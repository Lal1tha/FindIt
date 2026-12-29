CREATE DATABASE IF NOT EXISTS findit_db CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE findit_db;
SET time_zone='+00:00';
CREATE TABLE IF NOT EXISTS users (
 user_id INT AUTO_INCREMENT PRIMARY KEY,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 name VARCHAR(100) NOT NULL,
 email VARCHAR(254) NOT NULL UNIQUE,
 password_hash CHAR(60) NOT NULL,
 phone VARCHAR(16) NOT NULL,
 avatar VARCHAR(150),
 role ENUM('student','staff','admin') NOT NULL,
 account_status ENUM('active','inactive') NOT NULL DEFAULT 'active',
 session_version INT NOT NULL DEFAULT 0,
 INDEX(role,account_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS categories (
 category_id INT AUTO_INCREMENT PRIMARY KEY,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 category_name VARCHAR(80) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS items (
 item_id INT AUTO_INCREMENT PRIMARY KEY,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 user_id INT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(user_id),
 category_id INT NOT NULL,
 FOREIGN KEY(category_id) REFERENCES categories(category_id),
 item_name VARCHAR(120) NOT NULL,
 description TEXT NOT NULL,
 location VARCHAR(150) NOT NULL,
 item_date DATE NOT NULL,
 image VARCHAR(150),
 item_type ENUM('lost','found') NOT NULL,
 status ENUM('active','matched','claimed','closed') NOT NULL DEFAULT 'active',
 returned_at DATETIME,
 closed_at DATETIME,
 deleted_at DATETIME,
 demo_key VARCHAR(60) UNIQUE,
 INDEX(item_type,status,item_date),
 INDEX(item_name),
 INDEX(location),
 INDEX(created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS claims (
 claim_id INT AUTO_INCREMENT PRIMARY KEY,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 item_id INT NOT NULL,
 FOREIGN KEY(item_id) REFERENCES items(item_id),
 user_id INT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(user_id),
 lost_item_id INT,
 FOREIGN KEY(lost_item_id) REFERENCES items(item_id),
 proof_description TEXT NOT NULL,
 proof_image VARCHAR(150),
 claim_status ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending',
 admin_remarks TEXT,
 reviewed_by INT,
 FOREIGN KEY(reviewed_by) REFERENCES users(user_id),
 reviewed_at DATETIME,
 UNIQUE(item_id,user_id),
 approved_item INT GENERATED ALWAYS AS (IF(claim_status='approved',item_id,NULL)) STORED UNIQUE,
 INDEX(claim_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS matches (
 match_id INT AUTO_INCREMENT PRIMARY KEY,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 lost_item_id INT NOT NULL,
 found_item_id INT NOT NULL,
 FOREIGN KEY(lost_item_id) REFERENCES items(item_id),
 FOREIGN KEY(found_item_id) REFERENCES items(item_id),
 match_score TINYINT UNSIGNED NOT NULL CHECK(match_score<=100),
 match_details VARCHAR(250) NOT NULL,
 UNIQUE(lost_item_id,found_item_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS notifications (
 notification_id INT AUTO_INCREMENT PRIMARY KEY,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 user_id INT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(user_id),
 title VARCHAR(150) NOT NULL,
 message TEXT NOT NULL,
 notification_type VARCHAR(50),
 reference_type VARCHAR(30),
 reference_id INT,
 is_read BOOLEAN NOT NULL DEFAULT FALSE,
 INDEX(user_id,is_read,created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS favourites (
 favourite_id INT AUTO_INCREMENT PRIMARY KEY,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 user_id INT NOT NULL,
 FOREIGN KEY(user_id) REFERENCES users(user_id),
 item_id INT NOT NULL,
 FOREIGN KEY(item_id) REFERENCES items(item_id),
 UNIQUE(user_id,item_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS activity_logs (
 activity_id INT AUTO_INCREMENT PRIMARY KEY,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 user_id INT,
 FOREIGN KEY(user_id) REFERENCES users(user_id),
 action VARCHAR(100) NOT NULL,
 entity_type VARCHAR(30),
 entity_id INT,
 description TEXT,
 INDEX(created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS sessions (
 session_id varchar(128) COLLATE utf8mb4_bin NOT NULL,
 expires int(11) unsigned NOT NULL,
 data mediumtext COLLATE utf8mb4_bin,
 PRIMARY KEY (session_id)
) ENGINE=InnoDB;

-- Phase 2
-- FindIt 002. Run with a DBA in a maintenance window after a verified backup.
-- Each DDL statement may commit independently. Rerun after correcting a failure.
USE findit_db;
SET time_zone = '+00:00';
SET @ddl = IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
 AND table_name='users' AND column_name='role' AND column_type LIKE '%coordinator%'),
 'SELECT 1', 'ALTER TABLE users MODIFY role ENUM(''student'',''staff'',''admin'',''coordinator'') NOT NULL');
PREPARE upgrade_stmt FROM @ddl;
EXECUTE upgrade_stmt;
DEALLOCATE PREPARE upgrade_stmt;

SET @ddl = IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
 AND table_name='users' AND column_name='must_change_password'), 'SELECT 1',
 'ALTER TABLE users ADD COLUMN must_change_password BOOLEAN NOT NULL DEFAULT FALSE');
PREPARE upgrade_stmt FROM @ddl;
EXECUTE upgrade_stmt;
DEALLOCATE PREPARE upgrade_stmt;
SET @ddl = IF(EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema=DATABASE()
 AND table_name='claims' AND column_name='reviewer_role'), 'SELECT 1',
 'ALTER TABLE claims ADD COLUMN reviewer_role VARCHAR(20) NULL');
PREPARE upgrade_stmt FROM @ddl;
EXECUTE upgrade_stmt;
DEALLOCATE PREPARE upgrade_stmt;
CREATE TABLE IF NOT EXISTS collection_centres (
 id INT PRIMARY KEY CHECK (id=1),
 name VARCHAR(100) NOT NULL,
 building VARCHAR(100) NOT NULL,
 floor_or_room VARCHAR(100) NOT NULL,
 location_description VARCHAR(500) NOT NULL,
 working_days VARCHAR(100) NOT NULL,
 opening_time TIME NOT NULL,
 closing_time TIME NOT NULL,
 contact_email VARCHAR(254), contact_phone VARCHAR(16),
 deposit_instructions TEXT NOT NULL, collection_instructions TEXT NOT NULL,
 is_active BOOLEAN NOT NULL DEFAULT TRUE,
 created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CHECK (closing_time>opening_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT INTO collection_centres
 (id,name,building,floor_or_room,location_description,working_days,opening_time,closing_time,deposit_instructions,collection_instructions)
SELECT 1,'Campus Lost & Found Centre','Administrative Block','Ground Floor',
 'Example campus location. Confirm details before visiting.','Monday to Saturday','09:00','16:00',
 'Bring the item and your FindIt reference to the desk.',
 'Bring your active collection code and campus ID. Only the approved claimant may collect.'
WHERE NOT EXISTS (SELECT 1 FROM collection_centres WHERE id=1);

CREATE TABLE IF NOT EXISTS item_custody (
 item_id INT PRIMARY KEY,
 reference_id VARCHAR(24) NOT NULL UNIQUE,
 collection_centre_id INT NOT NULL DEFAULT 1,
 custody_status ENUM('legacy_unverified','awaiting_deposit','in_storage','ready_for_collection','returned') NOT NULL,
 deposited_by INT, received_by INT, deposited_at DATETIME,
 item_condition VARCHAR(200), storage_location VARCHAR(80), internal_notes VARCHAR(500),
 created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(item_id) REFERENCES items(item_id),
 FOREIGN KEY(collection_centre_id) REFERENCES collection_centres(id),
 FOREIGN KEY(deposited_by) REFERENCES users(user_id),
 FOREIGN KEY(received_by) REFERENCES users(user_id),
 INDEX(custody_status, deposited_at), INDEX(deposited_at), INDEX(received_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS item_collections (
 claim_id INT PRIMARY KEY, item_id INT NOT NULL UNIQUE, claimant_id INT NOT NULL,
 collection_centre_id INT NOT NULL DEFAULT 1,
 collection_status ENUM('ready','revoked','completed') NOT NULL DEFAULT 'ready',
 campus_id_verified BOOLEAN NOT NULL DEFAULT FALSE,
 verified_by INT, verified_at DATETIME, collected_at DATETIME,
 created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
 updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 FOREIGN KEY(claim_id) REFERENCES claims(claim_id),
 FOREIGN KEY(item_id) REFERENCES item_custody(item_id),
 FOREIGN KEY(claimant_id) REFERENCES users(user_id),
 FOREIGN KEY(collection_centre_id) REFERENCES collection_centres(id),
 FOREIGN KEY(verified_by) REFERENCES users(user_id),
 INDEX(collection_status), INDEX(collected_at), INDEX(verified_by)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS collection_codes (
 code_id INT AUTO_INCREMENT PRIMARY KEY, claim_id INT NOT NULL,
 code_hash BINARY(32) NOT NULL UNIQUE, encrypted_code VARBINARY(128),
 code_expires_at DATETIME NOT NULL, code_used_at DATETIME, code_revoked_at DATETIME,
 verification_attempts INT UNSIGNED NOT NULL DEFAULT 0,
 issued_by INT NOT NULL, created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
 current_claim INT GENERATED ALWAYS AS
 (IF(code_used_at IS NULL AND code_revoked_at IS NULL,claim_id,NULL)) STORED UNIQUE,
 FOREIGN KEY(claim_id) REFERENCES item_collections(claim_id),
 FOREIGN KEY(issued_by) REFERENCES users(user_id), INDEX(code_expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Existing returns remain historical. No invented receipt or collection events.
INSERT INTO item_custody (item_id,reference_id,custody_status)
SELECT i.item_id, CONCAT('FI-',YEAR(i.created_at),'-',LPAD(i.item_id,GREATEST(6,CHAR_LENGTH(i.item_id)),'0')),
 IF(i.returned_at IS NULL,'legacy_unverified','returned')
FROM items i LEFT JOIN item_custody d ON d.item_id=i.item_id
WHERE i.item_type='found' AND d.item_id IS NULL;
