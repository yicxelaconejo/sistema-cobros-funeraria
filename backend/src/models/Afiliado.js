import mongoose from 'mongoose';

const afiliadoSchema = new mongoose.Schema(
  {
    titular: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Titular',
      required: [true, 'El titular es obligatorio'],
      index: true
    },
    nombres: {
      type: String,
      required: [true, 'Los nombres son obligatorios'],
      trim: true,
      minlength: [2, 'Los nombres deben tener al menos 2 caracteres']
    },
    apellidos: {
      type: String,
      required: [true, 'Los apellidos son obligatorios'],
      trim: true,
      minlength: [2, 'Los apellidos deben tener al menos 2 caracteres']
    },
    parentesco: {
      type: String,
      enum: {
        values: ['CONYUGE', 'HIJO_A', 'PADRE', 'MADRE', 'HERMANO_A', 'NIETO_A', 'OTRO'],
        message: 'Parentesco no válido'
      },
      required: [true, 'El parentesco es obligatorio']
    },
    tipoDocumento: {
      type: String,
      enum: {
        values: ['CC', 'TI', 'RC', 'CE', 'PASAPORTE'],
        message: 'Tipo de documento no válido'
      },
      required: [true, 'El tipo de documento es obligatorio']
    },
    numeroDocumento: {
      type: String,
      required: [true, 'El número de documento es obligatorio'],
      trim: true
    },
    fechaNacimiento: {
      type: Date,
      required: [true, 'La fecha de nacimiento es obligatoria']
    }
  },
  { timestamps: true }
);

afiliadoSchema.index({ titular: 1, numeroDocumento: 1 }, { unique: true });

export default mongoose.model('Afiliado', afiliadoSchema);