-- CreateEnum
CREATE TYPE "CondominiumLayout" AS ENUM ('vertical_towers', 'horizontal_streets');

-- CreateEnum
CREATE TYPE "LocationType" AS ENUM ('tower', 'street');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('resident', 'manager');

-- CreateEnum
CREATE TYPE "ListingKind" AS ENUM ('offer', 'request');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('draft', 'active', 'paused', 'closed');

-- CreateEnum
CREATE TYPE "ExchangeStatus" AS ENUM ('requested', 'accepted', 'declined', 'scheduled', 'awaiting_confirmation', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "DisputeStatus" AS ENUM ('open', 'in_mediation', 'resolved', 'closed_without_mediation');

-- CreateEnum
CREATE TYPE "NotificationKind" AS ENUM ('exchange_requested', 'exchange_accepted', 'exchange_declined', 'exchange_cancelled', 'message_received', 'review_received', 'notice_published');

-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('notice_published', 'notice_unpublished', 'block_window_opened', 'block_window_closed', 'dispute_chat_accessed', 'dispute_resolved', 'report_generated');

-- CreateTable
CREATE TABLE "condominium" (
    "id" TEXT NOT NULL,
    "external_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "layout" "CondominiumLayout" NOT NULL,
    "city" TEXT NOT NULL,
    "state" CHAR(2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "condominium_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "location" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "external_id" TEXT NOT NULL,
    "type" "LocationType" NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "location_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "unit" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "location_id" TEXT NOT NULL,
    "external_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "complement" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_account" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "external_user_id" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "mock_unit_label" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "deactivated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "resident_profile" (
    "user_id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "bio" TEXT,
    "shows_unit" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "resident_profile_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "category" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "skill" (
    "id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "skill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_skill" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "skill_id" TEXT NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_skill_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "kind" "ListingKind" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" "ListingStatus" NOT NULL DEFAULT 'draft',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "closed_at" TIMESTAMP(3),

    CONSTRAINT "listing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exchange" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "listing_id" TEXT NOT NULL,
    "requester_id" TEXT NOT NULL,
    "provider_id" TEXT NOT NULL,
    "status" "ExchangeStatus" NOT NULL DEFAULT 'requested',
    "scheduled_for" TIMESTAMP(3),
    "place" TEXT,
    "requester_confirmed_at" TIMESTAMP(3),
    "provider_confirmed_at" TIMESTAMP(3),
    "cancellation_reason" TEXT,
    "cancelled_by_id" TEXT,
    "cancelled_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exchange_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exchange_message" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "exchange_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exchange_message_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "exchange_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "subject_id" TEXT NOT NULL,
    "score" INTEGER NOT NULL,
    "comment" TEXT,
    "editable_until" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notice" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "author_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "published_at" TIMESTAMP(3),
    "unpublished_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "block_window" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "reason" TEXT NOT NULL,
    "created_by_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "block_window_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dispute" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "exchange_id" TEXT NOT NULL,
    "opened_by_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "DisputeStatus" NOT NULL DEFAULT 'open',
    "resolution" TEXT,
    "resolved_by_id" TEXT,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dispute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "kind" "NotificationKind" NOT NULL,
    "payload" JSONB NOT NULL,
    "read_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" TEXT NOT NULL,
    "condominium_id" TEXT NOT NULL,
    "actor_id" TEXT NOT NULL,
    "action" "AuditAction" NOT NULL,
    "object_type" TEXT NOT NULL,
    "object_id" TEXT NOT NULL,
    "context" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "condominium_external_id_key" ON "condominium"("external_id");

-- CreateIndex
CREATE UNIQUE INDEX "location_condominium_id_external_id_key" ON "location"("condominium_id", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "location_condominium_id_name_key" ON "location"("condominium_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "location_condominium_id_id_key" ON "location"("condominium_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "unit_condominium_id_external_id_key" ON "unit"("condominium_id", "external_id");

-- CreateIndex
CREATE UNIQUE INDEX "unit_condominium_id_code_key" ON "unit"("condominium_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "unit_condominium_id_id_key" ON "unit"("condominium_id", "id");

-- CreateIndex
CREATE INDEX "user_account_condominium_id_active_idx" ON "user_account"("condominium_id", "active");

-- CreateIndex
CREATE UNIQUE INDEX "user_account_condominium_id_external_user_id_key" ON "user_account"("condominium_id", "external_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_account_condominium_id_email_key" ON "user_account"("condominium_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "user_account_condominium_id_id_key" ON "user_account"("condominium_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "category_slug_key" ON "category"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "skill_slug_key" ON "skill"("slug");

-- CreateIndex
CREATE INDEX "skill_category_id_idx" ON "skill"("category_id");

-- CreateIndex
CREATE INDEX "user_skill_condominium_id_skill_id_idx" ON "user_skill"("condominium_id", "skill_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_skill_user_id_skill_id_key" ON "user_skill"("user_id", "skill_id");

-- CreateIndex
CREATE INDEX "listing_condominium_id_status_created_at_idx" ON "listing"("condominium_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "listing_condominium_id_author_id_idx" ON "listing"("condominium_id", "author_id");

-- CreateIndex
CREATE UNIQUE INDEX "listing_condominium_id_id_key" ON "listing"("condominium_id", "id");

-- CreateIndex
CREATE INDEX "exchange_condominium_id_requester_id_status_idx" ON "exchange"("condominium_id", "requester_id", "status");

-- CreateIndex
CREATE INDEX "exchange_condominium_id_provider_id_status_idx" ON "exchange"("condominium_id", "provider_id", "status");

-- CreateIndex
CREATE INDEX "exchange_condominium_id_status_idx" ON "exchange"("condominium_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "exchange_condominium_id_id_key" ON "exchange"("condominium_id", "id");

-- CreateIndex
CREATE INDEX "exchange_message_exchange_id_created_at_idx" ON "exchange_message"("exchange_id", "created_at");

-- CreateIndex
CREATE INDEX "review_condominium_id_subject_id_idx" ON "review"("condominium_id", "subject_id");

-- CreateIndex
CREATE UNIQUE INDEX "review_exchange_id_author_id_key" ON "review"("exchange_id", "author_id");

-- CreateIndex
CREATE INDEX "notice_condominium_id_published_at_idx" ON "notice"("condominium_id", "published_at");

-- CreateIndex
CREATE INDEX "block_window_condominium_id_starts_at_ends_at_idx" ON "block_window"("condominium_id", "starts_at", "ends_at");

-- CreateIndex
CREATE INDEX "dispute_condominium_id_status_idx" ON "dispute"("condominium_id", "status");

-- CreateIndex
CREATE INDEX "dispute_exchange_id_idx" ON "dispute"("exchange_id");

-- CreateIndex
CREATE INDEX "notification_condominium_id_user_id_read_at_idx" ON "notification"("condominium_id", "user_id", "read_at");

-- CreateIndex
CREATE INDEX "audit_log_condominium_id_created_at_idx" ON "audit_log"("condominium_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_log_condominium_id_actor_id_created_at_idx" ON "audit_log"("condominium_id", "actor_id", "created_at");

-- AddForeignKey
ALTER TABLE "location" ADD CONSTRAINT "location_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit" ADD CONSTRAINT "unit_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "unit" ADD CONSTRAINT "unit_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_account" ADD CONSTRAINT "user_account_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_account" ADD CONSTRAINT "user_account_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "unit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident_profile" ADD CONSTRAINT "resident_profile_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "resident_profile" ADD CONSTRAINT "resident_profile_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "skill" ADD CONSTRAINT "skill_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_skill" ADD CONSTRAINT "user_skill_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_skill" ADD CONSTRAINT "user_skill_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_skill" ADD CONSTRAINT "user_skill_skill_id_fkey" FOREIGN KEY ("skill_id") REFERENCES "skill"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing" ADD CONSTRAINT "listing_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing" ADD CONSTRAINT "listing_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing" ADD CONSTRAINT "listing_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange" ADD CONSTRAINT "exchange_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange" ADD CONSTRAINT "exchange_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listing"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange" ADD CONSTRAINT "exchange_requester_id_fkey" FOREIGN KEY ("requester_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange" ADD CONSTRAINT "exchange_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange" ADD CONSTRAINT "exchange_cancelled_by_id_fkey" FOREIGN KEY ("cancelled_by_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_message" ADD CONSTRAINT "exchange_message_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_message" ADD CONSTRAINT "exchange_message_exchange_id_fkey" FOREIGN KEY ("exchange_id") REFERENCES "exchange"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exchange_message" ADD CONSTRAINT "exchange_message_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_exchange_id_fkey" FOREIGN KEY ("exchange_id") REFERENCES "exchange"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review" ADD CONSTRAINT "review_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notice" ADD CONSTRAINT "notice_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notice" ADD CONSTRAINT "notice_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "block_window" ADD CONSTRAINT "block_window_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "block_window" ADD CONSTRAINT "block_window_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispute" ADD CONSTRAINT "dispute_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispute" ADD CONSTRAINT "dispute_exchange_id_fkey" FOREIGN KEY ("exchange_id") REFERENCES "exchange"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispute" ADD CONSTRAINT "dispute_opened_by_id_fkey" FOREIGN KEY ("opened_by_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dispute" ADD CONSTRAINT "dispute_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user_account"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_condominium_id_fkey" FOREIGN KEY ("condominium_id") REFERENCES "condominium"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "user_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
