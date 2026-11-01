# Supabase

Ce dossier contient les migrations SQL du projet ByFPV.

## Catalogue de composants

La table `public.component_categories` représente les familles de composants FPV
du catalogue, par exemple les catégories de moteurs, frames, contrôleurs de vol
ou batteries. Elle stocke un `slug` stable, un nom lisible et une description
optionnelle.

La table `public.components` représente les composants FPV publiables dans le
catalogue. Chaque composant appartient à une catégorie via `category_id`, possède
une marque, un modèle, un `slug`, une description optionnelle, une URL d'image
optionnelle, un prix optionnel et des spécifications techniques.

Le champ `price_cents` est un entier nullable exprimé en centimes. La devise
d'affichage prévue par l'application est l'EUR. Une valeur `null` signifie
qu'aucun prix n'est connu pour le composant. La contrainte
`components_price_cents_nonnegative_check` interdit les valeurs négatives tout
en conservant la possibilité de laisser le prix inconnu.

Le champ `specifications` utilise `jsonb` pour stocker des attributs techniques
qui varient selon les catégories de composants. Ce choix est volontairement
temporaire : il permet de démarrer simplement le catalogue sans créer trop tôt
des tables spécialisées pour chaque type de composant. La migration impose
uniquement que `specifications` soit toujours un objet JSON.

Le prix ne fait pas partie des spécifications techniques et ne participe à
aucune règle de compatibilité. Le résultat prix du builder n'est pas encore
implémenté.

La clé étrangère `components.category_id` référence
`component_categories.id` avec `ON DELETE RESTRICT`. Une catégorie contenant des
composants ne peut donc pas être supprimée accidentellement.

Les deux tables possèdent un champ `updated_at`. La fonction trigger
`public.set_updated_at()` met ce champ à `now()` avant chaque modification de
ligne.

## Sécurité RLS

Row Level Security est activé sur `public.component_categories` et
`public.components`.

Les rôles `anon` et `authenticated` reçoivent uniquement le droit `SELECT` sur
les deux tables. Les policies `SELECT` utilisent `USING (true)` pour autoriser
la lecture publique avec RLS actif.

Certains projets Supabase peuvent avoir des privilèges automatiques déjà
accordés aux rôles publics. Un `GRANT SELECT` n'enlève pas les privilèges
existants : il ajoute seulement `SELECT` si nécessaire. La migration corrective
`restrict_catalog_public_privileges` révoque donc tous les privilèges de `anon`
et `authenticated` sur les deux tables du catalogue, puis réaccorde uniquement
`SELECT`.

Aucune policy publique n'autorise `INSERT`, `UPDATE` ou `DELETE`. Les écritures
seront réservées à une future interface d'administration.

Cette migration ne contient aucune donnée de démonstration, aucune catégorie et
aucun composant.

## Examiner la migration

Avant application, relire le fichier SQL dans `supabase/migrations/` et vérifier
dans cet ordre :

- création de `component_categories` ;
- création de `components` et de sa clé étrangère ;
- contraintes `CHECK` ;
- index ;
- fonction et triggers `updated_at` ;
- activation RLS ;
- policies de lecture publique.

## Application manuelle ultérieure

Pour appliquer la migration plus tard avec Supabase :

1. Ouvrir le fichier SQL de migration.
2. Relire entièrement son contenu.
3. Ouvrir le SQL Editor du projet Supabase.
4. Coller le SQL.
5. Exécuter la requête.
6. Lancer les requêtes de vérification ci-dessous.

Ne pas ajouter de clé, d'URL projet ou de valeur d'environnement dans ce dossier.

## Requêtes de vérification

Vérifier l'existence des tables :

```sql
select table_schema, table_name
from information_schema.tables
where table_schema = 'public'
  and table_name in ('component_categories', 'components')
order by table_name;
```

Vérifier que RLS est activé :

```sql
select schemaname, tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('component_categories', 'components')
order by tablename;
```

Lister les policies :

```sql
select schemaname, tablename, policyname, cmd, roles
from pg_policies
where schemaname = 'public'
  and tablename in ('component_categories', 'components')
order by tablename, policyname;
```

Vérifier les droits accordés aux rôles publics :

```sql
select grantee, table_schema, table_name, privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('component_categories', 'components')
  and grantee in ('anon', 'authenticated')
order by table_name, grantee, privilege_type;
```

Le résultat attendu est exactement quatre lignes : un privilège `SELECT` pour
`anon` et un privilège `SELECT` pour `authenticated` sur chacune des deux tables.

Vérifier les contraintes principales :

