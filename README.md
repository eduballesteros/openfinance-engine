<p align="center">
  <img src="frontend/public/icon-192.png" width="84" height="84" alt="Logo de OpenFinance" />
</p>

<h1 align="center">OpenFinance</h1>

<p align="center"><strong>Tu dinero, en un solo sitio.</strong><br />Varios bancos · PSD2 solo lectura · Asistente con IA</p>

![OpenFinance: tu dinero, en un solo sitio](docs/assets/cover.svg)

OpenFinance reúne las cuentas de varios bancos en un mismo sitio mediante
[Enable Banking](https://enablebanking.com/) (PSD2, solo lectura) y ayuda a entender tus finanzas
personales: el vistazo rápido del día («¿cuánto tengo?, ¿qué ha entrado y salido?») y la revisión
del mes («¿a dónde se va el dinero?»), con un asistente con IA de
[Anthropic](https://www.anthropic.com/) al que preguntar en lenguaje natural. Sin publicidad y sin
venta de datos: nunca mueve dinero.

> **Estado:** en desarrollo. El backend arranca y se conecta a la base de datos, pero las
> integraciones bancaria y de IA aún no están implementadas. El frontend ya tiene la pantalla de
> Resumen funcionando con datos de ejemplo (ver [`frontend/README.md`](frontend/README.md)).

[Puesta en marcha](#puesta-en-marcha) · [Frontend](#frontend) · [Tests](#tests) ·
[Configuración](#configuración) · [Estructura](#estructura-del-proyecto)

## Stack

| Área | Tecnología |
| --- | --- |
| Frontend | Angular 22 (standalone, signals), TypeScript estricto |
| Lenguaje y framework | Java 21, Spring Boot 4.1.2 (Spring MVC) |
| Persistencia | PostgreSQL, Spring Data JPA, Flyway |
| Seguridad | Spring Security |
| IA | Spring AI 2.0.1 (Anthropic) |
| Observabilidad | Spring Boot Actuator |
| Tests | JUnit, Testcontainers |
| Entorno local | Docker Compose |

## Requisitos

- Java 21
- Docker en ejecución (lo usan tanto Docker Compose como Testcontainers)

No hace falta instalar Maven: el proyecto incluye Maven Wrapper.

## Puesta en marcha

1. Copia la plantilla de variables de entorno:

   ```bash
   cp .env.example .env
   ```

2. Rellena en `.env` las variables `POSTGRES_DB`, `POSTGRES_USER` y `POSTGRES_PASSWORD`. El resto aún no son necesarias para arrancar.

3. Arranca la aplicación. Spring Boot levanta y detiene PostgreSQL automáticamente con `compose.yaml`:

   ```bash
   ./mvnw spring-boot:run
   ```

   En Windows, usa `.\mvnw.cmd` en lugar de `./mvnw`.

4. Comprueba que responde:

   ```bash
   curl http://localhost:8080/actuator/health
   ```

## Frontend

La interfaz web está en [`frontend/`](frontend/) (requiere Node ≥ 22.22.3 o ≥ 24.15):

```bash
cd frontend
npm install
npm start          # http://localhost:4200
```

De momento funciona con datos de ejemplo, marcados en pantalla. Comandos, escenarios de prueba y
convenciones en [`frontend/README.md`](frontend/README.md); el diseño en [`DESIGN.md`](DESIGN.md).

## Tests

```bash
./mvnw clean verify
```

Los tests levantan su propio PostgreSQL con Testcontainers, así que no necesitan `.env`.

## Integración continua

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) se ejecuta en cada PR y en cada push a `main`. Los tres trabajos son obligatorios para fusionar en `main`:

- **Backend:** `./mvnw clean verify`.
- **Frontend:** `npm ci`, lint, tests y build en `frontend/`.
- **Secretos:** falla si se versiona un `.env`, una clave (`*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.jks`) o un `application-local.yml`, y busca credenciales en todo el historial con [gitleaks](https://github.com/gitleaks/gitleaks).

Si la CI detecta un secreto, ya está publicado en GitHub: revócalo y genera uno nuevo antes de limpiar el historial.

## Configuración

Las variables están descritas en [`.env.example`](.env.example):

| Variable | Uso |
| --- | --- |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Base de datos local |
| `POSTGRES_PORT` | Puerto local de PostgreSQL (opcional, `15432` por defecto) |
| `ANTHROPIC_API_KEY` | Chat con IA |
| `ENABLE_BANKING_APPLICATION_ID`, `ENABLE_BANKING_PRIVATE_KEY_PATH` | Integración bancaria |

Nunca versiones `.env`, claves privadas (`*.pem`, `*.key`) ni `application-local.yml`: están en `.gitignore`.

## Estructura del proyecto

El código se organiza por funcionalidad: cada módulo de negocio tiene su propio paquete.

```
src/main/java/es/eduballesteros/openfinance/
├── common/
│   ├── config/              # configuración transversal
│   ├── exception/           # excepciones y gestión de errores
│   ├── money/               # tipos para importes y divisas
│   └── security/            # autenticación y autorización
├── bankconnection/          # conexiones con bancos
├── account/                 # cuentas bancarias
├── transaction/             # movimientos
├── category/                # categorías de movimientos
├── analytics/               # análisis de gastos e ingresos
├── savings/                 # ahorro
├── assistant/               # asistente con IA (Anthropic)
└── integration/
    └── enablebanking/       # cliente de Enable Banking

src/main/resources/
├── application.yml
└── db/migration/            # migraciones Flyway (V1__descripcion.sql, ...)

src/test/java/...            # misma estructura que src/main/java
src/test/resources/wiremock/ # respuestas simuladas de APIs externas
docs/                        # documentación del proyecto
```

Las carpetas vacías llevan un `.gitkeep` para que Git las versione; bórralo cuando la carpeta tenga contenido.

## Ramas

GitHub Flow: `main` siempre estable y una rama corta por cambio (`feature/`, `fix/`, `docs/`…), creada desde `main` y fusionada mediante PR. Nomenclatura, commits y ciclo de trabajo en la [guía de Git](docs/git-workflow.md).

## Documentación

- [Catálogo de funciones](docs/functions.md)
- [Guía de Git](docs/git-workflow.md)
