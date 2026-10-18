CREATE TABLE "data_deletion_receipts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE OR REPLACE FUNCTION reject_decision_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
	IF current_setting('bounds.allow_user_deletion', true) IS DISTINCT FROM 'on' THEN
		RAISE EXCEPTION 'decision records are immutable';
	END IF;
	RETURN OLD;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER decisions_are_immutable
BEFORE UPDATE OR DELETE ON "decisions"
FOR EACH ROW EXECUTE FUNCTION reject_decision_mutation();
--> statement-breakpoint
CREATE OR REPLACE FUNCTION delete_bounds_user(p_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
	receipt_id uuid;
BEGIN
	IF NOT EXISTS (SELECT 1 FROM users WHERE id = p_user_id) THEN
		RAISE EXCEPTION 'user not found';
	END IF;

	INSERT INTO audit_events (user_id, type, metadata)
	VALUES (p_user_id, 'delete_data_requested', '{}'::jsonb);

	INSERT INTO data_deletion_receipts DEFAULT VALUES
	RETURNING id INTO receipt_id;

	PERFORM set_config('bounds.allow_user_deletion', 'on', true);
	DELETE FROM users WHERE id = p_user_id;
	RETURN receipt_id;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION delete_bounds_user(uuid) FROM PUBLIC;