```sql
select
  conrelid::regclass as table_name,
  conname as constraint_name,
  contype as constraint_type
from pg_constraint
where conrelid in (
  'public.component_categories'::regclass,
  'public.components'::regclass
)
order by table_name::text, constraint_name;
```

## Données fictives de démonstration

Le fichier `supabase/seed.sql` contient uniquement des données fictives pour
initialiser les catégories `frame`, `propeller`, `motor`, `battery`, `buzzer`,
`esc`, `flight-controller`, `radio-receiver`, `video-transmitter`,
`fpv-camera`, `video-antenna` et `gps-module` avec quelques composants de
démonstration. Ces données servent à tester le catalogue pendant le
développement et ne doivent pas être considérées comme un catalogue commercial
réel.

Les prix `price_cents` du seed sont des montants fictifs de démonstration en
centimes d'euro. Ils ne représentent aucun prix marchand réel.

Le seed est réexécutable. Il utilise `ON CONFLICT` pour mettre à jour la
catégorie et les composants de démonstration existants sans créer de doublons.

Les frontières catalogue applicatives exposent ce prix sous la forme
`priceCents: number | null` à côté des métadonnées génériques du composant. Elles
ne convertissent pas ce montant en euros, ne le formatent pas et ne remplacent
pas `null` par zéro.

Avant application, examiner le fichier :

```bash
cat supabase/seed.sql
```

Pour appliquer le seed plus tard avec Supabase :

1. Ouvrir `supabase/seed.sql`.
2. Relire entièrement son contenu.
3. Ouvrir le SQL Editor du projet Supabase.
4. Coller le SQL.
5. Exécuter la requête.
6. Lancer les requêtes de vérification ci-dessous.

L'exécution dans le SQL Editor utilise le rôle administratif du projet. Cela ne
remet pas en cause les droits publics des rôles `anon` et `authenticated`, qui
restent limités à `SELECT`.

Vérifier le nombre de composants pour la catégorie `frame` :

```sql
select
  c.slug as category_slug,
  count(component.id) as component_count
from public.component_categories c
left join public.components component on component.category_id = c.id
where c.slug = 'frame'
group by c.slug;
```

Vérifier le nombre de composants fictifs par catégorie de démonstration :

```sql
select
  c.slug as category_slug,
  count(component.id) as component_count
from public.component_categories c
left join public.components component
  on component.category_id = c.id
where c.slug in (
  'battery',
  'buzzer',
  'esc',
  'flight-controller',
  'fpv-camera',
  'frame',
  'gps-module',
  'motor',
  'propeller',
  'radio-receiver',
  'video-antenna',
  'video-transmitter'
)
group by c.slug
order by c.slug;
```

Après application du seed complet, le résultat attendu est :

- `battery` : 6 ;
- `buzzer` : 6 ;
- `esc` : 6 ;
- `flight-controller` : 6 ;
- `fpv-camera` : 6 ;
- `frame` : 6 ;
- `gps-module` : 6 ;
- `motor` : 6 ;
- `propeller` : 6 ;
- `radio-receiver` : 6 ;
- `video-antenna` : 6 ;
- `video-transmitter` : 6.

Vérifier les slugs de démonstration :

```sql
select slug, brand, model
from public.components
where slug like 'byfpv-demo-frame-%'
order by slug;
```

## Catégorie propeller

La catégorie `propeller` contient uniquement six hélices fictives `ByFPV Demo`.
Elles ne représentent pas des produits commerciaux et leurs slugs utilisent le
préfixe `byfpv-demo-propeller-`.

Les spécifications techniques des hélices utilisent les champs suivants :

- `diameter_inches` : diamètre de l'hélice en pouces ;
- `pitch_inches` : pas de l'hélice en pouces ;
- `blade_count` : nombre de pales ;
- `shaft_hole_mm` : diamètre du trou d'axe en millimètres ;
- `hub_thickness_mm` : épaisseur du moyeu en millimètres ;
- `material` : matériau fictif mais plausible ;
- `mount_type` : type de montage ;
- `propeller_weight_grams` : poids d'une hélice en grammes.

Le poids des hélices est exprimé pour une seule hélice. Le résultat du builder
utilise quatre hélices pour représenter un quadricoptère.

Le champ `diameter_inches` servira plus tard à comparer la taille de l'hélice
avec `max_prop_size_inches` d'une frame. Aucune règle de compatibilité n'est
encore implémentée dans cette étape.

Lister les hélices fictives :

```sql
select
  slug,
  brand,
  model,
  specifications
from public.components
where slug like 'byfpv-demo-propeller-%'
order by slug;
```

