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

## Recorrido y animación en video

La bienvenida mantiene **Comenzar recorrido** y añade **Ver animación**. El recorrido inicia en **Baja**, **Caligrafía** y **Original**; Alta, Media, Destellos y el resto de opciones siguen disponibles. Las elecciones nuevas de calidad y letras se recuerdan en ese navegador. La prueba de fluidez es reversible y no se guarda.

El video usa controles nativos y detiene la escena 3D mientras se reproduce. Se elige la versión vertical en una pantalla más alta que ancha, y la horizontal para computadora o celular girado. Al cambiar de orientación mantiene el segundo y el estado de reproducción; algunos navegadores pueden pedir pulsar reproducir de nuevo.

Los archivos servidos por la web son `public/videos/jardin-valeria-horizontal.mp4` y `public/videos/jardin-valeria-vertical.mp4`. Ambos conservan 60 FPS, Full HD y el aspecto de la escena Alta/Caligrafía/Original. El reproductor usará la copia maestra directamente, sin una segunda recodificación para reducir el tamaño.

Para comprobar primero el detalle, añade `&sample=1` al exportador vertical o `?sample=1` al horizontal: genera una muestra de 12 segundos. El render interno usa el 175 % de resolución y el codificador 32 Mbps; la salida sigue siendo Full HD a 60 FPS. La cámara, la iluminación y los efectos son los del perfil Alta/Original.

Para volver al estado anterior a la prueba de resolución está el tag `antes-prueba-optimizacion`. La rama `prueba/rendimiento` conserva la comparación.

## Regenerar los videos

`/export.html` permite renderizar la canción completa en horizontal a 1920×1080 y 60 FPS. Usa `/export.html?format=vertical` para 1080×1920. Espera todos los recursos antes de empezar. El render avanza exactamente 1/60 s por fotograma, independientemente de la velocidad de la computadora. La secuencia descargada necesita unir la música con FFmpeg. No basta grabar la pantalla: una grabación en tiempo real puede perder cuadros cuando la escena va lenta.

El remoto propio es `git@github.com:Lez267/jardin-valeria.git`.
