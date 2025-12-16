# 📦 Cloud Native Mini-Project
## Application Cloud-Native basée sur Microservices et PostgreSQL

---

## 📋 Table des matières

1. [Présentation du projet](#-présentation-du-projet)
2. [Architecture](#-architecture)
3. [Technologies utilisées](#-technologies-utilisées)
4. [Structure du projet](#-structure-du-projet)
5. [Installation et démarrage](#-installation-et-démarrage)
6. [API Documentation](#-api-documentation)
7. [Modules implémentés](#-modules-implémentés)
8. [Sécurité](#-sécurité)
9. [Observabilité](#-observabilité)
10. [Tests](#-tests)

---

## 🎯 Présentation du projet

Ce projet est une application Cloud-native complète composée de plusieurs microservices, orchestrée via Docker Compose. Il démontre les bonnes pratiques de développement d'applications modernes pour le Cloud.

### Fonctionnalités principales

- **Gestion des utilisateurs** (CRUD complet)
- **Gestion des produits** (CRUD avec filtrage)
- **Gestion des rôles et catégories**
- **Cache Redis** pour améliorer les performances
- **API Gateway NGINX** avec load balancing
- **Observabilité** avec Prometheus et Grafana
- **Sécurité** : rate limiting, validation, CORS, Helmet

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Client (Postman/curl)                    │
└─────────────────────────────┬───────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    NGINX API Gateway (:8080)                     │
│                    - Load Balancing                              │
│                    - Rate Limiting                               │
│                    - Routing                                     │
└─────────────────────────────┬───────────────────────────────────┘
                              │
          ┌───────────────────┼───────────────────┐
          ▼                   ▼                   ▼
┌─────────────────┐   ┌─────────────────┐   ┌─────────────────┐
│  Users Service  │   │Products Service │   │   Prometheus    │
│     (:3001)     │   │    (:3002)      │   │    (:9090)      │
│   - CRUD API    │   │   - CRUD API    │   │   - Metrics     │
│   - Metrics     │   │   - Filtering   │   │   - Scraping    │
└────────┬────────┘   └────────┬────────┘   └────────┬────────┘
         │                     │                     │
         │    ┌────────────────┴─────┐               │
         │    │                      │               │
         ▼    ▼                      ▼               ▼
┌─────────────────┐           ┌─────────────────┐   ┌─────────────────┐
│    PostgreSQL   │           │     Redis       │   │     Grafana     │
│     (:5432)     │           │    (:6379)      │   │    (:3000)      │
│   - Persistance │           │   - Cache       │   │   - Dashboards  │
│   - Relations   │           │   - TTL         │   │   - Alerting    │
└─────────────────┘           └─────────────────┘   └─────────────────┘
```

---

## 🛠 Technologies utilisées

| Composant | Technologie | Version |
|-----------|-------------|---------|
| Backend | Node.js / Express | 18.x / 4.18.x |
| Base de données | PostgreSQL | 15 |
| Cache | Redis | 7 |
| API Gateway | NGINX | Alpine |
| Métriques | Prometheus | Latest |
| Dashboards | Grafana | Latest |
| Conteneurisation | Docker | Latest |
| Orchestration | Docker Compose | 3.8 |
| IaC | Terraform | 1.0+ |

---

## 📁 Structure du projet

```
tp-cloud-microservices/
├── docker-compose.yml          # Orchestration complète
├── init.sql                    # Script d'initialisation BDD
├── .env                        # Variables d'environnement
├── .env.example                # Template des variables
│
├── users-service/              # Microservice Users
│   ├── app.js                  # Application Express
│   ├── package.json            # Dépendances
│   └── Dockerfile              # Image Docker
│
├── products-service/           # Microservice Products
│   ├── app.js                  # Application Express
│   ├── package.json            # Dépendances
│   └── Dockerfile              # Image Docker
│
├── nginx/                      # API Gateway
│   ├── gateway.conf            # Config Docker Compose
│   └── gateway-terraform.conf  # Config Terraform
│
├── prometheus/                 # Monitoring
│   ├── prometheus.yml          # Config Docker Compose
│   └── prometheus-terraform.yml # Config Terraform
│
├── grafana/                    # Dashboards
│   └── provisioning/
│       ├── datasources/
│       │   └── datasources.yml
│       └── dashboards/
│           ├── dashboards.yml
│           └── microservices-dashboard.json
│
├── terraform/                  # Infrastructure as Code
│   └── main.tf
│
├── postman/                    # Tests API
│   └── Cloud-Native-API-Tests.postman_collection.json
│
└── docs/                       # Documentation
    ├── README.md
    ├── MCD-MLD.md
    ├── security-report.md
    └── sql-optimization.md
```

---

## 🚀 Installation et démarrage

### Prérequis

- Docker Desktop installé et en cours d'exécution
- Git
- Postman (optionnel, pour les tests)

### Démarrage rapide

```bash
# 1. Cloner le projet (si nécessaire)
cd tp-cloud-microservices

# 2. Lancer l'application complète
docker compose up -d --build

# 3. Vérifier que tous les services sont démarrés
docker compose ps

# 4. Tester l'API Gateway
curl http://localhost:8080/health
```

### URLs d'accès

| Service | URL | Credentials |
|---------|-----|-------------|
| API Gateway | http://localhost:8080 | - |
| Users Service | http://localhost:3001 | - |
| Products Service | http://localhost:3002 | - |
| Grafana | http://localhost:3000 | admin / admin_secure_2024 |
| Prometheus | http://localhost:9090 | - |
| PostgreSQL | localhost:5432 | postgres / postgres_secure_2024 |
| Redis | localhost:6379 | - |

### Scalabilité horizontale (Module 4)

```bash
# Lancer 3 instances de users-service
docker compose up -d --build --scale users-service=3
```

### Arrêter l'application

```bash
docker compose down

# Pour supprimer aussi les volumes (données)
docker compose down -v
```

---

## 📚 API Documentation

### Base URL via Gateway

```
http://localhost:8080/api
```

### Endpoints Users

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | /api/users | Liste tous les utilisateurs |
| GET | /api/users/:id | Récupère un utilisateur par ID |
| POST | /api/users | Crée un nouvel utilisateur |
| PUT | /api/users/:id | Met à jour un utilisateur |
| DELETE | /api/users/:id | Supprime un utilisateur |
| GET | /api/roles | Liste tous les rôles |

### Endpoints Products

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | /api/products | Liste tous les produits |
| GET | /api/products?category_id=1 | Filtre par catégorie |
| GET | /api/products/:id | Récupère un produit par ID |
| POST | /api/products | Crée un nouveau produit |
| PUT | /api/products/:id | Met à jour un produit |
| DELETE | /api/products/:id | Supprime un produit |
| GET | /api/categories | Liste toutes les catégories |

### Exemples de requêtes

**Créer un utilisateur :**
```bash
curl -X POST http://localhost:8080/api/users \
  -H "Content-Type: application/json" \
  -d '{"name": "John Doe", "email": "john@example.com", "role_id": 2}'
```

**Créer un produit :**
```bash
curl -X POST http://localhost:8080/api/products \
  -H "Content-Type: application/json" \
  -d '{"name": "Laptop Pro", "description": "Ordinateur portable", "price": 1299.99, "stock": 10, "category_id": 1}'
```

---

## 📦 Modules implémentés

### ✅ Module 1 - Observabilité (Prometheus & Grafana)

- Endpoint `/metrics` sur chaque microservice
- Métriques collectées :
  - Requêtes par seconde
  - Latence (P50, P95)
  - Erreurs HTTP
  - Cache hits/misses
  - Connexions actives
- Dashboard Grafana pré-configuré

### ✅ Module 2 - Second Microservice (Products)

- CRUD complet sur les produits
- Filtrage par catégorie, prix, stock
- Jointure avec les catégories

### ✅ Module 3 - API Gateway (NGINX)

- Routing vers les microservices
- Configuration reverse proxy
- Endpoints exposés via `/api/*`

### ✅ Module 4 - Scalabilité horizontale

- Support du scaling via Docker Compose
- Load balancing round-robin NGINX
- Commande : `docker compose up --scale users-service=3`

### ✅ Module 5 - Redis Cache

- Cache GET requests
- TTL configurable (300s par défaut)
- Invalidation automatique sur modifications
- Métriques cache hits/misses

### ✅ Module 6 - Sécurité avancée

- Helmet (headers de sécurité)
- Rate limiting (100 req/min)
- CORS restrictif
- Validation des entrées (express-validator)
- Utilisateur PostgreSQL à droits limités
- Variables sensibles dans `.env`

### ✅ Module 7 - Enrichissement BDD

- Tables : users, products, roles, categories, orders, order_items
- Clés étrangères et relations
- Normalisation 3NF
- Triggers pour updated_at

### ✅ Module 8 - Optimisation SQL

- Index sur email, role_id, category_id, status
- Requêtes avec LIMIT et projections
- EXPLAIN ANALYZE documenté

### ✅ Module 9 - Terraform

- Infrastructure as Code complète
- Déploiement automatisé
- Gestion des volumes et réseaux

---

## 🔒 Sécurité

| Vulnérabilité | Solution implémentée |
|---------------|---------------------|
| Injection SQL | Requêtes paramétrées (pg) |
| Headers non sécurisés | Helmet middleware |
| CORS non restrictif | Configuration CORS stricte |
| Brute force | Rate limiting (100 req/min) |
| Validation insuffisante | express-validator |
| Credentials exposés | Fichier .env (non versionné) |
| Accès BDD | Utilisateur app_user avec droits limités |

---

## 📊 Observabilité

### Accès Grafana

1. Ouvrir http://localhost:3000
2. Se connecter avec admin / admin_secure_2024
3. Naviguer vers le dashboard "Cloud Native Microservices Dashboard"

### Métriques disponibles

- `*_http_requests_total` - Total des requêtes HTTP
- `*_http_request_duration_seconds` - Durée des requêtes
- `*_cache_hits_total` - Hits du cache Redis
- `*_cache_misses_total` - Misses du cache Redis
- `*_active_connections` - Connexions BDD actives

---

## 🧪 Tests

### Importer la collection Postman

1. Ouvrir Postman
2. Importer le fichier `postman/Cloud-Native-API-Tests.postman_collection.json`
3. Exécuter les tests

### Tests manuels avec curl

```bash
# Health check
curl http://localhost:8080/health

# Liste des utilisateurs
curl http://localhost:8080/api/users

# Liste des produits
curl http://localhost:8080/api/products

# Métriques
curl http://localhost:3001/metrics
```

### Test de persistance

```bash
# 1. Créer un utilisateur
curl -X POST http://localhost:8080/api/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Test User", "email": "test@example.com"}'

# 2. Arrêter les services
docker compose down

# 3. Redémarrer
docker compose up -d

# 4. Vérifier que l'utilisateur existe toujours
curl http://localhost:8080/api/users
```

---

## 📝 Commandes utiles

```bash
# Voir les logs
docker compose logs -f

# Logs d'un service spécifique
docker compose logs -f users-service

# Accéder à PostgreSQL
docker exec -it postgres psql -U postgres -d cloud_db

# Accéder à Redis
docker exec -it redis redis-cli

# Rebuild un service
docker compose up -d --build users-service

# Voir les métriques Prometheus
curl http://localhost:9090/api/v1/targets
```

---

## 👤 Auteur

Mini-projet réalisé dans le cadre du module **"Technologies de développement et SGBD pour les applications Cloud"**.

---

## 📄 License

MIT License