Supprimer uniquement les données de démonstration si nécessaire :

```sql
delete from public.components
where slug like 'byfpv-demo-frame-%';

delete from public.component_categories
where slug = 'frame'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

Supprimer uniquement les hélices fictives, sans supprimer les frames :

```sql
delete from public.components
where slug like 'byfpv-demo-propeller-%';

delete from public.component_categories
where slug = 'propeller'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

## Catégorie motor

La catégorie `motor` contient uniquement six moteurs brushless fictifs
`ByFPV Demo`. Ils ne représentent pas des produits commerciaux et leurs slugs
utilisent le préfixe `byfpv-demo-motor-`.

Les spécifications techniques des moteurs utilisent les champs suivants :

- `stator_width_mm` : largeur du stator en millimètres ;
- `stator_height_mm` : hauteur du stator en millimètres ;
- `kv` : constante de vitesse du moteur ;
- `mount_pattern_mm` : motif de montage du moteur en millimètres ;
- `propeller_mount_type` : type de montage d'hélice compatible avec le moteur ;
- `shaft_diameter_mm` : diamètre de l'arbre de fixation de l'hélice en
  millimètres (côté hélice : 5 pour un arbre M5), pas l'arbre interne du
  rotor quand la page donne les deux ;
- `motor_weight_grams` : poids du moteur en grammes ;
- `min_battery_cells` : nombre minimal de cellules batterie ;
- `max_battery_cells` : nombre maximal de cellules batterie.

Le champ `mount_pattern_mm` servira plus tard à comparer le moteur avec
`motor_mount_patterns_mm` d'une frame. Le champ `propeller_mount_type` servira
plus tard à comparer le moteur avec `mount_type` d'une hélice. Aucune règle
frame-moteur ou moteur-hélice n'est encore implémentée.

Lister les moteurs fictifs :

```sql
select
  slug,
  brand,
  model,
  specifications
from public.components
where slug like 'byfpv-demo-motor-%'
order by slug;
```

Supprimer uniquement les moteurs fictifs, sans supprimer les frames ni les
hélices :

```sql
delete from public.components
where slug like 'byfpv-demo-motor-%';

delete from public.component_categories
where slug = 'motor'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

## Catégorie battery

La catégorie `battery` contient uniquement six batteries LiPo fictives
`ByFPV Demo`. Elles ne représentent pas des produits commerciaux et leurs slugs
utilisent le préfixe `byfpv-demo-battery-`.

Les spécifications techniques des batteries utilisent les champs suivants :

- `chemistry` : chimie de la batterie ;
- `cell_count` : nombre de cellules ;
- `capacity_mah` : capacité en milliampères-heures ;
- `continuous_discharge_c` : taux de décharge continu ;
- `burst_discharge_c` : taux de décharge en pointe ;
- `connector_type` : type de connecteur ;
- `battery_weight_grams` : poids de la batterie en grammes.

La règle interne `burst_discharge_c >= continuous_discharge_c` permet de garder
des données cohérentes. Le champ `cell_count` est utilisé par les règles de
compatibilité fondées sur une plage de cellules, dont la règle batterie-buzzer.

La règle batterie-buzzer maintenant implémentée vérifie uniquement :

```text
battery.cell_count >= buzzer.min_battery_cells &&
battery.cell_count <= buzzer.max_battery_cells
```

Les comparaisons sont numériques et inclusives : les limites minimale et
maximale exactes sont compatibles. Les résultats sont distingués par des codes
métier structurés pour une batterie dans la plage, sous le minimum ou au-dessus
du maximum. Les messages ne servent jamais d'identifiants logiques.

Dans le builder, cette règle est utilisée pour l'étape `Buzzer` et ajoute la
relation `Batterie - Buzzer` au résultat global lorsqu'un buzzer compatible est
sélectionné. Un changement de batterie, ou d'un composant amont qui réinitialise
la batterie, efface le buzzer sélectionné. Les changements d'ESC, de contrôleur
de vol, de récepteur radio, de VTX, de GPS, de caméra FPV ou d'antenne vidéo
conservent le buzzer.

Lister les batteries fictives :

```sql
select
  slug,
  brand,
  model,
  specifications
from public.components
where slug like 'byfpv-demo-battery-%'
order by slug;
```

Supprimer uniquement les batteries fictives, sans supprimer les autres
catégories :

```sql
delete from public.components
where slug like 'byfpv-demo-battery-%';

delete from public.component_categories
where slug = 'battery'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

## Catégorie buzzer

La catégorie `buzzer` contient uniquement six buzzers autonomes fictifs
`ByFPV Demo`. Ils ne représentent pas des produits commerciaux et leurs slugs
utilisent le préfixe `byfpv-demo-buzzer-`.

