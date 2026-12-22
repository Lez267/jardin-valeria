# Comprobaciones WebGL manuales

Arranca Vite con `npm run dev -- --host 127.0.0.1 --port 5174` y abre estas páginas locales. Son entradas de diagnóstico; el build de la web no las incluye.

- `/tests/browser/lyric-depth.html`: usa los shaders y estados reales de la caligrafía. Comprueba que su plano a 5.5 unidades escribe la profundidad esperada, también delante del cielo. Antes de la corrección devolvía profundidad 1 (FAIL); con `AlwaysDepth` devuelve ~0.99093386 (PASS).
- `/tests/browser/universe-gpu.html`: pulsa **Iniciar auditoría GPU**. Revisa 4,218 muestras en Float32: todo el intervalo del universo a 60 FPS, tres proporciones (con filtro móvil en vertical/horizontal), constelación, planetas, cristal, piedra, atmósfera y atlas de la rosa. Debe mostrar PASS y cero colores NaN/Infinity. No garantiza el comportamiento de todos los controladores gráficos.
- `/tests/browser/sky-sampling.html`: comprueba que el tramado del cielo móvil rompe bandas oscuras y es idéntico cuando se pausa; debe mostrar PASS.
- `/tests/browser/scene.html?w=390&h=844&q=high&t=74.4`: permite inspeccionar la escena real, a un tamaño y tiempo concretos. **Auditar secuencia** muestrea 60–82 s a 60 FPS buscando fotogramas completamente negros y caídas abruptas de luminancia. Puede ser costoso; **Detener auditoría** permite interrumpir. Añade `&dpr=0.3` para revisar continuidad con un buffer pequeño manteniendo el encuadre y los efectos. Para verificar nitidez, omite ese ajuste y usa el DPR normal 1.75.

Estas pruebas no escriben preferencias ni reproducen la música. Las comprobaciones GPU necesitan WebGL2 y `EXT_color_buffer_float`.
