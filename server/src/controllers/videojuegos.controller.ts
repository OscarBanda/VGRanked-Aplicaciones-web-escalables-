import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { VideojuegoModel } from '../models/videojuego.model.js';
import { CompaniaModel } from '../models/compania.model.js';
import { ConsolaModel } from '../models/consola.model.js';
import { CalificacionModel } from '../models/calificacion.model.js';
import { calcularScoreCompania, recalcularScoreCompania } from './companias.controller.js';
import { calcularScoreConsola, recalcularScoresConsolas } from './consolas.controller.js';
import { AuthRequest } from '../middlewares/auth.middleware.js';

export const getVideojuegos = async (req: Request, res: Response): Promise<void> => {
  try {
    const videojuegos = await VideojuegoModel.find().lean();
    const companias = await CompaniaModel.find().lean();
    const consolas = await ConsolaModel.find().lean();

    const compMap = new Map<string, any>();
    for (const c of companias) {
      const stats = calcularScoreCompania(c, videojuegos);
      const compConStats = {
        ...c,
        score_ranking: stats.score_ranking,
        total_calificaciones: stats.total_calificaciones,
        sin_calificar: stats.sin_calificar
      };
      compMap.set(String(c._id), compConStats);
      if ((c as any).id !== undefined) {
        compMap.set(String((c as any).id), compConStats);
      }
    }

    const consMap = new Map<string, any>();
    for (const cons of consolas) {
      const stats = calcularScoreConsola(cons, videojuegos);
      const consConStats = {
        ...cons,
        score_ranking: stats.score_ranking,
        total_calificaciones: stats.total_calificaciones,
        total_juegos_calificados: stats.total_juegos_calificados,
        total_juegos: stats.total_juegos_asociados,
        sin_calificar: stats.sin_calificar
      };
      consMap.set(String(cons._id), consConStats);
      if ((cons as any).id !== undefined) {
        consMap.set(String((cons as any).id), consConStats);
      }
    }

    const enriquecidos = videojuegos.map((juego: any) => {
      const cId = String(juego.compania_id || '');
      const idsConsolas = Array.isArray(juego.consola_ids) ? juego.consola_ids : [];
      const consolasJuego = idsConsolas
        .map((id: any) => consMap.get(String(id || '').trim()))
        .filter(Boolean);

      return {
        ...juego,
        compania: compMap.get(cId) || null,
        consolas: consolasJuego
      };
    });

    res.json(enriquecidos);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener videojuegos', error });
  }
};

