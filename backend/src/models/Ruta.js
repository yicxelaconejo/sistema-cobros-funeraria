import mongoose from 'mongoose';

const paradaSchema = new mongoose.Schema(
  {
    titular: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Titular',
      required: [true, 'El titular de la parada es obligatorio']
    },
    ordenVisita: {
      type: Number,
      required: true,
      min: [1, 'El orden de visita debe ser mayor o igual a 1']
    },
    distanciaDesdeAnteriorKm: {
      type: Number,
      default: 0,
      min: [0, 'La distancia no puede ser negativa']
    },
    visitado: {
      type: Boolean,
      default: false
    },
    montoPendiente: {
      type: Number,
      default: 0,
      min: [0, 'El monto pendiente no puede ser negativo']
    }
  },
  { _id: false }
);

const rutaSchema = new mongoose.Schema(
  {
    funeraria: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Funeraria',
      required: [true, 'La funeraria es obligatoria'],
      index: true
    },
    cobrador: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      required: [true, 'El cobrador es obligatorio'],
      index: true
    },
    fecha: {
      type: Date,
      required: [true, 'La fecha de la ruta es obligatoria']
    },
    puntoOrigen: {
      latitud: {
        type: Number,
        required: [true, 'La latitud de origen es obligatoria'],
        min: -90,
        max: 90
      },
      longitud: {
        type: Number,
        required: [true, 'La longitud de origen es obligatoria'],
        min: -180,
        max: 180
      },
      descripcion: {
        type: String,
        trim: true,
        default: 'Punto de partida'
      }
    },
    titulares: {
      type: [paradaSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'La ruta debe incluir al menos un titular'
      }
    },
    distanciaTotal: {
      type: Number,
      required: true,
      min: [0, 'La distancia total no puede ser negativa']
    },
    tiempoEstimado: {
      type: Number,
      required: true,
      min: [0, 'El tiempo estimado no puede ser negativo']
    },
    estado: {
      type: String,
      enum: {
        values: ['PLANIFICADA', 'EN_CURSO', 'COMPLETADA', 'CANCELADA'],
        message: 'Estado de ruta no válido'
      },
      default: 'PLANIFICADA',
      index: true
    }
  },
  { timestamps: true }
);

export default mongoose.model('Ruta', rutaSchema);