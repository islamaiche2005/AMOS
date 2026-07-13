-- AMOS PostgreSQL Initialization
SELECT 'CREATE DATABASE amos_dev'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'amos_dev')\gexec

\c amos_dev;

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "citext";
