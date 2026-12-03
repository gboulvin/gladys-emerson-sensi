// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: SDK wiring only. The
// handlers live in src/app.js and are registered BEFORE connect().
//
// Environment variables provided by the Gladys supervisor to the container:
//   GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN, GLADYS_INTEGRATION_SELECTOR
// The SDK reads them automatically.
// -----------------------------------------------------------------------------

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { createApp } from './src/app.js';
import { SensiClient } from './src/sensi/client.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS } from './src/widgets.js';

// /data is the only writable volume of the container. It keeps the rotated
// refresh token (the Sensi cloud invalidates the previous one at each use).
const DATA_DIR = process.env.DATA_DIR ?? '/data';
const TOKEN_FILE = `${DATA_DIR}/sensi-token.json`;

const storage = {
  async load() {
    try {
      return JSON.parse(await readFile(TOKEN_FILE, 'utf8'));
    } catch {
      return undefined;
    }
  },
  async save(value) {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(TOKEN_FILE, JSON.stringify(value), { mode: 0o600 });
  },
};

const gladys = new GladysIntegration();
const client = new SensiClient({ storage });

createApp({ gladys, client, sceneActions: SCENE_ACTIONS, widgets: WIDGETS });

logger.info('Starting the Emerson Sensi integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
