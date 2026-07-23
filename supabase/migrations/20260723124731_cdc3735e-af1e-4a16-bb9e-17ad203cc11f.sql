
ALTER TABLE public.daily_puzzles
  ALTER COLUMN povezave_group_ids DROP NOT NULL,
  ALTER COLUMN timeline_item_ids DROP NOT NULL,
  ALTER COLUMN wend_puzzle_id DROP NOT NULL,
  ALTER COLUMN flux_board_id DROP NOT NULL,
  ALTER COLUMN zip_puzzle_id DROP NOT NULL;
