import 'reflect-metadata';
import { AppDataSource } from './config/database.js';

// Aplica las migraciones pendientes respetando la config de logging del DataSource
// (el CLI de TypeORM fuerza el log de SQL). Lo usa el contenedor antes de arrancar.
AppDataSource.setOptions({ synchronize: false });

try {
  await AppDataSource.initialize();
  const applied = await AppDataSource.runMigrations({ transaction: 'all' });
  console.log(`Migraciones aplicadas: ${applied.length}`);
  for (const migration of applied) console.log(`  - ${migration.name}`);
  await AppDataSource.destroy();
} catch (error) {
  console.error('Error al ejecutar las migraciones:', error);
  process.exit(1);
}
