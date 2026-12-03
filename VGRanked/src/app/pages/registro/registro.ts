import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../services/api.service';
import { comprimirImagenPerfil } from '../../utils/image.utils';

@Component({
  selector: 'app-registro',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, RouterLink],
  templateUrl: './registro.html',
  styleUrl: './registro.css',
})
export class Registro {
  private api = inject(ApiService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  cargando = false;
  errorMensaje: string | null = null;
  exitoMensaje: string | null = null;

  fotoPreview: string | null = null;
  fotoBase64: string = '';

  userForm = new FormGroup({
    username: new FormControl('', [
      Validators.required,
      Validators.minLength(3)
    ]),
    email: new FormControl('', [
      Validators.required,
      Validators.email
    ]),
    password: new FormControl('', [
      Validators.required,
      Validators.minLength(6)
    ]),
    rol: new FormControl('usuario', [
      Validators.required
    ]),
    image: new FormControl(''), // Opcional
  });

  // Manejar selección de imagen de perfil desde archivo local
  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    // Resetear el input para permitir volver a seleccionar el mismo archivo o reintentar
    input.value = '';

    if (!file) return;

    this.errorMensaje = null;

    try {
      const imagenComprimida = await comprimirImagenPerfil(file);
      this.fotoBase64 = imagenComprimida;
      this.fotoPreview = imagenComprimida;
      this.userForm.patchValue({ image: '' });
      this.errorMensaje = null;
    } catch (err: any) {
      this.errorMensaje = err?.message || 'No se pudo cargar la imagen seleccionada.';
    } finally {
      this.cdr.detectChanges();
    }
  }

  // Quitar la imagen seleccionada
  quitarFoto(): void {
    this.fotoBase64 = '';
    this.fotoPreview = null;
    this.userForm.patchValue({ image: '' });
    this.cdr.detectChanges();
  }

  // Actualizar vista previa cuando el usuario escribe una URL
  onUrlChange(): void {
    const url = this.userForm.value.image?.trim();
    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
      this.fotoBase64 = '';
      this.fotoPreview = url;
    } else if (!this.fotoBase64) {
      this.fotoPreview = null;
    }
  }

  onSubmit(): void {
    if (this.userForm.invalid) {
      this.userForm.markAllAsTouched();
      return;
    }

    this.cargando = true;
    this.errorMensaje = null;
    this.exitoMensaje = null;

    const username = this.userForm.value.username?.trim() || '';
    const email = this.userForm.value.email?.trim() || '';
    const password = this.userForm.value.password || '';
    const rol = this.userForm.value.rol || 'usuario';
    const foto = this.fotoBase64 || this.userForm.value.image?.trim() || '';

    this.api.registro({
      username,
      correo: email,
      password,
      rol,
      foto_perfil: foto,
    }).subscribe({
      next: (resp) => {
        this.cargando = false;
        this.exitoMensaje = 'Cuenta creada exitosamente. Iniciando sesión...';
        this.cdr.detectChanges();

        setTimeout(() => {
          this.router.navigate(['/videojuegos']);
        }, 1200);
      },
      error: (err) => {
        this.cargando = false;
        const msg = err?.error?.mensaje || 'Hubo un error al registrar la cuenta. Inténtalo de nuevo.';
        this.errorMensaje = msg;
        this.cdr.detectChanges();
      }
    });
  }
}
