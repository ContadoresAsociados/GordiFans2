# Roadmap técnico para publicación en 30 días

## Objetivo
Dejar una versión funcional, segura y monetizable del MVP de GordiFans para pasar a revisión de Play Store y App Store.

## Alcance de la v1
Debe incluir:
- Registro e inicio de sesión reales
- Perfil de usuario y creador
- Feed de contenido
- Publicación con imagen o video
- Comentarios y reacciones
- Seguimiento de creadores
- Suscripción o compra de contenido premium
- Soporte legal básico
- QA funcional
- Build de producción

No debe incluir en esta fase:
- dashboards avanzados
- panels complejos de admin
- marketplace de marcas no esencial
- funciones extra no críticas
- pagos experimentales o mock

## Reglas de negocio clave
- El contenido premium solo se muestra a usuarios con acceso válido.
- Los pagos deben registrarse con status real y persistirse.
- Los usuarios no pueden modificar datos ajenos.
- El contenido de marcas requiere aprobación.
- Las reglas de privacidad y permisos deben aplicarse en backend y frontend.

## Fase 1 — Alcance y arquitectura (Días 1–3)
- Definir perfiles: fan, creador, marca, admin
- Definir flujo principal del usuario
- Definir contenido permitido y prohibido
- Definir alcance mínimo viable
- Definir no-críticos para postergar

## Fase 2 — Seguridad y legal (Días 4–7)
- Política de privacidad
- Términos de uso
- Consentimiento para acceso a galería/cámara
- Reglas de Firestore y Storage
- Contacto de soporte
- Eliminación de cuenta

## Fase 3 — Base de datos y contenido (Días 8–12)
- Firestore schema real
- Storage rules
- Usuarios, posts, marcas, pagos, entitlements, follows
- Validaciones por tipo de usuario

## Fase 4 — Backend funcional (Días 13–16)
- Auth verify token
- Perfil y usuario
- CRUD de posts
- Likes, comentarios y follows
- Error handling y logs

## Fase 5 — Monetización y premium (Días 17–20)
- Stripe o proveedor aprobado
- Checkout para contenido premium
- Guardado de entitlements
- Bloqueo de acceso no autorizado
- Planes: fan, vip, ppv

## Fase 6 — App móvil (Días 21–24)
- Login real
- Feed real
- Perfil real
- Publicación real
- Premium gating
- Reacciones y comentarios
- QA funcional

## Fase 7 — Web y página (Días 25–27)
- Landing page
- CTA a descarga
- Perfil público
- Detalle de contenido
- Compra o suscripción

## Fase 8 — QA y release (Días 28–30)
- Pruebas end-to-end
- Build de producción
- Screenshots
- Metadata de tiendas
- Política pública
- Revisión final

## Criterios de cierre de la v1
La app se considerará lista para revisión si:
- Registro y login funcionan
- El feed carga contenido real
- Los usuarios pueden publicar contenido
- El contenido premium exige acceso válido
- El checkout funciona
- La política de privacidad está publicada
- La app pasa QA funcional
- La build de producción corre sin errores críticos

## Orden recomendado de desarrollo
1. Seguridad + reglas
2. Estructura de Firestore
3. Auth real
4. Posts reales
5. Premium real
6. Pagos reales
7. QA final
8. Release preparatorio
