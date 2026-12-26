-- CreateTable
CREATE TABLE "newsletter_subscriptions" (
    "userId" TEXT NOT NULL,
    "lastNewsAt" TIMESTAMP(3),
    "lastComebackAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "newsletter_subscriptions_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "newsletter_subscriptions" ADD CONSTRAINT "newsletter_subscriptions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- No policies on purpose: only the server reads the table, as its owner.
ALTER TABLE "newsletter_subscriptions" ENABLE ROW LEVEL SECURITY;
