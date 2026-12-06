import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { ConsolaModel } from '../models/consola.model.js';
import { VideojuegoModel } from '../models/videojuego.model.js';
import { CompaniaModel } from '../models/compania.model.js';
import { calcularScoreCompania } from './companias.controller.js';

/**
 * Verifica si un videojuego está asociado a una consola determinada.
 * Soporta un arreglo `consola_ids` (ObjectId, string o número) en el documento del videojuego.
 */
export const juegoPerteneceAConsola = (juego: any, consola: any, fallbackId?: string): boolean => {
  const cIdStr = String(consola?._id || fallbackId || '').trim();
  const cNumId = consola?.id !== undefined ? String(consola.id).trim() : null;

  const ids = Array.isArray(juego.consola_ids) ? juego.consola_ids : [];
  return ids.some((rawId: any) => {
    const strId = String(rawId || '').trim();
    if (!strId) return false;
    return strId === cIdStr || (cNumId !== null && strId === cNumId);
  });
};

/**
 * Calcula dinámicamente el promedio de los videojuegos asociados a una consola.
 * Si un videojuego no tiene calificaciones (total_calificaciones === 0 o score_global === 0),
 * no se toma en cuenta para el promedio.
 * Si la consola no tiene ningún juego con calificaciones, queda como "sin calificar" (score: 0).
 */
