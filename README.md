# 🎄 Navidad Familiar — Plataforma Web para Intercambio de Regalos, Listas de Deseos y Sorteos Familiares

Aplicación web Full Stack, responsive (Mobile-First) y diseñada bajo el principio de **Seguridad desde la Base de Datos (PostgreSQL + Row Level Security)** para gestionar intercambios de regalos familiares a lo largo de múltiples eventos y años.

---

## ✨ Características Principales

1. **Acceso tipo Smartphone con PIN de 6 dígitos (Sin correo ni contraseña)**:
   - Selección visual del evento familiar y del nombre del participante.
   - **Primer acceso**: Creación y confirmación de PIN numérico de 6 dígitos con teclado táctil.
   - **Accesos posteriores**: Desbloqueo con teclado numérico, indicadores visuales, soporte de teclado físico, bloqueo temporal progresivo tras intentos fallidos (`1 min`, `5 min`, `15 min`) y hash criptográfico con salt único (`PBKDF2-HMAC-SHA256` / `pgcrypto` / `Argon2id`).
   - **Cero secretos en `localStorage`**: Ni el PIN ni el token de sesión maestro se almacenan en `localStorage`.
2. **Sistema Multievento e Histórico Multiaño**:
   - Soporte para múltiples eventos independientes (*Amigo Secreto Navidad 2026*, *Intercambio de Reyes 2027*, *Navidad 2025 Histórico*, cumpleaños, etc.).
   - Opción de importar los miembros de un evento anterior al crear uno nuevo.
3. **Módulo de Listas de Deseos en Colones Costarricenses (`CRC ₡`)**:
   - Registro de regalos con nombre, precio aproximado en colones (`₡`), tienda, fotografía (validada por Magic Bytes y subida a Supabase Storage), URL de referencia, descripción y prioridad (*Alta*, *Media*, *Baja*).
   - Indicador automático cuando un artículo supera el presupuesto recomendado del evento.
   - Ordenamiento por prioridad o precio y **Papelera** para recuperar regalos eliminados.
4. **Configuración de Privacidad con Políticas PostgreSQL RLS**:
   - Interruptor en tiempo real: *"Permitir que todos los participantes vean mi lista de deseos"*.
   - Si está **DESACTIVADO**: Solo el propietario, la persona que le corresponde regalarle en el sorteo activo y los administradores pueden consultar la lista.
   - Si está **ACTIVADO**: Todos los participantes del mismo evento pueden consultarla (nadie puede modificarla salvo su dueño o un administrador).
5. **Sorteo Automático Criptográfico y Sorteo Manual Validado**:
   - Algoritmo de emparejamiento dirigido con heurística **MRV (Minimum Remaining Values)** y generador aleatorio criptográfico (`crypto.getRandomValues`).
   - Garantiza que nadie se regale a sí mismo, que todos den y reciban exactamente 1 regalo y que se respeten todas las **exclusiones/restricciones** unidireccionales o bidireccionales.
   - Confidencialidad total: cada participante solo puede revelar su propia tarjeta secreta.
   - Reinicio de sorteo restringido a administradores con registro obligatorio de motivo e historial de versiones.
6. **Dashboard Administrativo de 10 Secciones y Auditoría Inmutable**:
   - Indicadores en vivo, gestión de eventos, participantes, múltiples administradores, listas de deseos, exclusiones, ejecución de sorteo, historial, papelera, bitácora de auditoría y exportación/importación de respaldos JSON.

---

## 🗂️ Estructura del Proyecto

```text
navidad-familiar/
├── public/
│   └── favicon.svg
├── src/
│   ├── components/
│   │   ├── auth/SmartphonePinPad.tsx
│   │   ├── common/ConfirmDialog.tsx
│   │   ├── common/EventCountdownBanner.tsx
│   │   ├── common/FestiveDecorations.tsx
│   │   └── gifts/GiftCardAndModal.tsx
│   ├── contexts/
│   │   ├── AuthPinContext.tsx
│   │   └── ToastContext.tsx
│   ├── layouts/
│   │   └── AuthenticatedShell.tsx
│   ├── lib/
│   │   └── supabase.ts
│   ├── pages/
│   │   ├── AdminDashboardView.tsx
│   │   ├── ParticipantDashboardView.tsx
│   │   └── WelcomeAccessPage.tsx
│   ├── services/
│   │   ├── relationalStore.ts
│   │   └── storageService.ts
│   ├── tests/
│   │   └── securityAndDraw.test.ts
│   ├── types/
│   │   └── database.ts
│   ├── utils/
│   │   ├── drawAlgorithm.ts
│   │   ├── formatters.ts
│   │   ├── imageValidator.ts
│   │   └── pinCrypto.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── supabase/
│   ├── functions/
│   │   ├── execute-draw/index.ts
│   │   └── pin-auth/index.ts
│   ├── migrations/
│   │   └── 20261128000001_navidad_familiar_schema_and_rls.sql
│   └── seed.sql
├── .env.example
├── package.json
├── tsconfig.json
├── vercel.json
└── vite.config.ts
```

---

## 🚀 Configuración y Despliegue (Supabase + Vercel)

### 1. Configurar Base de Datos en Supabase Cloud
1. Crea un proyecto nuevo en [Supabase](https://supabase.com).
2. Abre el **SQL Editor** en Supabase y ejecuta el contenido completo de:
   - `supabase/migrations/20261128000001_navidad_familiar_schema_and_rls.sql`
   - (Opcional) `supabase/seed.sql` para cargar los eventos iniciales.
3. Despliega las Edge Functions si utilizas Supabase CLI:
   ```bash
   supabase functions deploy pin-auth
   supabase functions deploy execute-draw
   ```

### 2. Variables de Entorno
Copia `.env.example` a `.env` y completa las credenciales públicas de tu proyecto:

```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key-publica
VITE_SUPABASE_STORAGE_BUCKET=navidad-media
VITE_APP_TIMEZONE=America/Costa_Rica
VITE_APP_CURRENCY=CRC
```

> **Seguridad**: Nunca coloques `SUPABASE_SERVICE_ROLE_KEY` en variables con prefijo `VITE_`.

### 3. Ejecución Local y Pruebas

```bash
# Instalar dependencias
npm install

# Ejecutar suite de pruebas unitarias y de seguridad
npm test

# Iniciar servidor de desarrollo
npm run dev

# Compilar para producción
npm run build
```

### 4. Despliegue en Vercel
El repositorio incluye `vercel.json` preconfigurado con encabezados de seguridad (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`) y soporte SPA. Solo debes importar el repositorio desde GitHub en Vercel y definir `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