Les spécifications techniques des buzzers utilisent les champs suivants :

- `buzzer_type` : type de buzzer autonome ;
- `power_source` : source d'alimentation ;
- `min_battery_cells` : nombre minimal de cellules batterie ;
- `max_battery_cells` : nombre maximal de cellules batterie ;
- `control_interface` : interface de commande déclarée ;
- `self_powered` : indique si le buzzer possède sa propre alimentation de
  secours ;
- `backup_battery_capacity_mah` : capacité de la batterie de secours en
  milliampères-heures ;
- `backup_runtime_minutes` : autonomie de secours en minutes ;
- `sound_level_db` : niveau sonore en décibels ;
- `lost_model_alarm_supported` : prise en charge de l'alarme de modèle perdu ;
- `low_voltage_alarm_supported` : prise en charge de l'alarme de tension basse ;
- `mounting_style` : style de montage ;
- `buzzer_weight_grams` : poids du buzzer en grammes.

La règle interne `max_battery_cells >= min_battery_cells` permet de garder des
données de démonstration cohérentes.

Les six fixtures sont autonomes et possèdent une batterie de secours. Le champ
`control_interface` vaut actuellement `Flight controller buzzer pad` pour les
six buzzers. Cette interface de commande reste descriptive, car le schéma des
contrôleurs de vol ne modélise pas encore de capacité de sortie buzzer dédiée.
La capacité de secours, l'autonomie, le niveau sonore, le montage et les
alarmes restent descriptifs.

La règle batterie-buzzer maintenant implémentée utilise uniquement le nombre de
cellules :

```text
battery.cell_count >= buzzer.min_battery_cells &&
battery.cell_count <= buzzer.max_battery_cells
```

Les comparaisons sont numériques et inclusives : les limites minimale et
maximale exactes sont compatibles. Les trois résultats sont distingués par des
codes métier structurés : batterie dans la plage, batterie sous le minimum et
batterie au-dessus du maximum. Les messages ne servent jamais d'identifiants
logiques.

La règle ne vérifie aucun autre champ batterie ou buzzer : la capacité de la
batterie, sa décharge, son connecteur et son poids sont ignorés, tout comme le
type de buzzer, la source d'alimentation, `control_interface`, la batterie de
secours, l'autonomie, le niveau sonore, les alarmes, le montage et le poids du
buzzer. `control_interface` reste descriptif. Aucune règle FC-buzzer n'est
implémentée et aucune capacité de sortie buzzer dédiée n'est modélisée sur le
contrôleur de vol.

Les buzzers sont affichés dans `/components` et intégrés au builder. Le builder
utilise uniquement la règle batterie-buzzer pour cette étape : les options
incompatibles restent visibles, expliquées et désactivées, puis la relation
`Batterie - Buzzer` est ajoutée au résultat global lorsqu'un buzzer compatible
est sélectionné. Aucune règle FC-buzzer n'est utilisée ou affichée. Le buzzer
dépend uniquement de la batterie : changer l'ESC, le contrôleur de vol, le
récepteur radio, le VTX, le GPS, la caméra FPV ou l'antenne vidéo conserve le
buzzer, tandis que changer la batterie ou un composant qui la réinitialise
efface le buzzer. Les autres propriétés du buzzer restent descriptives.

Lister les buzzers fictifs :

```sql
select
  slug,
  brand,
  model,
  specifications
from public.components
where slug like 'byfpv-demo-buzzer-%'
order by slug;
```

Supprimer uniquement les buzzers fictifs, sans supprimer les autres catégories :

```sql
delete from public.components
where slug like 'byfpv-demo-buzzer-%';

delete from public.component_categories
where slug = 'buzzer'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

## Catégorie esc

La catégorie `esc` contient uniquement six ESC 4-en-1 fictifs `ByFPV Demo`.
Ils ne représentent pas des produits commerciaux et leurs slugs utilisent le
préfixe `byfpv-demo-esc-`.

Les spécifications techniques des ESC utilisent les champs suivants :

- `esc_type` : type d'ESC, par exemple `4-in-1` ;
- `motor_output_count` : nombre de sorties moteur ;
- `continuous_current_amps` : courant continu maximal en ampères ;
- `burst_current_amps` : courant en pointe maximal en ampères ;
- `min_battery_cells` : nombre minimal de cellules batterie ;
- `max_battery_cells` : nombre maximal de cellules batterie ;
- `mount_pattern_mm` : motif de montage en millimètres ;
- `firmware` : firmware prévu pour l'ESC ;
- `power_connector_type` : type de connecteur d'alimentation ;
- `power_connector_mounting` (optionnel) : `pigtail` (prise au bout d'un câble
  soudé, remplaçable : une autre prise batterie donne un avertissement « prise à
  remplacer ») ou `board` (prise intégrée à la carte, reste incompatible) ;
  absent ou null = inconnu, traité comme non remplaçable ;
- `esc_weight_grams` : poids de l'ESC en grammes.

Les règles internes `burst_current_amps >= continuous_current_amps` et
`max_battery_cells >= min_battery_cells` permettent de garder des données de
démonstration cohérentes.

Les limites de cellules serviront plus tard à comparer un ESC avec une batterie.
Aucune compatibilité ESC n'est encore implémentée. Les ESC ne sont pas encore
affichés dans l'interface à cette étape.

Lister les ESC fictifs :

```sql
select
  slug,
  brand,
  model,
  specifications
