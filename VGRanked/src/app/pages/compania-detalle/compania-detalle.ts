import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Card } from '../../components/card/card';
import { FilterBar } from '../../components/filter-bar/filter-bar';
import { ApiService } from '../../services/api.service';
import { Compania, Videojuego } from '../../models/api.models';
import { comprimirImagenPerfil } from '../../utils/image.utils';

@Component({
  selector: 'app-compania-detalle',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, Card, FilterBar],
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

  // Estados de administrador (editar / eliminar)
  mostrarModalEditar = false;
  mostrarModalEliminar = false;
  guardandoEdicion = false;
  eliminando = false;
  errorAdmin: string | null = null;
  mensajeAccion: string | null = null;

  formEdicion = {
    nombre: '',
    informacion_general: '',
    imagen_logo: '',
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

  // --- Acciones de Administrador ---
  abrirModalEditar(): void {
    if (!this.esAdmin || !this.compania) return;
    this.formEdicion = {
      nombre: this.compania.nombre || '',
      informacion_general: this.compania.informacion_general || '',
      imagen_logo: this.compania.imagen_logo || '',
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

  async onLogoEdicionSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.errorAdmin = null;
    try {
      const comprimida = await comprimirImagenPerfil(file, 500, 0.85);
      this.formEdicion.imagen_logo = comprimida;
    } catch (err: any) {
      this.errorAdmin = err?.message || 'No se pudo cargar la imagen seleccionada.';
    } finally {
      this.cdr.detectChanges();
    }
  }

  quitarLogoEdicion(): void {
    this.formEdicion.imagen_logo = '';
    this.cdr.detectChanges();
  }

  esImagenPrevisualizable(valor: string): boolean {
    if (!valor) return false;
    const v = valor.trim();
    return v.startsWith('http://') || v.startsWith('https://') || v.startsWith('data:image/') || v.startsWith('/') || v.startsWith('assets');
  }

  guardarEdicionCompania(): void {
    if (!this.esAdmin || !this.compania) return;
    if (!this.formEdicion.nombre.trim()) {
      this.errorAdmin = 'El nombre de la compañía es obligatorio.';
      return;
    }

    const companiaId = String(this.compania._id || this.compania.id);
    this.guardandoEdicion = true;
    this.errorAdmin = null;

    this.api.actualizarCompania(companiaId, {
      nombre: this.formEdicion.nombre.trim(),
      informacion_general: this.formEdicion.informacion_general.trim(),
      imagen_logo: this.formEdicion.imagen_logo.trim(),
    }).subscribe({
      next: () => {
        this.guardandoEdicion = false;
        this.mostrarModalEditar = false;
        this.cargarDatos(companiaId);
        this.mostrarMensajeTemporal('Compañía actualizada correctamente.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardandoEdicion = false;
        this.errorAdmin = err?.error?.mensaje || 'No se pudo actualizar la compañía.';
        this.cdr.detectChanges();
      }
    });
  }

  abrirModalEliminar(): void {
    if (!this.esAdmin || !this.compania) return;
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

  confirmarEliminarCompania(): void {
    if (!this.esAdmin || !this.compania) return;
    const companiaId = String(this.compania._id || this.compania.id);
    this.eliminando = true;
    this.errorAdmin = null;

    this.api.eliminarCompania(companiaId).subscribe({
      next: () => {
        this.eliminando = false;
        this.mostrarModalEliminar = false;
        this.router.navigate(['/companias']);
      },
      error: (err) => {
        this.eliminando = false;
        this.errorAdmin = err?.error?.mensaje || 'No se pudo eliminar la compañía.';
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
