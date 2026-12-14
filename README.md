# PROYECTO_FINAL_CCM
Aplicación web full-stack desarrollada con **Node.js**, **Express** y frontend estático, diseñada para la gestión integral de socios, usuarios, pagos, cargos y egresos con control de acceso basado en roles (RBAC).

## Características principales

* **Autenticación y Autorización:** Inicio de sesión seguro con middleware de autenticación (`authMiddleware`) y control de permisos por rol (`rbacMiddleware`).
* **Gestión de Usuarios y Socios:** Módulos independientes para administrar registros de socios y cuentas de usuario.
* **Control Financiero:** Registro y seguimiento de pagos, cargos y egresos mediante rutas modulares RESTful.
* **Interfaz Web:** Frontend ligero construido con HTML5 y CSS3.

## Estructura del proyecto

```text
PROYECTO_FINAL_CCM/
├── public/                     # Archivos estáticos del frontend
│   ├── index.html              # Vista principal
│   └── styles.css              # Estilos de la aplicación
├── src/                        # Código fuente del servidor (Backend)
│   ├── config/
│   │   └── db.js               # Configuración y conexión a la base de datos
│   ├── middlewares/
│   │   ├── authMiddleware.js   # Verificación de sesión/token
│   │   └── rbacMiddleware.js   # Control de acceso basado en roles
│   ├── routes/
│   │   ├── auth.routes.js      # Rutas de autenticación
│   │   ├── cargos.routes.js    # Gestión de cargos
│   │   ├── egresos.routes.js   # Gestión de egresos
│   │   ├── pagos.routes.js     # Gestión de pagos
│   │   ├── socio.routes.js     # Gestión de socios
│   │   └── usuarios.routes.js  # Gestión de usuarios
│   └── app.js                  # Punto de entrada y configuración de Express
├── .gitignore                  # Archivos ignorados por Git
├── package.json                # Dependencias y scripts del proyecto
└── package-lock.json           # Versiones exactas de dependencias
```

## Requisitos previos

* [Node.js](https://nodejs.org/) (v16 o superior recomendado)
* [npm](https://www.npmjs.com/) (incluido con Node.js)
* Motor de base de datos configurado según `src/config/db.js`

## Instalación y ejecución local

1. **Clona este repositorio:**
   ```bash
   git clone https://github.com/MichelleCastro-H/PROYECTO_FINAL_CCM.git
   cd PROYECTO_FINAL_CCM
   ```

2. **Instala las dependencias:**
   ```bash
   npm install
   ```

3. **Configura las variables de entorno:**
   Crea un archivo `.env` en la raíz del proyecto con tus credenciales locales (puerto, conexión a base de datos, clave secreta JWT, etc.):
   ```env
   PORT=3000
   DB_HOST=localhost
   DB_USER=tu_usuario
   DB_PASSWORD=tu_contraseña
   DB_NAME=nombre_base_datos
   JWT_SECRET=tu_clave_secreta
   ```

4. **Inicia el servidor:**
   ```bash
   npm start
   ```
   *(O `node src/app.js` si no tienes un script `start` definido en tu `package.json`).*

5. **Abre la aplicación en tu navegador:**
   ```text
   http://localhost:3000
   ```

## Autora

* **Michelle Castro** – 701 ISC
