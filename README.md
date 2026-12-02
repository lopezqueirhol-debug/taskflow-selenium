# taskflow-selenium

Suite de pruebas end-to-end para `taskflow` con Selenium WebDriver, Mocha, Chai y mochawesome.

## Clonación

Clonar ambos repositorios como hermanos:

```bash
git clone https://github.com/lopezqueirhol-debug/taskflow.git
git clone https://github.com/lopezqueirhol-debug/taskflow-selenium.git
cd taskflow-selenium
npm install
```

Para actualizar clones existentes:

```bash
git -C ../taskflow pull origin main
git pull origin main
```

Los comandos de ejecución asumen que `taskflow` y `taskflow-selenium` están clonados en el mismo directorio padre.

## Requisitos

- Node.js 18 o superior.
- Google Chrome instalado (Selenium Manager resuelve ChromeDriver automáticamente).
- Backend y cliente de `taskflow` en ejecución.

## Instalación

```bash
npm install
```

## Ejecución de la aplicación

```bash
cd ../taskflow/server
npm start
```

```bash
cd ../taskflow/client
npm run dev
```

El backend escucha en `http://localhost:4000` y el cliente en `http://localhost:5173`.

## Pruebas

```bash
npm test
```

```bash
npm run test:smoke
```

Variables de entorno:

| Variable | Valor por defecto | Descripción |
|---|---|---|
| `BASE_URL` | `http://localhost:5173` | URL del cliente |
| `HEADLESS` | `false` | Ejecutar Chrome sin ventana |

Ejemplo:

```bash
HEADLESS=true npm test
```

## Cobertura

- Login: camino feliz, contraseña incorrecta y correo de 254 caracteres.
- Crear tarea: camino feliz, título vacío y límites de 100/101 caracteres.
- Listar tareas: camino feliz, redirección sin sesión y estado vacío.
- Actualizar tarea: cambio de estado, ID inexistente y descripción de 500 caracteres.
- Eliminar tarea: confirmación, cancelación y eliminación de la última tarea.

Cada prueba crea su propio usuario y sus datos.

## Reportes

- HTML: `reports/mochawesome-report/taskflow-selenium-report.html`
- Capturas: `reports/screenshots/`

Las capturas se guardan por escenario y también se incrustan en el reporte HTML.
