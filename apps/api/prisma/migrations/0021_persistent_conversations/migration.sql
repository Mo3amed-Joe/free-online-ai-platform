CREATE TABLE "conversations" (
  "id" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "projectId" TEXT NOT NULL,
  "ownerUserId" UUID NOT NULL,
  "title" VARCHAR(180) NOT NULL DEFAULT 'New conversation',
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "lastMessageAt" TIMESTAMP(3),
  "archivedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "conversations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "conversations_tenant_fkey" FOREIGN KEY ("tenantId") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "conversations_project_fkey" FOREIGN KEY ("tenantId", "projectId") REFERENCES "project_workspaces"("tenantId", "id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "conversations_owner_fkey" FOREIGN KEY ("tenantId", "ownerUserId") REFERENCES "users"("tenantId", "id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "conversations_tenant_project_id_key" ON "conversations"("tenantId", "projectId", "id");
CREATE INDEX "conversations_tenant_project_owner_status_updated_idx" ON "conversations"("tenantId", "projectId", "ownerUserId", "status", "updatedAt");

CREATE TABLE "conversation_messages" (
  "id" TEXT NOT NULL,
  "tenantId" UUID NOT NULL,
  "projectId" TEXT NOT NULL,
  "conversationId" TEXT NOT NULL,
  "role" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'COMPLETED',
  "requestId" TEXT,
  "providerKey" TEXT,
  "modelKey" TEXT,
  "inputTokens" INTEGER,
  "outputTokens" INTEGER,
  "errorCode" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "conversation_messages_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "conversation_messages_conversation_fkey"
    FOREIGN KEY ("tenantId", "projectId", "conversationId")
    REFERENCES "conversations"("tenantId", "projectId", "id")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "conversation_messages_tenant_project_conversation_created_idx"
  ON "conversation_messages"("tenantId", "projectId", "conversationId", "createdAt");
CREATE INDEX "conversation_messages_tenant_request_idx"
  ON "conversation_messages"("tenantId", "requestId");
