# Policonsultorio · Plataforma de turnos, historia clínica y cursos para pacientes

Aplicación web **full stack** para un policonsultorio, con cuatro tipos de usuario (paciente, profesional, recepción y administración) y foco en la **seguridad de los datos de salud**.

> ⚠️ **Proyecto de portfolio con datos ficticios. No apto para uso clínico.**
> Antes de cualquier uso real requeriría una revisión de seguridad, privacidad, normativa aplicable (Leyes 25.326 y 26.529), copias de respaldo y operación.

**🔗 Demo online: [policonsultorio-demo.onrender.com](https://policonsultorio-demo.onrender.com)** · Entrá en un clic con una cuenta de prueba de cada rol.

> La demo usa planes gratuitos: si nadie la visitó en los últimos minutos, **la primera carga tarda alrededor de un minuto**. Los datos se **restauran automáticamente todos los días**.

![Portada](docs/capturas/portada.png)

---

## Cómo probar la demo

1. Entrá a la [demo](https://policonsultorio-demo.onrender.com) y elegí un rol en la portada: **Paciente**, **Profesional**, **Recepción** o **Administración**.
2. Algunas ideas para recorrerla:
   - Como **paciente**, sacá un turno en el calendario y después reprogramalo.
   - Como **profesional**, abrí la agenda del día, escribí y firmá una evolución, y probá cargar un día sin atención en *Mi disponibilidad*.
   - Como **recepción**, dale un turno a un paciente "por teléfono".
   - Como **administración**, creá una cuenta de personal y asignale roles.
3. Las cuentas de demostración están **protegidas**: no se puede cambiar su contraseña ni desactivarlas, así la demo sigue funcionando para todos. En la demo online **no se envían correos**.

## Qué resuelve

| Rol | Puede |
|---|---|
| **Paciente** | Sacar, reprogramar y cancelar turnos en un calendario · Hacer cursos, entregar actividades y recibir devoluciones · Consultar su historia clínica · Leer la biblioteca educativa |
| **Profesional** | Ver su agenda del día · Escribir, firmar y enmendar evoluciones · Configurar sus horarios y días sin atención · Crear cursos y corregir entregas |
| **Recepción** | Dar turnos por teléfono en nombre del paciente · Editar fichas · Inscribir a cursos y registrar pagos |
| **Administración** | Crear cuentas de personal y asignar roles · Activar y desactivar cuentas · Gestionar agendas, cursos y contenidos |

Una misma persona puede tener **varios roles** (por ejemplo, una médica que también es paciente) y elegir con cuál trabajar.

## Capturas

| Panel del paciente | Sacar turno |
|---|---|
| ![Panel del paciente](docs/capturas/panel-paciente.png) | ![Sacar turno](docs/capturas/sacar-turno.png) |

| Agenda del profesional | Historia clínica |
|---|---|
| ![Agenda](docs/capturas/agenda-profesional.png) | ![Historia clínica](docs/capturas/historia-clinica.png) |

| Editor de cursos | Administración de cuentas |
|---|---|
| ![Editor de cursos](docs/capturas/editor-curso.png) | ![Cuentas](docs/capturas/cuentas-admin.png) |

<p align="center"><img src="docs/capturas/celular.png" alt="Vista en celular" width="280"></p>

## Seguridad desde el diseño

Ocultar un botón no alcanza: **cada regla se valida en el servidor**.

- **Autenticación con Better Auth**: contraseñas con hash, sesiones en cookies `httpOnly`, sin registro público (las cuentas las crea el personal). Sin autenticación casera.
- **Autorización en cada operación**, por **rol** y por **relación**: un paciente solo ve sus turnos, un profesional solo edita sus cursos y su agenda. Protección contra **IDOR**: el recurso padre siempre se obtiene de la base de datos, nunca de la URL.
- **Historia clínica**: las evoluciones firmadas son **inmutables**; las correcciones se hacen con **enmiendas** vinculadas. Cada acceso queda en una **auditoría** que no guarda contenido clínico. Recepción y administración no pueden leerla.
- **Integridad de datos**: transacciones y una **restricción única en PostgreSQL** que impide dos turnos en el mismo horario aunque lleguen dos pedidos al mismo milisegundo. Actualizaciones condicionales contra cambios simultáneos.
- **Validación** de todas las entradas con **Zod**, con mensajes de error por campo.
- **Privacidad**: la recuperación de contraseña responde igual exista o no el email, y tarda lo mismo (no se puede averiguar quién es paciente). El motivo de un bloqueo de agenda nunca llega al navegador.
- **Administración segura**: nadie puede quitarse a sí mismo el rol de admin, siempre queda al menos un admin activo, y un cambio de roles cierra las sesiones abiertas de esa persona.

### En producción

- **Un solo servidor** entrega la API y las pantallas: mismo origen, sin CORS, y la cookie de sesión viaja solo por HTTPS (`__Secure-`, `HttpOnly`, `Secure`, `SameSite=Lax`).
- **Encabezados de seguridad con helmet**: Content Security Policy (solo se ejecuta código propio), HSTS y protección contra *clickjacking*.
- **Secretos solo en variables de entorno** del servidor y en GitHub Secrets; el servidor **no arranca** si falta configuración obligatoria.
- **Demo protegida**: el frontend envía solo el rol y la contraseña de demo vive en el servidor; las cuentas de demostración no se pueden modificar (validado en Better Auth y en la API), y una tarea programada restaura la base todos los días.

### Ataques probados

Durante el desarrollo y en producción se probaron con `curl` intentos de acceso no autorizado, entre otros:

| Intento | Resultado |
|---|---|
| Un paciente pide la ficha o los turnos de otro paciente | Rechazado (`403`) |
| Un paciente saca o reprograma un turno a nombre de otro | Rechazado (`403`) |
| Recepción o administración intentan leer una historia clínica | Rechazado (`403`) |
| Un profesional intenta modificar una evolución ya firmada | Rechazado |
| Dos reservas simultáneas del mismo horario | Solo una se guarda; la otra recibe `409` |
| Un paciente entra a un curso sin inscripción o sin pago registrado | Rechazado (`403`) |
| Recepción intenta darse a sí misma el rol de administración | Rechazado (`403`) |
| Usar dos veces el enlace de recuperación de contraseña, o uno vencido | Rechazado (`400`) |
| Un profesional borra el bloqueo de agenda de otro profesional | Rechazado (`403` / `404`) |
| Pedir que el enlace de recuperación apunte a otro sitio | Rechazado (`403`) |
| Cambiar la contraseña de una cuenta demo, o desactivarla como admin | Rechazado (`403`) |

## Arquitectura

```mermaid
flowchart LR
    N["Navegador<br/>React + Vite"] -->|"HTTPS · cookie httpOnly"| E
    subgraph Render["Render · un solo servidor"]
        E["Express 5<br/>API + pantallas"]
        E --> A["Better Auth<br/>sesiones y contraseñas"]
        E --> Z["Zod<br/>validación"]
        E --> P["Prisma ORM"]
    end
    P --> DB[("PostgreSQL<br/>Neon")]
    G["GitHub Actions<br/>restauración diaria"] -->|"reset + datos ficticios"| DB
```

### Modelo de datos (simplificado)

```mermaid
erDiagram
    USUARIO ||--o{ USUARIO_ROL : tiene
    USUARIO ||--o| PACIENTE : "es"
    USUARIO ||--o| PROFESIONAL : "es"
    PROFESIONAL ||--o{ DISPONIBILIDAD : define
    PROFESIONAL ||--o{ BLOQUEO : registra
    PACIENTE ||--o{ TURNO : reserva
    PROFESIONAL ||--o{ TURNO : atiende
    PACIENTE ||--|| HISTORIA_CLINICA : tiene
    HISTORIA_CLINICA ||--o{ REGISTRO_CLINICO : contiene
    REGISTRO_CLINICO ||--o{ REGISTRO_CLINICO : enmienda
    CURSO ||--o{ MODULO : contiene
    MODULO ||--o{ CLASE : contiene
    CLASE ||--o{ ACTIVIDAD : propone
    PACIENTE ||--o{ INSCRIPCION : realiza
    INSCRIPCION ||--o{ PAGO : registra
    ACTIVIDAD ||--o{ ENTREGA : recibe
    ENTREGA ||--o| DEVOLUCION : recibe
```

## Tecnologías

**Frontend:** React · Vite · React Router · CSS propio con variables (sin frameworks de UI) · Lucide (íconos)

**Backend:** Node.js · Express 5 · Better Auth · Zod · Prisma · PostgreSQL · Nodemailer · helmet

**Despliegue:** Render (servidor) · Neon (PostgreSQL) · GitHub Actions (restauración diaria de la demo)

Diseño **responsive** (celular, tablet y escritorio) y accesible: navegación con teclado, foco visible, etiquetas para lectores de pantalla y áreas táctiles de 44 px.

## Cómo correrlo en tu computadora

**Requisitos:** Node.js 22+, PostgreSQL 16+ y Git.

```bash
git clone https://github.com/DaianaPoza/policonsultorio.git
cd policonsultorio
```

**1. Backend**

```bash
cd backend
npm install
cp .env.example .env
```

Completá el `.env`:

| Variable | Qué poner |
|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL, por ejemplo `postgresql://usuario@localhost:5432/policonsultorio` |
| `BETTER_AUTH_SECRET` | Un texto largo y aleatorio: `openssl rand -base64 32` |
| `BETTER_AUTH_URL` | `http://localhost:5173` |
| `SMTP_*`, `CORREO_REMITENTE` | Una cuenta de prueba gratuita de [Ethereal](https://ethereal.email) (opcional: sin ella no se envían correos) |
| `DEMO_HABILITADO`, `DEMO_CLAVE` | `true` y `Prueba1234!` para activar los botones de demo |
| `POLITICA_LECTURA_HC` | `todos` |

```bash
createdb policonsultorio
npm run db:migrar     # crea las tablas
npm run db:seed       # carga datos ficticios
npm run dev           # API en http://localhost:3000
```

**2. Frontend** (en otra terminal)

```bash
cd frontend
npm install
npm run dev           # http://localhost:5173
```

**Modo producción en tu computadora** (un solo servidor en el puerto 3000):

```bash
npm run build                      # en la raíz: compila backend y frontend
cd backend
NODE_ENV=production BETTER_AUTH_URL=http://localhost:3000 npm run start:local
```

### Cuentas de prueba

Todas con la contraseña `Prueba1234!` (datos ficticios):

| Rol | Email |
|---|---|
| Paciente | `ana@policonsultorio.test` |
| Profesional | `bruno@policonsultorio.test` |
| Profesional + paciente | `carla@policonsultorio.test` |
| Recepción | `rocio@policonsultorio.test` |
| Administración | `alicia@policonsultorio.test` |

## Estructura del proyecto

```
.github/workflows/   restauración diaria de la demo
backend/
  prisma/            esquema, migraciones y datos de prueba
  src/
    middlewares/     sesión y roles
    rutas/           un archivo por área (turnos, historias, cursos, admin...)
    servicios/       reglas reutilizables (agenda, acceso a cursos, auditoría, correos, demo)
frontend/
  src/
    componentes/     piezas reutilizables (calendario, encabezado, listas...)
    paginas/         una carpeta por pantalla (jsx + css)
    servicios/       llamadas a la API
    utilidades/      fechas, roles, menú, dinero
```

## Próximos pasos

- Pruebas automatizadas (Vitest y Supertest) para las reglas de permisos.
- Alta de personal por invitación por correo (que cada persona elija su contraseña).
- Verificación de matrícula profesional (REFEPS) antes de habilitar el acceso clínico.
- Pantalla para administrar especialidades.
- Pago online de los cursos y recordatorio de turnos por correo.

## Autora

**Daiana** — médica traumatóloga y desarrolladora full stack.

Diseñé y construí esta plataforma de punta a punta, combinando el conocimiento del día a día de un consultorio con buenas prácticas de desarrollo y seguridad.

[LinkedIn](https://www.linkedin.com/in/daiana-fullstack) · [GitHub](https://github.com/DaianaPoza)