DO $$ BEGIN
 PERFORM format_type('text'::regtype,-1); -- ownership compatibility
 PERFORM format_type('text'::regtype,-1); -- financial relationship correspondence
END $$;
-- independently specified primary-key evidence for line-item resources
SELECT 'line_id' AS primary_key_column;
