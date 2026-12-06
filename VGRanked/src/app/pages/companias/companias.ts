import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Card } from '../../components/card/card';
import { LibraryHeader } from '../../components/library-header/library-header';
import { FilterBar } from '../../components/filter-bar/filter-bar';
import { ApiService } from '../../services/api.service';
import { Compania } from '../../models/api.models';
import { comprimirImagenPerfil } from '../../utils/image.utils';

@Component({
  selector: 'app-companias',
  standalone: true,
  imports: [CommonModule, FormsModule, Card, LibraryHeader, FilterBar],
  templateUrl: './companias.html',
  styleUrl: './companias.css',
})
export class Companias implements OnInit {
  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);

  busqueda = '';
  ordenSeleccionado = 'nombre';
  cargando = true;

  companias: Compania[] = [];

  // Modal de agregar compañía (solo administrador)
  mostrarModalAgregar = false;
  guardando = false;
  errorFormulario: string | null = null;
  mensajeExito: string | null = null;

  nuevaCompania = {
    nombre: '',
    informacion_general: '',
    imagen_logo: '',
  };

  get esAdmin(): boolean {
    return this.api.esAdmin();
  }

  ngOnInit(): void {
    this.cargarCompanias();
  }

  cargarCompanias(): void {
    this.cargando = true;
    this.api.getCompanias().subscribe({
      next: (data) => {
        this.companias = data;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('[Companias] Error al cargar compañías de MongoDB:', err);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  abrirModalAgregar(): void {
    this.nuevaCompania = {
      nombre: '',
      informacion_general: '',
      imagen_logo: '',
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

  async onLogoSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.errorFormulario = null;
    try {
      const comprimida = await comprimirImagenPerfil(file, 500, 0.85);
      this.nuevaCompania.imagen_logo = comprimida;
    } catch (err: any) {
      this.errorFormulario = err?.message || 'No se pudo cargar la imagen seleccionada.';
    } finally {
      this.cdr.detectChanges();
    }
  }

  quitarLogo(): void {
    this.nuevaCompania.imagen_logo = '';
    this.cdr.detectChanges();
  }

  esImagenPrevisualizable(valor: string): boolean {
    if (!valor) return false;
    const v = valor.trim();
    return v.startsWith('http://') || v.startsWith('https://') || v.startsWith('data:image/') || v.startsWith('/') || v.startsWith('assets');
  }

  guardarNuevaCompania(): void {
    if (!this.nuevaCompania.nombre.trim()) {
      this.errorFormulario = 'El nombre de la compañía es obligatorio.';
      return;
    }

    this.guardando = true;
    this.errorFormulario = null;

    this.api.crearCompania({
      nombre: this.nuevaCompania.nombre.trim(),
      informacion_general: this.nuevaCompania.informacion_general.trim(),
      imagen_logo: this.nuevaCompania.imagen_logo.trim(),
    }).subscribe({
      next: () => {
        this.guardando = false;
        this.mostrarModalAgregar = false;
        this.cargarCompanias();
        this.mostrarMensajeTemporal('Compañía agregada correctamente al catálogo.');
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.guardando = false;
        this.errorFormulario = err?.error?.mensaje || 'No se pudo guardar la compañía. Verifica tu sesión de administrador.';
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

  get companiasFiltradas(): Compania[] {
    const texto = this.busqueda.toLowerCase().trim();

    const resultado = this.companias.filter(compania => {
      const coincideNombre = compania.nombre ? compania.nombre.toLowerCase().includes(texto) : false;
      const coincideInfo = compania.informacion_general ? compania.informacion_general.toLowerCase().includes(texto) : false;
      return coincideNombre || coincideInfo;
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
