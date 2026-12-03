import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Card } from '../../components/card/card';
import { FilterBar } from '../../components/filter-bar/filter-bar';
import { ApiService } from '../../services/api.service';
import { Consola, Videojuego } from '../../models/api.models';

@Component({
  selector: 'app-consola-detalle',
  standalone: true,
  imports: [CommonModule, RouterLink, Card, FilterBar],
  templateUrl: './consola-detalle.html',
  styleUrl: './consola-detalle.css',
})
export class ConsolaDetalle implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);
  private location = inject(Location);

  consola: Consola | null = null;
  videojuegos: Videojuego[] = [];

  cargando = true;
  error: string | null = null;

  busqueda = '';
  generoSeleccionado = 'Todos';
  ordenSeleccionado = 'nombre';

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.cargarDatos(id);
      } else {
        this.error = 'Identificador de consola no válido';
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  cargarDatos(id: string): void {
    this.cargando = true;
    this.error = null;

    this.api.getConsola(id).subscribe({
      next: (cons) => {
        this.consola = cons;

        this.api.getVideojuegosPorConsola(id).subscribe({
          next: (juegos) => {
            this.videojuegos = juegos;
            this.cargando = false;
            this.cdr.detectChanges();
          },
          error: (errJuegos) => {
            console.warn('[ConsolaDetalle] Error al obtener juegos por ruta directa, usando fallback:', errJuegos);
            this.api.getVideojuegos().subscribe({
              next: (todosLosJuegos) => {
                const cIdStr = String(cons._id || cons.id || id).trim();
                const cNumId = cons.id !== undefined ? String(cons.id).trim() : null;

                this.videojuegos = todosLosJuegos.filter(j => {
                  const ids = Array.isArray(j.consola_ids) ? j.consola_ids : [];
                  return ids.some(rawId => {
                    const strId = String(rawId || '').trim();
                    return strId === cIdStr || (cNumId !== null && strId === cNumId);
                  });
                });

                this.cargando = false;
                this.cdr.detectChanges();
              },
              error: () => {
                this.videojuegos = [];
                this.cargando = false;
                this.cdr.detectChanges();
              }
            });
          }
        });
      },
      error: (err) => {
        console.error('[ConsolaDetalle] Error al cargar consola:', err);
        this.error = 'No se pudo encontrar la consola solicitada.';
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  get generos(): string[] {
    return [
      'Todos',
      ...new Set(this.videojuegos.map(j => j.genero).filter(Boolean))
    ];
  }

  get videojuegosFiltrados(): Videojuego[] {
    const texto = this.busqueda.toLowerCase().trim();

    const resultado = this.videojuegos.filter(juego => {
      const coincideNombre = juego.nombre ? juego.nombre.toLowerCase().includes(texto) : false;
      const coincideGenero =
        this.generoSeleccionado === 'Todos' ||
        juego.genero === this.generoSeleccionado;

      return coincideNombre && coincideGenero;
    });

    return [...resultado].sort((a, b) => {
      const aSin = (a.total_calificaciones ?? 0) === 0 || !a.score_global;
      const bSin = (b.total_calificaciones ?? 0) === 0 || !b.score_global;

      const scoreA = a.score_global || 0;
      const scoreB = b.score_global || 0;

      if (this.ordenSeleccionado === 'score-desc') {
        if (aSin && !bSin) return 1;
        if (!aSin && bSin) return -1;
        return scoreB - scoreA;
      }

      if (this.ordenSeleccionado === 'score-asc') {
        if (aSin && !bSin) return 1;
        if (!aSin && bSin) return -1;
        return scoreA - scoreB;
      }

      return (a.nombre || '').localeCompare(b.nombre || '');
    });
  }

  volver(): void {
    if (window.history.length > 1) {
      this.location.back();
    } else {
      this.router.navigate(['/consolas']);
    }
  }
}
