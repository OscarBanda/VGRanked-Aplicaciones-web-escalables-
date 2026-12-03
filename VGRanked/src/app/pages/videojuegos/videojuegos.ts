import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Card } from '../../components/card/card';
import { LibraryHeader } from '../../components/library-header/library-header';
import { FilterBar } from '../../components/filter-bar/filter-bar';
import { ApiService } from '../../services/api.service';
import { Videojuego, Compania, Consola } from '../../models/api.models';
import { comprimirImagenPerfil } from '../../utils/image.utils';

@Component({
  selector: 'app-videojuegos',
  standalone: true,
  imports: [CommonModule, FormsModule, Card, LibraryHeader, FilterBar],
  templateUrl: './videojuegos.html',
  styleUrl: './videojuegos.css'
})
export class Videojuegos implements OnInit {
  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);

  busqueda = '';
  generoSeleccionado = 'Todos';
  ordenSeleccionado = 'nombre';
  cargando = true;

  videojuegos: Videojuego[] = [];
  companias: Compania[] = [];
  consolas: Consola[] = [];

  // Modal de agregar videojuego (solo administrador)
  mostrarModalAgregar = false;
  guardandoJuego = false;
  errorFormulario: string | null = null;
  mensajeExito: string | null = null;

  nuevoJuego = {
    nombre: '',
    genero: '',
    descripcion: '',
    compania_id: '',
    consola_ids: [] as string[],
    imagen_cover: '',
    imagen_portada: '',
  };

  get esAdmin(): boolean {
    return this.api.esAdmin();
  }

  ngOnInit(): void {
    this.cargarVideojuegos();
    if (this.esAdmin) {
      this.cargarCatalogosAdmin();
    }
  }

  cargarCatalogosAdmin(): void {
    this.api.getCompanias().subscribe({
      next: (data) => {
        this.companias = data;
        this.cdr.detectChanges();
      },
      error: () => {}
    });
    this.api.getConsolas().subscribe({
      next: (data) => {
        this.consolas = data;
        this.cdr.detectChanges();
      },
      error: () => {}
    });
  }

  cargarVideojuegos(): void {
    this.cargando = true;
    this.api.getVideojuegos().subscribe({
      next: (data) => {
        this.videojuegos = data;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('[Videojuegos] Error al cargar videojuegos de MongoDB:', err);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  abrirModalAgregar(): void {
    if (this.companias.length === 0 || this.consolas.length === 0) {
      this.cargarCatalogosAdmin();
    }
    this.nuevoJuego = {
      nombre: '',
      genero: '',
      descripcion: '',
      compania_id: '',
      consola_ids: [],
      imagen_cover: '',
      imagen_portada: '',
    };
    this.errorFormulario = null;
    this.mostrarModalAgregar = true;
    this.cdr.detectChanges();
  }

  cerrarModalAgregar(): void {
    if (this.guardandoJuego) return;
    this.mostrarModalAgregar = false;
    this.errorFormulario = null;
    this.cdr.detectChanges();
  }

  toggleConsolaSeleccionada(consolaId: string): void {
    if (!consolaId) return;
    if (this.nuevoJuego.consola_ids.includes(consolaId)) {
      this.nuevoJuego.consola_ids = this.nuevoJuego.consola_ids.filter(id => id !== consolaId);
    } else {
      this.nuevoJuego.consola_ids = [...this.nuevoJuego.consola_ids, consolaId];
    }
  }

  consolaEstaSeleccionada(consolaId: string): boolean {
    return this.nuevoJuego.consola_ids.includes(consolaId);
  }

  async onImagenJuegoSelected(event: Event, tipo: 'cover' | 'portada'): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.errorFormulario = null;
    try {
      const maxDim = tipo === 'portada' ? 1280 : 600;
      const comprimida = await comprimirImagenPerfil(file, maxDim, 0.82);
      if (tipo === 'cover') {
        this.nuevoJuego.imagen_cover = comprimida;
      } else {
        this.nuevoJuego.imagen_portada = comprimida;
      }
    } catch (err: any) {
      this.errorFormulario = err?.message || 'No se pudo cargar la imagen seleccionada.';
    } finally {
      this.cdr.detectChanges();
    }
  }

  quitarImagenJuego(tipo: 'cover' | 'portada'): void {
    if (tipo === 'cover') {
      this.nuevoJuego.imagen_cover = '';
    } else {
      this.nuevoJuego.imagen_portada = '';
    }
    this.cdr.detectChanges();
  }

  esImagenPrevisualizable(valor: string): boolean {
    if (!valor) return false;
    const v = valor.trim();
    return v.startsWith('http://') || v.startsWith('https://') || v.startsWith('data:image/') || v.startsWith('/') || v.startsWith('assets');
  }

  guardarNuevoVideojuego(): void {
    if (!this.nuevoJuego.nombre.trim() || !this.nuevoJuego.genero.trim()) {
      this.errorFormulario = 'El nombre y el género del videojuego son obligatorios.';
      return;
    }

    this.guardandoJuego = true;
    this.errorFormulario = null;

    const payload: Partial<Videojuego> = {
      nombre: this.nuevoJuego.nombre.trim(),
      genero: this.nuevoJuego.genero.trim(),
      descripcion: this.nuevoJuego.descripcion.trim(),
      imagen_cover: this.nuevoJuego.imagen_cover.trim(),
      imagen_portada: this.nuevoJuego.imagen_portada.trim(),
      consola_ids: this.nuevoJuego.consola_ids,
    };

    if (this.nuevoJuego.compania_id) {
      payload.compania_id = this.nuevoJuego.compania_id;
    }

    this.api.crearVideojuego(payload).subscribe({
      next: () => {
        this.guardandoJuego = false;
        this.mostrarModalAgregar = false;
        this.cargarVideojuegos();
        this.mostrarMensajeTemporal('Videojuego agregado correctamente al catálogo.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardandoJuego = false;
        this.errorFormulario = err?.error?.mensaje || 'No se pudo guardar el videojuego. Verifica tu sesión de administrador.';
        this.cdr.detectChanges();
      }
    });
  }

  mostrarMensajeTemporal(texto: string): void {
    this.mensajeExito = texto;
    setTimeout(() => {
      this.mensajeExito = null;
      this.cdr.detectChanges();
    }, 3500);
  }

  get generos(): string[] {
    return [
      'Todos',
      ...new Set(this.videojuegos.map(juego => juego.genero).filter(Boolean))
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
}
