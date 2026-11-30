CREATE TABLE "visit" (
	"day" date NOT NULL,
	"visitor_id" uuid NOT NULL,
	"signed_in" boolean DEFAULT false NOT NULL,
	CONSTRAINT "visit_day_visitor_id_pk" PRIMARY KEY("day","visitor_id")
);
