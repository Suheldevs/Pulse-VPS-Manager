import crypto from 'crypto';
import { prisma } from '../../config/prisma';
import { exec } from '../../utils/ssh-pool';
import { embed, embedBatch } from '../../utils/gemini';
import { logger } from '../../config/logger';
import {
  KNOWLEDGE_COMMAND,
  chunkText,
  parseKnowledgeFiles,
  toVectorLiteral,
} from '../../utils/knowledge';
import { redactSecrets } from '../../utils/redact';

const sha256 = (s: string): string => crypto.createHash('sha256').update(s).digest('hex');

export interface KnowledgeHit {
  path: string;
  text: string;
  score: number;
}

/**
 * Collect config/log files, redact secrets, and (re)embed changed docs into pgvector.
 * Unchanged docs (same content hash) are skipped to avoid re-embedding cost.
 */
export async function collectKnowledge(serverId: number, password?: string): Promise<void> {
  const run = await prisma.collectionRun.create({
    data: { serverId, kind: 'knowledge', status: 'ok' },
  });
  try {
    const { stdout } = await exec(serverId, KNOWLEDGE_COMMAND, password);
    const files = parseKnowledgeFiles(stdout);

    for (const file of files) {
      const content = redactSecrets(file.content);
      const hash = sha256(content);

      const existing = await prisma.knowledgeDoc.findUnique({
        where: { serverId_path: { serverId, path: file.path } },
      });
      if (existing && existing.contentHash === hash) continue; // unchanged

      // Embed FIRST — if this throws (rate limit etc.) we leave the stored doc/hash
      // untouched so the next run retries, instead of marking it "current" empty.
      const chunks = chunkText(content);
      const vectors = await embedBatch(chunks);

      const doc = await prisma.knowledgeDoc.upsert({
        where: { serverId_path: { serverId, path: file.path } },
        create: { serverId, path: file.path, kind: file.kind, content, contentHash: hash },
        update: { content, contentHash: hash, kind: file.kind, collectedAt: new Date() },
      });

      await prisma.knowledgeChunk.deleteMany({ where: { docId: doc.id } });
      for (let i = 0; i < chunks.length; i++) {
        const literal = toVectorLiteral(vectors[i]);
        await prisma.$executeRaw`
          INSERT INTO "KnowledgeChunk" ("docId", "serverId", "chunkIndex", "text", "embedding")
          VALUES (${doc.id}, ${serverId}, ${i}, ${chunks[i]}, ${literal}::vector)
        `;
      }
    }

    await prisma.collectionRun.update({ where: { id: run.id }, data: { finishedAt: new Date() } });
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    await prisma.collectionRun.update({
      where: { id: run.id },
      data: { status: 'error', detail, finishedAt: new Date() },
    });
    logger.warn(`knowledge collection failed for server ${serverId}`, detail);
    throw err;
  }
}

/** Semantic search over a server's config/log chunks. */
export async function searchKnowledge(
  serverId: number,
  query: string,
  k = 5
): Promise<KnowledgeHit[]> {
  const literal = toVectorLiteral(await embed(query));
  const rows = await prisma.$queryRaw<KnowledgeHit[]>`
    SELECT d."path" AS path, c."text" AS text,
           (1 - (c."embedding" <=> ${literal}::vector))::float8 AS score
    FROM "KnowledgeChunk" c
    JOIN "KnowledgeDoc" d ON d."id" = c."docId"
    WHERE c."serverId" = ${serverId} AND c."embedding" IS NOT NULL
    ORDER BY c."embedding" <=> ${literal}::vector
    LIMIT ${k}
  `;
  return rows;
}
