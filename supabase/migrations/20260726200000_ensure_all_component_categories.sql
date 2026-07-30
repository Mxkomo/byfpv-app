begin;

-- The builder loads every route catalog to evaluate compatibility on selection
-- and detail pages. Keep its complete route registry present in the public
-- reference data, even when a category has no public component yet.
insert into public.component_categories (
  slug,
  name,
  description
)
values
  (
    'frame',
    'Châssis',
    'Structure mécanique du drone FPV.'
  ),
  (
    'propeller',
    'Hélice',
    'Hélice destinée à un moteur de drone FPV.'
  ),
  (
    'motor',
    'Moteur',
    'Moteur brushless destiné aux drones FPV.'
  ),
  (
    'battery',
    'Batterie',
    'Batterie d’alimentation du drone FPV.'
  ),
  (
    'esc',
    'ESC',
    'Contrôleur électronique de vitesse pour moteurs brushless.'
  ),
  (
    'flight-controller',
    'Contrôleur de vol',
    'Carte assurant le contrôle de vol du drone.'
  ),
  (
    'radio-receiver',
    'Récepteur radio',
    'Récepteur radio assurant la liaison avec la radiocommande.'
  ),
  (
    'video-transmitter',
    'Émetteur vidéo',
    'Émetteur vidéo destiné au retour vidéo FPV.'
  ),
  (
    'gps-module',
    'Module GPS',
    'Module de positionnement GPS destiné aux drones FPV.'
  ),
  (
    'buzzer',
    'Buzzer',
    'Avertisseur sonore destiné aux drones FPV.'
  ),
  (
    'fpv-camera',
    'Caméra FPV',
    'Caméra destinée au retour vidéo FPV.'
  ),
  (
    'video-antenna',
    'Antenne vidéo',
    'Antenne destinée à la liaison vidéo FPV.'
  )
on conflict (slug) do nothing;

commit;
