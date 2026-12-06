import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Card } from '../../components/card/card';
import { FilterBar } from '../../components/filter-bar/filter-bar';
import { ApiService } from '../../services/api.service';
import { Consola, Videojuego } from '../../models/api.models';
import { comprimirImagenPerfil } from '../../utils/image.utils';

@Component({
  selector: 'app-consola-detalle',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, Card, FilterBar],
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

  // Estados de administrador (editar / eliminar)
  mostrarModalEditar = false;
  mostrarModalEliminar = false;
  guardandoEdicion = false;
  eliminando = false;
  errorAdmin: string | null = null;
  mensajeAccion: string | null = null;

  formEdicion = {
    nombre: '',
    abreviatura: '',
    informacion_general: '',
    imagen: '',
  };

  get esAdmin(): boolean {
    return this.api.esAdmin();
  }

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

  // --- Acciones de Administrador ---
  abrirModalEditar(): void {
    if (!this.esAdmin || !this.consola) return;
    this.formEdicion = {
      nombre: this.consola.nombre || '',
      abreviatura: this.consola.abreviatura || '',
      informacion_general: this.consola.informacion_general || '',
      imagen: this.consola.imagen || '',
    };
    this.errorAdmin = null;
    this.mostrarModalEditar = true;
    this.cdr.detectChanges();
  }

  cerrarModalEditar(): void {
    if (this.guardandoEdicion) return;
    this.mostrarModalEditar = false;
    this.errorAdmin = null;
    this.cdr.detectChanges();
  }

  async onImagenEdicionSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.errorAdmin = null;
    try {
      const comprimida = await comprimirImagenPerfil(file, 600, 0.85);
      this.formEdicion.imagen = comprimida;
    } catch (err: any) {
      this.errorAdmin = err?.message || 'No se pudo cargar la imagen seleccionada.';
    } finally {
      this.cdr.detectChanges();
    }
  }

  quitarImagenEdicion(): void {
    this.formEdicion.imagen = '';
    this.cdr.detectChanges();
  }

  esImagenPrevisualizable(valor: string): boolean {
    if (!valor) return false;
    const v = valor.trim();
    return v.startsWith('http://') || v.startsWith('https://') || v.startsWith('data:image/') || v.startsWith('/') || v.startsWith('assets');
  }

  guardarEdicionConsola(): void {
    if (!this.esAdmin || !this.consola) return;
    if (!this.formEdicion.nombre.trim()) {
      this.errorAdmin = 'El nombre de la consola es obligatorio.';
      return;
    }

    const consolaId = String(this.consola._id || this.consola.id);
    this.guardandoEdicion = true;
    this.errorAdmin = null;

    this.api.actualizarConsola(consolaId, {
      nombre: this.formEdicion.nombre.trim(),
      abreviatura: this.formEdicion.abreviatura.trim(),
      informacion_general: this.formEdicion.informacion_general.trim(),
      imagen: this.formEdicion.imagen.trim(),
    }).subscribe({
      next: () => {
        this.guardandoEdicion = false;
        this.mostrarModalEditar = false;
        this.cargarDatos(consolaId);
        this.mostrarMensajeTemporal('Consola actualizada correctamente.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardandoEdicion = false;
        this.errorAdmin = err?.error?.mensaje || 'No se pudo actualizar la consola.';
        this.cdr.detectChanges();
      }
    });
  }

  abrirModalEliminar(): void {
    if (!this.esAdmin || !this.consola) return;
    this.errorAdmin = null;
    this.mostrarModalEliminar = true;
    this.cdr.detectChanges();
  }

  cerrarModalEliminar(): void {
    if (this.eliminando) return;
    this.mostrarModalEliminar = false;
    this.errorAdmin = null;
    this.cdr.detectChanges();
  }

  confirmarEliminarConsola(): void {
    if (!this.esAdmin || !this.consola) return;
    const consolaId = String(this.consola._id || this.consola.id);
    this.eliminando = true;
    this.errorAdmin = null;

    this.api.eliminarConsola(consolaId).subscribe({
      next: () => {
        this.eliminando = false;
        this.mostrarModalEliminar = false;
        this.router.navigate(['/consolas']);
      },
      error: (err) => {
        this.eliminando = false;
        this.errorAdmin = err?.error?.mensaje || 'No se pudo eliminar la consola.';
        this.cdr.detectChanges();
      }
    });
  }

  mostrarMensajeTemporal(texto: string): void {
    this.mensajeAccion = texto;
    setTimeout(() => {
      this.mensajeAccion = null;
      this.cdr.detectChanges();
    }, 3500);
  }
}
