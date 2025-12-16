# 🔒 Rapport de Sécurité
## Module 6 - Sécurité avancée

---

## 📋 Table des matières

1. [Vue d'ensemble](#vue-densemble)
2. [Mesures de sécurité implémentées](#mesures-de-sécurité-implémentées)
3. [Tableau vulnérabilité → correction](#tableau-vulnérabilité--correction)
4. [Configuration détaillée](#configuration-détaillée)
5. [Bonnes pratiques appliquées](#bonnes-pratiques-appliquées)

---

## Vue d'ensemble

Ce document détaille les mesures de sécurité implémentées dans l'application Cloud-native pour protéger contre les menaces courantes et garantir la conformité aux bonnes pratiques de sécurité.

---

## Mesures de sécurité implémentées

### 1. 🔐 Gestion des secrets

**Fichier `.env` pour les variables sensibles :**
```env
POSTGRES_PASSWORD=postgres_secure_2024
APP_DB_PASSWORD=app_secure_password_2024
GRAFANA_ADMIN_PASSWORD=admin_secure_2024
```

**Fichier `.env.example` fourni :**
- Template sans valeurs sensibles
- Guide pour la configuration

### 2. 👤 Utilisateur PostgreSQL à droits limités

```sql
-- Création d'un utilisateur avec droits limités
CREATE ROLE app_user WITH LOGIN PASSWORD 'app_secure_password_2024';

-- Droits accordés (minimum nécessaire)
GRANT CONNECT ON DATABASE cloud_db TO app_user;
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- PAS de droits : CREATE, DROP, ALTER, TRUNCATE
```

### 3. ✅ Validation des entrées (express-validator)

```javascript
const validateUser = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters')
    .matches(/^[a-zA-ZÀ-ÿ\s'-]+$/).withMessage('Name contains invalid characters'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail(),
  body('role_id')
    .optional()
    .isInt({ min: 1 }).withMessage('Role ID must be a positive integer')
];
```

### 4. 🪖 Helmet (Headers de sécurité)

```javascript
app.use(helmet());
```

Headers ajoutés :
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `X-XSS-Protection: 1; mode=block`
- `Strict-Transport-Security` (HSTS)
- `Content-Security-Policy`

### 5. ⏱️ Rate Limiting

```javascript
const limiter = rateLimit({
  windowMs: 60000,        // 1 minute
  max: 100,               // 100 requêtes max
  message: {
    status: 429,
    error: 'Too many requests, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);
```

### 6. 🌐 CORS restrictif

```javascript
app.use(cors({
  origin: 'http://localhost:8080',  // Seule origine autorisée
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));
```

### 7. 📝 Logging de sécurité (Morgan)

```javascript
app.use(morgan(':method :url :status :res[content-length] - :response-time ms'));
```

Logs générés :
```
POST /users 201 125 - 45.234 ms
GET /users 200 1024 - 12.456 ms
POST /users 400 89 - 3.123 ms (validation error)
```

### 8. 💉 Protection contre les injections SQL

Utilisation de requêtes paramétrées :
```javascript
// ✅ SÉCURISÉ - Requête paramétrée
const result = await pool.query(
  'SELECT * FROM users WHERE id = $1',
  [id]
);

// ❌ DANGEREUX - Concaténation (NON UTILISÉ)
// const result = await pool.query(`SELECT * FROM users WHERE id = ${id}`);
```

---

## Tableau vulnérabilité → correction

| # | Vulnérabilité | Risque | Solution implémentée | Fichier |
|---|---------------|--------|---------------------|---------|
| 1 | **Injection SQL** | Critique | Requêtes paramétrées avec pg | `app.js` |
| 2 | **XSS (Cross-Site Scripting)** | Élevé | Helmet headers + validation entrées | `app.js` |
| 3 | **CSRF** | Moyen | CORS restrictif | `app.js` |
| 4 | **Brute Force** | Élevé | Rate limiting (100 req/min) | `app.js` |
| 5 | **Man-in-the-Middle** | Élevé | HTTPS recommandé (production) | - |
| 6 | **Clickjacking** | Moyen | X-Frame-Options via Helmet | `app.js` |
| 7 | **Credentials exposés** | Critique | Fichier .env (non versionné) | `.env` |
| 8 | **Accès BDD non restreint** | Élevé | Utilisateur app_user limité | `init.sql` |
| 9 | **Données non validées** | Élevé | express-validator | `app.js` |
| 10 | **DoS (Denial of Service)** | Moyen | Rate limiting + body size limit | `app.js` |
| 11 | **Information Disclosure** | Moyen | Messages d'erreur génériques | `app.js` |
| 12 | **Enumération** | Faible | IDs numériques séquentiels | - |

---

## Configuration détaillée

### Variables d'environnement (.env)

```env
# PostgreSQL - Admin
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres_secure_2024

# Application User (droits limités)
APP_DB_USER=app_user
APP_DB_PASSWORD=app_secure_password_2024

# Rate Limiting
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100

# CORS
CORS_ORIGIN=http://localhost:8080

# Grafana
GRAFANA_ADMIN_PASSWORD=admin_secure_2024
```

### Configuration NGINX (sécurité)

```nginx
# Headers de sécurité additionnels
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;

# Rate limiting au niveau gateway
limit_req_zone $binary_remote_addr zone=api_limit:10m rate=10r/s;
```

### Body size limit

```javascript
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
```

---

## Bonnes pratiques appliquées

### ✅ Principe du moindre privilège
- Utilisateur BDD avec droits minimaux
- Pas de `root` ou `postgres` pour l'application

### ✅ Defense in depth
- Validation côté client et serveur
- Rate limiting à plusieurs niveaux (NGINX + Express)

### ✅ Fail securely
- Messages d'erreur génériques en production
- Logging des erreurs côté serveur

### ✅ Separation of concerns
- Secrets dans .env
- Configuration dans des fichiers séparés

### ✅ Input validation
- Validation de tous les paramètres entrants
- Sanitization (trim, normalizeEmail)

---

## 🔮 Recommandations pour la production

1. **HTTPS obligatoire**
   ```nginx
   server {
       listen 443 ssl;
       ssl_certificate /etc/ssl/certs/cert.pem;
       ssl_certificate_key /etc/ssl/private/key.pem;
   }
   ```

2. **Rotation des secrets**
   - Utiliser un gestionnaire de secrets (Vault, AWS Secrets Manager)
   - Rotation régulière des mots de passe

3. **Audit logging**
   - Logger toutes les actions sensibles
   - Stockage sécurisé des logs

4. **Scans de vulnérabilités**
   - `npm audit` régulier
   - Scans OWASP

5. **Backup chiffré**
   - Backups PostgreSQL chiffrés
   - Tests de restauration réguliers

---

*Document créé dans le cadre du Module 6 - Sécurité avancée*
