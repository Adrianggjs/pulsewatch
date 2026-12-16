# Contribuir a PulseWatch

¡Gracias por colaborar con **PulseWatch**!

## Flujo de desarrollo

1. Configura el entorno virtual del backend con `uv` (`backend/.venv`) e instala `.[dev]`.
2. Instala las dependencias del frontend con `pnpm install` en `frontend/`.
3. Ejecuta las validaciones antes de abrir un Pull Request:
   ```bash
   # Backend
   cd backend && .venv/Scripts/python.exe -m pytest -v
   # Frontend
   cd frontend && pnpm typecheck && pnpm build
   ```
