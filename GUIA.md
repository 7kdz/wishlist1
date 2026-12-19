# Cómo conectar tu Wishlist con Supabase

Son 6 pasos y toman unos 10 minutos. El código ya está listo: solo creas el proyecto, pegas un archivo y copias dos datos en `config.js`.

---

## 1. Crear el proyecto

1. Entra a **https://supabase.com** e inicia sesión (puedes usar tu cuenta de GitHub).
2. Haz clic en **New project**.
3. Rellena el formulario:
   - **Name:** `wishlist`
   - **Database Password:** crea una y guárdala. No la vas a necesitar para la página, pero no la pierdas.
   - **Region:** `South America (São Paulo)`, que es la más cercana.
4. Haz clic en **Create new project** y espera 1 o 2 minutos a que termine de prepararse.

## 2. Crear las tablas (un solo copiar y pegar)

1. En el menú de la izquierda, entra a **SQL Editor**.
2. Haz clic en **New query**.
3. Abre el archivo `supabase/schema.sql` de este repositorio, copia **todo** el contenido y pégalo.
4. Haz clic en **Run**. Debe aparecer `Success`.

Con eso quedan creadas las tablas, la seguridad, el espacio para las imágenes y tus 23 productos actuales con sus grupos de variantes.

## 3. Crear tu usuario de administrador

1. En el menú de la izquierda, entra a **Authentication** y luego a **Users**.
2. Haz clic en **Add user** y luego en **Create new user**.
3. Escribe tu correo y una contraseña. Con estos datos vas a entrar al panel.
4. Marca la casilla **Auto Confirm User**.
5. Haz clic en **Create user**.

> El **primer** usuario que crees queda como administrador automáticamente. Cualquier usuario que se cree después no podrá editar nada.

## 4. Cerrar el registro (recomendado)

1. Entra a **Authentication** y luego a **Sign In / Providers**.
2. Desactiva **Allow new users to sign up**.
3. Haz clic en **Save**.

Así nadie más puede crearse una cuenta en tu proyecto.

## 5. Copiar las 2 llaves en `config.js`

1. Entra a **Project Settings** (el ícono de engranaje, abajo a la izquierda).
2. Copia la **Project URL**. La encuentras en **Data API**, o con el botón **Connect** de la parte de arriba. Se ve así: `https://abcdxyz.supabase.co`
3. Entra a **API Keys** y copia la clave **Publishable key** (empieza por `sb_publishable_...`). Si en tu proyecto solo aparece la pestaña **Legacy**, copia la **anon public** (empieza por `eyJ...`).
4. Abre `config.js` y pega los dos valores entre las comillas:

```js
window.WISHLIST_CONFIG = {
  supabaseUrl: "https://abcdxyz.supabase.co",
  supabaseKey: "sb_publishable_xxxxxxxxxxxxxxxx",
};
```

> ⚠️ Nunca pegues la **secret key** ni la **service_role**. La *publishable* o la *anon* sí se pueden subir a GitHub sin problema.

## 6. Subir a GitHub y entrar

1. Sube todos los archivos al repositorio (incluidas las carpetas `admin/`, `js/`, `icons/` y `supabase/`).
2. Espera 1 o 2 minutos a que GitHub Pages se actualice.
3. Abre el panel en **https://7kdz.github.io/Wishlist/admin/** e inicia sesión con el correo y la contraseña del paso 3.

Listo. Todo lo que cambies en el panel se ve al instante en https://7kdz.github.io/Wishlist, sin volver a tocar el código.

---

## Instalar el panel como app

| Dispositivo | Cómo instalarlo |
|---|---|
| **Android (Chrome)** | Menú ⋮ → **Instalar app** (o **Agregar a pantalla principal**) |
| **iPhone (Safari)** | Botón Compartir → **Agregar a inicio** |
| **PC (Chrome / Edge)** | Ícono de instalar ⊕ a la derecha de la barra de direcciones |

Instálalo estando en `/Wishlist/admin/` y te queda la app **Panel** (ícono blanco). Si lo haces desde la página principal, te queda la app **Wishlist** (ícono negro).

---

## Si algo no funciona

| Mensaje | Solución |
|---|---|
| "Falta conectar Supabase" | `config.js` está vacío o todavía no se subió a GitHub. |
| "Correo o contraseña incorrectos" | Revisa los datos del paso 3. |
| "Tu correo no está confirmado" | Te faltó marcar **Auto Confirm User**. Borra el usuario y créalo de nuevo con la casilla marcada. |
| "Esta cuenta no tiene permisos" | Creaste otro usuario antes que este. En **SQL Editor** ejecuta lo siguiente, cambiando el correo por el tuyo: `insert into admins (user_id) select id from auth.users where email = 'TU_CORREO';` |
| "Falta ejecutar supabase/schema.sql" | Repite el paso 2. |
| No ves los cambios en el celular | Cierra la app y vuelve a abrirla. |

---

## Paso extra: varias listas y “Comprado”

1. En VS Code, abre el archivo `supabase/02-listas.sql`.
2. Selecciona todo su contenido (**Ctrl + A**) y cópialo (**Ctrl + C**).
3. En Supabase, entra a **SQL Editor** → **New query**, pega el contenido (**Ctrl + V**) y haz clic en **Run**.
4. Recarga el panel.

> Hay que pegar el **contenido** del archivo, no su nombre.

Si algún día quieres quitarlo, haz lo mismo con `supabase/02-listas-deshacer.sql`. Tus productos no se borran.

---

## Paso extra: bloquear listas (metas)

Igual que el paso anterior, pero con el archivo `supabase/03-bloqueo.sql`: ábrelo en VS Code, **Ctrl + A**, **Ctrl + C**, pégalo en **SQL Editor → New query** y haz clic en **Run**.

Para quitarlo: `supabase/03-bloqueo-deshacer.sql`. Todas las listas vuelven a verse y no se borra nada.
