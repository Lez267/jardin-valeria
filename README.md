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
