import 'dotenv/config';
import 'reflect-metadata';
import { AppDataSource } from './config/database.js';
import { createApp } from './app.js';

const PORT = process.env.PORT || 3000;
const app = createApp();

// Inicialización de la base de datos y arranque del servidor
console.log('DEBUG - Variables de DB:', {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  user: process.env.DB_USER,
  hasPassword: typeof process.env.DB_PASSWORD === 'string',
});
AppDataSource.initialize()
  .then(() => {
    console.log('Conexión a la base de datos establecida correctamente');
    app.listen(PORT, () => {
      console.log(`Servidor iniciado correctamente`);
      console.log(`Corriendo en este url: http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error('Error al conectar a la base de datos:', error);
  });
