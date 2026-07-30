begin;

insert into public.component_categories (
  slug,
  name,
  description
)
values
  (
    'fc-esc-stack',
    'Stack FC + ESC',
    'Ensemble comprenant un contrôleur de vol et un ESC.'
  ),
  (
    'flight-controller',
    'Contrôleur de vol',
    'Carte assurant le contrôle de vol du drone.'
  ),
  (
    'esc',
    'ESC',
    'Contrôleur électronique de vitesse pour moteurs brushless.'
  ),
  (
    'motor',
    'Moteur',
    'Moteur brushless destiné aux drones FPV.'
  ),
  (
    'frame',
    'Châssis',
    'Structure mécanique du drone FPV.'
  ),
  (
    'battery',
    'Batterie',
    'Batterie d’alimentation du drone FPV.'
  ),
  (
    'propeller',
    'Hélice',
    'Hélice destinée à un moteur de drone FPV.'
  )
on conflict (slug) do nothing;

commit;
