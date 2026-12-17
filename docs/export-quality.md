# Prueba de fidelidad del video

El jardín interactivo conserva su escena, controles, opciones y estilos. Los cambios de esta prueba se limitan al exportador y a las herramientas locales de captura.

La prueba aprobada es comparar una captura de pocos segundos con los fotogramas originales, antes de generar los videos completos. Usa la misma escena `World`, calidad alta, perfil original y caligrafía. El reloj avanza exactamente 1/60 segundo por fotograma; la cámara no depende del tiempo que tarda el equipo en renderizar.

## Método del proyecto de origen

[render.py de Her Garden](https://github.com/Argupta99/creative-code-reels/blob/main/her-garden/render.py) captura un reel de 20 segundos, 1080×1920 y 30 fps. Guarda JPEG de calidad 92 y codifica con libx264 CRF 20. No es un proceso sin pérdida. Su modo reel tiene una cámara y una cronología distintas del jardín interactivo.

Nuestra prueba conserva PNG antes de codificar, mantiene 60 fps y usa x264 CRF 14. La prueba horizontal 4K genera 3840×2160 píxeles reales, conservando el encuadre del viewport de escritorio 1920×1080. No amplía un MP4 existente. La referencia PNG permite comparar el resultado codificado en el mismo instante (segundo 8).

## Captura local

Con Vite preview en localhost:5180 y un único Chrome de render usando la RTX:

```
http://127.0.0.1:5180/export.html?sample=1&resolution=4k&capture=png&save=1&auto=1&gpu=rtx
```

Los 720 PNG se guardan en `/tmp/jardin-exports`. El estado está en `horizontal-prueba-12s-4k.png.json`. La captura se detiene si se pierde el contexto de la GPU. Solo se habilitan secuencias PNG para esta prueba corta; no se escribe la canción completa como miles de imágenes sin controlar su espacio.

Después de capturar, ejecutar `scripts/encode-png-sample.py` con un FFmpeg que incluya libx264, indicando `--ffmpeg /ruta/al/binario` y `--output /ruta/a/muestra.mp4`. El paquete imageio-ffmpeg del proyecto original incluye ese codificador. El programa comprueba resolución, 720 fotogramas, 60 fps y presencia de audio, y conserva el PNG original del segundo 8 junto al MP4.

## Límites de la comparación

Una captura interactiva arbitraria puede tener otro ajuste de calidad, posición del cursor, instante de canción o tiempo de viento/nubes. No se atribuyen esas diferencias a compresión. Primero se compara el PNG original con su propio fotograma de video; luego se revisan cámara, efectos y encuadre frente al jardín.

4K/x264 CRF 14 sigue siendo compresión con pérdida. No se afirma identidad de píxeles para el MP4. El PNG sí conserva el fotograma antes de comprimir. Aún falta la comparación visual de esta prueba y no están aprobados los videos completos nuevos.

## Estado del controlador

En la sesión del 17 de diciembre de 2026 el controlador RTX 5050 registró Xid 120 y Xid 154 (GPU Reset Required). Reiniciar solo Chrome no lo recuperó. Antes de otra captura RTX se necesita recuperar la GPU mediante reinicio del equipo. No se cambian controladores ni configuraciones del sistema como parte de esta prueba.
