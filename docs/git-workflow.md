# Guía de Git

Cómo se trabaja con Git en OpenFinance: modelo de ramas, nombres, commits, pull requests y versiones. Esta guía describe el flujo acordado. Si un caso no está cubierto, se elige la opción más simple y después se añade aquí.

## 1. Modelo de ramas: GitHub Flow

- `main` es la única rama permanente. Siempre compila, los tests pasan y se puede desplegar.
- Cada cambio se hace en una rama corta creada desde `main`. Vuelve a `main` mediante una pull request (PR) y después se borra.
- Nadie, tampoco el autor, hace push directo a `main`.

**Por qué no `develop`.** Con un único desarrollador y sin entregas por fases, una rama de integración solo duplica merges y se queda desfasada. Las PR #4 y #5 ya fueron directas a `main`, y `develop` se quedó atrás. Si algún día hacen falta versiones en paralelo, se crearán ramas `release/*` en ese momento.

## 2. Nombres de ramas

Formato: `tipo/descripcion-corta`

- En minúsculas, *kebab-case*, sin tildes ni `ñ` y en ASCII. Entre 2 y 5 palabras.
- Si la rama corresponde a una issue, se pone su número delante: `feature/12-validar-categoria`.
- Una rama tiene un único objetivo. Si aparece otro, se abre otra rama.

| Prefijo | Uso | Ejemplo |
| --- | --- | --- |
| `feature/` | Funcionalidad nueva | `feature/category-validation` |
| `fix/` | Corrección de un error | `fix/account-currency-null` |
| `refactor/` | Cambio interno sin alterar el comportamiento | `refactor/money-value-object` |
| `test/` | Solo tests | `test/category-edge-cases` |
| `docs/` | Solo documentación | `docs/git-workflow` |
| `chore/` | Build, dependencias, configuración | `chore/upgrade-spring-boot` |
| `ci/` | Pipelines de integración continua | `ci/github-actions` |

## 3. Commits: Conventional Commits

Especificación: <https://www.conventionalcommits.org/es/v1.0.0/>

```
tipo(ámbito): descripción en infinitivo

Cuerpo opcional: por qué se hace el cambio y qué decisiones se tomaron,
no un resumen del diff. Líneas de unas 72 columnas.

Refs: #12
```

- **Tipos:** `feat`, `fix`, `refactor`, `test`, `docs`, `chore`, `ci`, `build`, `perf`, `style`.
- **Ámbito:** la feature o la parte afectada: `account`, `category`, `transaction`, `bankconnection`, `enablebanking`, `frontend`, `ci`. Es opcional si el cambio es transversal.
- **Descripción:** en español, en infinitivo y en minúscula, sin punto final y con 72 caracteres como máximo. Ejemplo: `feat(category): validar longitud máxima del nombre`.
- **Cambio incompatible:** se marca con `!` (`feat(account)!: …`) y se explica en el cuerpo con `BREAKING CHANGE:`.
- **Un commit, un cambio lógico.** El código va junto con su test. Cada commit compila.
- Nunca se hacen commits de secretos, `.env`, `target/`, archivos del IDE ni del espacio de aprendizaje (ver `.gitignore`).

Ejemplos del proyecto:

```
feat(category): crear entidad Category con validación de nombre
test(category): cubrir nombres nulos, en blanco y de 101 caracteres
fix(account): rechazar divisas distintas de EUR
chore: configurar Docker Compose y application.yml
```

## 4. Ciclo de trabajo

```bash
# 1. Partir de main actualizado
git switch main
git pull --ff-only

# 2. Crear la rama
git switch -c feature/category-validation

# 3. Trabajar en pasos pequeños
git status
git add -p                 # revisar trozo a trozo; evitar `git add .` a ciegas
git commit                 # mensaje según el apartado 3
./mvnw verify              # antes de subir: build y tests en verde

# 4. Ponerse al día con main (rama propia: se puede reescribir)
git fetch origin
git rebase origin/main
git push -u origin feature/category-validation
#   tras un rebase de una rama ya subida:
git push --force-with-lease   # nunca `--force` a secas, nunca sobre main

# 5. Abrir la PR
gh pr create --base main --fill

# 6. Después del merge, limpiar
git switch main
git pull --ff-only
git branch -d feature/category-validation
git fetch --prune
```

## 5. Pull requests

- **Pequeñas:** como orientación, menos de 400 líneas cambiadas. Si crece, se divide.
- **Título:** en formato Conventional Commits, porque será el commit final en `main`.
- **Descripción:**
  - **Qué** cambia y **por qué** (enlazar issue o decisión de `decisions.md`, si aplica).
  - **Cómo probarlo:** comandos y resultado esperado.
  - **Checklist:** `./mvnw verify` en verde · tests nuevos o actualizados · sin secretos ni datos reales · documentación actualizada.
- **Autorrevisión:** leer el diff completo en GitHub antes de fusionar, como si fuera código ajeno.
- **Merge:** *Squash and merge*. Cada PR queda como un commit en `main` y el historial es lineal. Después se borra la rama (GitHub lo hace solo si se activa *Automatically delete head branches*).
- Una PR en borrador (*draft*) sirve para ver el CI antes de terminar.

## 6. Protección de `main` en GitHub

En *Settings → Rules → Rulesets*, crear una regla para `main` con estas opciones:

- Exigir pull request antes de fusionar (sin aprobaciones obligatorias, porque solo hay un desarrollador).
- Exigir que el CI pase (build, tests y detección de secretos).
- Exigir historial lineal.
- Bloquear *force push* y el borrado de la rama.

## 7. Versiones

- [SemVer](https://semver.org/lang/es/): `MAJOR.MINOR.PATCH`. Mientras el producto no sea estable, se usa `0.y.z`.
- Cada hito cerrado se marca con una etiqueta anotada sobre `main`:

  ```bash
  git tag -a v0.1.0 -m "v0.1.0: entidades de dominio con validación"
  git push origin v0.1.0
  ```

- Las notas de la versión se generan desde GitHub a partir de los títulos de las PR.

## 8. Higiene

- Antes de cada commit: `git status` y `git diff --staged`.
- Un `stash` es temporal. Si dura más de un día, se convierte en commit en su rama.
- Las ramas ya fusionadas se borran, en local y en remoto.
- La historia de `main` no se reescribe nunca.
- Finales de línea: `.gitattributes` fija LF para `mvnw` y CRLF para `*.cmd`. El resto sigue `core.autocrlf`.