export const getVideojuegoById = async (req: Request, res: Response): Promise<void> => {
  try {
    const paramId = String(req.params.id).trim();
    let juego: any = null;

    // 1. Si es un ObjectId válido de 24 caracteres hex
    if (mongoose.Types.ObjectId.isValid(paramId) && paramId.length === 24) {
      try {
        juego = await VideojuegoModel.findById(paramId).lean();
      } catch (err) {
        console.warn('findById falló con paramId:', paramId, err);
      }
    }

    // 2. Si no se encontró, buscar por campo numérico 'id'
    if (!juego) {
      const numId = Number(paramId);
      if (!isNaN(numId)) {
        try {
          juego = await VideojuegoModel.findOne({ id: numId }).lean();
        } catch (err) {
          console.warn('findOne({ id }) falló:', err);
        }
      }
    }

    // 3. Fallback directo a la colección nativa de MongoDB para evitar restricciones de casting de Mongoose
    if (!juego) {
      try {
        const orList: any[] = [{ _id: paramId }];
        const numId = Number(paramId);
        if (!isNaN(numId)) {
          orList.push({ id: numId });
        }
        juego = await VideojuegoModel.collection.findOne({ $or: orList });
      } catch (errNative) {
        console.warn('collection.findOne falló:', errNative);
      }
    }

    if (!juego) {
      res.status(404).json({ mensaje: 'Videojuego no encontrado' });
      return;
    }

    // 4. Intentar enriquecer con la compañía asociada de forma segura
    if (juego.compania_id !== undefined && juego.compania_id !== null) {
      try {
        const rawCompId = juego.compania_id;
        const compStr = String(rawCompId).trim();
        let compania = null;

        // Solo buscar por _id si compStr es un ObjectId válido de 24 caracteres hex
        if (mongoose.Types.ObjectId.isValid(compStr) && compStr.length === 24) {
          compania = await CompaniaModel.findById(compStr).lean();
        }

        // Buscar por id numérico
        if (!compania) {
          const compNum = Number(rawCompId);
          if (!isNaN(compNum)) {
            compania = await CompaniaModel.findOne({ id: compNum }).lean();
          }
        }

        // Fallback nativo
        if (!compania) {
          const compNum = Number(rawCompId);
          const compOr: any[] = [{ _id: compStr }];
          if (!isNaN(compNum)) {
            compOr.push({ id: compNum });
          }
          compania = await CompaniaModel.collection.findOne({ $or: compOr });
        }

        if (compania) {
          const todosJuegos = await VideojuegoModel.find().lean();
          const stats = calcularScoreCompania(compania, todosJuegos);
          juego.compania = {
            ...compania,
            score_ranking: stats.score_ranking,
            total_calificaciones: stats.total_calificaciones,
            sin_calificar: stats.sin_calificar
          };
        }
      } catch (errComp) {
        console.warn('[getVideojuegoById] No se pudo cargar la compañía asociada:', errComp);
      }
    }

    // 4.5. Enriquecer con las consolas asociadas (un videojuego puede estar en varias consolas)
    try {
      const idsConsolas = Array.isArray(juego.consola_ids) ? juego.consola_ids : [];
      if (idsConsolas.length > 0) {
        const todasConsolas = await ConsolaModel.find().lean();
        const todosJuegos = await VideojuegoModel.find().lean();
        const consMap = new Map<string, any>();
        for (const cons of todasConsolas) {
          const stats = calcularScoreConsola(cons, todosJuegos);
          const consConStats = {
            ...cons,
            score_ranking: stats.score_ranking,
            total_calificaciones: stats.total_calificaciones,
            total_juegos_calificados: stats.total_juegos_calificados,
            total_juegos: stats.total_juegos_asociados,
            sin_calificar: stats.sin_calificar
          };
          consMap.set(String(cons._id), consConStats);
          if ((cons as any).id !== undefined) {
            consMap.set(String((cons as any).id), consConStats);
          }
        }
        juego.consolas = idsConsolas
          .map((id: any) => consMap.get(String(id || '').trim()))
          .filter(Boolean);
      } else {
        juego.consolas = [];
      }
    } catch (errCons) {
      console.warn('[getVideojuegoById] No se pudieron cargar las consolas asociadas:', errCons);
      juego.consolas = [];
    }

    // 5. Consultar cantidad real de calificaciones de usuarios
    try {
      const jId = String(juego._id);
      const totalRatings = await CalificacionModel.countDocuments({ videojuego_id: jId });
      juego.total_calificaciones = totalRatings;

      const userIdQuery = req.query.usuario_id;
      if (userIdQuery) {
        const miCalif = await CalificacionModel.findOne({
          usuario_id: String(userIdQuery),
          videojuego_id: jId
        }).lean();
        if (miCalif) {
          juego.mi_calificacion = miCalif.puntuacion;
        }
      }
    } catch (eRatings) {
      console.warn('Error al consultar ratings para juego:', eRatings);
    }

    res.json(juego);
  } catch (error) {
    console.error('[getVideojuegoById] Error inesperado:', error);
    res.status(500).json({ mensaje: 'Error al buscar videojuego', error });
  }
};

