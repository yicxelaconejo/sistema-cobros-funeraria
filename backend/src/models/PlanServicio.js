import mongoose from 'mongoose';

const planServicioSchema = new mongoose.Schema(
  {
    funeraria: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Funeraria',
      required: [true, 'La funeraria es obligatoria'],
      index: true
    },
    nombre: {
      type: String,
      required: [true, 'El nombre del plan o servicio es obligatorio'],
      trim: true
    },
    descripcion: {
      type: String,
      trim: true,
      default: ''
    },
    valorBase: {
      type: Number,
      required: [true, 'El valor base es obligatorio'],
      min: [0, 'El valor base no puede ser negativo']
    },
    beneficiariosIncluidos: {
      type: Number,
      min: [0, 'Los beneficiarios incluidos no pueden ser negativos'],
      default: 1
    },
    valorPorBeneficiario: {
      type: Number,
      min: [0, 'El valor por beneficiario adicional no puede ser negativo'],
      default: 0
    },
    periodoPago: {
      type: String,
      enum: ['MENSUAL', 'TRIMESTRAL', 'SEMESTRAL', 'ANUAL', 'PERSONALIZADO'],
      default: 'MENSUAL'
    },
    cuotasPorDefecto: {
      type: Number,
      min: [1, 'Debe tener al menos 1 cuota'],
      default: 12
    },
    carenciaEnfermedadDias: {
      type: Number,
      min: [0, 'Los días de carencia no pueden ser negativos'],
      default: 60
    },
    etapasIncluidas: {
      tramitesYTraslados: { type: Boolean, default: true },
      preparacion: { type: Boolean, default: true },
      velacion: { type: Boolean, default: true },
      destinoFinal: { type: Boolean, default: true }
    },
    activo: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

export default mongoose.model('PlanServicio', planServicioSchema);