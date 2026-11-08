CREATE SEQUENCE "public"."snapshot_version" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE TABLE "availability" (
	"participant_id" uuid NOT NULL,
	"slot_start" timestamp with time zone NOT NULL,
	CONSTRAINT "availability_participant_id_slot_start_pk" PRIMARY KEY("participant_id","slot_start")
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(16) NOT NULL,
	"admin_token_hash" text NOT NULL,
	"title" varchar(120) NOT NULL,
	"description" varchar(1000),
	"time_zone" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"day_start_minutes" smallint NOT NULL,
	"day_end_minutes" smallint NOT NULL,
	"slot_minutes" smallint NOT NULL,
	"duration_minutes" smallint NOT NULL,
	"final_start_at" timestamp with time zone,
	"final_end_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "events_slug_unique" UNIQUE("slug"),
	CONSTRAINT "events_admin_token_hash_unique" UNIQUE("admin_token_hash"),
	CONSTRAINT "events_date_range" CHECK ("events"."end_date" >= "events"."start_date"),
	CONSTRAINT "events_day_window" CHECK ("events"."day_end_minutes" > "events"."day_start_minutes"),
	CONSTRAINT "events_final_pair" CHECK (("events"."final_start_at" is null) = ("events"."final_end_at" is null))
);
--> statement-breakpoint
CREATE TABLE "participants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" uuid NOT NULL,
	"name" varchar(60) NOT NULL,
	"name_key" varchar(60) NOT NULL,
	"token_hash" text NOT NULL,
	"time_zone" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "availability" ADD CONSTRAINT "availability_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participants" ADD CONSTRAINT "participants_event_id_events_id_fk" FOREIGN KEY ("event_id") REFERENCES "public"."events"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "participants_event_name_key" ON "participants" USING btree ("event_id","name_key");--> statement-breakpoint
CREATE UNIQUE INDEX "participants_event_token" ON "participants" USING btree ("event_id","token_hash");