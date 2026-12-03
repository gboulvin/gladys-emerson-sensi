# Emerson Sensi

Control your Emerson Sensi thermostats from Gladys: temperature, humidity, target temperature, operating mode and fan, through the Sensi cloud (an internet connection is required).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Emerson Sensi** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

Sensi's login page is protected by a reCAPTCHA, so the integration signs in with the token of a session you opened yourself:

1. Sign in at [manager.sensicomfort.com](https://manager.sensicomfort.com).
2. Open the browser developer tools (F12), **Network** tab, and reload the page.
3. Find the request named `token`, and copy `refresh_token` from its response and `client_secret` from its request.
4. Paste both in the **Configuration** tab of the integration and save. The **Test the connection** button tells you how many thermostats were found.

Both values are stored as secrets and never written to the logs. The cloud replaces the refresh token at each sign-in: the integration keeps the latest one itself. If the status says the token was refused, copy a new one.

## Usage

Each thermostat shows up as a Gladys device with its temperature, its humidity and its target temperature (the cool setpoint in cool mode, the heat setpoint otherwise), which you can change from Gladys. Updates are pushed by the cloud in real time.

## Scenes and dashboards

- **Triggers**: _Mode changed_ (with the new mode) and _Thermostat offline_.
- **Actions**: _Set the thermostat mode_ (off, heat, cool, auto), _Set the fan mode_ (auto, on) and _Set a temperature setpoint_ (heat or cool, in the unit the thermostat displays).
- **Widget**: _Thermostats_ shows the live temperature and humidity, the mode and the connection of up to three thermostats.

## Limits

This integration relies on the unofficial protocol used by the Home Assistant "Sensi" integration: Emerson may change it without notice.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-emerson-sensi/issues).
