import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Card } from '../../components/card/card';
import { ApiService } from '../../services/api.service';
import { Videojuego, Compania, Consola } from '../../models/api.models';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [Card, RouterLink],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class Home implements OnInit {
  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);

  videojuegosRecientes: Videojuego[] = [];
  videojuegosMejorRankeados: Videojuego[] = [];
  companiasDestacadas: Compania[] = [];
  consolasDestacadas: Consola[] = [];

  ngOnInit(): void {
    this.cargarDatos();
  }

  cargarDatos(): void {
    // Videojuegos
    this.api.getVideojuegos().subscribe({
      next: (juegos) => {
        this.videojuegosRecientes = [...juegos]
          .sort((a, b) => {
            const fechaDiff = this.obtenerTimestampCreacion(b) - this.obtenerTimestampCreacion(a);
            if (fechaDiff !== 0) return fechaDiff;
            return String(b._id || '').localeCompare(String(a._id || ''));
          })
          .slice(0, 3);
        this.videojuegosMejorRankeados = [...juegos]
          .sort((a, b) => (b.score_global || 0) - (a.score_global || 0))
          .slice(0, 4);
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error cargando juegos en Home:', err)
    });

    // Compañías
    this.api.getCompanias().subscribe({
      next: (companias) => {
        this.companiasDestacadas = [...companias]
          .sort((a, b) => {
            const aSin = a.sin_calificar || (a.total_calificaciones === 0) || !a.score_ranking;
            const bSin = b.sin_calificar || (b.total_calificaciones === 0) || !b.score_ranking;
            if (aSin && !bSin) return 1;
            if (!aSin && bSin) return -1;
            return (b.score_ranking || 0) - (a.score_ranking || 0);
          })
          .slice(0, 4);
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error cargando compañías en Home:', err)
    });

    // Consolas
    this.api.getConsolas().subscribe({
      next: (consolas) => {
        this.consolasDestacadas = [...consolas]
          .sort((a, b) => {
            const aSin = a.sin_calificar || (a.total_calificaciones === 0) || !a.score_ranking;
            const bSin = b.sin_calificar || (b.total_calificaciones === 0) || !b.score_ranking;
            if (aSin && !bSin) return 1;
            if (!aSin && bSin) return -1;
            return (b.score_ranking || 0) - (a.score_ranking || 0);
          })
          .slice(0, 4);
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error cargando consolas en Home:', err)
    });
  }

  private obtenerTimestampCreacion(juego: Videojuego): number {
    if (juego.createdAt) {
      const tiempo = new Date(juego.createdAt).getTime();
      if (!isNaN(tiempo)) return tiempo;
    }
    if (juego._id && typeof juego._id === 'string' && /^[a-fA-F0-9]{24}$/.test(juego._id)) {
      return parseInt(juego._id.substring(0, 8), 16) * 1000;
    }
    return 0;
  }
}