export const calificarVideojuego = async (req: Request, res: Response): Promise<void> => {
  try {
    const paramId = String(req.params.id).trim();
    const usuarioAuthId = (req as AuthRequest).usuario?.id;
    const { usuario_id, puntuacion } = req.body;
    const finalUserId = usuarioAuthId || usuario_id;

    const puntos = Number(puntuacion);
    if (isNaN(puntos) || puntos < 1 || puntos > 10) {
      res.status(400).json({ mensaje: 'La calificación debe ser un número entre 1 y 10' });
      return;
    }

    if (!finalUserId) {
      res.status(400).json({ mensaje: 'El ID de usuario es obligatorio para calificar' });
      return;
    }

    // Localizar el juego
    let juego: any = null;
    if (mongoose.Types.ObjectId.isValid(paramId) && paramId.length === 24) {
      juego = await VideojuegoModel.findById(paramId);
    }
    if (!juego) {
      const numId = Number(paramId);
      if (!isNaN(numId)) {
        juego = await VideojuegoModel.findOne({ id: numId });
      }
    }
    if (!juego) {
      res.status(404).json({ mensaje: 'Videojuego no encontrado' });
      return;
    }

    const jId = String(juego._id);
    const uId = String(finalUserId);

    // Guardar o actualizar la calificación del usuario en MongoDB
    await CalificacionModel.findOneAndUpdate(
      { usuario_id: uId, videojuego_id: jId },
      { puntuacion: puntos },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    // Calcular el nuevo promedio ponderado con todos los usuarios reales
    const todasCalificaciones = await CalificacionModel.find({ videojuego_id: jId });
    const totalUsuarios = todasCalificaciones.length;
    const sumaPuntos = todasCalificaciones.reduce((acc, c) => acc + c.puntuacion, 0);
    const nuevoPromedio = totalUsuarios > 0 ? Number((sumaPuntos / totalUsuarios).toFixed(1)) : puntos;

    // Actualizar score_global y total_calificaciones en el documento de videogames
    juego.score_global = nuevoPromedio;
    juego.total_calificaciones = totalUsuarios;
    await juego.save();

    // Actualizar dinámicamente el promedio de la compañía asociada y de las consolas asociadas
    if (juego.compania_id) {
      await recalcularScoreCompania(String(juego.compania_id));
    }
    if (Array.isArray(juego.consola_ids) && juego.consola_ids.length > 0) {
      await recalcularScoresConsolas(juego.consola_ids);
    }

    res.json({
      mensaje: 'Calificación registrada exitosamente',
      score_global: nuevoPromedio,
      total_calificaciones: totalUsuarios,
      mi_calificacion: puntos
    });
  } catch (error) {
    console.error('[calificarVideojuego] Error:', error);
    res.status(500).json({ mensaje: 'Error al registrar calificación', error });
  }
};

export const eliminarCalificacionVideojuego = async (req: Request, res: Response): Promise<void> => {
  try {
    const paramId = String(req.params.id).trim();
    const usuarioAuthId = (req as AuthRequest).usuario?.id;
    const finalUserId = usuarioAuthId || req.body?.usuario_id || req.query?.usuario_id;

    if (!finalUserId) {
      res.status(400).json({ mensaje: 'El ID de usuario es obligatorio para eliminar la calificación' });
      return;
    }

    // Localizar el juego
    let juego: any = null;
    if (mongoose.Types.ObjectId.isValid(paramId) && paramId.length === 24) {
      juego = await VideojuegoModel.findById(paramId);
    }
    if (!juego) {
      const numId = Number(paramId);
      if (!isNaN(numId)) {
        juego = await VideojuegoModel.findOne({ id: numId });
      }
    }
    if (!juego) {
      res.status(404).json({ mensaje: 'Videojuego no encontrado' });
      return;
    }

    const jId = String(juego._id);
    const uId = String(finalUserId);

    // Eliminar la calificación de este usuario en ratings
    await CalificacionModel.deleteOne({ usuario_id: uId, videojuego_id: jId });

    // Recalcular promedio con los votos reales restantes
    const todasCalificaciones = await CalificacionModel.find({ videojuego_id: jId });
    const totalUsuarios = todasCalificaciones.length;
    const sumaPuntos = todasCalificaciones.reduce((acc, c) => acc + c.puntuacion, 0);
    const nuevoPromedio = totalUsuarios > 0 ? Number((sumaPuntos / totalUsuarios).toFixed(1)) : 0;

    juego.score_global = nuevoPromedio;
    juego.total_calificaciones = totalUsuarios;
    await juego.save();

    // Actualizar dinámicamente el promedio de la compañía asociada y de las consolas asociadas
    if (juego.compania_id) {
      await recalcularScoreCompania(String(juego.compania_id));
    }
    if (Array.isArray(juego.consola_ids) && juego.consola_ids.length > 0) {
      await recalcularScoresConsolas(juego.consola_ids);
    }

    res.json({
      mensaje: 'Calificación eliminada correctamente',
      score_global: nuevoPromedio,
      total_calificaciones: totalUsuarios,
      mi_calificacion: null
    });
  } catch (error) {
    console.error('[eliminarCalificacionVideojuego] Error:', error);
    res.status(500).json({ mensaje: 'Error al eliminar calificación', error });
  }
};

export const resetearPlaceholders = async (req: Request, res: Response): Promise<void> => {
  try {
    await sincronizarScoresConRatingsReales();
    res.json({ mensaje: 'Placeholders reseteados correctamente a calificaciones reales.' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al resetear placeholders', error });
  }
};

// Función para sincronizar la colección videogames con los votos reales de ratings
export const sincronizarScoresConRatingsReales = async (): Promise<void> => {
  try {
    const juegos = await VideojuegoModel.find();
    for (const juego of juegos) {
      const jId = String(juego._id);
      const ratings = await CalificacionModel.find({ videojuego_id: jId });
      const count = ratings.length;
      if (count === 0) {
        if (juego.score_global !== 0 || juego.total_calificaciones !== 0) {
          juego.score_global = 0;
          juego.total_calificaciones = 0;
          await juego.save();
        }
      } else {
        const sum = ratings.reduce((acc, c) => acc + c.puntuacion, 0);
        const prom = Number((sum / count).toFixed(1));
        if (juego.score_global !== prom || juego.total_calificaciones !== count) {
          juego.score_global = prom;
          juego.total_calificaciones = count;
          await juego.save();
        }
      }
    }
  } catch (err) {
    console.warn('Advertencia en sincronización de scores:', err);
  }
};

const normalizarObjectId = (val: any): any => {
  if (!val) return undefined;
  const str = String(val).trim();
  if (mongoose.Types.ObjectId.isValid(str) && str.length === 24) {
    return new mongoose.Types.ObjectId(str);
  }
  return val;
};

const normalizarConsolaIds = (ids: any): any[] => {
  if (!Array.isArray(ids)) return [];
  return ids
    .map((id) => normalizarObjectId(id))
    .filter((id) => id !== undefined && id !== null && id !== '');
};

export const createVideojuego = async (req: Request, res: Response): Promise<void> => {
  try {
    const payload: any = {
      nombre: String(req.body.nombre || '').trim(),
      genero: String(req.body.genero || '').trim(),
      descripcion: req.body.descripcion ? String(req.body.descripcion).trim() : '',
      imagen_cover: req.body.imagen_cover ? String(req.body.imagen_cover).trim() : '',
      imagen_portada: req.body.imagen_portada ? String(req.body.imagen_portada).trim() : '',
      score_global: 0,
      total_calificaciones: 0,
    };

    if (!payload.nombre || !payload.genero) {
      res.status(400).json({ mensaje: 'El nombre y el género son obligatorios' });
      return;
    }

    if (req.body.compania_id) {
      payload.compania_id = normalizarObjectId(req.body.compania_id);
    }

    if (Array.isArray(req.body.consola_ids)) {
      payload.consola_ids = normalizarConsolaIds(req.body.consola_ids);
    }

    const nuevoJuego = new VideojuegoModel(payload);
    const guardado = await nuevoJuego.save();
    res.status(201).json(guardado);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al crear videojuego', error });
  }
};

export const updateVideojuego = async (req: Request, res: Response): Promise<void> => {
  try {
    const juegoPrevio: any = await VideojuegoModel.findById(req.params.id).lean();
    if (!juegoPrevio) {
      res.status(404).json({ mensaje: 'Videojuego no encontrado' });
      return;
    }

    const updateData: any = {};
    if (req.body.nombre !== undefined) updateData.nombre = String(req.body.nombre).trim();
    if (req.body.genero !== undefined) updateData.genero = String(req.body.genero).trim();
    if (req.body.descripcion !== undefined) updateData.descripcion = String(req.body.descripcion).trim();
    if (req.body.imagen_cover !== undefined) updateData.imagen_cover = String(req.body.imagen_cover).trim();
    if (req.body.imagen_portada !== undefined) updateData.imagen_portada = String(req.body.imagen_portada).trim();

    if (req.body.compania_id !== undefined) {
      updateData.compania_id = req.body.compania_id ? normalizarObjectId(req.body.compania_id) : null;
    }

    if (req.body.consola_ids !== undefined) {
      updateData.consola_ids = normalizarConsolaIds(req.body.consola_ids);
    }

    const actualizado = await VideojuegoModel.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true }
    );

    if (!actualizado) {
      res.status(404).json({ mensaje: 'Videojuego no encontrado' });
      return;
    }

    // Recalcular scores de compañías y consolas previas y nuevas si cambiaron
    const companiasAfectadas = new Set<string>();
    if (juegoPrevio.compania_id) companiasAfectadas.add(String(juegoPrevio.compania_id));
    if (actualizado.compania_id) companiasAfectadas.add(String(actualizado.compania_id));
    for (const cId of companiasAfectadas) {
      await recalcularScoreCompania(cId);
    }

    const consolasAfectadas = new Set<string>();
    if (Array.isArray(juegoPrevio.consola_ids)) {
      juegoPrevio.consola_ids.forEach((id: any) => consolasAfectadas.add(String(id)));
    }
    if (Array.isArray(actualizado.consola_ids)) {
      actualizado.consola_ids.forEach((id: any) => consolasAfectadas.add(String(id)));
    }
    if (consolasAfectadas.size > 0) {
      await recalcularScoresConsolas(Array.from(consolasAfectadas));
    }

    res.json(actualizado);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al actualizar videojuego', error });
  }
};

export const deleteVideojuego = async (req: Request, res: Response): Promise<void> => {
  try {
    const eliminado: any = await VideojuegoModel.findByIdAndDelete(req.params.id);
    if (!eliminado) {
      res.status(404).json({ mensaje: 'Videojuego no encontrado' });
      return;
    }

    // Limpiar calificaciones asociadas al juego eliminado
    await CalificacionModel.deleteMany({ videojuego_id: String(eliminado._id) });

    // Recalcular scores de la compañía y consolas asociadas
    if (eliminado.compania_id) {
      await recalcularScoreCompania(String(eliminado.compania_id));
    }
    if (Array.isArray(eliminado.consola_ids) && eliminado.consola_ids.length > 0) {
      await recalcularScoresConsolas(eliminado.consola_ids);
    }

    res.json({ mensaje: 'Videojuego eliminado correctamente' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al eliminar videojuego', error });
  }
};
