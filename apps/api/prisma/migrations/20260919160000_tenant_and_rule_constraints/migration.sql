-- Constraints that carry business rules, and foreign keys that cannot cross a condominium.
--
-- Prisma has no syntax for a CHECK or for a composite foreign key, so these live in a hand-written
-- migration. They are not duplicates of the checks in the application: they are the net that holds
-- when a new code path forgets one. Application logic protects the paths somebody thought about; a
-- constraint protects the ones nobody did.
--
-- Migrations are immutable once committed. Change any of this with a new migration, never by editing
-- this file.

-- ===========================================================================
-- Value and consistency constraints
-- ===========================================================================

-- A score outside 1..5 is meaningless, and reputation is an average of these.
ALTER TABLE "review"
  ADD CONSTRAINT "review_score_within_range" CHECK ("score" BETWEEN 1 AND 5);

-- RN15: nobody reviews themselves.
ALTER TABLE "review"
  ADD CONSTRAINT "review_author_is_not_subject" CHECK ("author_id" <> "subject_id");

-- RN08: an exchange has exactly two participants, and they are two different people.
ALTER TABLE "exchange"
  ADD CONSTRAINT "exchange_participants_differ" CHECK ("requester_id" <> "provider_id");

-- RN10: cancelling requires a reason. Either the exchange is not cancelled, or all three
-- cancellation columns are filled — a cancelled exchange with no reason and no author is a record
-- nobody can act on, and mediation would have nothing to read.
ALTER TABLE "exchange"
  ADD CONSTRAINT "exchange_cancellation_is_explained" CHECK (
    ("cancelled_at" IS NULL AND "cancellation_reason" IS NULL AND "cancelled_by_id" IS NULL)
    OR ("cancelled_at" IS NOT NULL AND "cancellation_reason" IS NOT NULL AND "cancelled_by_id" IS NOT NULL)
  );

-- RN19: a block window that ends before it starts blocks nothing, and would silently disable F13.
ALTER TABLE "block_window"
  ADD CONSTRAINT "block_window_ends_after_it_starts" CHECK ("ends_at" > "starts_at");

-- RN03: an inactive resident has a date saying when that happened. Without it, "inactive since when"
-- becomes unanswerable, and the audit trail of a deactivation is gone.
ALTER TABLE "user_account"
  ADD CONSTRAINT "user_account_deactivation_is_dated" CHECK (
    ("active" AND "deactivated_at" IS NULL) OR (NOT "active" AND "deactivated_at" IS NOT NULL)
  );

-- A resolved dispute records how it was resolved and by whom (RN20).
ALTER TABLE "dispute"
  ADD CONSTRAINT "dispute_resolution_is_recorded" CHECK (
    "status" <> 'resolved'
    OR ("resolution" IS NOT NULL AND "resolved_by_id" IS NOT NULL AND "resolved_at" IS NOT NULL)
  );

-- ===========================================================================
-- Tenant-consistent foreign keys
-- ===========================================================================
--
-- Each of these references the composite unique `(condominium_id, id)` rather than the primary key
-- alone. The effect is that the database itself refuses a row whose parent belongs to a different
-- condominium: an exchange between a resident of the towers and one of the streets cannot be
-- inserted, however the code that tried got there.
--
-- This is the layer the application cannot undermine. Every filter in `src/domain` can be forgotten,
-- reviewed badly, or bypassed by a script somebody runs once, and these still hold.
--
-- Nullable child columns (`cancelled_by_id`, `resolved_by_id`) use the default MATCH SIMPLE, so the
-- constraint simply does not apply while the column is null — which is the behaviour we want for an
-- exchange nobody has cancelled.

ALTER TABLE "unit"
  ADD CONSTRAINT "unit_location_in_same_condominium"
  FOREIGN KEY ("condominium_id", "location_id") REFERENCES "location"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "user_account"
  ADD CONSTRAINT "user_account_unit_in_same_condominium"
  FOREIGN KEY ("condominium_id", "unit_id") REFERENCES "unit"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "resident_profile"
  ADD CONSTRAINT "resident_profile_user_in_same_condominium"
  FOREIGN KEY ("condominium_id", "user_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "user_skill"
  ADD CONSTRAINT "user_skill_user_in_same_condominium"
  FOREIGN KEY ("condominium_id", "user_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "listing"
  ADD CONSTRAINT "listing_author_in_same_condominium"
  FOREIGN KEY ("condominium_id", "author_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exchange"
  ADD CONSTRAINT "exchange_listing_in_same_condominium"
  FOREIGN KEY ("condominium_id", "listing_id") REFERENCES "listing"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exchange"
  ADD CONSTRAINT "exchange_requester_in_same_condominium"
  FOREIGN KEY ("condominium_id", "requester_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exchange"
  ADD CONSTRAINT "exchange_provider_in_same_condominium"
  FOREIGN KEY ("condominium_id", "provider_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exchange"
  ADD CONSTRAINT "exchange_canceller_in_same_condominium"
  FOREIGN KEY ("condominium_id", "cancelled_by_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "exchange_message"
  ADD CONSTRAINT "exchange_message_exchange_in_same_condominium"
  FOREIGN KEY ("condominium_id", "exchange_id") REFERENCES "exchange"("condominium_id", "id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "exchange_message"
  ADD CONSTRAINT "exchange_message_author_in_same_condominium"
  FOREIGN KEY ("condominium_id", "author_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "review"
  ADD CONSTRAINT "review_exchange_in_same_condominium"
  FOREIGN KEY ("condominium_id", "exchange_id") REFERENCES "exchange"("condominium_id", "id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "review"
  ADD CONSTRAINT "review_author_in_same_condominium"
  FOREIGN KEY ("condominium_id", "author_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "review"
  ADD CONSTRAINT "review_subject_in_same_condominium"
  FOREIGN KEY ("condominium_id", "subject_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "notice"
  ADD CONSTRAINT "notice_author_in_same_condominium"
  FOREIGN KEY ("condominium_id", "author_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "block_window"
  ADD CONSTRAINT "block_window_author_in_same_condominium"
  FOREIGN KEY ("condominium_id", "created_by_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "dispute"
  ADD CONSTRAINT "dispute_exchange_in_same_condominium"
  FOREIGN KEY ("condominium_id", "exchange_id") REFERENCES "exchange"("condominium_id", "id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "dispute"
  ADD CONSTRAINT "dispute_opener_in_same_condominium"
  FOREIGN KEY ("condominium_id", "opened_by_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "dispute"
  ADD CONSTRAINT "dispute_resolver_in_same_condominium"
  FOREIGN KEY ("condominium_id", "resolved_by_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "notification"
  ADD CONSTRAINT "notification_recipient_in_same_condominium"
  FOREIGN KEY ("condominium_id", "user_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "audit_log"
  ADD CONSTRAINT "audit_log_actor_in_same_condominium"
  FOREIGN KEY ("condominium_id", "actor_id") REFERENCES "user_account"("condominium_id", "id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
