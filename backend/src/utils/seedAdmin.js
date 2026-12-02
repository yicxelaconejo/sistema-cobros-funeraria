import 'dotenv/config';
import { conectarDB } from '../config/db.js';
import Usuario from '../models/Usuario.js';

const ejecutarSeed = async () => {
  try {
    await conectarDB();

    const correoAdmin = (process.env.ADMIN_CORREO || 'admin@funerariainteligente.com').toLowerCase();
    const existente = await Usuario.findOne({ correo: correoAdmin });

    if (existente) {
      console.log(`ℹ️ El usuario ADMIN_GENERAL (${correoAdmin}) ya existe.`);
      process.exit(0);
    }

    await Usuario.create({
      nombre: process.env.ADMIN_NOMBRE || 'Yicxela Herminia',
      apellido: process.env.ADMIN_APELLIDO || 'Conejo Conejo',
      correo: correoAdmin,
      password: process.env.ADMIN_PASSWORD || 'Admin2026*',
      telefono: process.env.ADMIN_TELEFONO || '3001234567',
      rol: 'ADMIN_GENERAL',
      activo: true
    });

    console.log(`✅ ADMIN_GENERAL creado correctamente: ${correoAdmin}`);
    process.exit(0);
  } catch (error) {
    console.error('❌ Error al ejecutar el seed:', error.message);
    process.exit(1);
  }
};

ejecutarSeed();