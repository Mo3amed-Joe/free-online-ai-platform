-- Durable conversations (desktop, CLI and console). Additive only.
-- Row-level security requires BOTH the tenant and the project scope; reads are further limited to the owning user in the service.
CREATE TABLE "conversations" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "conversations_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "conversations_tenant_id_project_id_user_id_updated_at_idx" ON "conversations"("tenant_id", "project_id", "user_id", "updated_at");
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "conversation_messages" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "provider_key" TEXT,
    "model_key" TEXT,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "conversation_messages_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "conversation_messages_role_check" CHECK ("role" IN ('user', 'assistant'))
);
CREATE INDEX "conversation_messages_conversation_id_created_at_idx" ON "conversation_messages"("conversation_id", "created_at");
ALTER TABLE "conversation_messages" ADD CONSTRAINT "conversation_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "conversations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "conversations" FORCE ROW LEVEL SECURITY;
CREATE POLICY conversations_scope_isolation ON "conversations"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true) AND "project_id"::text = current_setting('app.project_id', true))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true) AND "project_id"::text = current_setting('app.project_id', true));

ALTER TABLE "conversation_messages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "conversation_messages" FORCE ROW LEVEL SECURITY;
CREATE POLICY conversation_messages_scope_isolation ON "conversation_messages"
  USING ("tenant_id"::text = current_setting('app.tenant_id', true) AND "project_id"::text = current_setting('app.project_id', true))
  WITH CHECK ("tenant_id"::text = current_setting('app.tenant_id', true) AND "project_id"::text = current_setting('app.project_id', true));
