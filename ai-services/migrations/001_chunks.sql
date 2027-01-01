BEGIN;

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS chunks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID NOT NULL,
  user_id UUID NOT NULL,
  page_number INTEGER NOT NULL CHECK (page_number > 0),
  content TEXT NOT NULL CHECK (length(btrim(content)) > 0),
  embedding VECTOR(384) NOT NULL
);

ALTER TABLE chunks
  ADD COLUMN IF NOT EXISTS user_id UUID;

ALTER TABLE chunks
  ALTER COLUMN user_id SET NOT NULL,
  ALTER COLUMN page_number SET NOT NULL,
  ALTER COLUMN embedding SET NOT NULL;

DO $$
DECLARE
  embedding_type TEXT;
BEGIN
  SELECT format_type(attribute.atttypid, attribute.atttypmod)
  INTO embedding_type
  FROM pg_attribute AS attribute
  WHERE attribute.attrelid = 'public.chunks'::regclass
    AND attribute.attname = 'embedding'
    AND NOT attribute.attisdropped;

  IF embedding_type <> 'vector(384)' THEN
    DROP INDEX IF EXISTS public.chunks_embedding_hnsw_idx;
    ALTER TABLE public.chunks
      ALTER COLUMN embedding TYPE VECTOR(384)
      USING embedding::VECTOR(384);
  END IF;
END;
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.chunks'::regclass
      AND conname = 'chunks_page_number_positive'
  ) THEN
    ALTER TABLE public.chunks
      ADD CONSTRAINT chunks_page_number_positive CHECK (page_number > 0);
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conrelid = 'public.chunks'::regclass
      AND conname = 'chunks_content_nonempty'
  ) THEN
    ALTER TABLE public.chunks
      ADD CONSTRAINT chunks_content_nonempty CHECK (length(btrim(content)) > 0);
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS chunks_user_document_idx
  ON chunks (user_id, document_id);

CREATE INDEX IF NOT EXISTS chunks_embedding_hnsw_idx
  ON chunks USING hnsw (embedding vector_cosine_ops);

COMMIT;
