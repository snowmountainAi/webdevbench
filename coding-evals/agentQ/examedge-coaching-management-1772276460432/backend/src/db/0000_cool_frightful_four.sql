-- Current sql file was generated after introspecting the database
-- If you want to run this migration please uncomment this code before executing migrations
/*
CREATE TABLE "_migrations" (
	"id" serial PRIMARY KEY NOT NULL,
	"filename" text NOT NULL,
	"applied_at" timestamp DEFAULT now(),
	CONSTRAINT "_migrations_filename_key" UNIQUE("filename")
);
--> statement-breakpoint
CREATE TABLE "branches" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"address" text,
	"contact_phone" text,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"email" text NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"app_role" text NOT NULL,
	"branch_id" integer,
	"status" text DEFAULT 'active',
	"is_active" boolean DEFAULT true,
	"preferred_language" text DEFAULT 'en',
	"profile_image_url" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "users_email_key" UNIQUE("email")
);
--> statement-breakpoint
CREATE TABLE "batches" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"branch_id" integer NOT NULL,
	"description" text,
	"is_active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "batch_students" (
	"id" serial PRIMARY KEY NOT NULL,
	"batch_id" integer NOT NULL,
	"student_id" integer NOT NULL,
	"joined_at" timestamp DEFAULT now(),
	CONSTRAINT "batch_students_batch_id_student_id_key" UNIQUE("batch_id","student_id")
);
--> statement-breakpoint
CREATE TABLE "batch_teachers" (
	"id" serial PRIMARY KEY NOT NULL,
	"batch_id" integer NOT NULL,
	"teacher_id" integer NOT NULL,
	"subject" text NOT NULL,
	"assigned_at" timestamp DEFAULT now(),
	CONSTRAINT "batch_teachers_batch_id_teacher_id_subject_key" UNIQUE("batch_id","teacher_id","subject")
);
--> statement-breakpoint
CREATE TABLE "parent_students" (
	"id" serial PRIMARY KEY NOT NULL,
	"parent_id" integer NOT NULL,
	"student_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "parent_students_parent_id_student_id_key" UNIQUE("parent_id","student_id")
);
--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batches" ADD CONSTRAINT "batches_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "public"."branches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batch_students" ADD CONSTRAINT "batch_students_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batch_students" ADD CONSTRAINT "batch_students_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batch_teachers" ADD CONSTRAINT "batch_teachers_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batch_teachers" ADD CONSTRAINT "batch_teachers_teacher_id_fkey" FOREIGN KEY ("teacher_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_students" ADD CONSTRAINT "parent_students_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_students" ADD CONSTRAINT "parent_students_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_users_app_role" ON "users" USING btree ("app_role" text_ops);--> statement-breakpoint
CREATE INDEX "idx_users_branch_id" ON "users" USING btree ("branch_id" int4_ops);--> statement-breakpoint
CREATE INDEX "idx_users_email" ON "users" USING btree ("email" text_ops);--> statement-breakpoint
CREATE INDEX "idx_users_status" ON "users" USING btree ("status" text_ops);--> statement-breakpoint
CREATE INDEX "idx_batches_branch_id" ON "batches" USING btree ("branch_id" int4_ops);--> statement-breakpoint
CREATE INDEX "idx_batch_students_batch_id" ON "batch_students" USING btree ("batch_id" int4_ops);--> statement-breakpoint
CREATE INDEX "idx_batch_students_student_id" ON "batch_students" USING btree ("student_id" int4_ops);--> statement-breakpoint
CREATE INDEX "idx_batch_teachers_batch_id" ON "batch_teachers" USING btree ("batch_id" int4_ops);--> statement-breakpoint
CREATE INDEX "idx_batch_teachers_teacher_id" ON "batch_teachers" USING btree ("teacher_id" int4_ops);--> statement-breakpoint
CREATE INDEX "idx_parent_students_parent_id" ON "parent_students" USING btree ("parent_id" int4_ops);--> statement-breakpoint
CREATE INDEX "idx_parent_students_student_id" ON "parent_students" USING btree ("student_id" int4_ops);
*/