from public.components
where slug like 'byfpv-demo-esc-%'
order by slug;
```

Supprimer uniquement les ESC fictifs, sans supprimer les autres catégories :

```sql
delete from public.components
where slug like 'byfpv-demo-esc-%';

delete from public.component_categories
where slug = 'esc'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

## Catégorie flight-controller

La catégorie `flight-controller` contient uniquement six contrôleurs de vol
fictifs `ByFPV Demo`. Ils ne représentent pas des produits commerciaux et leurs
slugs utilisent le préfixe `byfpv-demo-fc-`.

Les spécifications techniques des contrôleurs de vol utilisent les champs
suivants :

- `controller_type` : type de contrôleur de vol ;
- `mcu` : microcontrôleur ;
- `gyro` : gyroscope ;
- `uart_count` : nombre d'UART disponibles ;
- `motor_output_count` : nombre de sorties moteur ;
- `min_battery_cells` : nombre minimal de cellules batterie ;
- `max_battery_cells` : nombre maximal de cellules batterie ;
- `mount_pattern_mm` : motif de montage en millimètres ;
- `firmware` : firmware prévu pour le contrôleur ;
- `has_osd` : présence d'un OSD ;
- `blackbox_storage_mb` : stockage blackbox en mégaoctets ;
- `has_barometer` : présence d'un baromètre ;
- `fc_weight_grams` : poids du contrôleur de vol en grammes.

La règle interne `max_battery_cells >= min_battery_cells` permet de garder des
données de démonstration cohérentes.

Le champ `mount_pattern_mm` et `motor_output_count` participent à la
compatibilité avec un ESC. Les limites de cellules participent à la
compatibilité avec une batterie.

Le champ `uart_count` participe aux règles directes FC-récepteur, FC-VTX et
FC-GPS, ainsi qu'aux règles agrégées de budget UART FC-récepteur-VTX et
FC-récepteur-VTX-GPS. Ces règles utilisent des codes métier structurés ; leurs
messages ne servent jamais d'identifiants logiques. Dans le builder, le
résultat agrégé FC-récepteur-VTX-GPS remplace le résultat FC-récepteur-VTX
lorsqu'un module GPS compatible est sélectionné, sans dupliquer la règle
directe FC-GPS dans les résultats.

Lister les contrôleurs de vol fictifs :

```sql
select
  slug,
  brand,
  model,
  specifications
from public.components
where slug like 'byfpv-demo-fc-%'
order by slug;
```

Supprimer uniquement les contrôleurs de vol fictifs, sans supprimer les autres
catégories :

```sql
delete from public.components
where slug like 'byfpv-demo-fc-%';

delete from public.component_categories
where slug = 'flight-controller'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

## Catégorie gps-module

La catégorie `gps-module` contient uniquement six modules GPS fictifs
`ByFPV Demo`. Ils ne représentent pas des produits commerciaux et leurs slugs
utilisent le préfixe `byfpv-demo-gps-`.

Les spécifications techniques des modules GPS utilisent les champs suivants :

- `module_type` : type de module GPS ;
- `fc_connection` : interface de connexion au contrôleur de vol ;
- `uart_count_required` : nombre d'UART nécessaires ;
- `supported_constellations` : constellations prises en charge ;
- `update_rate_hz` : fréquence de mise à jour en hertz ;
- `position_accuracy_meters` : précision de position en mètres ;
- `cold_start_time_seconds` : durée de démarrage à froid en secondes ;
- `hot_start_time_seconds` : durée de démarrage à chaud en secondes ;
- `min_input_voltage_volts` : tension d'entrée minimale en volts ;
- `max_input_voltage_volts` : tension d'entrée maximale en volts ;
- `compass_supported` : présence d'un compas ;
- `antenna_type` : type d'antenne GPS ;
- `gps_weight_grams` : poids du module GPS en grammes.

La règle interne
`max_input_voltage_volts >= min_input_voltage_volts` permet de garder des
données de démonstration cohérentes.

Le champ `uart_count_required` participe à la compatibilité avec le contrôleur
de vol. Le champ `fc_connection` vaut actuellement `UART` pour les six
fixtures. Le compas reste descriptif tant qu'aucun bus I2C ou autre liaison de
compas n'est modélisé. Les constellations, la précision, les temps de
démarrage, la fréquence de mise à jour, la plage de tension et le type
d'antenne restent descriptifs.

Les compatibilités GPS maintenant implémentées sont :

1. Règle directe FC-GPS :

```text
flightController.uart_count >= gpsModule.uart_count_required
```

2. Règle agrégée UART :

```text
flightController.uart_count >=
  radioReceiver.uart_count_required +
  videoTransmitter.uart_count_required +
  gpsModule.uart_count_required
