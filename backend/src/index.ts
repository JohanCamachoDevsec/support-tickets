import 'dotenv/config';
import 'reflect-metadata';
import { AppDataSource } from './config/database.js';
import { createApp } from './app.js';

const PORT = process.env.PORT || 3000;
const app = createApp();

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
    // Sin BD no hay servidor: salir para que el orquestador reinicie el contenedor.
    process.exit(1);
  });
