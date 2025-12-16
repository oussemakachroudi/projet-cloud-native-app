# 📊 Modèle Conceptuel de Données (MCD) & Modèle Logique de Données (MLD)
## Module 7 - Enrichissement et découpage logique de la base

---

## 📋 Table des matières

1. [MCD - Modèle Conceptuel de Données](#mcd---modèle-conceptuel-de-données)
2. [MLD - Modèle Logique de Données](#mld---modèle-logique-de-données)
3. [Description des entités](#description-des-entités)
4. [Relations](#relations)
5. [Normalisation (3NF)](#normalisation-3nf)
6. [Script SQL](#script-sql)

---

## MCD - Modèle Conceptuel de Données

```
┌─────────────────┐                          ┌─────────────────┐
│      ROLES      │                          │   CATEGORIES    │
├─────────────────┤                          ├─────────────────┤
│ • id (PK)       │                          │ • id (PK)       │
│ • name          │                          │ • name          │
│ • description   │                          │ • description   │
│ • created_at    │                          │ • created_at    │
└────────┬────────┘                          └────────┬────────┘
         │                                            │
         │ 1                                          │ 1
         │                                            │
         │ possède                                    │ contient
         │                                            │
         │ n                                          │ n
         ▼                                            ▼
┌─────────────────┐           passe          ┌─────────────────┐
│      USERS      │◄─────────────────────────│    PRODUCTS     │
├─────────────────┤            1             ├─────────────────┤
│ • id (PK)       │                          │ • id (PK)       │
│ • name          │                          │ • name          │
│ • email (UNIQUE)│         n                │ • description   │
│ • role_id (FK)  │                          │ • price         │
│ • created_at    │                          │ • stock         │
│ • updated_at    │                          │ • category_id(FK)│
└────────┬────────┘                          │ • created_at    │
         │                                   │ • updated_at    │
         │ 1                                 └────────┬────────┘
         │                                            │
         │ passe                                      │ contient
         │                                            │
         │ n                                          │ n
         ▼                                            ▼
┌─────────────────────────────────────────────────────────────────┐
│                            ORDERS                                │
├─────────────────────────────────────────────────────────────────┤
│ • id (PK)                                                        │
│ • user_id (FK) ──────────────────────────────────────────────── │
│ • total_amount                                                   │
│ • status                                                         │
│ • created_at                                                     │
│ • updated_at                                                     │
└────────┬────────────────────────────────────────────────────────┘
         │
         │ 1
         │
         │ contient
         │
         │ n
         ▼
┌─────────────────────────────────────────────────────────────────┐
│                         ORDER_ITEMS                              │
├─────────────────────────────────────────────────────────────────┤
│ • id (PK)                                                        │
│ • order_id (FK) ─────────────────────────────────────────────── │
│ • product_id (FK) ──────────────────────────────────────────────│
│ • quantity                                                       │
│ • unit_price                                                     │
│ • created_at                                                     │
└─────────────────────────────────────────────────────────────────┘
```

---

## MLD - Modèle Logique de Données

### Table: `roles`
| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | SERIAL | PRIMARY KEY |
| name | VARCHAR(50) | NOT NULL, UNIQUE |
| description | TEXT | - |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

### Table: `categories`
| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | SERIAL | PRIMARY KEY |
| name | VARCHAR(100) | NOT NULL, UNIQUE |
| description | TEXT | - |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

### Table: `users`
| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | SERIAL | PRIMARY KEY |
| name | VARCHAR(100) | NOT NULL |
| email | VARCHAR(255) | NOT NULL, UNIQUE |
| role_id | INTEGER | FK → roles(id), DEFAULT 2 |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

### Table: `products`
| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | SERIAL | PRIMARY KEY |
| name | VARCHAR(200) | NOT NULL |
| description | TEXT | - |
| price | DECIMAL(10,2) | NOT NULL, CHECK >= 0 |
| stock | INTEGER | DEFAULT 0, CHECK >= 0 |
| category_id | INTEGER | FK → categories(id) |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

### Table: `orders`
| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | SERIAL | PRIMARY KEY |
| user_id | INTEGER | NOT NULL, FK → users(id) ON DELETE CASCADE |
| total_amount | DECIMAL(10,2) | NOT NULL, DEFAULT 0 |
| status | VARCHAR(50) | DEFAULT 'pending', CHECK IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled') |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |
| updated_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

### Table: `order_items`
| Colonne | Type | Contraintes |
|---------|------|-------------|
| id | SERIAL | PRIMARY KEY |
| order_id | INTEGER | NOT NULL, FK → orders(id) ON DELETE CASCADE |
| product_id | INTEGER | NOT NULL, FK → products(id) ON DELETE CASCADE |
| quantity | INTEGER | NOT NULL, CHECK > 0 |
| unit_price | DECIMAL(10,2) | NOT NULL |
| created_at | TIMESTAMP | DEFAULT CURRENT_TIMESTAMP |

---

## Description des entités

### 👤 ROLES (Rôles)
Définit les différents rôles des utilisateurs dans le système.
- **admin** : Administrateur avec tous les droits
- **user** : Utilisateur standard
- **moderator** : Modérateur avec droits limités

### 👥 USERS (Utilisateurs)
Représente les utilisateurs de l'application. Chaque utilisateur possède un rôle.

### 📦 CATEGORIES (Catégories)
Catégorise les produits pour une meilleure organisation.
- Électronique
- Vêtements
- Alimentation
- Maison
- Sport

### 🛒 PRODUCTS (Produits)
Représente les produits disponibles à la vente. Chaque produit appartient à une catégorie.

### 📋 ORDERS (Commandes)
Représente les commandes passées par les utilisateurs. Une commande peut contenir plusieurs produits.

### 📝 ORDER_ITEMS (Lignes de commande)
Représente les lignes individuelles d'une commande (produit, quantité, prix unitaire).

---

## Relations

| Relation | Type | Description |
|----------|------|-------------|
| roles → users | 1:N | Un rôle peut être attribué à plusieurs utilisateurs |
| categories → products | 1:N | Une catégorie peut contenir plusieurs produits |
| users → orders | 1:N | Un utilisateur peut passer plusieurs commandes |
| orders → order_items | 1:N | Une commande contient plusieurs lignes |
| products → order_items | 1:N | Un produit peut apparaître dans plusieurs commandes |

---

## Normalisation (3NF)

### Première Forme Normale (1NF) ✅
- Toutes les colonnes contiennent des valeurs atomiques
- Pas de groupes répétitifs
- Chaque table possède une clé primaire

### Deuxième Forme Normale (2NF) ✅
- Base est en 1NF
- Tous les attributs non-clés dépendent entièrement de la clé primaire
- Pas de dépendances partielles

### Troisième Forme Normale (3NF) ✅
- Base est en 2NF
- Aucun attribut non-clé ne dépend d'un autre attribut non-clé
- Pas de dépendances transitives

#### Exemple de normalisation appliquée :
- Le nom du rôle n'est pas stocké dans la table `users` → référence via `role_id`
- Le nom de la catégorie n'est pas stocké dans `products` → référence via `category_id`
- Les détails produit ne sont pas dupliqués dans `order_items` → on stocke uniquement `unit_price` au moment de la commande

---

## Script SQL

Le script complet se trouve dans `init.sql`. Voici les principales instructions :

```sql
-- Création de la table roles
CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Création de la table categories
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Création de la table users avec FK vers roles
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    role_id INTEGER DEFAULT 2 REFERENCES roles(id) ON DELETE SET DEFAULT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Création de la table products avec FK vers categories
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    price DECIMAL(10, 2) NOT NULL CHECK (price >= 0),
    stock INTEGER DEFAULT 0 CHECK (stock >= 0),
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Création de la table orders avec FK vers users
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    total_amount DECIMAL(10, 2) NOT NULL DEFAULT 0,
    status VARCHAR(50) DEFAULT 'pending' 
        CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Création de la table order_items avec FK vers orders et products
CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

---

## 📈 Diagramme des relations

```
                    ┌──────────┐
                    │  ROLES   │
                    └────┬─────┘
                         │ 1
                         │
                         ▼ n
    ┌──────────┐    ┌──────────┐    ┌────────────┐
    │CATEGORIES│    │  USERS   │────│   ORDERS   │
    └────┬─────┘    └──────────┘    └─────┬──────┘
         │ 1                              │ 1
         │                                │
         ▼ n                              ▼ n
    ┌──────────┐                   ┌────────────┐
    │ PRODUCTS │◄──────────────────│ORDER_ITEMS │
    └──────────┘         n         └────────────┘
```

---

*Document créé dans le cadre du Module 7 - Enrichissement et découpage logique de la base*
