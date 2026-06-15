CREATE TABLE `idempotency_keys` (
  `scope` varchar(64) NOT NULL,
  `idempotency_key` varchar(191) NOT NULL,
  `request_hash` varchar(64) NOT NULL,
  `response_body` json NOT NULL,
  `status_code` int NOT NULL,
  `created_at` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `expires_at` datetime(3) NOT NULL,
  UNIQUE KEY `idempotency_keys_scope_key_uq` (`scope`, `idempotency_key`),
  KEY `idempotency_keys_expires_at_idx` (`expires_at`)
);
