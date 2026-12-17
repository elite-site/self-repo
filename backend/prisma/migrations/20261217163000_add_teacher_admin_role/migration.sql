-- Add TEACHER sub-admin reviewer role to AdminRole enum
ALTER TYPE "AdminRole" ADD VALUE IF NOT EXISTS 'TEACHER';
