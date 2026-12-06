import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { CompaniaModel } from '../models/compania.model.js';
import { VideojuegoModel } from '../models/videojuego.model.js';

/**
 * Calcula dinámicamente el promedio ponderado de los videojuegos asociados a una compañía.
 * Si un juego no tiene calificaciones (total_calificaciones === 0 o score_global === 0),
 * no se toma en cuenta para el promedio.
 * Si la compañía no tiene ningún juego con calificaciones, queda como "sin calificar" (score: 0).
 */
export const calcularScoreCompania = (compania: any, todosLosJuegos: any[]) => {
  const cIdStr = String(compania._id || compania.id || '').trim();
  const cNumId = (compania as any).id !== undefined ? String((compania as any).id).trim() : null;

  // Filtrar juegos asociados a esta compañía
  const juegosAsociados = todosLosJuegos.filter(j => {
    const jCompId = j.compania_id ? String(j.compania_id).trim() : '';
    return jCompId === cIdStr || (cNumId !== null && jCompId === cNumId);
  });

  // Filtrar solo los que tienen calificaciones reales
  const juegosCalificados = juegosAsociados.filter(j => {
    const totalCalifs = j.total_calificaciones ?? 0;
    const score = j.score_global ?? 0;
    return totalCalifs > 0 && score > 0;
  });

  if (juegosCalificados.length === 0) {
    return {
      score_ranking: 0,
      total_calificaciones: 0,
      total_juegos_calificados: 0,
      total_juegos_asociados: juegosAsociados.length,
      sin_calificar: true
    };
  }

  const suma = juegosCalificados.reduce((acc, j) => acc + Number(j.score_global), 0);
  const promedio = Number((suma / juegosCalificados.length).toFixed(1));
  const totalCalifs = juegosCalificados.reduce((acc, j) => acc + (j.total_calificaciones || 0), 0);

  return {
    score_ranking: promedio,
    total_calificaciones: totalCalifs,
    total_juegos_calificados: juegosCalificados.length,
    total_juegos_asociados: juegosAsociados.length,
    sin_calificar: false
  };
};

export const recalcularScoreCompania = async (companiaId: string): Promise<number | null> => {
  try {
    const cStr = String(companiaId).trim();
    if (!cStr) return null;

    let compania: any = null;
    if (mongoose.Types.ObjectId.isValid(cStr) && cStr.length === 24) {
      compania = await CompaniaModel.findById(cStr);
    }
    if (!compania) {
      const num = Number(cStr);
      if (!isNaN(num)) {
        compania = await CompaniaModel.findOne({ id: num });
      }
    }
    if (!compania) return null;

    const juegos = await VideojuegoModel.find().lean();
    const stats = calcularScoreCompania(compania, juegos);

    compania.score_ranking = stats.score_ranking;
    compania.total_calificaciones = stats.total_calificaciones;
    await compania.save();

    return stats.score_ranking;
  } catch (err) {
    console.warn('[recalcularScoreCompania] Error:', err);
    return null;
  }
};

export const getCompanias = async (req: Request, res: Response): Promise<void> => {
  try {
    const companias = await CompaniaModel.find().lean();
    const videojuegos = await VideojuegoModel.find().lean();

    const enriquecidas = companias.map((comp: any) => {
      const stats = calcularScoreCompania(comp, videojuegos);
      return {
        ...comp,
        score_ranking: stats.score_ranking,
        total_calificaciones: stats.total_calificaciones,
        total_juegos_calificados: stats.total_juegos_calificados,
        total_juegos: stats.total_juegos_asociados,
        sin_calificar: stats.sin_calificar
      };
    });

    res.json(enriquecidas);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener compañías', error });
  }
};

