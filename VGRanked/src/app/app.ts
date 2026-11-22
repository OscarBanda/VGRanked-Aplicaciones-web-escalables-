import { Component, signal, inject } from '@angular/core';
import { RouterOutlet, RouterLink, RouterLinkActive, Router } from '@angular/router';
import { ApiService } from './services/api.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('VGRanked');
  protected readonly api = inject(ApiService);
  private readonly router = inject(Router);

  cerrarSesion(): void {
    this.api.cerrarSesion();
    this.router.navigate(['/']);
  }
}