```

Les comparaisons sont numériques et inclusives : une égalité exacte est
compatible. Le restant UART retourné par les règles peut être positif, nul ou
négatif. Les règles utilisent des codes métier structurés et aucun message ne
sert d'identifiant logique.

La nouvelle règle agrégée complète, sans les remplacer, les règles existantes
FC-récepteur, FC-VTX, FC-récepteur-VTX et FC-GPS. Le builder utilise la règle
agrégée à quatre composants afin d'éviter des résultats UART contradictoires ou
dupliqués : lorsqu'un module GPS compatible est sélectionné, le résultat UART à
quatre composants remplace le résultat à trois composants. La règle directe
FC-GPS reste implémentée dans le domaine métier, mais elle n'est pas dupliquée
dans les résultats du builder. Les modules GPS sont affichés dans `/components`
et intégrés au builder. Les autres propriétés GPS restent descriptives.

Lister les modules GPS fictifs :

```sql
select
  slug,
  brand,
  model,
  specifications
from public.components
where slug like 'byfpv-demo-gps-%'
order by slug;
```

Supprimer uniquement les modules GPS fictifs, sans supprimer les autres
catégories :

```sql
delete from public.components
where slug like 'byfpv-demo-gps-%';

delete from public.component_categories
where slug = 'gps-module'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

## Catégorie radio-receiver

La catégorie `radio-receiver` contient uniquement six récepteurs radio fictifs
`ByFPV Demo`. Ils ne représentent pas des produits commerciaux et leurs slugs
utilisent le préfixe `byfpv-demo-rx-`.

Les spécifications techniques des récepteurs radio utilisent les champs
suivants :

- `receiver_type` : type de récepteur ;
- `radio_protocol` : protocole radio fictif ;
- `frequency_band` : bande de fréquence ;
- `fc_connection` : interface de connexion au contrôleur de vol ;
- `uart_count_required` : nombre d'UART nécessaires ;
- `telemetry_supported` : support de la télémétrie ;
- `diversity_type` : type de diversité radio ;
- `antenna_count` : nombre d'antennes ;
- `min_input_voltage_volts` : tension d'entrée minimale en volts ;
- `max_input_voltage_volts` : tension d'entrée maximale en volts ;
- `failsafe_supported` : support du failsafe ;
- `receiver_weight_grams` : poids du récepteur en grammes.

La règle interne
`max_input_voltage_volts >= min_input_voltage_volts` permet de garder des
données de démonstration cohérentes.

Le champ `uart_count_required` participe à la compatibilité directe
FC-récepteur et aux règles agrégées de budget UART FC-récepteur-VTX et
FC-récepteur-VTX-GPS. Le champ `fc_connection` reste descriptif dans ces règles.
Les champs `radio_protocol` et `frequency_band` serviront plus tard à vérifier
la compatibilité avec un émetteur radio. Dans le builder, la règle agrégée
FC-récepteur-VTX-GPS est utilisée pour le module GPS et remplace le résultat
UART FC-récepteur-VTX lorsqu'un GPS compatible est sélectionné.

Lister les récepteurs radio fictifs :

```sql
select
  slug,
  brand,
  model,
  specifications
from public.components
where slug like 'byfpv-demo-rx-%'
order by slug;
```

Supprimer uniquement les récepteurs radio fictifs, sans supprimer les autres
catégories :

