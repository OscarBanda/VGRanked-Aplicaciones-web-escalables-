import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../services/api.service';
import { Videojuego, Compania, Consola } from '../../models/api.models';
import { comprimirImagenPerfil } from '../../utils/image.utils';

@Component({
  selector: 'app-videojuego-detalle',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './videojuego-detalle.html',
  styleUrl: './videojuego-detalle.css'
})
export class VideojuegoDetalle implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);

  juego: Videojuego | null = null;
  compania: Compania | null = null;
  consolas: Consola[] = [];
  cargando = true;
  error: string | null = null;

  // Estados de usuario
  enMiLista = false;
  calificacionUsuario: number | null = null;
  mostrarCalificador = false;
  mensajeAccion: string | null = null;

  // Estados de administrador (editar / eliminar)
  todasCompanias: Compania[] = [];
  todasConsolas: Consola[] = [];
  mostrarModalEditar = false;
  mostrarModalEliminar = false;
  guardandoEdicion = false;
  eliminandoJuego = false;
  errorAdmin: string | null = null;

  formEdicion = {
    nombre: '',
    genero: '',
    descripcion: '',
    compania_id: '',
    consola_ids: [] as string[],
    imagen_cover: '',
    imagen_portada: '',
  };

  ngOnInit(): void {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.cargarVideojuego(id);
      } else {
        this.error = 'No se proporcionó un ID de videojuego.';
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  get tieneSesion(): boolean {
    return this.api.estaAutenticado();
  }

  get esAdmin(): boolean {
    return this.api.esAdmin();
  }

  cargarVideojuego(id: string): void {
    this.cargando = true;
    this.error = null;

    this.api.getVideojuego(id).subscribe({
      next: (data) => {
        this.juego = data;
        this.cargando = false;

        this.verificarEstadoUsuario(id);
        if (data.mi_calificacion) {
          this.calificacionUsuario = data.mi_calificacion;
        }

        // Si ya incluye la compañía en la respuesta
        if (data.compania) {
          this.compania = data.compania;
        } else if (data.compania_id) {
          this.cargarCompania(String(data.compania_id));
        }

        // Consolas asociadas
        this.consolas = Array.isArray(data.consolas) ? data.consolas : [];

        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('[VideojuegoDetalle] Error al obtener el juego:', err);
        this.error = 'No se pudo encontrar el videojuego solicitado.';
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  cargarCompania(companiaId: string): void {
    this.api.getCompania(companiaId).subscribe({
      next: (comp) => {
        this.compania = comp;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.warn('[VideojuegoDetalle] No se pudo obtener la información de la compañía:', err);
      }
    });
  }

  verificarEstadoUsuario(juegoId: string): void {
    if (!this.tieneSesion) return;
    this.enMiLista = this.api.estaEnLista(juegoId);
    this.calificacionUsuario = this.api.getCalificacionUsuario(juegoId);
  }

  toggleLista(): void {
    if (!this.tieneSesion || !this.juego) return;

    const juegoId = String(this.juego._id || this.juego.id);
    const agregado = this.api.toggleListaUsuario(juegoId);
    this.enMiLista = agregado;

    if (agregado) {
      this.mostrarMensajeTemporal('Videojuego guardado en tu lista personal');
    } else {
      this.mostrarMensajeTemporal('Videojuego eliminado de tu lista');
    }
    this.cdr.detectChanges();
  }

  toggleCalificador(): void {
    if (!this.tieneSesion) return;
    this.mostrarCalificador = !this.mostrarCalificador;
  }

  guardarCalificacion(puntos: number): void {
    if (!this.tieneSesion || !this.juego) return;

    const juegoId = String(this.juego._id || this.juego.id);
    this.calificacionUsuario = puntos;
    this.mostrarCalificador = false;

    this.api.calificarVideojuego(juegoId, puntos).subscribe({
      next: (res) => {
        if (this.juego) {
          this.juego.score_global = res.score_global;
          this.juego.total_calificaciones = res.total_calificaciones;
        }
        this.refrescarRelaciones(juegoId);
        this.mostrarMensajeTemporal(`¡Calificación registrada! Has calificado este juego con un ${puntos}/10. Nuevo score global: ${res.score_global}/10`);
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al calificar videojuego:', err);
        this.mostrarMensajeTemporal(`Tu calificación de ${puntos}/10 se guardó en tu perfil.`);
        this.cdr.detectChanges();
      }
    });
  }

  quitarCalificacion(): void {
    if (!this.tieneSesion || !this.juego) return;

    const juegoId = String(this.juego._id || this.juego.id);
    this.api.eliminarCalificacion(juegoId).subscribe({
      next: (res) => {
        this.calificacionUsuario = null;
        if (this.juego) {
          this.juego.score_global = res.score_global;
          this.juego.total_calificaciones = res.total_calificaciones;
        }
        this.refrescarRelaciones(juegoId);
        this.mostrarCalificador = false;
        this.mostrarMensajeTemporal('Has quitado tu calificación para este videojuego.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error al quitar calificación:', err);
        this.calificacionUsuario = null;
        this.mostrarCalificador = false;
        this.mostrarMensajeTemporal('Calificación removida de tu perfil.');
        this.cdr.detectChanges();
      }
    });
  }

  refrescarRelaciones(juegoId: string): void {
    this.api.getVideojuego(juegoId).subscribe({
      next: (data) => {
        if (data.compania) {
          this.compania = data.compania;
        }
        if (Array.isArray(data.consolas)) {
          this.consolas = data.consolas;
        }
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  get estaSinCalificar(): boolean {
    if (!this.juego) return true;
    if (this.juego.total_calificaciones !== undefined && this.juego.total_calificaciones !== null) {
      return this.juego.total_calificaciones === 0;
    }
    return !this.juego.score_global || this.juego.score_global === 0;
  }

  mostrarMensajeTemporal(texto: string): void {
    this.mensajeAccion = texto;
    setTimeout(() => {
      this.mensajeAccion = null;
      this.cdr.detectChanges();
    }, 3500);
  }

  get coverClass(): string {
    const raw = this.juego?.imagen_cover || 'elden';
    const c = raw.replace('cover-', '');
    return c.startsWith('cover-') ? c : `cover-${c}`;
  }

  get isCoverImage(): boolean {
    const img = this.juego?.imagen_cover;
    if (!img) return false;
    return img.startsWith('http') || img.startsWith('assets') || img.startsWith('/') || img.startsWith('data:image/') || img.includes('.');
  }

  get isPortadaImage(): boolean {
    const img = this.juego?.imagen_portada;
    if (!img) return false;
    return img.startsWith('http') || img.startsWith('assets') || img.startsWith('/') || img.startsWith('data:image/') || img.includes('.');
  }

  get formattedScore(): string {
    const s = this.juego?.score_global;
    if (typeof s === 'number') {
      return s.toFixed(1);
    }
    if (typeof s === 'string') {
      const num = parseFloat(s);
      return isNaN(num) ? s : num.toFixed(1);
    }
    return '0.0';
  }

  get scorePercent(): number {
    const s = Number(this.juego?.score_global || 0);
    return Math.min(Math.max(s * 10, 0), 100);
  }

  get scoreLabelEvaluation(): string {
    const s = Number(this.juego?.score_global || 0);
    if (s >= 9.0) return 'Obra Maestra';
    if (s >= 8.0) return 'Excelente';
    if (s >= 7.0) return 'Muy Bueno';
    if (s >= 6.0) return 'Bueno';
    if (s >= 5.0) return 'Aceptable';
    return 'Calificación Regular';
  }

  volver(): void {
    this.router.navigate(['/videojuegos']);
  }

  // --- Acciones de Administrador ---
  cargarCatalogosAdmin(): void {
    if (this.todasCompanias.length === 0) {
      this.api.getCompanias().subscribe({
        next: (data) => {
          this.todasCompanias = data;
          this.cdr.detectChanges();
        },
        error: () => {}
      });
    }
    if (this.todasConsolas.length === 0) {
      this.api.getConsolas().subscribe({
        next: (data) => {
          this.todasConsolas = data;
          this.cdr.detectChanges();
        },
        error: () => {}
      });
    }
  }

  abrirModalEditar(): void {
    if (!this.esAdmin || !this.juego) return;
    this.cargarCatalogosAdmin();

    const consolaIdsActuales = Array.isArray(this.juego.consola_ids)
      ? this.juego.consola_ids.map(id => String(id))
      : this.consolas.map(c => String(c._id || '')).filter(Boolean);

    this.formEdicion = {
      nombre: this.juego.nombre || '',
      genero: this.juego.genero || '',
      descripcion: this.juego.descripcion || '',
      compania_id: this.juego.compania_id ? String(this.juego.compania_id) : (this.compania?._id ? String(this.compania._id) : ''),
      consola_ids: consolaIdsActuales,
      imagen_cover: this.juego.imagen_cover || '',
      imagen_portada: this.juego.imagen_portada || '',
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

  toggleConsolaEdicion(consolaId: string): void {
    if (!consolaId) return;
    if (this.formEdicion.consola_ids.includes(consolaId)) {
      this.formEdicion.consola_ids = this.formEdicion.consola_ids.filter(id => id !== consolaId);
    } else {
      this.formEdicion.consola_ids = [...this.formEdicion.consola_ids, consolaId];
    }
  }

  consolaEnEdicion(consolaId: string): boolean {
    return this.formEdicion.consola_ids.includes(consolaId);
  }

  async onImagenEdicionSelected(event: Event, tipo: 'cover' | 'portada'): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.errorAdmin = null;
    try {
      const maxDim = tipo === 'portada' ? 1280 : 600;
      const comprimida = await comprimirImagenPerfil(file, maxDim, 0.82);
      if (tipo === 'cover') {
        this.formEdicion.imagen_cover = comprimida;
      } else {
        this.formEdicion.imagen_portada = comprimida;
      }
    } catch (err: any) {
      this.errorAdmin = err?.message || 'No se pudo cargar la imagen seleccionada.';
    } finally {
      this.cdr.detectChanges();
    }
  }

  quitarImagenEdicion(tipo: 'cover' | 'portada'): void {
    if (tipo === 'cover') {
      this.formEdicion.imagen_cover = '';
    } else {
      this.formEdicion.imagen_portada = '';
    }
    this.cdr.detectChanges();
  }

  esImagenPrevisualizable(valor: string): boolean {
    if (!valor) return false;
    const v = valor.trim();
    return v.startsWith('http://') || v.startsWith('https://') || v.startsWith('data:image/') || v.startsWith('/') || v.startsWith('assets');
  }

  guardarEdicionVideojuego(): void {
    if (!this.esAdmin || !this.juego) return;
    if (!this.formEdicion.nombre.trim() || !this.formEdicion.genero.trim()) {
      this.errorAdmin = 'El nombre y el género son obligatorios.';
      return;
    }

    const juegoId = String(this.juego._id || this.juego.id);
    this.guardandoEdicion = true;
    this.errorAdmin = null;

    this.api.actualizarVideojuego(juegoId, {
      nombre: this.formEdicion.nombre.trim(),
      genero: this.formEdicion.genero.trim(),
      descripcion: this.formEdicion.descripcion.trim(),
      compania_id: this.formEdicion.compania_id || null,
      consola_ids: this.formEdicion.consola_ids,
      imagen_cover: this.formEdicion.imagen_cover.trim(),
      imagen_portada: this.formEdicion.imagen_portada.trim(),
    }).subscribe({
      next: () => {
        this.guardandoEdicion = false;
        this.mostrarModalEditar = false;
        this.cargarVideojuego(juegoId);
        this.mostrarMensajeTemporal('Videojuego actualizado correctamente.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardandoEdicion = false;
        this.errorAdmin = err?.error?.mensaje || 'No se pudo actualizar el videojuego.';
        this.cdr.detectChanges();
      }
    });
  }

  abrirModalEliminar(): void {
    if (!this.esAdmin || !this.juego) return;
    this.errorAdmin = null;
    this.mostrarModalEliminar = true;
    this.cdr.detectChanges();
  }

  cerrarModalEliminar(): void {
    if (this.eliminandoJuego) return;
    this.mostrarModalEliminar = false;
    this.errorAdmin = null;
    this.cdr.detectChanges();
  }

  confirmarEliminarVideojuego(): void {
    if (!this.esAdmin || !this.juego) return;
    const juegoId = String(this.juego._id || this.juego.id);
    this.eliminandoJuego = true;
    this.errorAdmin = null;

    this.api.eliminarVideojuego(juegoId).subscribe({
      next: () => {
        this.eliminandoJuego = false;
        this.mostrarModalEliminar = false;
        this.router.navigate(['/videojuegos']);
      },
      error: (err) => {
        this.eliminandoJuego = false;
        this.errorAdmin = err?.error?.mensaje || 'No se pudo eliminar el videojuego.';
        this.cdr.detectChanges();
      }
    });
  }
}
