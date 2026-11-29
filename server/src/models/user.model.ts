import { Schema, model, Document } from 'mongoose';

export interface IUser extends Document {
  username: string;
  correo: string;
  password: string;
  foto_perfil?: string;
  rol: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const UserSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: [true, 'El nombre de usuario es obligatorio'],
      trim: true,
    },
    correo: {
      type: String,
      required: [true, 'El correo electrónico es obligatorio'],
      lowercase: true,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'La contraseña es obligatoria'],
    },
    foto_perfil: {
      type: String,
      default: '',
    },
    rol: {
      type: String,
      default: 'usuario',
    },
  },
  {
    collection: 'users',
    timestamps: true,
  }
);

export const UserModel = model<IUser>('User', UserSchema);
