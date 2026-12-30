CREATE TABLE `attendance` (
	`room_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`work_date` char(10) NOT NULL,
	`shift` varchar(20) NOT NULL,
	`tolerance_min` int NOT NULL,
	`check_in` bigint,
	`break_start` bigint,
	`break_end` bigint,
	`check_out` bigint,
	`orig_check_in` bigint,
	`orig_check_out` bigint,
	`corrected` boolean NOT NULL DEFAULT false,
	`outside` boolean NOT NULL DEFAULT false,
	`offline` boolean NOT NULL DEFAULT false,
	`no_photo` boolean NOT NULL DEFAULT false,
	`reason` varchar(300),
	`review` varchar(20) NOT NULL DEFAULT 'none',
	`review_note` varchar(300),
	`reviewed_by` varchar(36),
	`simulated` boolean NOT NULL DEFAULT false,
	CONSTRAINT `attendance_room_id_employee_id_work_date_pk` PRIMARY KEY(`room_id`,`employee_id`,`work_date`)
);
--> statement-breakpoint
CREATE TABLE `attendance_events` (
	`room_id` varchar(36) NOT NULL,
	`id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`work_date` char(10) NOT NULL,
	`type` varchar(20) NOT NULL,
	`at` bigint NOT NULL,
	`received_at` bigint NOT NULL,
	`offline` boolean NOT NULL,
	`location_mode` varchar(20) NOT NULL,
	`lat` double,
	`lng` double,
	`distance_m` int,
	`outside` boolean NOT NULL,
	`reason` varchar(300),
	`photo_id` varchar(36),
	CONSTRAINT `attendance_events_room_id_id_pk` PRIMARY KEY(`room_id`,`id`)
);
--> statement-breakpoint
CREATE TABLE `audit_logs` (
	`id` bigint AUTO_INCREMENT NOT NULL,
	`room_id` varchar(36) NOT NULL,
	`at` bigint NOT NULL,
	`actor_id` varchar(36) NOT NULL,
	`action` varchar(40) NOT NULL,
	`summary` varchar(300) NOT NULL,
	`before_json` text,
	`after_json` text,
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `employees` (
	`room_id` varchar(36) NOT NULL,
	`id` varchar(36) NOT NULL,
	`name` varchar(80) NOT NULL,
	`position` varchar(80) NOT NULL,
	`department` varchar(20) NOT NULL,
	`role` varchar(20) NOT NULL,
	`manager_id` varchar(36),
	`default_shift` varchar(20) NOT NULL,
	`workdays` varchar(20) NOT NULL,
	`annual_quota` int NOT NULL,
	`hired_date` char(10) NOT NULL,
	`persona` boolean NOT NULL DEFAULT false,
	CONSTRAINT `employees_room_id_id_pk` PRIMARY KEY(`room_id`,`id`)
);
--> statement-breakpoint
CREATE TABLE `files` (
	`room_id` varchar(36) NOT NULL,
	`id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`mime` varchar(40) NOT NULL,
	`data` mediumblob NOT NULL,
	`created_at` bigint NOT NULL,
	CONSTRAINT `files_room_id_id_pk` PRIMARY KEY(`room_id`,`id`)
);
--> statement-breakpoint
CREATE TABLE `holidays` (
	`room_id` varchar(36) NOT NULL,
	`date` char(10) NOT NULL,
	`name` varchar(120) NOT NULL,
	`kind` varchar(20) NOT NULL,
	CONSTRAINT `holidays_room_id_date_pk` PRIMARY KEY(`room_id`,`date`)
);
--> statement-breakpoint
CREATE TABLE `leave_days` (
	`room_id` varchar(36) NOT NULL,
	`request_id` varchar(36) NOT NULL,
	`date` char(10) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`charged` boolean NOT NULL,
	CONSTRAINT `leave_days_room_id_request_id_date_pk` PRIMARY KEY(`room_id`,`request_id`,`date`)
);
--> statement-breakpoint
CREATE TABLE `notifications` (
	`room_id` varchar(36) NOT NULL,
	`id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`title` varchar(160) NOT NULL,
	`body` varchar(300) NOT NULL,
	`href` varchar(160) NOT NULL,
	`created_at` bigint NOT NULL,
	`is_read` tinyint NOT NULL DEFAULT 0,
	CONSTRAINT `notifications_room_id_id_pk` PRIMARY KEY(`room_id`,`id`)
);
--> statement-breakpoint
CREATE TABLE `requests` (
	`room_id` varchar(36) NOT NULL,
	`id` varchar(36) NOT NULL,
	`kind` varchar(20) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`status` varchar(20) NOT NULL,
	`start_date` char(10) NOT NULL,
	`end_date` char(10) NOT NULL,
	`leave_type` varchar(20),
	`days` int NOT NULL DEFAULT 0,
	`start_at` bigint,
	`end_at` bigint,
	`reason` varchar(500) NOT NULL,
	`attachment_id` varchar(36),
	`created_at` bigint NOT NULL,
	`manager_by` varchar(36),
	`manager_at` bigint,
	`hr_by` varchar(36),
	`hr_at` bigint,
	`note` varchar(300),
	CONSTRAINT `requests_room_id_id_pk` PRIMARY KEY(`room_id`,`id`)
);
--> statement-breakpoint
CREATE TABLE `rooms` (
	`id` varchar(36) NOT NULL,
	`created_at` bigint NOT NULL,
	`last_active_at` bigint NOT NULL,
	`ip_hash` char(64) NOT NULL,
	`seeded_date` char(10) NOT NULL,
	`simulated_at` bigint NOT NULL,
	`office_name` varchar(80) NOT NULL,
	`office_lat` double NOT NULL,
	`office_lng` double NOT NULL,
	`radius_m` int NOT NULL,
	`tolerance_min` int NOT NULL,
	`default_quota` int NOT NULL,
	CONSTRAINT `rooms_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`token_hash` char(64) NOT NULL,
	`room_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`created_at` bigint NOT NULL,
	CONSTRAINT `sessions_token_hash` PRIMARY KEY(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `shift_overrides` (
	`room_id` varchar(36) NOT NULL,
	`employee_id` varchar(36) NOT NULL,
	`date` char(10) NOT NULL,
	`shift` varchar(20) NOT NULL,
	`on_holiday` boolean NOT NULL DEFAULT false,
	CONSTRAINT `shift_overrides_room_id_employee_id_date_pk` PRIMARY KEY(`room_id`,`employee_id`,`date`)
);
--> statement-breakpoint
ALTER TABLE `attendance` ADD CONSTRAINT `attendance_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `attendance_events` ADD CONSTRAINT `attendance_events_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `employees` ADD CONSTRAINT `employees_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `files` ADD CONSTRAINT `files_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `holidays` ADD CONSTRAINT `holidays_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `leave_days` ADD CONSTRAINT `leave_days_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `notifications` ADD CONSTRAINT `notifications_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `requests` ADD CONSTRAINT `requests_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `shift_overrides` ADD CONSTRAINT `shift_overrides_room_id_rooms_id_fk` FOREIGN KEY (`room_id`) REFERENCES `rooms`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `attendance_date` ON `attendance` (`room_id`,`work_date`);--> statement-breakpoint
CREATE INDEX `events_day` ON `attendance_events` (`room_id`,`employee_id`,`work_date`);--> statement-breakpoint
CREATE INDEX `audit_room` ON `audit_logs` (`room_id`,`id`);--> statement-breakpoint
CREATE INDEX `leave_days_employee` ON `leave_days` (`room_id`,`employee_id`,`date`);--> statement-breakpoint
CREATE INDEX `notifications_employee` ON `notifications` (`room_id`,`employee_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `requests_employee` ON `requests` (`room_id`,`employee_id`,`start_date`);--> statement-breakpoint
CREATE INDEX `requests_status` ON `requests` (`room_id`,`status`);--> statement-breakpoint
CREATE INDEX `rooms_active` ON `rooms` (`last_active_at`);--> statement-breakpoint
CREATE INDEX `rooms_ip` ON `rooms` (`ip_hash`,`created_at`);