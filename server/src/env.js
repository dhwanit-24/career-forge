// Loads server/.env (native Node, no dependency). Imported first so every other module sees the variables.
import fs from 'node:fs';
import path from 'node:path';

const file = path.resolve(import.meta.dirname, '../.env');
if (fs.existsSync(file)) process.loadEnvFile(file);
