import { withTenantTransaction } from "../../infrastructure/database/transaction";
import type { ProviderRequestScope, CredentialResolver } from "../providers/provider.types";
import { decryptSecret, encryptSecret, reencryptSecret } from "./encryption";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class SecretVaultService implements CredentialResolver {
  async put(input: ProviderRequestScope & { name: string; value: string }): Promise<string> {
    if (!UUID.test(input.tenantId) || !input.name.trim() || !input.value) {
      throw new Error("SECRET_INPUT_INVALID");
    }
    const encoded = encryptSecret(input.value);
    const secret = await withTenantTransaction(input, (tx) => tx.secret.upsert({
      where: {
        tenantId_scopeKey_name: {
          tenantId: input.tenantId,
          scopeKey: input.projectId || "_",
          name: input.name,
        },
      },
      create: {
        tenantId: input.tenantId,
        projectId: input.projectId || null,
        name: input.name,
        ...encoded,
      },
      update: encoded,
      select: { id: true },
    }));
    return this.reference(input.tenantId, input.projectId || null, secret.id);
  }

  async rotateTenantSecrets(scope: { tenantId: string; userId?: string | null }): Promise<{ secretsReencrypted: number; providerCredentialsReencrypted: number }> {
    if (!UUID.test(scope.tenantId)) throw new Error("SECRET_SCOPE_DENIED");
    const projectIds = await withTenantTransaction({ tenantId: scope.tenantId, userId: scope.userId ?? null }, (tx) =>
      tx.projectWorkspace.findMany({
        where: { tenantId: scope.tenantId },
        orderBy: { id: "asc" },
        select: { id: true },
      }).then((rows) => rows.map((row) => row.id)),
    );
    const projectScopes: Array<string | null> = [null, ...projectIds];
    let secretsReencrypted = 0;
    let providerCredentialsReencrypted = 0;

    for (const projectId of projectScopes) {
      let secretCursor: string | undefined;
      let credentialCursor: string | undefined;
      while (true) {
        type RotationBatch = {
          secretCount: number;
          credentialCount: number;
          secretBatchSize: number;
          credentialBatchSize: number;
          secretCursor: string | undefined;
          credentialCursor: string | undefined;
        };
        const batch = await withTenantTransaction<RotationBatch>({
          tenantId: scope.tenantId,
          userId: scope.userId ?? null,
          projectId,
        }, async (tx): Promise<RotationBatch> => {
          const secrets = await tx.secret.findMany({
            where: { tenantId: scope.tenantId, projectId, ...(secretCursor ? { id: { gt: secretCursor } } : {}) },
            orderBy: { id: "asc" },
            take: 200,
            select: { id: true, ciphertext: true, iv: true, authTag: true, keyVersion: true },
          });
          const credentials = await tx.providerCredential.findMany({
            where: { tenantId: scope.tenantId, projectId, ...(credentialCursor ? { id: { gt: credentialCursor } } : {}) },
            orderBy: { id: "asc" },
            take: 200,
            select: { id: true, ciphertext: true, iv: true, authTag: true, keyVersion: true },
          });
          let secretCount = 0;
          let credentialCount = 0;
          for (const secret of secrets) {
            const updated = await tx.secret.updateMany({ where: { id: secret.id, tenantId: scope.tenantId, keyVersion: secret.keyVersion, ciphertext: secret.ciphertext }, data: reencryptSecret(secret) });
            secretCount += updated.count;
          }
          for (const credential of credentials) {
            const updated = await tx.providerCredential.updateMany({ where: { id: credential.id, tenantId: scope.tenantId, keyVersion: credential.keyVersion, ciphertext: credential.ciphertext }, data: reencryptSecret(credential) });
            credentialCount += updated.count;
          }
          return {
            secretCount,
            credentialCount,
            secretBatchSize: secrets.length,
            credentialBatchSize: credentials.length,
            secretCursor: secrets.at(-1)?.id,
            credentialCursor: credentials.at(-1)?.id,
          };
        });
        secretsReencrypted += batch.secretCount;
        providerCredentialsReencrypted += batch.credentialCount;
        secretCursor = batch.secretCursor;
        credentialCursor = batch.credentialCursor;
        if (batch.secretBatchSize < 200 && batch.credentialBatchSize < 200) break;
      }
    }
    return { secretsReencrypted, providerCredentialsReencrypted };
  }

  async resolve(reference: string, scope: ProviderRequestScope): Promise<string> {
    const parts = reference.split("/");
    if (parts.length !== 4 || !["secret:", "provider-secret:"].includes(parts[0] ?? "")) throw new Error("SECRET_REFERENCE_INVALID");
    const [, tenantId, projectRef, id] = parts;
    if (!tenantId || !projectRef || !id || tenantId !== scope.tenantId || !UUID.test(tenantId)) {
      throw new Error("SECRET_SCOPE_DENIED");
    }
    if (parts[0] === "provider-secret:") {
      const scopeKey = projectRef;
      if (scopeKey !== "_" && scopeKey !== scope.projectId) throw new Error("SECRET_SCOPE_DENIED");
      const credential = await withTenantTransaction(scope, (tx) => tx.providerCredential.findFirst({
        where: { id, tenantId, scopeKey },
        select: { ciphertext: true, iv: true, authTag: true, keyVersion: true },
      }));
      if (!credential) throw new Error("SECRET_NOT_FOUND");
      try {
        return decryptSecret(credential);
      } catch {
        throw new Error("SECRET_DECRYPTION_FAILED");
      }
    }
    if (!UUID.test(id)) throw new Error("SECRET_REFERENCE_INVALID");
    const projectId = projectRef === "_" ? null : projectRef;
    if (projectId && projectId !== scope.projectId) throw new Error("SECRET_SCOPE_DENIED");

    const secret = await withTenantTransaction(scope, (tx) => tx.secret.findFirst({
      where: { id, tenantId, projectId },
      select: { ciphertext: true, iv: true, authTag: true, keyVersion: true },
    }));
    if (!secret) throw new Error("SECRET_NOT_FOUND");
    try {
      return decryptSecret(secret);
    } catch {
      throw new Error("SECRET_DECRYPTION_FAILED");
    }
  }

  async revoke(scope: ProviderRequestScope, reference: string): Promise<boolean> {
    const parts = reference.split("/");
    const tenantId = parts[1];
    const id = parts[3];
    if (parts.length !== 4 || parts[0] !== "secret:" || !tenantId || !id || tenantId !== scope.tenantId || !UUID.test(id)) {
      throw new Error("SECRET_SCOPE_DENIED");
    }
    const projectRef = parts[2];
    if (!projectRef) throw new Error("SECRET_REFERENCE_INVALID");
    const projectId = projectRef === "_" ? null : projectRef;
    if (projectId && projectId !== scope.projectId) throw new Error("SECRET_SCOPE_DENIED");
    const deleted = await withTenantTransaction(scope, (tx) =>
      tx.secret.deleteMany({ where: { id, tenantId, projectId } }),
    );
    return deleted.count === 1;
  }

  private reference(tenantId: string, projectId: string | null, id: string) {
    return `secret:/${tenantId}/${projectId ?? "_"}/${id}`;
  }
}