```sql
delete from public.components
where slug like 'byfpv-demo-rx-%';

delete from public.component_categories
where slug = 'radio-receiver'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

## Catégorie video-transmitter

La catégorie `video-transmitter` contient uniquement six émetteurs vidéo
fictifs `ByFPV Demo`. Ils ne représentent pas des produits commerciaux et leurs
slugs utilisent le préfixe `byfpv-demo-vtx-`.

Les spécifications techniques des VTX utilisent les champs suivants :

- `transmitter_type` : type d'émetteur vidéo ;
- `video_system` : système vidéo, par exemple analogique ou numérique ;
- `frequency_band` : bande de fréquence ;
- `channel_count` : nombre de canaux disponibles ;
- `min_battery_cells` : nombre minimal de cellules batterie ;
- `max_battery_cells` : nombre maximal de cellules batterie ;
- `max_output_power_mw` : puissance de sortie maximale en milliwatts ;
- `fc_connection` : interface de connexion au contrôleur de vol ;
- `uart_count_required` : nombre d'UART nécessaires ;
- `antenna_connector` : type de connecteur d'antenne ;
- `pit_mode_supported` : support du mode pit ;
- `microphone_supported` : support d'un microphone ;
- `vtx_weight_grams` : poids de l'émetteur vidéo en grammes.

La règle interne `max_battery_cells >= min_battery_cells` permet de garder des
données de démonstration cohérentes.

Les compatibilités VTX déjà implémentées sont :

1. Batterie-VTX : `battery.cell_count` compris entre
   `videoTransmitter.min_battery_cells` et
   `videoTransmitter.max_battery_cells`.
2. FC-VTX : `flightController.uart_count >=
   videoTransmitter.uart_count_required`.
3. Budget UART cumulé FC-récepteur-VTX :
   `flightController.uart_count >= radioReceiver.uart_count_required +
   videoTransmitter.uart_count_required`.
4. Budget UART cumulé FC-récepteur-VTX-GPS :
   `flightController.uart_count >= radioReceiver.uart_count_required +
   videoTransmitter.uart_count_required + gpsModule.uart_count_required`.
5. VTX-caméra FPV : `videoTransmitter.video_system ===
   fpvCamera.video_system`.
6. VTX-antenne vidéo :
   `videoTransmitter.frequency_band === videoAntenna.frequency_band` et
   `videoTransmitter.antenna_connector === videoAntenna.connector_type`.

Le contrôle cumulé évite un faux positif pair-à-pair. Par exemple, un
contrôleur de vol avec 2 UART peut sembler compatible directement avec un
récepteur nécessitant 2 UART et directement avec un VTX nécessitant 2 UART.
Mais la consommation totale est alors de 4 UART, ce qui rend la configuration
globale incompatible avec ce contrôleur de vol.

Le projet ne modélise toujours pas l'affectation à des ports UART nommés. La
règle à quatre composants ajoute le GPS au budget UART cumulé et complète, sans
les remplacer, les règles FC-récepteur, FC-VTX, FC-récepteur-VTX et FC-GPS. Le
builder utilise ce résultat à quatre composants lorsqu'un module GPS compatible
est sélectionné et n'affiche alors plus le résultat UART à trois composants. La
règle VTX-caméra FPV vérifie uniquement le système vidéo et elle est utilisée
par le builder. Elle ne vérifie pas la résolution, le frame rate, le ratio
d'image, la plage de tension, la fixation mécanique ou une compatibilité
frame-caméra. La règle VTX-antenne vidéo vérifie uniquement la bande de
fréquence et le connecteur d'antenne ; elle est utilisée par le builder et peut
exposer deux raisons lors d'une double incompatibilité. Les VTX sont affichés
dans `/components` et intégrés au builder.

Lister les VTX fictifs :

```sql
select
  slug,
  brand,
  model,
  specifications
from public.components
where slug like 'byfpv-demo-vtx-%'
order by slug;
```

Supprimer uniquement les VTX fictifs, sans supprimer les autres catégories :

```sql
delete from public.components
where slug like 'byfpv-demo-vtx-%';

delete from public.component_categories
where slug = 'video-transmitter'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

## Catégorie fpv-camera

La catégorie `fpv-camera` contient uniquement six caméras FPV fictives
`ByFPV Demo`. Elles ne représentent pas des produits commerciaux et leurs slugs
utilisent le préfixe `byfpv-demo-camera-`.

Les spécifications techniques des caméras FPV utilisent les champs suivants :

