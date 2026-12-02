import mongoose from 'mongoose';

const funerariaSchema = new mongoose.Schema(
  {
    nombreComercial: {
      type: String,
      required: [true, 'El nombre comercial es obligatorio'],
      trim: true,
      minlength: [2, 'El nombre comercial debe tener al menos 2 caracteres']
    },
    razonSocial: {
      type: String,
      required: [true, 'La razón social es obligatoria'],
      trim: true,
      minlength: [2, 'La razón social debe tener al menos 2 caracteres']
    },
    nit: {
      type: String,
      required: [true, 'El NIT es obligatorio'],
      unique: true,
      trim: true,
      uppercase: true
    },
    tipoEmpresa: {
      type: String,
      enum: {
        values: ['SAS', 'LTDA', 'PERSONA_NATURAL', 'ASOCIACION', 'OTRA'],
        message: 'Tipo de empresa no válido'
      },
      default: 'SAS'
    },
    fechaConstitucion: {
      type: Date,
      required: [true, 'La fecha de constitución es obligatoria']
    },
    direccion: {
      type: String,
      required: [true, 'La dirección es obligatoria'],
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
    telefono: {
      type: String,
      required: [true, 'El teléfono es obligatorio'],
      trim: true,
      match: [/^[0-9+\s()-]{7,20}$/, 'El teléfono no tiene un formato válido']
    },
    correo: {
      type: String,
      required: [true, 'El correo electrónico es obligatorio'],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'El correo electrónico no es válido']
    },
    paginaWeb: {
      type: String,
      trim: true,
      default: ''
    },
    estado: {
      type: String,
      enum: {
        values: ['ACTIVA', 'INACTIVA'],
        message: 'El estado debe ser ACTIVA o INACTIVA'
      },
      default: 'ACTIVA'
    }
  },
  { timestamps: true }
);

export default mongoose.model('Funeraria', funerariaSchema);