ALTER TABLE "module_definitions"
ADD COLUMN "createdById" TEXT,
ADD COLUMN "adminUserId" TEXT;

CREATE TABLE "user_module_subscriptions" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "subscribedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unsubscribedAt" TIMESTAMP(3),
    CONSTRAINT "user_module_subscriptions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "notifications" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "moduleId" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "user_module_subscriptions_tenantId_userId_moduleId_key"
ON "user_module_subscriptions"("tenantId", "userId", "moduleId");
CREATE INDEX "user_module_subscriptions_tenantId_moduleId_active_idx"
ON "user_module_subscriptions"("tenantId", "moduleId", "active");
CREATE INDEX "notifications_userId_readAt_createdAt_idx"
ON "notifications"("userId", "readAt", "createdAt");

ALTER TABLE "module_definitions"
ADD CONSTRAINT "module_definitions_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "module_definitions"
ADD CONSTRAINT "module_definitions_adminUserId_fkey"
FOREIGN KEY ("adminUserId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "user_module_subscriptions"
ADD CONSTRAINT "user_module_subscriptions_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_module_subscriptions"
ADD CONSTRAINT "user_module_subscriptions_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_module_subscriptions"
ADD CONSTRAINT "user_module_subscriptions_moduleId_fkey"
FOREIGN KEY ("moduleId") REFERENCES "module_definitions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications"
ADD CONSTRAINT "notifications_tenantId_fkey"
FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications"
ADD CONSTRAINT "notifications_userId_fkey"
FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notifications"
ADD CONSTRAINT "notifications_moduleId_fkey"
FOREIGN KEY ("moduleId") REFERENCES "module_definitions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

UPDATE "module_definitions" AS module
SET "createdById" = (
        SELECT creator."userId"
        FROM "audit_logs" AS creator
        WHERE creator."entity" = 'module'
          AND creator."entityId" = module."id"
          AND creator."action" = 'CREATE_MODULE'
          AND creator."userId" IS NOT NULL
        ORDER BY creator."createdAt" ASC
        LIMIT 1
    ),
    "adminUserId" = COALESCE((
        SELECT creator."userId"
        FROM "audit_logs" AS creator
        WHERE creator."entity" = 'module'
          AND creator."entityId" = module."id"
          AND creator."action" = 'CREATE_MODULE'
          AND creator."userId" IS NOT NULL
        ORDER BY creator."createdAt" ASC
        LIMIT 1
    ),
    (
        SELECT owner."id"
        FROM "users" AS owner
        WHERE owner."tenantId" = module."tenantId"
          AND owner."roleCode" = 'OWNER'
        ORDER BY owner."createdAt" ASC
        LIMIT 1
    ))
WHERE module."scope" = 'TENANT';

UPDATE "module_definitions" AS module
SET "createdById" = (
        SELECT owner."id"
        FROM "users" AS owner
        WHERE owner."tenantId" = module."tenantId"
          AND owner."roleCode" = 'OWNER'
        ORDER BY owner."createdAt" ASC
        LIMIT 1
    ),
    "adminUserId" = (
        SELECT owner."id"
        FROM "users" AS owner
        WHERE owner."tenantId" = module."tenantId"
          AND owner."roleCode" = 'OWNER'
        ORDER BY owner."createdAt" ASC
        LIMIT 1
    )
WHERE module."scope" = 'TENANT'
  AND module."createdById" IS NULL;

INSERT INTO "user_module_subscriptions"
    ("id", "tenantId", "userId", "moduleId", "active", "subscribedAt")
SELECT
    md5(users."id" || ':' || tenant_modules."moduleId"),
    users."tenantId",
    users."id",
    tenant_modules."moduleId",
    true,
    CURRENT_TIMESTAMP
FROM "tenant_modules" AS tenant_modules
JOIN "users" AS users ON users."tenantId" = tenant_modules."tenantId"
WHERE tenant_modules."active" = true
ON CONFLICT ("tenantId", "userId", "moduleId") DO NOTHING;

INSERT INTO "user_module_subscriptions"
    ("id", "tenantId", "userId", "moduleId", "active", "subscribedAt")
SELECT
    md5(access_requests."userId" || ':' || access_requests."moduleId"),
    access_requests."tenantId",
    access_requests."userId",
    access_requests."moduleId",
    true,
    access_requests."requestedAt"
FROM "module_access_requests" AS access_requests
WHERE access_requests."status" = 'APPROVED'
ON CONFLICT ("tenantId", "userId", "moduleId") DO NOTHING;
