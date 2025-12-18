# 📦 Cloud Native Mini-Project

## Application Cloud-Native basée sur Microservices et PostgreSQL

---

## 🔗 Liens d’accès principaux

* **API Gateway (racine)** : [http://localhost:8080/](http://localhost:8080/)
* **API Users** : [http://localhost:8080/api/users](http://localhost:8080/api/users)
* **API Products** : [http://localhost:8080/api/products](http://localhost:8080/api/products)
* **Grafana – Cloud Native Microservices Dashboard** :
  [http://localhost:3000/d/cloud-native-dashboard/cloud-native-microservices-dashboard?orgId=1&from=now-1h&to=now&timezone=browser&refresh=10s](http://localhost:3000/d/cloud-native-dashboard/cloud-native-microservices-dashboard?orgId=1&from=now-1h&to=now&timezone=browser&refresh=10s)
* **Prometheus – Targets (scraping status)** : [http://localhost:9090/targets](http://localhost:9090/targets)

---

## 🎯 Présentation du projet

Ce projet est une application **Cloud-native** basée sur une architecture **microservices**, orchestrée avec **Docker Compose**. Il met en œuvre les bonnes pratiques modernes : séparation des responsabilités, observabilité, sécurité, scalabilité et persistance des données.

### Fonctionnalités principales

* Gestion des utilisateurs (CRUD complet)
* Gestion des produits (CRUD avec filtrage)
* Gestion des rôles et catégories
* Cache Redis pour améliorer les performances
* API Gateway NGINX avec load balancing
* Observabilité avec Prometheus et Grafana
* Sécurité : rate limiting, validation, CORS, Helmet

---

## 🏗 Architecture

```
Client (curl / Postman)
        │
        ▼
NGINX API Gateway :8080
        │
 ┌──────┴─────────┐
 ▼                ▼
Users Service     Products Service
:3001             :3002
 │                │
 ▼                ▼
PostgreSQL        Redis
:5432             :6379

Prometheus :9090  → Metrics
Grafana    :3000  → Dashboards
```

---

## 🛠 Technologies utilisées

| Composant       | Technologie       |
| --------------- | ----------------- |
| Backend         | Node.js / Express |
| Base de données | PostgreSQL        |
| Cache           | Redis             |
| API Gateway     | NGINX             |
| Monitoring      | Prometheus        |
| Visualisation   | Grafana           |
| Conteneurs      | Docker            |
| Orchestration   | Docker Compose    |
| IaC             | Terraform         |

---

## 🚀 Démarrage rapide

```bash
docker compose up -d --build
```

Vérification :

```bash
docker compose ps
curl http://localhost:8080/health
```

---

## 📚 API Documentation

### Base URL

```
http://localhost:8080/api
```

### Users

* GET    /users
* GET    /users/:id
* POST   /users
* PUT    /users/:id
* DELETE /users/:id

### Products

* GET    /products
* GET    /products?category_id=1
* GET    /products/:id
* POST   /products
* PUT    /products/:id
* DELETE /products/:id

---

## 📊 Observabilité

### Grafana

Accès direct au dashboard :

[http://localhost:3000/d/cloud-native-dashboard/cloud-native-microservices-dashboard?orgId=1&from=now-1h&to=now&timezone=browser&refresh=10s](http://localhost:3000/d/cloud-native-dashboard/cloud-native-microservices-dashboard?orgId=1&from=now-1h&to=now&timezone=browser&refresh=10s)

### Prometheus

Vérification des services monitorés :

[http://localhost:9090/targets](http://localhost:9090/targets)

---

## 🔒 Sécurité implémentée

* Helmet (HTTP security headers)
* Rate limiting (100 requêtes/min)
* Validation des entrées (express-validator)
* CORS restrictif
* Requêtes SQL paramétrées
* Variables sensibles via `.env`

---

## 🧪 Tests rapides

```bash
curl http://localhost:8080/api/users
curl http://localhost:8080/api/products
curl http://localhost:3001/metrics
```

---

## 👤 Auteur

Mini-projet réalisé dans le cadre du module **Technologies de développement et SGBD pour les applications Cloud**.

---

## 📄 Licence

MIT License
