
ALTER TABLE public.vijuga_events DROP COLUMN word_pool;
ALTER TABLE public.vijuga_events DROP COLUMN grid_size;
ALTER TABLE public.vijuga_events ADD COLUMN grid text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.vijuga_events ADD COLUMN words jsonb NOT NULL DEFAULT '[]'::jsonb;
