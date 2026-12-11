import './env.js';
import { connectDb, stopDb } from './db.js';
import { createApp } from './app.js';
import { seedIfEmpty } from './seed.js';
import { cleanup, closeBrowser } from './exporter.js';

await connectDb();
await seedIfEmpty();
const port = process.env.PORT || 4000;
const server = createApp().listen(port, () => console.log(`\n  Career Forge API ready on http://localhost:${port}\n`));
cleanup();
setInterval(cleanup, 3600e3);

const bye = async () => {
  server.close();
  await closeBrowser();
  await stopDb();
  process.exit(0);
};
process.on('SIGINT', bye);
process.on('SIGTERM', bye);
