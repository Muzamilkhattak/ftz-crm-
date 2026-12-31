-- CreateTable
CREATE TABLE "office_network_config" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "wifi1Label" TEXT NOT NULL DEFAULT 'Office Wi-Fi 1',
    "wifi1Ip" TEXT,
    "wifi2Label" TEXT NOT NULL DEFAULT 'Office Wi-Fi 2',
    "wifi2Ip" TEXT,
    "updatedById" TEXT,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "office_network_config_pkey" PRIMARY KEY ("id")
);
