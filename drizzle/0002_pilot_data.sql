ALTER TABLE "intakes" ALTER COLUMN "start_date" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "tuition_fees" ALTER COLUMN "intake_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "intakes" ADD COLUMN "label" text;--> statement-breakpoint
ALTER TABLE "intakes" ADD COLUMN "requirements_complete" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "programmes" ADD COLUMN "city" text;--> statement-breakpoint
ALTER TABLE "programmes" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "scholarships" ADD COLUMN "deadline_note" text;--> statement-breakpoint
ALTER TABLE "tuition_fees" ADD COLUMN "university_id" uuid;--> statement-breakpoint
ALTER TABLE "tuition_fees" ADD COLUMN "academic_year" text;--> statement-breakpoint
ALTER TABLE "tuition_fees" ADD COLUMN "note" text;--> statement-breakpoint
ALTER TABLE "universities" ADD COLUMN "admission_summary" text;--> statement-breakpoint
ALTER TABLE "universities" ADD COLUMN "data_gaps" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "universities" ADD COLUMN "requirements_profile" jsonb;--> statement-breakpoint
ALTER TABLE "tuition_fees" ADD CONSTRAINT "tuition_fees_university_id_universities_id_fk" FOREIGN KEY ("university_id") REFERENCES "public"."universities"("id") ON DELETE cascade ON UPDATE no action;