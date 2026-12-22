# Jardín para Valeria

Un jardín musical interactivo dedicado a Valeria, acompañado por **“Jardín” de Jorge Cuéllar**: flores, letras de luciérnagas sincronizadas, atardecer, noche y fuegos artificiales. En los dos coros nocturnos, una estrella aparece y un cohete vuela hacia ella al ritmo de la frase correspondiente.

## Ejecutar

Con Node.js 18 o posterior:

```sh
npm ci
npm run dev
```

Abre la dirección que imprime Vite. La bienvenida espera a que estén listas la escena, las fuentes y la música antes de habilitar **Comenzar recorrido**. Si falla la carga, ofrece reintentar.

- Arrastra para mirar y pasa el cursor por las flores.
- Espacio reproduce o pausa; las flechas y la rueda recorren la canción.
- Opciones permite cambiar calidad, estilo de letras y visibilidad del reproductor.
- En celular, las letras se ajustan al ancho al girar la pantalla. La cámara y la composición de escritorio conservan sus valores originales.

## Verificar y compilar

Las pruebas requieren Node.js 22.8 o posterior.

```sh
npm test
npm run build
npm run preview
```

La aplicación compilada está en `dist/`. Se debe servir desde la raíz del dominio; los atlas y la canción se encuentran en `public/`. El parámetro `?q=low` permite probar la calidad baja. `?t=100` abre una previsualización pausada en el segundo 100, después de completar la preparación.

## Origen del proyecto

Proyecto independiente extraído de **Her Garden**, creado por [@arpita_techai](https://instagram.com/arpita_techai), del repositorio [creative-code-reels](https://github.com/Argupta99/creative-code-reels). Se conserva la autoría y el historial de los archivos del jardín; el repositorio local no tiene configurado el remoto original.

El respaldo previo a los ajustes móviles es `cb6674a` en el clon original y `ce009cd` en este historial separado (cambian los hashes al extraer la subcarpeta). Los recursos visuales de la base original permanecen atribuidos a su creadora. La música es de Jorge Cuéllar.

## Publicar en Vercel

Importa `Lez267/jardin-valeria` desde GitHub y elige la rama `main`. Vercel reconoce Vite; `vercel.json` configura la compilación y la carpeta de salida. No hacen falta variables de entorno para el recorrido.

Esta versión ofrece **Comenzar recorrido**, sin botones ni enlaces a videos. Inicia en **Alta en celular** y **Baja en computadora**, con **Caligrafía** y **Original**; Alta, Media, Baja, Destellos y las demás opciones siguen disponibles. Se detecta el dispositivo, por lo que girar el celular no cambia su calidad y reducir una ventana de computadora no la convierte en móvil. Las elecciones manuales nuevas de calidad y letras se recuerdan en ese navegador. La prueba de fluidez es reversible y no se guarda.

La compilación de Vercel incluye únicamente la página del jardín. El exportador es una herramienta local y los videos renderizados se mantienen fuera del repositorio y del despliegue. La opción de video se incorporará después de terminar el render y alojarlo.

Para comprobar esta misma compilación localmente:

```sh
npm run build -- --mode site
npm run preview
```

Para volver al estado anterior a la prueba de resolución está el tag `antes-prueba-optimizacion`.

## Regenerar los videos

`/export.html` permite renderizar la canción completa en horizontal a 1920×1080 y 60 FPS. Usa `/export.html?format=vertical` para 1080×1920. Espera todos los recursos antes de empezar. El render avanza exactamente 1/60 s por fotograma, independientemente de la velocidad de la computadora. La secuencia descargada necesita unir la música con FFmpeg. No basta grabar la pantalla: una grabación en tiempo real puede perder cuadros cuando la escena va lenta.

El remoto propio es `git@github.com:Lez267/jardin-valeria.git`.


## Viaje al universo

La constelación acompaña las tres repeticiones de «Parece que estamos conectados uno y otro». Entre 60.57 y 81.28, la cámara viaja hacia un pequeño asteroide con una rosa roja protegida bajo cristal, como referencia a El Principito. La cámara se detiene durante «Tú y nadie más» y después regresa al jardín. Todo sigue el tiempo de la canción, también al pausar, retroceder y exportar.

Las superficies de Tierra, Marte, Saturno y el asteroide usan mapas 2K de [Solar System Scope](https://www.solarsystemscope.com/textures/), bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Los archivos originales se distribuyen sin modificar; se iluminan sobre esferas 3D. La atribución también está incluida en `public/universe/CREDITS.txt`. La rosa reutiliza el atlas original del jardín.
