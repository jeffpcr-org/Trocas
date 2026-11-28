-- F13 (G1): a manager can end a block window before its planned end.
--
-- `ends_at` keeps the end that was announced; `closed_at` records when the window was actually ended.
-- A window is in force while `starts_at <= now < ends_at` and `closed_at` is null.

-- AlterTable
ALTER TABLE "block_window" ADD COLUMN     "closed_at" TIMESTAMP(3);

-- A window cannot be closed before it was created.
ALTER TABLE "block_window"
  ADD CONSTRAINT "block_window_closed_after_creation" CHECK ("closed_at" IS NULL OR "closed_at" >= "created_at");
