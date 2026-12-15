import { randomUUID } from "node:crypto";
import { prisma } from "../../infrastructure/database/prisma";
import { withTenantTransaction } from "../../infrastructure/database/transaction";
import { toPrismaJson } from "../../infrastructure/database/prisma-json";
import { IntegrationManifestSchema } from "./integration.schemas";

export interface IntegrationCatalogActor {
  tenantId: string;
  userId: string;
}

export class IntegrationCatalogService {
  async list(actor: IntegrationCatalogActor) {
    return withTenantTransaction(actor, (tx) => tx.integrationCatalogEntry.findMany({
      orderBy: [{ integrationType: "asc" }, { displayName: "asc" }],
      include: {
        versions: {
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            version: true,
            commitSha: true,
            digest: true,
            lifecycleState: true,
            licenseEvidence: true,
            reviewEvidence: true,
            createdAt: true,
          },
        },
      },
    }));
  }

  async registerDiscovered(actor: IntegrationCatalogActor, raw: unknown) {
    const manifest = IntegrationManifestSchema.parse(raw);
    return withTenantTransaction(actor, async (tx) => {
      const existing = await tx.integrationCatalogEntry.findUnique({
        where: { integrationId: manifest.integrationId },
        include: { versions: { select: { version: true } } },
      });

      if (existing && (
        existing.sourceRepositoryUrl !== manifest.source.repositoryUrl ||
        existing.integrationType !== manifest.integrationType ||
        existing.publisher !== manifest.publisher
      )) {
        throw new Error("INTEGRATION_SOURCE_IDENTITY_MISMATCH");
      }
      if (existing?.versions.some((version) => version.version === manifest.version)) {
        throw new Error("INTEGRATION_VERSION_ALREADY_REGISTERED");
      }

      const versionData = {
        version: manifest.version,
        commitSha: manifest.source.commitSha,
        digest: manifest.source.archiveSha256 ?? null,
        manifest: toPrismaJson(manifest),
        licenseEvidence: toPrismaJson({
          spdxId: manifest.license.spdxId,
          licenseUrl: manifest.license.licenseUrl ?? null,
          reviewedAt: manifest.license.reviewedAt ?? null,
          evidenceRef: manifest.license.evidenceRef ?? null,
        }),
        reviewEvidence: toPrismaJson({}),
        lifecycleState: "DISCOVERED",
      };

      let catalogEntryId: string;
      if (existing) {
        catalogEntryId = existing.id;
        await tx.integrationVersion.create({
          data: { catalogEntryId, ...versionData },
        });
      } else {
        const created = await tx.integrationCatalogEntry.create({
          data: {
            integrationId: manifest.integrationId,
            displayName: manifest.displayName,
            integrationType: manifest.integrationType,
            publisher: manifest.publisher,
            sourceRepositoryUrl: manifest.source.repositoryUrl,
            catalogState: "DISCOVERED",
            versions: { create: versionData },
          },
          select: { id: true },
        });
        catalogEntryId = created.id;
      }

      const entry = await tx.integrationCatalogEntry.findUniqueOrThrow({
        where: { id: catalogEntryId },
        include: {
          versions: {
            orderBy: { createdAt: "desc" },
            select: {
              id: true,
              version: true,
              commitSha: true,
              digest: true,
              lifecycleState: true,
              createdAt: true,
            },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          tenantId: actor.tenantId,
          actorUserId: actor.userId,
          action: "INTEGRATION_CATALOG_REGISTERED",
          resourceType: "integration_catalog_entry",
          resourceId: entry.id,
          correlationId: randomUUID(),
          metadata: toPrismaJson({
            integrationId: manifest.integrationId,
            version: manifest.version,
            commitSha: manifest.source.commitSha,
            state: "DISCOVERED",
          }),
        },
      });

      return entry;
    });
  }
}
