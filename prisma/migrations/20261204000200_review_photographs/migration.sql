CREATE TABLE "ReviewPhoto" (
  "reviewId" TEXT NOT NULL,
  "content" BYTEA NOT NULL,
  CONSTRAINT "ReviewPhoto_pkey" PRIMARY KEY ("reviewId"),
  CONSTRAINT "ReviewPhoto_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
