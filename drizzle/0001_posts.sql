CREATE TABLE "attachment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"file_name" text NOT NULL,
	"stored_name" text NOT NULL,
	"size" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "attachment_stored_name_unique" UNIQUE("stored_name")
);
--> statement-breakpoint
CREATE TABLE "exam_entry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"date" date NOT NULL,
	"period" integer NOT NULL,
	"subject" text NOT NULL,
	"scope" text,
	"position" integer NOT NULL,
	CONSTRAINT "exam_entry_period_check" CHECK ("exam_entry"."period" between 1 and 10)
);
--> statement-breakpoint
CREATE TABLE "post" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kind" text NOT NULL,
	"author_id" text,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"subject" text,
	"due_date" date,
	"exam_year" integer,
	"exam_term" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "post_kind_check" CHECK ("post"."kind" in ('notice', 'assessment', 'exam')),
	CONSTRAINT "post_assessment_check" CHECK ("post"."kind" <> 'assessment' or ("post"."subject" is not null and "post"."due_date" is not null)),
	CONSTRAINT "post_exam_check" CHECK ("post"."kind" <> 'exam' or ("post"."exam_year" is not null and "post"."exam_term" in ('1-mid', '1-final', '2-mid', '2-final')))
);
--> statement-breakpoint
CREATE TABLE "post_target" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"grade" integer NOT NULL,
	"class_no" text,
	CONSTRAINT "post_target_grade_check" CHECK ("post_target"."grade" between 1 and 3),
	CONSTRAINT "post_target_class_no_check" CHECK (char_length("post_target"."class_no") between 1 and 10)
);
--> statement-breakpoint
ALTER TABLE "attachment" ADD CONSTRAINT "attachment_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_entry" ADD CONSTRAINT "exam_entry_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post" ADD CONSTRAINT "post_author_id_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "post_target" ADD CONSTRAINT "post_target_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "attachment_post_idx" ON "attachment" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "exam_entry_post_idx" ON "exam_entry" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "post_kind_created_idx" ON "post" USING btree ("kind","created_at");--> statement-breakpoint
CREATE INDEX "post_due_date_idx" ON "post" USING btree ("due_date");--> statement-breakpoint
CREATE INDEX "post_target_post_idx" ON "post_target" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "post_target_audience_idx" ON "post_target" USING btree ("grade","class_no");