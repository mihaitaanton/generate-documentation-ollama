-- SmartDocs AI Database Initialization Script
-- This script runs automatically when PostgreSQL container starts for the first time

-- Create extensions that might be useful
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Set timezone
SET timezone = 'UTC';

-- Create initial database structure (Prisma will handle the actual tables)
-- This is just for any initial setup if needed

-- Log successful initialization
DO $$
BEGIN
    RAISE NOTICE 'SmartDocs AI database initialized successfully!';
END $$; 