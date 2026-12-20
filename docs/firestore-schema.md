# Esquema de Firestore para la v1

## Colección: usuarios
```json
{
  "uid": "string",
  "email": "string",
  "nombre": "string",
  "nombrePerfil": "string",
  "bio": "string",
  "fotoPerfil": "string",
  "ubicacion": "string",
  "link": "string",
  "tipoUsuario": "fan | creador | marca | admin",
  "estadoCuenta": "active | suspended",
  "isCreator": true,
  "isBrand": false,
  "isPremium": false,
  "followersCount": 0,
  "followingCount": 0,
  "postsCount": 0,
  "createdAt": "timestamp",
  "updatedAt": "timestamp"
}
```

## Colección: posts
```json
{
  "id": "string",
  "uid": "string",
  "authorName": "string",
  "authorHandle": "string",
  "authorPhoto": "string",
  "caption": "string",
  "mediaUrl": "string",
  "mediaType": "image | video",
  "category": "string",
  "visibility": "public | premium | brand",
  "isPremium": false,
  "price": 0,
  "status": "draft | published | pending_review | rejected",
  "approved": true,
  "likesCount": 0,
  "commentsCount": 0,
  "createdAt": "timestamp",
  "updatedAt": "timestamp"
}
```

## Colección: marcas
```json
{
  "uid": "string",
  "nombreMarca": "string",
  "contacto": "string",
  "email": "string",
  "sector": "string",
  "sitioWeb": "string",
  "status": "pending | approved | rejected",
  "verified": false,
  "createdAt": "timestamp"
}
```

## Colección: follows
```json
{
  "followerUid": "string",
  "followingUid": "string",
  "createdAt": "timestamp"
}
```

## Colección: pagos
```json
{
  "id": "string",
  "uid": "string",
  "postId": "string",
  "amount": 0,
  "currency": "mxn",
  "provider": "stripe",
  "status": "pending | paid | cancelled | failed",
  "createdAt": "timestamp"
}
```

## Colección: entitlements
```json
{
  "uid": "string",
  "postId": "string",
  "plan": "fan | vip | ppv",
  "grantedAt": "timestamp",
  "expiresAt": "timestamp | null"
}
```

## Colección: comentarios
```json
{
  "postId": "string",
  "uid": "string",
  "comment": "string",
  "createdAt": "timestamp"
}
```

## Reglas recomendadas
- Los usuarios solo deben poder leer y escribir su propio perfil.
- Los posts públicos deben ser visibles para todos.
- Los posts premium solo deben ser visibles para usuarios con entitlement válido.
- Las marcas requieren revisión antes de aparecer como aprobadas.
- Los pagos y entitlements deben escribirse solo desde backend autenticado.

## Recomendación de índices
- posts por createdAt descendente
- posts por uid
- follows por followerUid
- entitlements por uid
- pagos por uid
