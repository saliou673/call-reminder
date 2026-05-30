---
name: Human Connection System
colors:
  surface: '#fdf9e9'
  surface-dim: '#dedacb'
  surface-bright: '#fdf9e9'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f8f4e4'
  surface-container: '#f2eede'
  surface-container-high: '#ece8d9'
  surface-container-highest: '#e6e3d3'
  on-surface: '#1c1c13'
  on-surface-variant: '#534434'
  inverse-surface: '#323126'
  inverse-on-surface: '#f5f1e1'
  outline: '#867461'
  outline-variant: '#d8c3ad'
  surface-tint: '#855300'
  primary: '#855300'
  on-primary: '#ffffff'
  primary-container: '#f59e0b'
  on-primary-container: '#613b00'
  inverse-primary: '#ffb95f'
  secondary: '#b02d29'
  on-secondary: '#ffffff'
  secondary-container: '#ff665c'
  on-secondary-container: '#690007'
  tertiary: '#904d00'
  on-tertiary: '#ffffff'
  tertiary-container: '#ff9837'
  on-tertiary-container: '#6a3700'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffddb8'
  primary-fixed-dim: '#ffb95f'
  on-primary-fixed: '#2a1700'
  on-primary-fixed-variant: '#653e00'
  secondary-fixed: '#ffdad6'
  secondary-fixed-dim: '#ffb4ac'
  on-secondary-fixed: '#410002'
  on-secondary-fixed-variant: '#8e1214'
  tertiary-fixed: '#ffdcc3'
  tertiary-fixed-dim: '#ffb77d'
  on-tertiary-fixed: '#2f1500'
  on-tertiary-fixed-variant: '#6e3900'
  background: '#fdf9e9'
  on-background: '#1c1c13'
  surface-variant: '#e6e3d3'
typography:
  display-lg:
    fontFamily: Playfair Display
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Playfair Display
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
  headline-md:
    fontFamily: Playfair Display
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  title-lg:
    fontFamily: DM Sans
    fontSize: 20px
    fontWeight: '700'
    lineHeight: 28px
  body-lg:
    fontFamily: DM Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: DM Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: DM Sans
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.05em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 8px
  margin-mobile: 20px
  gutter: 16px
  stack-sm: 8px
  stack-md: 16px
  stack-lg: 32px
---

## Brand & Style

L'identité visuelle de ce système de design repose sur la **bienveillance** et la **chaleur humaine**. Contrairement aux outils de CRM traditionnels qui privilégient l'efficacité froide, cette approche met l'accent sur l'empathie et la pérennité des relations personnelles. 

Le style combine un **minimalisme chaleureux** avec des éléments **tactiles doux**. L'interface doit respirer, utilisant des espaces généreux et une palette chromatique organique pour instaurer un sentiment de calme et de sécurité. L'objectif est de transformer le rappel d'une tâche en une opportunité de connexion sincère.

## Couleurs

La palette est conçue pour évoquer le confort d'un foyer et la vitalité des échanges humains.

- **Primaire (Ambre) :** Utilisée pour les actions positives, les rappels et l'énergie globale de l'application. Elle apporte une luminosité solaire.
- **Secondaire (Terre Cuite) :** Apporte une profondeur terreuse et artisanale. Utilisée pour les accents importants et les éléments de distinction.
- **Fond (Crème) :** Une base douce qui réduit la fatigue oculaire et renforce le caractère "papier" et personnel du carnet d'adresses.
- **Neutres :** Des gris teintés de chaud pour le texte et les bordures subtiles, évitant le noir pur pour maintenir la douceur visuelle.

## Typographie

Le contraste typographique est au cœur de l'expression narrative du système.

- **Playfair Display :** Utilisée pour les titres et les états émotionnels. Son élégance classique et ses empattements marqués évoquent la correspondance manuscrite et le soin apporté aux détails.
- **DM Sans :** Une police sans-serif moderne et lisible pour tout le contenu fonctionnel, garantissant une clarté parfaite même lors de lectures rapides sur mobile.

## Mise en page et Espacement

Le système utilise une **grille fluide** basée sur une unité de 8px, adaptée principalement aux interfaces mobiles. 

- **Marges :** Une marge de sécurité de 20px est appliquée sur les bords latéraux de l'écran pour éviter que le contenu ne paraisse étouffé.
- **Rythme Vertical :** Les éléments sont espacés par des multiples de 8px (stack-md de 16px par défaut) pour créer une hiérarchie visuelle claire et aérée.
- **Zones Tactiles :** Toutes les cibles interactives respectent une taille minimale de 48x48px pour garantir l'accessibilité et le confort d'utilisation.

## Élévation et Profondeur

La hiérarchie est construite par des **couches tonales** et des ombres portées extrêmement douces.

- **Surfaces :** Les cartes reposent sur le fond crème avec une élévation minimale. La distinction se fait par une bordure très fine (1px) de couleur ambre clair ou par une ombre diffuse.
- **Ombres :** Utilisation d'ombres "ambiantes" (0px 4px 20px) avec une opacité très faible (5-8%) teintée par la couleur secondaire pour éviter un rendu grisâtre.
- **Profondeur :** Les éléments de navigation comme les "Bottom Sheets" utilisent un flou d'arrière-plan (backdrop blur) léger pour maintenir le contexte tout en isolant l'action prioritaire.

## Formes

Le langage formel est défini par la rondeur et la générosité, bannissant les angles saillants pour renforcer l'aspect sécurisant de l'interface.

- **Rayons de courbure :** Le rayon standard est de 16px pour les composants de base. Les conteneurs plus larges (cartes de profil) utilisent un rayon de 24px (standard xl dans ce système).
- **Éléments Pilotes :** Les boutons d'action et les puces de sélection adoptent souvent des formes semi-circulaires pour inviter au toucher.

## Composants

### Cartes (Cards)
Les cartes sont le cœur de l'interface. Elles possèdent des coins arrondis (16px) et une bordure de 1px (#FDE68A). Le fond est soit blanc pur, soit un dérivé très léger du crème pour se détacher subtilement.

### Puces de sélection (Chips)
Utilisées pour les jours de la semaine et les étiquettes (tags). Elles changent de couleur de fond (Ambre vers Terre Cuite) lors de la sélection multiple, avec une transition fluide.

### Boutons d'Action (Action Buttons)
De larges boutons arrondis (24px) avec des icônes explicites pour les canaux de communication. Chaque bouton utilise une version adoucie de la couleur de la plateforme cible (ex: vert doux pour WhatsApp) mais harmonisée avec la palette ambre globale.

### Avatars & Badges
Les photos de profil sont circulaires. Un badge indicateur du canal de communication préféré (icône téléphone ou message) est superposé en bas à droite de l'avatar avec une bordure épaisse de la couleur du fond.

### Bottom Sheets
Les menus contextuels et formulaires de saisie rapide apparaissent depuis le bas de l'écran. Ils possèdent des coins supérieurs arrondis (32px) et une barre de saisie (handle) discrète pour souligner le geste de fermeture.

### Champs de Saisie
Les inputs utilisent un fond légèrement plus sombre que le fond de page pour créer un creux visuel, avec une étiquette flottante en DM Sans Medium.