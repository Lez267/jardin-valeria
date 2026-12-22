# Constelación Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Añadir la constelación aprobada sincronizada con las tres frases «Parece que estamos conectados uno y otro».

**Architecture:** Separar cronología y encuadre puros del componente Three.js. `constellationAt(t)` deriva cues de LYRICS y devuelve opacidades, conexión y pulsos; `constellationLayout(width,height)` devuelve ocho posiciones normalizadas sobre las letras. `ConnectedConstellation` reutiliza planos de estrellas y siete líneas, actualiza uniformes y geometrías desde songLive.t y se incluye en World.

**Tech Stack:** React 18, R3F, Three.js; node:test.

**Spec:** docs/superpowers/specs/2026-12-21-constelacion.md

## Global Constraints

- Sin cambiar letras, cámara, calidad predeterminada, cohete ni efectos existentes.
- Tres repeticiones derivadas de las palabras de LYRICS; sin temporizadores independientes.
- Brillo suave en móvil; misma figura en ambas orientaciones; sin tapar letras o cabecera.
- Recursos reutilizados y liberados al desmontar; sin dependencias ni texturas nuevas.

## Review Focus

- Pausar y buscar atrás restaura exactamente la animación: prueba de determinismo.
- Tras la revisión del usuario, las líneas empiezan en conectados y avanzan pausadamente hasta después de otro, acompañando las dos respuestas.
- Las dos respuestas se distinguen: pruebas de pulsos uno/otro.
- Los puntos quedan después de las líneas y después desaparecen: prueba de cola.
- Pantallas pequeñas/horizontales no cortan estrellas ni invaden cabecera: límites de encuadre.

### Task 1: Cronología y composición

**Files:** src/jardin/constellation.js, tests/constellation.test.js.
**Interfaces:** constellationAt(t) -> null o {elapsed,entrance,opacity,pointsOpacity,lineOpacity,connection,one,other,oneWave,otherWave}; constellationLayout(width,height) -> ocho puntos {x,y} normalizados.

- [x] Escribir y ejecutar pruebas contra el estado anterior: tres cues, conexión progresiva, pulsos, cola, búsqueda atrás, límites de encuadre.
- [x] Implementar funciones puras derivadas de LYRICS y ejecutar suite completa.

### Task 2: Estrellas y líneas en el cielo

**Files:** src/night/ConnectedConstellation.jsx, src/World.jsx.
**Interfaces:** componente sin props, basado en songLive.t y tamaño de canvas.

- [x] Crear ocho planos con shader de núcleo, rayos y halo suave; dos estrellas principales y seis pequeñas.
- [x] Reutilizar siete líneas que se extienden progresivamente y un punto guía de luz.
- [x] Mantener posiciones locales a cámara; brillo adaptado a móvil; liberar geometrías/materiales.
- [x] Integrar solo en jardín musical; compilar, verificar en navegador PC/vertical/horizontal y durante ambas respuestas.
- [x] Ejecutar suite y build final. Revisión independiente de toda la rama; resolver hallazgos importantes. El cierre y la publicación en main quedan registrados en el historial Git, según el flujo autorizado.

## Refinamiento solicitado tras la primera prueba

El usuario encontró la primera versión demasiado simple y rápida. Se amplía el recorrido del hilo hasta otro+1.35s, se añaden entrada escalonada de puntos, desplazamiento de las estrellas, ondas suaves y una estela pequeña. El centro de la figura sube para dejar libres los ascendentes de las letras en PC; conserva márgenes para controles de móvil horizontal.
