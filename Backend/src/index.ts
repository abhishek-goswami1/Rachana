import 'dotenv/config';
import { createApp } from './app.js';

const port = Number(process.env.PORT) || 5001;
const clientUrl = process.env.CLIENT_URL;

if (!clientUrl) {
  console.warn('Warning: CLIENT_URL is not set. CORS origin checks may fail.');
}

const app = createApp(clientUrl ?? '');

app.listen(port, () => {
  console.log(`Rachana backend running on http://localhost:${port}`);
});
