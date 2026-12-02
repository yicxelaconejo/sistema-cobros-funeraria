import mongoose from 'mongoose';

const planContratadoSchema = new mongoose.Schema(
  {
    planServicio: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PlanServicio',
      default: null
    },
    nombre: {
      type: String,
      trim: true,
      default: ''
    },
    valorBase: {
      type: Number,
      min: [0, 'El valor base del plan no puede ser negativo'],
      default: 0
    },
    beneficiariosIncluidos: {
      type: Number,
      min: [1, 'Los beneficiarios incluidos deben ser al menos 1'],
      default: 1
    },
    valorPorBeneficiario: {
      type: Number,
      min: [0, 'El valor por beneficiario no puede ser negativo'],
      default: 0
    },
    periodoPago: {
      type: String,
      enum: ['MENSUAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL', 'PERSONALIZADO'],
      default: 'MENSUAL'
    },
    valorTotal: {
      type: Number,
      min: [0, 'El valor total del plan no puede ser negativo'],
      default: 0
    },
    numeroCuotas: {
      type: Number,
      min: [1, 'El número de cuotas debe ser al menos 1'],
      default: 1
    },
    valorCuota: {
      type: Number,
      min: [0, 'El valor de la cuota no puede ser negativo'],
      default: 0
    },
    saldoPendiente: {
      type: Number,
      min: [0, 'El saldo pendiente no puede ser negativo'],
      default: 0
    },
    fechaInicio: {
      type: Date,
      default: Date.now
    },
    estadoPlan: {
      type: String,
      enum: {
        values: ['ACTIVO', 'ATRASADO', 'FINALIZADO'],
        message: 'Estado del plan no válido'
      },
      default: 'ACTIVO'
    }
  },
  { _id: false }
);

const titularSchema = new mongoose.Schema(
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
      default: null,
      index: true
    },
    nombres: {
      type: String,
      required: [true, 'Los nombres son obligatorios'],
      trim: true
    },
    apellidos: {
      type: String,
      required: [true, 'Los apellidos son obligatorios'],
      trim: true
    },
    tipoDocumento: {
      type: String,
      enum: ['CC', 'CE', 'TI', 'PASAPORTE'],
      default: 'CC',
      required: true
    },
    numeroDocumento: {
      type: String,
      required: [true, 'El número de documento es obligatorio'],
      trim: true
    },
    fechaNacimiento: {
      type: Date,
      required: [true, 'La fecha de nacimiento es obligatoria']
    },
    telefono: {
      type: String,
      required: [true, 'El teléfono es obligatorio'],
      trim: true
    },
    correo: {
      type: String,
      lowercase: true,
      trim: true,
      default: ''
    },
    direccion: {
      type: String,
      required: [true, 'La dirección es obligatoria'],
      trim: true
    },
    barrio: {
      type: String,
      required: [true, 'El barrio es obligatorio'],
      trim: true
    },
    municipio: {
      type: String,
      required: [true, 'El municipio es obligatorio'],
      trim: true
    },
    departamento: {
      type: String,
      required: [true, 'El departamento es obligatorio'],
      trim: true
    },
    latitud: {
      type: Number,
      required: [true, 'La latitud es obligatoria'],
      min: -90,
      max: 90
    },
    longitud: {
      type: Number,
      required: [true, 'La longitud es obligatoria'],
      min: -180,
      max: 180
    },
    estadoAfiliacion: {
      type: String,
      enum: ['ACTIVO', 'SUSPENDIDO', 'INACTIVO'],
      default: 'ACTIVO'
    },
    fechaRegistro: {
      type: Date,
      default: Date.now
    },
    plan: {
      type: planContratadoSchema,
      default: () => ({})
    }
  },
  { timestamps: true }
);

titularSchema.index({ funeraria: 1, numeroDocumento: 1 }, { unique: true });

export default mongoose.model('Titular', titularSchema);