import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Card } from '../../components/card/card';
import { LibraryHeader } from '../../components/library-header/library-header';
import { FilterBar } from '../../components/filter-bar/filter-bar';
import { ApiService } from '../../services/api.service';
import { Consola } from '../../models/api.models';
import { comprimirImagenPerfil } from '../../utils/image.utils';

@Component({
  selector: 'app-consolas',
  standalone: true,
  imports: [CommonModule, FormsModule, Card, LibraryHeader, FilterBar],
  templateUrl: './consolas.html',
  styleUrl: './consolas.css',
})
export class Consolas implements OnInit {
  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);

  busqueda = '';
  ordenSeleccionado = 'nombre';
  cargando = true;

  consolas: Consola[] = [];

  // Modal de agregar consola (solo administrador)
  mostrarModalAgregar = false;
  guardando = false;
  errorFormulario: string | null = null;
  mensajeExito: string | null = null;

  nuevaConsola = {
    nombre: '',
    abreviatura: '',
    informacion_general: '',
    imagen: '',
  };

  get esAdmin(): boolean {
    return this.api.esAdmin();
  }

  ngOnInit(): void {
    this.cargarConsolas();
  }

  cargarConsolas(): void {
    this.cargando = true;
    this.api.getConsolas().subscribe({
      next: (data) => {
        this.consolas = data;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('[Consolas] Error al cargar consolas de MongoDB:', err);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  abrirModalAgregar(): void {
    this.nuevaConsola = {
      nombre: '',
      abreviatura: '',
      informacion_general: '',
      imagen: '',
    };
    this.errorFormulario = null;
    this.mostrarModalAgregar = true;
    this.cdr.detectChanges();
  }

  cerrarModalAgregar(): void {
    if (this.guardando) return;
    this.mostrarModalAgregar = false;
    this.errorFormulario = null;
    this.cdr.detectChanges();
  }

  async onImagenSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.errorFormulario = null;
    try {
      const comprimida = await comprimirImagenPerfil(file, 600, 0.85);
      this.nuevaConsola.imagen = comprimida;
    } catch (err: any) {
      this.errorFormulario = err?.message || 'No se pudo cargar la imagen seleccionada.';
    } finally {
      this.cdr.detectChanges();
    }
  }

  quitarImagen(): void {
    this.nuevaConsola.imagen = '';
    this.cdr.detectChanges();
  }

  esImagenPrevisualizable(valor: string): boolean {
    if (!valor) return false;
    const v = valor.trim();
    return v.startsWith('http://') || v.startsWith('https://') || v.startsWith('data:image/') || v.startsWith('/') || v.startsWith('assets');
  }

  guardarNuevaConsola(): void {
    if (!this.nuevaConsola.nombre.trim()) {
      this.errorFormulario = 'El nombre de la consola es obligatorio.';
      return;
    }

    this.guardando = true;
    this.errorFormulario = null;

    this.api.crearConsola({
      nombre: this.nuevaConsola.nombre.trim(),
      abreviatura: this.nuevaConsola.abreviatura.trim(),
      informacion_general: this.nuevaConsola.informacion_general.trim(),
      imagen: this.nuevaConsola.imagen.trim(),
    }).subscribe({
      next: () => {
        this.guardando = false;
        this.mostrarModalAgregar = false;
        this.cargarConsolas();
        this.mostrarMensajeTemporal('Consola agregada correctamente al catálogo.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardando = false;
        this.errorFormulario = err?.error?.mensaje || 'No se pudo guardar la consola. Verifica tu sesión de administrador.';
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

  get consolasFiltradas(): Consola[] {
    const texto = this.busqueda.toLowerCase().trim();

    const resultado = this.consolas.filter(consola => {
      const coincideNombre = consola.nombre ? consola.nombre.toLowerCase().includes(texto) : false;
      const coincideAbrev = consola.abreviatura ? consola.abreviatura.toLowerCase().includes(texto) : false;
      return coincideNombre || coincideAbrev;
    });

    return [...resultado].sort((a, b) => {
      const aSinCalif = a.sin_calificar || (a.total_calificaciones === 0) || !a.score_ranking;
      const bSinCalif = b.sin_calificar || (b.total_calificaciones === 0) || !b.score_ranking;

      const scoreA = a.score_ranking || 0;
      const scoreB = b.score_ranking || 0;

      if (this.ordenSeleccionado === 'score-desc') {
        if (aSinCalif && !bSinCalif) return 1;
        if (!aSinCalif && bSinCalif) return -1;
        return scoreB - scoreA;
      }

      if (this.ordenSeleccionado === 'score-asc') {
        if (aSinCalif && !bSinCalif) return 1;
        if (!aSinCalif && bSinCalif) return -1;
        return scoreA - scoreB;
      }

      return (a.nombre || '').localeCompare(b.nombre || '');
    });
  }
}
