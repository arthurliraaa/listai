-- Alerta de validade opcional por item: quantos dias antes avisar. Nulo = não avisar.
alter table public.items
  add column alert_days smallint default 7 check (alert_days between 0 and 365);
