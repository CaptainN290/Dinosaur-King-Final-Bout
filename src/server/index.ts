import { app } from './app.js';
import { migrate } from './db.js';
await migrate();
const port = Number(process.env.PORT) || 3000;
app.listen(port, '0.0.0.0', () => console.log(`Listening on ${port}`));
