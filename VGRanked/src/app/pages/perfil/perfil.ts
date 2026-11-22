import { Component, OnInit, inject, ChangeDetectorRef, effect } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ApiService } from '../../services/api.service';
import { Usuario } from '../../models/api.models';

@Component({
  selector: 'app-perfil',
  standalone: true,
  imports: [ReactiveFormsModule, CommonModule, RouterLink],
  templateUrl: './perfil.html',
  styleUrl: './perfil.css',
})
export class Perfil implements OnInit {
  protected readonly api = inject(ApiService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  constructor() {
    effect(() => {
      const usuario = this.api.usuarioActual();
      if (!usuario) {
        this.router.navigate(['/']);
      }
    });
  }

  cargando = false;
  errorMensaje: string | null = null;
  exitoMensaje: string | null = null;

  fotoPreview: string | null = null;
  fotoBase64: string = '';

  perfilForm = new FormGroup({
    username: new FormControl('', [
      Validators.required,
      Validators.minLength(3)
    ]),
    email: new FormControl('', [
      Validators.required,
      Validators.email
    ]),
    password: new FormControl('', [
      Validators.minLength(6)
    ]),
    image: new FormControl(''),
  });

  ngOnInit(): void {
    const usuario = this.api.usuarioActual();
    if (!usuario) {
      this.router.navigate(['/']);
      return;
    }

    this.cargarDatosUsuario(usuario);
  }

  cargarDatosUsuario(usuario: Usuario): void {
    this.perfilForm.patchValue({
      username: usuario.username || '',
      email: usuario.correo || usuario.email || '',
    });

    if (usuario.foto_perfil) {
      this.fotoPreview = usuario.foto_perfil;
      if (usuario.foto_perfil.startsWith('http://') || usuario.foto_perfil.startsWith('https://')) {
        this.perfilForm.patchValue({ image: usuario.foto_perfil });
      } else {
        this.fotoBase64 = usuario.foto_perfil;
      }
    }
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files[0]) {
      const file = input.files[0];

      if (!file.type.startsWith('image/')) {
        this.errorMensaje = 'Por favor selecciona un archivo de imagen válido (JPG, PNG, WebP).';
        return;
      }

      if (file.size > 5 * 1024 * 1024) {
        this.errorMensaje = 'La imagen supera el límite de 5MB.';
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        this.fotoBase64 = reader.result as string;
        this.fotoPreview = this.fotoBase64;
        this.errorMensaje = null;
        this.cdr.detectChanges();
      };
      reader.readAsDataURL(file);
    }
  }

  quitarFoto(): void {
    this.fotoBase64 = '';
    this.fotoPreview = null;
    this.perfilForm.patchValue({ image: '' });
  }

  onUrlChange(): void {
    const url = this.perfilForm.value.image?.trim();
    if (url && (url.startsWith('http://') || url.startsWith('https://'))) {
      this.fotoPreview = url;
    } else if (!this.fotoBase64) {
      this.fotoPreview = null;
    }
  }

  onSubmit(): void {
    if (this.perfilForm.invalid) {
      this.perfilForm.markAllAsTouched();
      return;
    }

    const usuario = this.api.usuarioActual();
    if (!usuario) return;

    this.cargando = true;
    this.errorMensaje = null;
    this.exitoMensaje = null;

    const uId = String(usuario._id || usuario.id);
    const username = this.perfilForm.value.username?.trim() || '';
    const email = this.perfilForm.value.email?.trim() || '';
    const pass = this.perfilForm.value.password?.trim() || '';
    const foto = this.fotoBase64 || this.perfilForm.value.image?.trim() || '';

    const payload: { username: string; correo: string; password?: string; foto_perfil: string } = {
      username,
      correo: email,
      foto_perfil: foto,
    };

    if (pass && pass.length >= 6) {
      payload.password = pass;
    }

    this.api.actualizarPerfil(uId, payload).subscribe({
      next: (resp) => {
        this.cargando = false;
        this.exitoMensaje = '¡Perfil actualizado exitosamente!';
        this.perfilForm.patchValue({ password: '' });
        this.cdr.detectChanges();

        setTimeout(() => {
          this.exitoMensaje = null;
          this.cdr.detectChanges();
        }, 4000);
      },
      error: (err) => {
        this.cargando = false;
        const msg = err?.error?.mensaje || 'Error al actualizar tu información. Intenta de nuevo.';
        this.errorMensaje = msg;
        this.cdr.detectChanges();
      }
    });
  }

  volver(): void {
    this.router.navigate(['/videojuegos']);
  }
}
