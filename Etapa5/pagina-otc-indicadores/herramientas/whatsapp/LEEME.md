# Puente de WhatsApp de OT Consulting (demo)

Manda el resumen semanal a **tu propio WhatsApp** (al chat "Tú"). Se vincula una sola vez con un código QR y se queda corriendo:

- Al conectar manda un mensaje de bienvenida y el resumen (la prueba).
- Cada **lunes a las 8:00** (hora de Ciudad de México) manda el resumen solo.
- Si escribes **resumen** en ese chat, te lo manda al momento. **ayuda** te recuerda cómo funciona.

## Aviso repetido para demostraciones (opcional)
Con variables de entorno el programa repite el resumen cada N minutos un día concreto, por ejemplo para enseñarlo en vivo:
`OTC_REP_DIA=2026-12-02` (obligatoria para activarlo), `OTC_REP_DESDE=08:30` y `OTC_REP_CADA=10` (minutos, mínimo 5). Se detiene solo al cambiar la fecha (hora de Ciudad de México) o si escribes **parar** en tu chat «Tú». Muchos mensajes seguidos aumentan el riesgo de que WhatsApp marque el número; úsalo solo el tiempo necesario.

## Qué hace y qué no
- Solo manda mensajes a tu propio número y solo reacciona a las palabras `resumen` y `ayuda` que tú escribas en ese chat. No guarda ni imprime el contenido de ningún chat, no escribe a otras personas y no descarga el historial.
- La sesión (equivale a una llave de tu WhatsApp) se guarda **solo en tu computadora**, en `%USERPROFILE%\.otc-whatsapp-sesion` (Mac y Linux: `~/.otc-whatsapp-sesion`). Nunca la subas a ningún lado.
- Usa Baileys 7.0.0 (`@whiskeysockets/baileys`), una librería **no oficial**. WhatsApp podría bloquear el número, por eso solo se mandan unos pocos mensajes a ti mismo.
- Los datos salen de `fuente/data.js`, `fuente/data2.js` y `fuente/alerts-core.js` (los mismos que arman el correo y la página). No usa Vercel, cuentas ni llaves.

## Cómo se usa
1. Hace falta Node 20 o más nuevo (`node -v`).
2. En esta carpeta: `npm ci`
3. `node puente.mjs` — la primera vez se abre una página con un QR. En el celular: WhatsApp → Ajustes → Dispositivos vinculados → Vincular un dispositivo.
4. Deja la computadora prendida y sin suspender mientras dure la demo. En Mac el programa lo pide solo; en Windows pon a mano Configuración → Sistema → Energía → Suspender: Nunca. Si la computadora se suspende, WhatsApp se desconecta y no llegan los avisos.

Otros comandos: `node puente.mjs --ver` (solo imprime el resumen), `--sin-prueba` (sin el mensaje inmediato), `--cerrar-sesion` (borra la sesión de esta computadora).

## Al terminar la demo
1. Detén el programa (cerrar su ventana o terminar el proceso `node`).
2. `node puente.mjs --cerrar-sesion`
3. En el celular: WhatsApp → Ajustes → Dispositivos vinculados → toca este equipo → Cerrar sesión.
