ALTER TABLE "user" ADD COLUMN "last_seen_on" date;--> statement-breakpoint
CREATE INDEX "user_last_seen_on_idx" ON "user" USING btree ("last_seen_on");