- `camera_type` : type de caméra ;
- `video_system` : système vidéo, par exemple analogique ou numérique ;
- `sensor_type` : type de capteur ;
- `aspect_ratio` : format d'image ;
- `video_resolution` : résolution vidéo ;
- `frame_rate_fps` : fréquence d'image en images par seconde ;
- `field_of_view_degrees` : champ de vision en degrés ;
- `min_input_voltage_volts` : tension d'entrée minimale en volts ;
- `max_input_voltage_volts` : tension d'entrée maximale en volts ;
- `camera_format` : format mécanique de la caméra ;
- `camera_width_mm` : largeur de la caméra en millimètres ;
- `low_light_supported` : support des faibles luminosités ;
- `camera_weight_grams` : poids de la caméra en grammes.

La règle interne `max_input_voltage_volts >= min_input_voltage_volts` permet de
garder des données de démonstration cohérentes.

Le champ `video_system` est utilisé par la compatibilité VTX-caméra FPV avec la
règle `videoTransmitter.video_system === fpvCamera.video_system`.

Les champs `camera_format` et `camera_width_mm` serviront plus tard à une
compatibilité frame-caméra. Cette compatibilité mécanique nécessitera d'abord
de modéliser les dimensions de montage caméra acceptées dans les frames. La
plage de tension reste descriptive tant que la source d'alimentation et les
rails disponibles ne sont pas modélisés.

Cette première règle caméra ne vérifie que le système vidéo. Elle ne vérifie
pas la résolution, le frame rate, le ratio d'image, la plage de tension, la
fixation mécanique ou une compatibilité frame-caméra. Elle est utilisée par le
builder. Les caméras FPV sont affichées dans `/components` et intégrées au
builder.

Lister les caméras fictives :

```sql
select
  slug,
  brand,
  model,
  specifications
from public.components
where slug like 'byfpv-demo-camera-%'
order by slug;
```

Supprimer uniquement les caméras fictives, sans supprimer les autres
catégories :

```sql
delete from public.components
where slug like 'byfpv-demo-camera-%';

delete from public.component_categories
where slug = 'fpv-camera'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

## Catégorie video-antenna

La catégorie `video-antenna` contient uniquement six antennes vidéo fictives
`ByFPV Demo`. Elles ne représentent pas des produits commerciaux et leurs slugs
utilisent le préfixe `byfpv-demo-antenna-`.

Les spécifications techniques des antennes vidéo utilisent les champs suivants :

- `antenna_type` : type d'antenne ;
- `frequency_band` : bande de fréquence ;
- `polarization` : polarisation de l'antenne ;
- `connector_type` : type de connecteur vidéo ;
- `gain_dbi` : gain en dBi ;
- `impedance_ohms` : impédance en ohms ;
- `vswr` : rapport d'ondes stationnaires ;
- `max_input_power_watts` : puissance d'entrée maximale en watts ;
- `cable_length_mm` : longueur de câble en millimètres ;
- `antenna_length_mm` : longueur de l'antenne en millimètres ;
- `mounting_style` : style de montage ;
- `weather_resistant` : résistance aux intempéries ;
- `antenna_weight_grams` : poids de l'antenne en grammes.

La règle interne `vswr >= 1` permet de garder des données de démonstration
cohérentes.

Les champs `frequency_band` et `connector_type` sont utilisés par la
compatibilité VTX-antenne vidéo. La règle implémentée exige simultanément :

```text
videoTransmitter.frequency_band === videoAntenna.frequency_band
```

et :

```text
videoTransmitter.antenna_connector === videoAntenna.connector_type
```

Les deux conditions doivent être vraies. La comparaison est stricte, sensible à
la casse, sans alias ni normalisation automatique. La règle peut signaler
séparément une incompatibilité de bande et une incompatibilité de connecteur ;
une double incompatibilité produit deux raisons.

La polarisation reste descriptive tant qu'aucune antenne de réception ou paire
d'antennes n'est modélisée. Le gain, la puissance admissible, l'impédance et le
VSWR restent descriptifs dans cette première version et ne participent pas à
cette règle. Aucune compatibilité avec une antenne de réception n'est modélisée.
Cette règle est utilisée par le builder et une double incompatibilité peut
afficher deux raisons.

Les antennes vidéo sont affichées dans `/components` et intégrées au builder.

Lister les antennes fictives :

```sql
select
  slug,
  brand,
  model,
  specifications
from public.components
where slug like 'byfpv-demo-antenna-%'
order by slug;
```

Supprimer uniquement les antennes fictives, sans supprimer les autres
catégories :

```sql
delete from public.components
where slug like 'byfpv-demo-antenna-%';

delete from public.component_categories
where slug = 'video-antenna'
  and not exists (
    select 1
    from public.components
    where components.category_id = component_categories.id
  );
```

Ne pas ajouter de vraie clé, d'URL projet ou de valeur de `.env.local` dans ce
fichier.
