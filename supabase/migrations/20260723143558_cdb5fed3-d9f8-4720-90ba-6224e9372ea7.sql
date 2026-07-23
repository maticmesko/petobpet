UPDATE public.povezave_events
SET groups = '[
  {"level":1,"name":"SLOVENSKE REKE","category":"SLOVENSKE REKE","words":["SAVA","SOČA","MURA","KRKA"]},
  {"level":2,"name":"POHIŠTVO","category":"POHIŠTVO","words":["MIZA","OMARA","POSTELJA","KAVČ"]},
  {"level":3,"name":"SLOVENSKI VRHOVI","category":"SLOVENSKI VRHOVI","words":["KANIN","ŠKRLATICA","GRINTOVEC","STOL"]},
  {"level":4,"name":"SLOVENSKA PODJETJA","category":"SLOVENSKA PODJETJA","words":["GORENJE","LEK","MERCATOR","TRIGLAV"]}
]'::jsonb
WHERE id = 'dfd4c067-67ad-4c1e-a186-1ed417b852d4';