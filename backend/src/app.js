import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';

import authRoutes from './routes/auth.routes.js';
import { manejadorErrores } from './middlewares/error.middleware.js';
import funerariaRoutes from './routes/funeraria.routes.js';
import usuarioRoutes from './routes/usuario.routes.js';
import titularRoutes from './routes/titular.routes.js';
import afiliadoRoutes from './routes/afiliado.routes.js';
import pagoRoutes from './routes/pago.routes.js';
import rutaRoutes from './routes/ruta.routes.js';
import planServicioRoutes from './routes/planServicio.routes.js';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(morgan('dev'));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: {
    ok: false,
    mensaje: 'Demasiados intentos de autenticación. Intenta nuevamente en 15 minutos.'
  }
});

app.get('/api/health', (req, res) => {
  res.status(200).json({
    ok: true,
    servicio: 'Plataforma Inteligente de Cobro en Servicios Fúnebres',
    estado: 'OPERATIVO'
  });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/funerarias', funerariaRoutes);
app.use('/api/usuarios', usuarioRoutes);
app.use('/api/titulares', titularRoutes);
app.use('/api/afiliados', afiliadoRoutes);
app.use('/api/pagos', pagoRoutes);
app.use('/api/rutas', rutaRoutes);
app.use('/api/planes-servicio', planServicioRoutes);

app.use((req, res) => {
  res.status(404).json({
    ok: false,
    mensaje: 'Ruta no encontrada en la API.'
  });
});

app.use(manejadorErrores);

export default app;