export const calcularScoreConsola = (consola: any, todosLosJuegos: any[]) => {
  const juegosAsociados = todosLosJuegos.filter(j => juegoPerteneceAConsola(j, consola));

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

export const recalcularScoreConsola = async (consolaId: string): Promise<number | null> => {
  try {
    const cStr = String(consolaId).trim();
    if (!cStr) return null;

    let consola: any = null;
    if (mongoose.Types.ObjectId.isValid(cStr) && cStr.length === 24) {
      consola = await ConsolaModel.findById(cStr);
    }
    if (!consola) {
      const num = Number(cStr);
      if (!isNaN(num)) {
        consola = await ConsolaModel.findOne({ id: num });
      }
    }
    if (!consola) return null;

    const juegos = await VideojuegoModel.find().lean();
    const stats = calcularScoreConsola(consola, juegos);

    consola.score_ranking = stats.score_ranking;
    consola.total_calificaciones = stats.total_calificaciones;
    await consola.save();

    return stats.score_ranking;
  } catch (err) {
    console.warn('[recalcularScoreConsola] Error:', err);
    return null;
  }
};

export const recalcularScoresConsolas = async (consolaIds: any[]): Promise<void> => {
  if (!Array.isArray(consolaIds) || consolaIds.length === 0) return;
  for (const id of consolaIds) {
    if (id) {
      await recalcularScoreConsola(String(id));
    }
  }
};

export const getConsolas = async (req: Request, res: Response): Promise<void> => {
  try {
    const consolas = await ConsolaModel.find().lean();
    const videojuegos = await VideojuegoModel.find().lean();

    const enriquecidas = consolas.map((cons: any) => {
      const stats = calcularScoreConsola(cons, videojuegos);
      return {
        ...cons,
        score_ranking: stats.score_ranking,
        total_calificaciones: stats.total_calificaciones,
        total_juegos_calificados: stats.total_juegos_calificados,
        total_juegos: stats.total_juegos_asociados,
        sin_calificar: stats.sin_calificar
      };
    });

    res.json(enriquecidas);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener consolas', error });
  }
};

export const getConsolaById = async (req: Request, res: Response): Promise<void> => {
  try {
    const paramId = String(req.params.id).trim();
    let consola: any = null;

    if (mongoose.Types.ObjectId.isValid(paramId) && paramId.length === 24) {
      consola = await ConsolaModel.findById(paramId).lean();
    }

    if (!consola) {
      const numId = Number(paramId);
      if (!isNaN(numId)) {
        consola = await ConsolaModel.findOne({ id: numId }).lean();
      }
    }

    if (!consola) {
      res.status(404).json({ mensaje: 'Consola no encontrada' });
      return;
    }

    const videojuegos = await VideojuegoModel.find().lean();
    const stats = calcularScoreConsola(consola, videojuegos);

    consola.score_ranking = stats.score_ranking;
    consola.total_calificaciones = stats.total_calificaciones;
    consola.total_juegos_calificados = stats.total_juegos_calificados;
    consola.total_juegos = stats.total_juegos_asociados;
    consola.sin_calificar = stats.sin_calificar;

    res.json(consola);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al buscar consola', error });
  }
};

export const getVideojuegosPorConsola = async (req: Request, res: Response): Promise<void> => {
  try {
    const paramId = String(req.params.id).trim();
    let consola: any = null;

    if (mongoose.Types.ObjectId.isValid(paramId) && paramId.length === 24) {
      consola = await ConsolaModel.findById(paramId).lean();
    }
    if (!consola) {
      const numId = Number(paramId);
      if (!isNaN(numId)) {
        consola = await ConsolaModel.findOne({ id: numId }).lean();
      }
    }

    const todosJuegos = await VideojuegoModel.find().lean();
    const companias = await CompaniaModel.find().lean();
    const compMap = new Map<string, any>();
    for (const c of companias) {
      const stats = calcularScoreCompania(c, todosJuegos);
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

    const juegosAsociados = todosJuegos.filter((j: any) =>
      juegoPerteneceAConsola(j, consola, paramId)
    );

    const enriquecidos = juegosAsociados.map((j: any) => ({
      ...j,
      compania: compMap.get(String(j.compania_id || '')) || null
    }));

    res.json(enriquecidos);
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al obtener videojuegos de la consola', error });
  }
};

export const createConsola = async (req: Request, res: Response): Promise<void> => {
  try {
    const nombre = String(req.body.nombre || '').trim();
    if (!nombre) {
      res.status(400).json({ mensaje: 'El nombre de la consola es obligatorio' });
      return;
    }

    const nuevaConsola = new ConsolaModel({
      nombre,
      abreviatura: req.body.abreviatura ? String(req.body.abreviatura).trim() : '',
      informacion_general: req.body.informacion_general ? String(req.body.informacion_general).trim() : '',
      imagen: req.body.imagen ? String(req.body.imagen).trim() : '',
      score_ranking: 0,
      total_calificaciones: 0,
    });
    const guardada = await nuevaConsola.save();
    res.status(201).json(guardada);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al crear consola', error });
  }
};

export const updateConsola = async (req: Request, res: Response): Promise<void> => {
  try {
    const updateData: any = {};
    if (req.body.nombre !== undefined) updateData.nombre = String(req.body.nombre).trim();
    if (req.body.abreviatura !== undefined) updateData.abreviatura = String(req.body.abreviatura).trim();
    if (req.body.informacion_general !== undefined) updateData.informacion_general = String(req.body.informacion_general).trim();
    if (req.body.imagen !== undefined) updateData.imagen = String(req.body.imagen).trim();

    if (updateData.nombre !== undefined && !updateData.nombre) {
      res.status(400).json({ mensaje: 'El nombre de la consola no puede quedar vacío' });
      return;
    }

    const actualizada = await ConsolaModel.findByIdAndUpdate(
      req.params.id,
      { $set: updateData },
      { new: true }
    );
    if (!actualizada) {
      res.status(404).json({ mensaje: 'Consola no encontrada' });
      return;
    }
    res.json(actualizada);
  } catch (error) {
    res.status(400).json({ mensaje: 'Error al actualizar consola', error });
  }
};

export const deleteConsola = async (req: Request, res: Response): Promise<void> => {
  try {
    const eliminada = await ConsolaModel.findByIdAndDelete(req.params.id);
    if (!eliminada) {
      res.status(404).json({ mensaje: 'Consola no encontrada' });
      return;
    }

    // Quitar la consola eliminada del arreglo consola_ids de los videojuegos
    await VideojuegoModel.updateMany(
      {},
      { $pull: { consola_ids: { $in: [eliminada._id, String(eliminada._id)] } } }
    );

    res.json({ mensaje: 'Consola eliminada correctamente' });
  } catch (error) {
    res.status(500).json({ mensaje: 'Error al eliminar consola', error });
  }
};
