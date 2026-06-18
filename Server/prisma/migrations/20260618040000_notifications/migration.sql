-- CreateTable
CREATE TABLE "DeviceToken" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeviceToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServerSubscription" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "serverId" INTEGER NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "liveMetrics" BOOLEAN NOT NULL DEFAULT false,
    "notifyStatus" BOOLEAN NOT NULL DEFAULT true,
    "notifyThreshold" BOOLEAN NOT NULL DEFAULT true,
    "notifyDeploy" BOOLEAN NOT NULL DEFAULT true,
    "cpuThreshold" INTEGER NOT NULL DEFAULT 90,
    "ramThreshold" INTEGER NOT NULL DEFAULT 90,
    "diskThreshold" INTEGER NOT NULL DEFAULT 90,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ServerSubscription_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX "DeviceToken_token_key" ON "DeviceToken"("token");
CREATE INDEX "DeviceToken_userId_idx" ON "DeviceToken"("userId");
CREATE UNIQUE INDEX "ServerSubscription_userId_serverId_key" ON "ServerSubscription"("userId", "serverId");
CREATE INDEX "ServerSubscription_serverId_idx" ON "ServerSubscription"("serverId");

-- Foreign keys
ALTER TABLE "DeviceToken" ADD CONSTRAINT "DeviceToken_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ServerSubscription" ADD CONSTRAINT "ServerSubscription_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ServerSubscription" ADD CONSTRAINT "ServerSubscription_serverId_fkey" FOREIGN KEY ("serverId") REFERENCES "Server"("id") ON DELETE CASCADE ON UPDATE CASCADE;
