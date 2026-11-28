-- C7 (F05): every time the date or the place of an exchange is set or changed, a line records who did
-- it, when, and from what to what. Both participants read it; nothing updates or deletes a line.

-- The other participant is told when the date or the place changes.
ALTER TYPE "NotificationKind" ADD VALUE 'exchange_rescheduled';

-- CreateTable
CREATE TABLE "exchange_schedule_change" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "exchange_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "previous_scheduled_for" TIMESTAMP(3),
    "previous_place" TEXT,
    "scheduled_for" TIMESTAMP(3) NOT NULL,
    "place" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exchange_schedule_change_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "exchange_schedule_change_exchange_id_created_at_idx" ON "exchange_schedule_change"("exchange_id", "created_at");

-- AddForeignKey
ALTER TABLE "exchange_schedule_change" ADD CONSTRAINT "exchange_schedule_change_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_schedule_change" ADD CONSTRAINT "exchange_schedule_change_exchange_id_fkey" FOREIGN KEY ("exchange_id") REFERENCES "exchange"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_schedule_change" ADD CONSTRAINT "exchange_schedule_change_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- As for the chat: the exchange and the author belong to the same condominium as the line.
ALTER TABLE "exchange_schedule_change"
  ADD CONSTRAINT "exchange_schedule_change_exchange_in_same_condominium"
  FOREIGN KEY ("condominium_id", "exchange_id") REFERENCES "exchange"("condominium_id", "id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "exchange_schedule_change"
  ADD CONSTRAINT "exchange_schedule_change_author_in_same_condominium"
  FOREIGN KEY ("condominium_id", "author_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
