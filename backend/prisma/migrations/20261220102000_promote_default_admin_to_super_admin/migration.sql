-- Promote the seeded default ADMIN account to SUPER_ADMIN when no SUPER_ADMIN exists yet.
UPDATE "AdminUser"
SET "role" = 'SUPER_ADMIN'
WHERE UPPER("username") = 'ADMIN'
  AND "role" = 'ADMIN'
  AND NOT EXISTS (
    SELECT 1 FROM "AdminUser" WHERE "role" = 'SUPER_ADMIN'
  );
