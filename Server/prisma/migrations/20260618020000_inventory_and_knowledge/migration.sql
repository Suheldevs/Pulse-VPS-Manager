-- pgvector for semantic search (Phase 3). Supported on Render Postgres.
CREATE EXTENSION IF NOT EXISTS vector;

-- ---------- Phase 2: structured inventory ----------

CREATE TABLE "SystemInfo" (
    "serverId" INTEGER NOT NULL,
    "hostname" TEXT,
    "os" TEXT,
    "kernel" TEXT,
    "arch" TEXT,
    "cpuModel" TEXT,
    "cpuCores" INTEGER,
    "ramTotalMb" INTEGER,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "SystemInfo_pkey" PRIMARY KEY ("serverId")
);

CREATE TABLE "WebDomain" (
    "id" SERIAL NOT NULL,
    "serverId" INTEGER NOT NULL,
    "domain" TEXT NOT NULL,
    "port" INTEGER,
    "root" TEXT,
    "proxyTarget" TEXT,
    "sslIssuer" TEXT,
    "sslExpiry" TIMESTAMP(3),
    "configPath" TEXT,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WebDomain_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Service" (
    "id" SERIAL NOT NULL,
    "serverId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "status" TEXT,
    "enabledAtBoot" BOOLEAN NOT NULL DEFAULT false,
    "port" INTEGER,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Service_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Package" (
    "id" SERIAL NOT NULL,
    "serverId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "version" TEXT,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Package_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CronJob" (
    "id" SERIAL NOT NULL,
    "serverId" INTEGER NOT NULL,
    "owner" TEXT,
    "schedule" TEXT,
    "command" TEXT NOT NULL,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CronJob_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DiskMount" (
    "id" SERIAL NOT NULL,
    "serverId" INTEGER NOT NULL,
    "mountPoint" TEXT NOT NULL,
    "fsType" TEXT,
    "totalGb" DOUBLE PRECISION,
    "usedGb" DOUBLE PRECISION,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DiskMount_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CollectionRun" (
    "id" SERIAL NOT NULL,
    "serverId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "detail" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    CONSTRAINT "CollectionRun_pkey" PRIMARY KEY ("id")
);

-- ---------- Phase 3: RAG knowledge base ----------

CREATE TABLE "KnowledgeDoc" (
    "id" SERIAL NOT NULL,
    "serverId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "collectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "KnowledgeDoc_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "KnowledgeChunk" (
    "id" SERIAL NOT NULL,
    "docId" INTEGER NOT NULL,
    "serverId" INTEGER NOT NULL,
    "chunkIndex" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "embedding" vector(768),
    CONSTRAINT "KnowledgeChunk_pkey" PRIMARY KEY ("id")
);

-- ---------- Phase 4: AI chat memory ----------

CREATE TABLE "ChatMessage" (
    "id" SERIAL NOT NULL,
    "serverId" INTEGER NOT NULL,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChatMessage_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE INDEX "WebDomain_serverId_idx" ON "WebDomain"("serverId");
CREATE INDEX "Service_serverId_idx" ON "Service"("serverId");
CREATE INDEX "Package_serverId_idx" ON "Package"("serverId");
CREATE INDEX "Package_serverId_name_idx" ON "Package"("serverId", "name");
CREATE INDEX "CronJob_serverId_idx" ON "CronJob"("serverId");
CREATE INDEX "DiskMount_serverId_idx" ON "DiskMount"("serverId");
CREATE INDEX "CollectionRun_serverId_startedAt_idx" ON "CollectionRun"("serverId", "startedAt");
CREATE UNIQUE INDEX "KnowledgeDoc_serverId_path_key" ON "KnowledgeDoc"("serverId", "path");
CREATE INDEX "KnowledgeDoc_serverId_idx" ON "KnowledgeDoc"("serverId");
CREATE INDEX "KnowledgeChunk_serverId_idx" ON "KnowledgeChunk"("serverId");
CREATE INDEX "KnowledgeChunk_docId_idx" ON "KnowledgeChunk"("docId");
CREATE INDEX "ChatMessage_serverId_createdAt_idx" ON "ChatMessage"("serverId", "createdAt");

-- Approximate nearest-neighbour index for cosine similarity.
CREATE INDEX "KnowledgeChunk_embedding_idx" ON "KnowledgeChunk"
    USING hnsw ("embedding" vector_cosine_ops);

-- Foreign keys
ALTER TABLE "SystemInfo" ADD CONSTRAINT "SystemInfo_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WebDomain" ADD CONSTRAINT "WebDomain_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Service" ADD CONSTRAINT "Service_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Package" ADD CONSTRAINT "Package_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CronJob" ADD CONSTRAINT "CronJob_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DiskMount" ADD CONSTRAINT "DiskMount_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CollectionRun" ADD CONSTRAINT "CollectionRun_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "KnowledgeDoc" ADD CONSTRAINT "KnowledgeDoc_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "KnowledgeChunk" ADD CONSTRAINT "KnowledgeChunk_docId_fkey" FOREIGN KEY ("docId") REFERENCES "KnowledgeDoc"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ChatMessage" ADD CONSTRAINT "ChatMessage_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
