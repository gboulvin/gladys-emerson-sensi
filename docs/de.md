# Emerson Sensi

Steuern Sie Ihre Emerson-Sensi-Thermostate mit Gladys: Temperatur, Luftfeuchtigkeit, Solltemperatur, Betriebsmodus und Lüfter, über die Sensi-Cloud (Internetverbindung erforderlich).

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **Emerson Sensi** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

Die Anmeldeseite von Sensi ist durch ein reCAPTCHA geschützt. Die Integration meldet sich daher mit dem Token einer Sitzung an, die Sie selbst geöffnet haben:

1. Melden Sie sich bei [manager.sensicomfort.com](https://manager.sensicomfort.com) an.
2. Öffnen Sie die Entwicklertools des Browsers (F12), Tab **Netzwerk**, und laden Sie die Seite neu.
3. Suchen Sie die Anfrage `token` und kopieren Sie `refresh_token` aus der Antwort und `client_secret` aus der Anfrage.
4. Fügen Sie beide Werte im Tab **Konfiguration** der Integration ein und speichern Sie. Die Schaltfläche **Verbindung testen** zeigt, wie viele Thermostate gefunden wurden.

Beide Werte werden als Geheimnisse gespeichert und nie in die Logs geschrieben. Die Cloud ersetzt das Refresh-Token bei jeder Anmeldung: Die Integration behält selbst das neueste. Meldet der Status, dass das Token abgelehnt wurde, kopieren Sie ein neues.

## Verwendung

Jedes Thermostat erscheint als Gladys-Gerät mit Temperatur, Luftfeuchtigkeit und Solltemperatur (Kühl-Sollwert im Kühlmodus, sonst Heiz-Sollwert), die Sie in Gladys ändern können. Aktualisierungen kommen in Echtzeit aus der Cloud.

## Szenen und Dashboards

- **Auslöser**: _Modus geändert_ (mit dem neuen Modus) und _Thermostat offline_.
- **Aktionen**: _Thermostat-Modus setzen_ (Aus, Heizen, Kühlen, Auto), _Lüftermodus setzen_ (Auto, An) und _Solltemperatur setzen_ (Heizen oder Kühlen, in der Einheit des Thermostats).
- **Widget**: _Thermostate_ zeigt live Temperatur und Luftfeuchtigkeit, Modus und Verbindung von bis zu drei Thermostaten.

## Einschränkungen

Diese Integration nutzt das inoffizielle Protokoll der Home-Assistant-Integration „Sensi“: Emerson kann es jederzeit ändern.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-emerson-sensi/issues).
