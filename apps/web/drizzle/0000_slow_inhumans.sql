CREATE TABLE `audit_log_entries` (
	`audit_log_id` varchar(64) NOT NULL,
	`order_id` varchar(64),
	`actor_user_id` varchar(64),
	`actor_role` varchar(32) NOT NULL,
	`action` varchar(64) NOT NULL,
	`before_state` json,
	`after_state` json,
	`reason` text,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `audit_log_entries_audit_log_id` PRIMARY KEY(`audit_log_id`)
);
--> statement-breakpoint
CREATE TABLE `callback_receipts` (
	`order_id` varchar(64) NOT NULL,
	`callback_id` varchar(128) NOT NULL,
	`payload` json NOT NULL,
	`received_at` datetime(3) NOT NULL,
	`status` varchar(32) NOT NULL,
	`failure_reason` text,
	`applied_at` datetime(3),
	CONSTRAINT `callback_receipts_pk` PRIMARY KEY(`order_id`,`callback_id`)
);
--> statement-breakpoint
CREATE TABLE `digital_worker_owners` (
	`owner_id` varchar(64) NOT NULL,
	`user_id` varchar(64) NOT NULL,
	`display_name` varchar(128) NOT NULL,
	`source` varchar(32) NOT NULL,
	`approval_status` varchar(32) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `digital_worker_owners_owner_id` PRIMARY KEY(`owner_id`),
	CONSTRAINT `digital_worker_owners_user_id_uq` UNIQUE(`user_id`)
);
--> statement-breakpoint
CREATE TABLE `digital_workers` (
	`digital_worker_id` varchar(64) NOT NULL,
	`owner_id` varchar(64) NOT NULL,
	`name` varchar(128) NOT NULL,
	`service_category` varchar(64) NOT NULL,
	`listing_status` varchar(32) NOT NULL,
	`verification_status` varchar(32) NOT NULL,
	`working_hours` json NOT NULL,
	`capacity` json NOT NULL,
	`adapter_config` json NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `digital_workers_digital_worker_id` PRIMARY KEY(`digital_worker_id`)
);
--> statement-breakpoint
CREATE TABLE `dispatch_executions` (
	`order_id` varchar(64) NOT NULL,
	`work_order_id` varchar(64) NOT NULL,
	`task_token` varchar(191) NOT NULL,
	`external_run_id` varchar(128) NOT NULL,
	`digital_worker_id` varchar(64) NOT NULL,
	`owner_id` varchar(64) NOT NULL,
	`deadline_at` datetime(3) NOT NULL,
	`created_at` datetime(3) NOT NULL,
	`accepted_at` datetime(3) NOT NULL,
	`dispatch_payload` json NOT NULL,
	`adapter_request` json NOT NULL,
	CONSTRAINT `dispatch_executions_order_id` PRIMARY KEY(`order_id`),
	CONSTRAINT `dispatch_executions_work_order_id_uq` UNIQUE(`work_order_id`)
);
--> statement-breakpoint
CREATE TABLE `fulfillment_orders` (
	`order_id` varchar(64) NOT NULL,
	`order_no` varchar(64) NOT NULL,
	`employer_id` varchar(64) NOT NULL,
	`owner_id` varchar(64),
	`digital_worker_id` varchar(64),
	`external_run_id` varchar(128),
	`task_product_id` varchar(128) NOT NULL,
	`amount_in_cents` int NOT NULL,
	`order_status` varchar(64) NOT NULL,
	`payment_status` varchar(64) NOT NULL,
	`work_order_status` varchar(64) NOT NULL,
	`quality_check_status` varchar(64) NOT NULL,
	`refund_status` varchar(64) NOT NULL,
	`aftersales_status` varchar(64) NOT NULL,
	`settlement_status` varchar(64) NOT NULL,
	`snapshot` json NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `fulfillment_orders_order_id` PRIMARY KEY(`order_id`),
	CONSTRAINT `fulfillment_orders_order_no_uq` UNIQUE(`order_no`)
);
--> statement-breakpoint
CREATE TABLE `payment_records` (
	`payment_id` varchar(64) NOT NULL,
	`order_id` varchar(64) NOT NULL,
	`provider` varchar(32) NOT NULL,
	`provider_trade_no` varchar(128),
	`amount_in_cents` int NOT NULL,
	`status` varchar(32) NOT NULL,
	`paid_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `payment_records_payment_id` PRIMARY KEY(`payment_id`),
	CONSTRAINT `payment_records_provider_trade_no_uq` UNIQUE(`provider_trade_no`)
);
--> statement-breakpoint
CREATE TABLE `platform_users` (
	`user_id` varchar(64) NOT NULL,
	`display_name` varchar(128) NOT NULL,
	`phone` varchar(32),
	`email` varchar(191),
	`role` varchar(32) NOT NULL,
	`status` varchar(32) NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `platform_users_user_id` PRIMARY KEY(`user_id`),
	CONSTRAINT `platform_users_phone_uq` UNIQUE(`phone`),
	CONSTRAINT `platform_users_email_uq` UNIQUE(`email`)
);
--> statement-breakpoint
CREATE TABLE `refund_cases` (
	`refund_case_id` varchar(64) NOT NULL,
	`order_id` varchar(64) NOT NULL,
	`requested_by_user_id` varchar(64) NOT NULL,
	`requested_amount_cents` int NOT NULL,
	`approved_amount_cents` int,
	`status` varchar(32) NOT NULL,
	`reason` text NOT NULL,
	`evidence` json,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `refund_cases_refund_case_id` PRIMARY KEY(`refund_case_id`)
);
--> statement-breakpoint
CREATE TABLE `settlement_records` (
	`settlement_id` varchar(64) NOT NULL,
	`order_id` varchar(64) NOT NULL,
	`owner_id` varchar(64) NOT NULL,
	`gross_amount_cents` int NOT NULL,
	`refund_amount_cents` int NOT NULL,
	`platform_fee_cents` int NOT NULL,
	`owner_income_cents` int NOT NULL,
	`status` varchar(32) NOT NULL,
	`blocked_reason` text,
	`settled_at` datetime(3),
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `settlement_records_settlement_id` PRIMARY KEY(`settlement_id`),
	CONSTRAINT `settlement_records_order_id_uq` UNIQUE(`order_id`)
);
--> statement-breakpoint
CREATE TABLE `task_products` (
	`task_product_id` varchar(128) NOT NULL,
	`title` varchar(128) NOT NULL,
	`task_type` varchar(64) NOT NULL,
	`base_price_cents` int NOT NULL,
	`listing_status` varchar(32) NOT NULL,
	`requirement_schema` json NOT NULL,
	`delivery_schema` json NOT NULL,
	`created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	CONSTRAINT `task_products_task_product_id` PRIMARY KEY(`task_product_id`)
);
--> statement-breakpoint
CREATE INDEX `audit_log_entries_order_cursor_idx` ON `audit_log_entries` (`order_id`,`created_at`,`audit_log_id`);--> statement-breakpoint
CREATE INDEX `audit_log_entries_actor_cursor_idx` ON `audit_log_entries` (`actor_user_id`,`created_at`,`audit_log_id`);--> statement-breakpoint
CREATE INDEX `audit_log_entries_action_cursor_idx` ON `audit_log_entries` (`action`,`created_at`,`audit_log_id`);--> statement-breakpoint
CREATE INDEX `callback_receipts_order_cursor_idx` ON `callback_receipts` (`order_id`,`received_at`,`callback_id`);--> statement-breakpoint
CREATE INDEX `callback_receipts_status_queue_idx` ON `callback_receipts` (`status`,`received_at`,`order_id`,`callback_id`);--> statement-breakpoint
CREATE INDEX `digital_worker_owners_source_idx` ON `digital_worker_owners` (`source`);--> statement-breakpoint
CREATE INDEX `digital_worker_owners_approval_status_idx` ON `digital_worker_owners` (`approval_status`);--> statement-breakpoint
CREATE INDEX `digital_workers_owner_id_idx` ON `digital_workers` (`owner_id`);--> statement-breakpoint
CREATE INDEX `digital_workers_service_category_idx` ON `digital_workers` (`service_category`);--> statement-breakpoint
CREATE INDEX `digital_workers_listing_status_idx` ON `digital_workers` (`listing_status`);--> statement-breakpoint
CREATE INDEX `digital_workers_verification_status_idx` ON `digital_workers` (`verification_status`);--> statement-breakpoint
CREATE INDEX `dispatch_executions_owner_deadline_idx` ON `dispatch_executions` (`owner_id`,`deadline_at`,`order_id`);--> statement-breakpoint
CREATE INDEX `dispatch_executions_worker_created_idx` ON `dispatch_executions` (`digital_worker_id`,`created_at`,`order_id`);--> statement-breakpoint
CREATE INDEX `dispatch_executions_external_run_idx` ON `dispatch_executions` (`external_run_id`);--> statement-breakpoint
CREATE INDEX `dispatch_executions_task_token_idx` ON `dispatch_executions` (`task_token`);--> statement-breakpoint
CREATE INDEX `fulfillment_orders_employer_cursor_idx` ON `fulfillment_orders` (`employer_id`,`created_at`,`order_id`);--> statement-breakpoint
CREATE INDEX `fulfillment_orders_owner_cursor_idx` ON `fulfillment_orders` (`owner_id`,`created_at`,`order_id`);--> statement-breakpoint
CREATE INDEX `fulfillment_orders_status_cursor_idx` ON `fulfillment_orders` (`order_status`,`created_at`,`order_id`);--> statement-breakpoint
CREATE INDEX `fulfillment_orders_payment_cursor_idx` ON `fulfillment_orders` (`payment_status`,`created_at`,`order_id`);--> statement-breakpoint
CREATE INDEX `fulfillment_orders_work_status_cursor_idx` ON `fulfillment_orders` (`work_order_status`,`updated_at`,`order_id`);--> statement-breakpoint
CREATE INDEX `fulfillment_orders_worker_idx` ON `fulfillment_orders` (`digital_worker_id`);--> statement-breakpoint
CREATE INDEX `fulfillment_orders_task_product_idx` ON `fulfillment_orders` (`task_product_id`);--> statement-breakpoint
CREATE INDEX `fulfillment_orders_external_run_idx` ON `fulfillment_orders` (`external_run_id`);--> statement-breakpoint
CREATE INDEX `payment_records_order_id_idx` ON `payment_records` (`order_id`);--> statement-breakpoint
CREATE INDEX `payment_records_status_idx` ON `payment_records` (`status`);--> statement-breakpoint
CREATE INDEX `platform_users_role_idx` ON `platform_users` (`role`);--> statement-breakpoint
CREATE INDEX `platform_users_status_idx` ON `platform_users` (`status`);--> statement-breakpoint
CREATE INDEX `refund_cases_order_id_idx` ON `refund_cases` (`order_id`);--> statement-breakpoint
CREATE INDEX `refund_cases_status_created_idx` ON `refund_cases` (`status`,`created_at`,`refund_case_id`);--> statement-breakpoint
CREATE INDEX `settlement_records_owner_id_idx` ON `settlement_records` (`owner_id`);--> statement-breakpoint
CREATE INDEX `settlement_records_status_created_idx` ON `settlement_records` (`status`,`created_at`,`settlement_id`);--> statement-breakpoint
CREATE INDEX `task_products_task_type_idx` ON `task_products` (`task_type`);--> statement-breakpoint
CREATE INDEX `task_products_listing_status_idx` ON `task_products` (`listing_status`);