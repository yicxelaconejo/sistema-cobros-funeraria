import 'dotenv/config';
import app from './app.js';
import { conectarDB } from './config/db.js';

const PORT = process.env.PORT || 5000;

const iniciarServidor = async () => {
  await conectarDB();

  app.listen(PORT, () => {
    console.log(`🚀 Servidor corriendo en el puerto ${PORT} [${process.env.NODE_ENV || 'development'}]`);
  });
};

iniciarServidor();