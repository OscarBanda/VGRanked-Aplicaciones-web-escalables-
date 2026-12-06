import { Routes } from '@angular/router';
import { Home } from './pages/home/home';
import { Videojuegos } from './pages/videojuegos/videojuegos';
import { VideojuegoDetalle } from './pages/videojuego-detalle/videojuego-detalle';
import { MiLista } from './pages/mi-lista/mi-lista';
import { Perfil } from './pages/perfil/perfil';
import { Companias } from './pages/companias/companias';
import { CompaniaDetalle } from './pages/compania-detalle/compania-detalle';
import { Consolas } from './pages/consolas/consolas';
import { ConsolaDetalle } from './pages/consola-detalle/consola-detalle';
import { Login } from './pages/login/login';
import { Registro } from './pages/registro/registro';
import { authGuard } from './guards/auth.guard';
import { guestGuard } from './guards/guest.guard';

export const routes: Routes = [
    { path: '', redirectTo: 'home', pathMatch: 'full' },
    { path: 'home', component: Home},
    { path: 'videojuegos', component: Videojuegos},
    { path: 'videojuegos/:id', component: VideojuegoDetalle },
    { path: 'mi-lista', component: MiLista, canActivate: [authGuard] },
    { path: 'perfil', component: Perfil, canActivate: [authGuard] },
    { path: 'companias', component: Companias},
    { path: 'companias/:id', component: CompaniaDetalle },
    { path: 'consolas', component: Consolas},
    { path: 'consolas/:id', component: ConsolaDetalle },
    { path: 'login', component: Login, canActivate: [guestGuard] },
    { path: 'registro', component: Registro, canActivate: [guestGuard] },
    { path: '**', redirectTo: 'home' },
];
