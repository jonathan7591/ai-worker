ALTER TABLE `dispatch_executions`
  ADD COLUMN `dispatch_status` varchar(32) NOT NULL DEFAULT 'pending',
  ADD COLUMN `attempt_count` int NOT NULL DEFAULT 0,
  ADD COLUMN `next_attempt_at` datetime(3),
  ADD COLUMN `last_attempt_at` datetime(3),
  ADD COLUMN `last_error` text,
  ADD COLUMN `sent_at` datetime(3),
  ADD COLUMN `locked_at` datetime(3),
  ADD COLUMN `locked_by` varchar(64),
  ADD COLUMN `provider_run_id` varchar(128),
  ADD COLUMN `provider_response` json;
--> statement-breakpoint
CREATE INDEX `dispatch_executions_outbox_idx` ON `dispatch_executions` (`dispatch_status`,`next_attempt_at`,`created_at`,`order_id`);
