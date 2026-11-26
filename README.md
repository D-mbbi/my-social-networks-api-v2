![My Social Networks API v2.0.0 Banner](https://via.placeholder.com/1200x260/1877F2/FFFFFF?text=My+Social+Networks+API+v2.0.0+%7C+Node.js+%26+Express)

# My Social Networks API (v2.0.0)

Bienvenue sur le dépôt officiel de **My Social Networks API v2.0.0** !  
Ce projet met en place le service backend permettant de gérer des événements, des groupes, des discussions, des albums photos, des sondages, une billetterie, une liste de courses partagée et un module de covoiturage.

> **Outils utilisés :** Ce projet utilise **Node.js** 26.13.1, **Express** 5 et **Postman**.

---

## Documentation de l'API (Postman)

* **Documentation en ligne publiée sur Postman :** [Consulter la documentation My Social Networks API v2.0.0](https://documenter.getpostman.com/view/41481436/2sBYPv5ZFV)
* **Collection locale à importer :** `postman/My_Social_Networks_API_v2.0.0.postman_collection.json`
* **Environnement local :** `postman/Local_Environment.postman_environment.json`


---

## Fonctionnalités de l'API 

* **Utilisateurs (`/api/v2/users`)** : créer, consulter, modifier, rechercher et supprimer des comptes utilisateurs. Chaque adresse e-mail doit être unique (pas deux comptes avec le même e-mail).
* **Événements (`/api/v2/events`)** : créer rapidement un événement (nom, description, dates de début et de fin, lieu, photo de couverture, visibilité *publique* ou *privée*, organisateurs et participants). Si l'événement est lié à un groupe, tous les membres du groupe peuvent être invités automatiquement, et un événement public peut être partagé vers d'autres réseaux sociaux.
* **Groupes (`/api/v2/groups`)** : gérer des groupes *publics*, *privés* ou *secrets* avec nom, description, icône, photo de couverture, administrateurs, membres et options d'autorisation (publication des membres, création d'événements par les membres).
* **Fils de discussion (`/api/v2/threads`)** : créer un fil lié soit à **un groupe**, soit à **un événement** (jamais les deux en même temps), publier des messages et ajouter des commentaires.
* **Albums photo (`/api/v2/albums`)** : associer un album à un événement, permettre aux participants d'ajouter des photos et de commenter les photos.
* **Sondages (`/api/v2/polls`)** : permettre aux organisateurs de créer des sondages avec plusieurs questions et plusieurs choix possibles, où chaque participant choisit **une seule réponse par question**.
* **Billetterie (`/api/v2/ticketing`)** : pour certains événements publics avec billetterie activée, créer différents types de billets (nom, montant, quantité limitée) et enregistrer l'achat d'un billet (nom, prénom, adresse complète, date d'achat), avec la règle d'**un seul billet par personne extérieure** sur l'événement.
* **Shopping list (`/api/v2/shopping-list`)** : lorsque la liste est activée sur un événement, indiquer ce que l'on apporte (nom unique pour cet événement, quantité, heure d'arrivée).
* **Covoiturage — Bonus (`/api/v2/carpooling`)** : lorsque le covoiturage est activé sur un événement, proposer un trajet en indiquant le lieu de départ, l'heure de départ, le prix, le nombre de places disponibles et le temps maximum d'écart.

---

## Démarrage rapide en local

1. **Installer les dépendances** :
   ```bash
   nvm install 26
   nvm use 26
   npm install