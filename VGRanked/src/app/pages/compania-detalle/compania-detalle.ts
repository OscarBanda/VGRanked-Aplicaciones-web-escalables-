import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Card } from '../../components/card/card';
import { FilterBar } from '../../components/filter-bar/filter-bar';
import { ApiService } from '../../services/api.service';
import { Compania, Videojuego } from '../../models/api.models';

@Component({
  selector: 'app-compania-detalle',
  standalone: true,
  imports: [CommonModule, RouterLink, Card, FilterBar],
  templateUrl: './compania-detalle.html',
  styleUrl: './compania-detalle.css',
})
export class CompaniaDetalle implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);
  private location = inject(Location);

  compania: Compania | null = null;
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
        this.error = 'Identificador de compañía no válido';
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  cargarDatos(id: string): void {
    this.cargando = true;
    this.error = null;

    this.api.getCompania(id).subscribe({
      next: (comp) => {
        this.compania = comp;

        // Cargar los videojuegos asociados a esta compañía
        this.api.getVideojuegosPorCompania(id).subscribe({
          next: (juegos) => {
            this.videojuegos = juegos;
            this.cargando = false;
            this.cdr.detectChanges();
          },
          error: (errJuegos) => {
            console.warn('[CompaniaDetalle] Error al obtener juegos por ruta directa, usando fallback:', errJuegos);
            // Fallback: consultar todos los juegos y filtrar localmente
            this.api.getVideojuegos().subscribe({
              next: (todosLosJuegos) => {
                const cIdStr = String(comp._id || comp.id || id).trim();
                const cNumId = comp.id !== undefined ? String(comp.id).trim() : null;

                this.videojuegos = todosLosJuegos.filter(j => {
                  const jCompId = j.compania_id ? String(j.compania_id).trim() : '';
                  return jCompId === cIdStr || (cNumId !== null && jCompId === cNumId);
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
        console.error('[CompaniaDetalle] Error al cargar compañía:', err);
        this.error = 'No se pudo encontrar la compañía solicitada.';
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
      this.router.navigate(['/companias']);
    }
  }
}
