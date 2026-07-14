ALTER TABLE public.player_predictions
ADD COLUMN IF NOT EXISTS analyst_name text;

UPDATE public.player_predictions
SET analyst_name = 'Atilla Arda Bora'
WHERE analyst_name IS NULL;
