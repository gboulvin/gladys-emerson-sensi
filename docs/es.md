# Emerson Sensi

Controle sus termostatos Emerson Sensi desde Gladys: temperatura, humedad, consigna, modo de funcionamiento y ventilador, a través de la nube de Sensi (se necesita conexión a internet).

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Emerson Sensi** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

La página de inicio de sesión de Sensi está protegida por un reCAPTCHA, así que la integración se conecta con el token de una sesión que usted mismo abrió:

1. Inicie sesión en [manager.sensicomfort.com](https://manager.sensicomfort.com).
2. Abra las herramientas de desarrollo del navegador (F12), pestaña **Red**, y recargue la página.
3. Localice la petición `token` y copie `refresh_token` de su respuesta y `client_secret` de su petición.
4. Pegue ambos valores en la pestaña **Configuración** de la integración y guarde. El botón **Probar la conexión** indica cuántos termostatos se encontraron.

Ambos valores se guardan como secretos y nunca se escriben en los registros. La nube sustituye el refresh token en cada inicio de sesión: la integración conserva el último. Si el estado indica que el token fue rechazado, copie uno nuevo.

## Uso

Cada termostato aparece como un dispositivo de Gladys con su temperatura, su humedad y su consigna (consigna de frío en modo frío, de calor en los demás), que puede cambiar desde Gladys. La nube envía las actualizaciones en tiempo real.

## Escenas y paneles

- **Disparadores**: _Modo cambiado_ (con el nuevo modo) y _Termostato sin conexión_.
- **Acciones**: _Cambiar el modo del termostato_ (apagado, calefacción, frío, auto), _Cambiar el modo del ventilador_ (auto, encendido) y _Fijar una temperatura objetivo_ (calor o frío, en la unidad del termostato).
- **Widget**: _Termostatos_ muestra en directo la temperatura y la humedad, el modo y la conexión de hasta tres termostatos.

## Límites

Esta integración usa el protocolo no oficial de la integración «Sensi» de Home Assistant: Emerson puede cambiarlo sin previo aviso.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad de Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-emerson-sensi/issues).