export const getCompaniaById = async (req: Request, res: Response): Promise<void> => {
  try {
    const paramId = String(req.params.id).trim();
    let compania: any = null;

    if (mongoose.Types.ObjectId.isValid(paramId) && paramId.length === 24) {
      compania = await CompaniaModel.findById(paramId).lean();
    }

    if (!compania) {
      const numId = Number(paramId);
      if (!isNaN(numId)) {
        compania = await CompaniaModel.findOne({ id: numId }).lean();
      }
    }

    if (!compania) {
      res.status(404).json({ mensaje: 'Compañía no encontrada' });
      return;
    }

    const videojuegos = await VideojuegoModel.find().lean();
    const stats = calcularScoreCompania(compania, videojuegos);

    compania.score_ranking = stats.score_ranking;
    compania.total_calificaciones = stats.total_calificaciones;
    compania.total_juegos_calificados = stats.total_juegos_calificados;
    compania.total_juegos = stats.total_juegos_asociados;
    compania.sin_calificar = stats.sin_calificar;

    res.json(compania);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al buscar compañía', error });
  }
};

export const getVideojuegosPorCompania = async (req: Request, res: Response): Promise<void> => {
  try {
    const paramId = String(req.params.id).trim();
    let compania: any = null;

    if (mongoose.Types.ObjectId.isValid(paramId) && paramId.length === 24) {
      compania = await CompaniaModel.findById(paramId).lean();
    }
    if (!compania) {
      const numId = Number(paramId);
      if (!isNaN(numId)) {
        compania = await CompaniaModel.findOne({ id: numId }).lean();
      }
    }

    const cIdStr = paramId;
    const cNumId = (compania as any)?.id !== undefined ? String((compania as any).id).trim() : null;

    const todosJuegos = await VideojuegoModel.find().lean();
    const juegosAsociados = todosJuegos.filter((j: any) => {
      const jCompId = j.compania_id ? String(j.compania_id).trim() : '';
      return jCompId === cIdStr || (cNumId !== null && jCompId === cNumId);
    });

    const enriquecidos = juegosAsociados.map((j: any) => ({
      ...j,
      compania: compania || null
    }));

    res.json(enriquecidos);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener videojuegos de la compañía', error });
  }
};

export const createCompania = async (req: Request, res: Response): Promise<void> => {
  try {
    const nombre = String(req.body.nombre || '').trim();
    if (!nombre) {
      res.status(400).json({ mensaje: 'El nombre de la compañía es obligatorio' });
      return;
    }

    const nuevaCompania = new CompaniaModel({
      nombre,
      informacion_general: req.body.informacion_general ? String(req.body.informacion_general).trim() : '',
      imagen_logo: req.body.imagen_logo ? String(req.body.imagen_logo).trim() : '',
      score_ranking: 0,
      total_calificaciones: 0,
    });
    const guardada = await nuevaCompania.save();
    res.status(201).json(guardada);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al crear compañía', error });
  }
};

export const updateCompania = async (req: Request, res: Response): Promise<void> => {
  try {
    const updateData: any = {};
    if (req.body.nombre !== undefined) updateData.nombre = String(req.body.nombre).trim();
    if (req.body.informacion_general !== undefined) updateData.informacion_general = String(req.body.informacion_general).trim();
    if (req.body.imagen_logo !== undefined) updateData.imagen_logo = String(req.body.imagen_logo).trim();

    if (updateData.nombre !== undefined && !updateData.nombre) {
      res.status(400).json({ mensaje: 'El nombre de la compañía no puede quedar vacío' });
      return;
    }

    const actualizada = await CompaniaModel.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true }
    );
    if (!actualizada) {
      res.status(404).json({ mensaje: 'Compañía no encontrada' });
      return;
    }
    res.json(actualizada);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al actualizar compañía', error });
  }
};

export const deleteCompania = async (req: Request, res: Response): Promise<void> => {
  try {
    const eliminada = await CompaniaModel.findByIdAndDelete(req.params.id);
    if (!eliminada) {
      res.status(404).json({ mensaje: 'Compañía no encontrada' });
      return;
    }

    // Desasociar la compañía eliminada de los videojuegos que la referenciaban
    await VideojuegoModel.updateMany(
      { $or: [{ compania_id: eliminada._id }, { compania_id: String(eliminada._id) }] },
      { $set: { compania_id: null } }
    );

    res.json({ mensaje: 'Compañía eliminada correctamente' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al eliminar compañía', error });
  }
};
