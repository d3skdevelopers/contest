-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Create audit schema
CREATE SCHEMA IF NOT EXISTS audit;

-- Enable RLS
ALTER DATABASE d3sk_platform SET "app.jwt_secret" TO 'your-jwt-secret-here';

-- Create functions for audit logging
CREATE OR REPLACE FUNCTION audit.record_changes()
RETURNS TRIGGER AS $$
BEGIN
    IF (TG_OP = 'INSERT') THEN
        INSERT INTO "AuditLog" ("id", "action", "tableName", "recordId", "oldData", "newData", "userId", "userAgent", "ipAddress", "createdAt")
        VALUES (
            gen_random_uuid(),
            'CREATE',
            TG_TABLE_NAME,
            NEW.id,
            NULL,
            row_to_json(NEW),
            current_setting('app.current_user_id', true)::uuid,
            current_setting('app.user_agent', true),
            current_setting('app.ip_address', true),
            NOW()
        );
        RETURN NEW;
    ELSIF (TG_OP = 'UPDATE') THEN
        INSERT INTO "AuditLog" ("id", "action", "tableName", "recordId", "oldData", "newData", "userId", "userAgent", "ipAddress", "createdAt")
        VALUES (
            gen_random_uuid(),
            'UPDATE',
            TG_TABLE_NAME,
            NEW.id,
            row_to_json(OLD),
            row_to_json(NEW),
            current_setting('app.current_user_id', true)::uuid,
            current_setting('app.user_agent', true),
            current_setting('app.ip_address', true),
            NOW()
        );
        RETURN NEW;
    ELSIF (TG_OP = 'DELETE') THEN
        INSERT INTO "AuditLog" ("id", "action", "tableName", "recordId", "oldData", "newData", "userId", "userAgent", "ipAddress", "createdAt")
        VALUES (
            gen_random_uuid(),
            'DELETE',
            TG_TABLE_NAME,
            OLD.id,
            row_to_json(OLD),
            NULL,
            current_setting('app.current_user_id', true)::uuid,
            current_setting('app.user_agent', true),
            current_setting('app.ip_address', true),
            NOW()
        );
        RETURN OLD;
    END IF;
    RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;