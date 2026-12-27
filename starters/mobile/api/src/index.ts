import { app } from './app.ts';

const port = Number(process.env.PORT || 3001);
app.listen(port, '0.0.0.0', () => console.log(`API siap di port ${port}`));
