# Emerson Sensi

Pilotez vos thermostats Emerson Sensi depuis Gladys : température, humidité, consigne, mode de fonctionnement et ventilateur, via le cloud Sensi (une connexion internet est nécessaire).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **Emerson Sensi** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

La page de connexion de Sensi est protégée par un reCAPTCHA : l'intégration se connecte donc avec le jeton d'une session que vous avez ouverte vous-même :

1. Connectez-vous sur [manager.sensicomfort.com](https://manager.sensicomfort.com).
2. Ouvrez les outils développeur du navigateur (F12), onglet **Réseau**, puis rechargez la page.
3. Repérez la requête `token`, et copiez `refresh_token` depuis sa réponse et `client_secret` depuis sa requête.
4. Collez les deux valeurs dans l'onglet **Configuration** de l'intégration et enregistrez. Le bouton **Tester la connexion** indique combien de thermostats ont été trouvés.

Les deux valeurs sont stockées comme des secrets et jamais écrites dans les logs. Le cloud remplace le refresh token à chaque connexion : l'intégration conserve elle-même le dernier. Si le statut indique que le jeton est refusé, copiez-en un nouveau.

## Utilisation

Chaque thermostat apparaît comme un appareil Gladys avec sa température, son humidité et sa consigne (consigne de climatisation en mode froid, de chauffage sinon), que vous pouvez modifier depuis Gladys. Les mises à jour sont poussées en temps réel par le cloud.

## Scènes et tableaux de bord

- **Déclencheurs** : _Mode modifié_ (avec le nouveau mode) et _Thermostat hors ligne_.
- **Actions** : _Changer le mode du thermostat_ (arrêt, chauffage, climatisation, auto), _Changer le mode du ventilateur_ (auto, marche) et _Régler une consigne_ (chauffage ou clim, dans l'unité du thermostat).
- **Widget** : _Thermostats_ affiche en direct la température et l'humidité, le mode et la connexion de trois thermostats au plus.

## Limites

Cette intégration s'appuie sur le protocole non officiel utilisé par l'intégration « Sensi » de Home Assistant : Emerson peut le modifier sans préavis.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-emerson-sensi/issues).
