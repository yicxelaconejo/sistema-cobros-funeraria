import mongoose from 'mongoose';

const pagoSchema = new mongoose.Schema(
  {
    funeraria: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Funeraria',
      required: [true, 'La funeraria es obligatoria'],
      index: true
    },
    titular: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Titular',
      required: [true, 'El titular es obligatorio'],
      index: true
    },
    cobrador: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Usuario',
      default: null
    },
    numeroCuota: {
      type: Number,
      min: 1,
      default: 1
    },
    valor: {
      type: Number,
      required: [true, 'El valor del pago es obligatorio'],
      min: [1, 'El valor del pago debe ser mayor a 0']
    },
    montoAbonado: {
      type: Number,
      min: 0,
      default: 0
    },
    fechaVencimiento: {
      type: Date,
      required: [true, 'La fecha de vencimiento es obligatoria']
    },
    fechaPago: {
      type: Date,
      default: null
    },
    estado: {
      type: String,
      enum: {
        values: ['PENDIENTE', 'PAGADO', 'VENCIDO'],
        message: 'Estado de pago no válido'
      },
      default: 'PENDIENTE',
      index: true
    },
    estadoCobranza: {
      type: String,
      enum: {
        values: ['PENDIENTE', 'ATRASADO', 'FINALIZADO'],
        message: 'Estado de cobranza no válido'
      },
      default: 'PENDIENTE'
    },
    recordatorios: {
      dosDiasAntesEnviadoEl: { type: Date, default: null },
      venceHoyEnviadoEl: { type: Date, default: null },
      atrasoEnviadoEl: { type: Date, default: null }
    },
    observacion: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { timestamps: true }
);

export default mongoose.model('Pago', pagoSchema);