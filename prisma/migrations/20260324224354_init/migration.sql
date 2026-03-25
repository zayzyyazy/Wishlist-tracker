-- CreateTable
CREATE TABLE "wishlist_items" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "price" DECIMAL,
    "category" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "notes" TEXT,
    "url" TEXT,
    "aiSuggestedCategory" TEXT,
    "aiSuggestedPriority" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
