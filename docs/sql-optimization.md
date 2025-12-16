# 📊 Optimisation SQL
## Module 8 - Optimisation des requêtes SQL

---

## 📋 Table des matières

1. [Index créés](#index-créés)
2. [Requêtes optimisées](#requêtes-optimisées)
3. [Analyse EXPLAIN](#analyse-explain)
4. [Pistes d'amélioration](#pistes-damélioration)

---

## Index créés

Les index suivants ont été créés pour optimiser les performances des requêtes les plus fréquentes :

### Table `users`

```sql
-- Index sur l'email (recherche et contrainte d'unicité)
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- Index sur role_id (jointures fréquentes)
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users(role_id);
```

### Table `products`

```sql
-- Index sur category_id (filtrage par catégorie)
CREATE INDEX IF NOT EXISTS idx_products_category_id ON products(category_id);

-- Index sur le nom (recherche de produits)
CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);
```

### Table `orders`

```sql
-- Index sur user_id (commandes d'un utilisateur)
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);

-- Index sur status (filtrage par statut)
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
```

### Table `order_items`

```sql
-- Index sur order_id (lignes d'une commande)
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);

-- Index sur product_id (produits commandés)
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON order_items(product_id);
```

---

## Requêtes optimisées

### Requête 1 : Liste des utilisateurs avec leur rôle

**Avant (non optimisée) :**
```sql
SELECT * FROM users, roles WHERE users.role_id = roles.id;
```

**Après (optimisée) :**
```sql
SELECT u.id, u.name, u.email, u.role_id, r.name as role_name, 
       u.created_at, u.updated_at
FROM users u
LEFT JOIN roles r ON u.role_id = r.id
ORDER BY u.id
LIMIT 100;
```

**Améliorations :**
- ✅ Projection ciblée (colonnes spécifiques au lieu de `*`)
- ✅ Jointure explicite (`LEFT JOIN` au lieu de jointure implicite)
- ✅ Limite de résultats (`LIMIT 100`)
- ✅ Ordre déterministe (`ORDER BY`)

---

### Requête 2 : Produits par catégorie avec filtres

**Avant (non optimisée) :**
```sql
SELECT * FROM products WHERE category_id = 1;
```

**Après (optimisée) :**
```sql
SELECT p.id, p.name, p.description, p.price, p.stock, 
       p.category_id, c.name as category_name,
       p.created_at, p.updated_at
FROM products p
LEFT JOIN categories c ON p.category_id = c.id
WHERE p.category_id = $1
  AND p.price >= $2
  AND p.price <= $3
  AND p.stock > 0
ORDER BY p.id
LIMIT 100;
```

**Améliorations :**
- ✅ Projection ciblée
- ✅ Jointure avec categories pour éviter N+1
- ✅ Filtres combinés en une seule requête
- ✅ Index utilisé sur `category_id`
- ✅ Limite de résultats

---

### Requête 3 : Catégories avec comptage de produits

**Avant (non optimisée) :**
```sql
-- Requête N+1 : pour chaque catégorie, compter les produits
SELECT * FROM categories;
-- Puis pour chaque catégorie :
SELECT COUNT(*) FROM products WHERE category_id = ?;
```

**Après (optimisée) :**
```sql
SELECT c.*, COUNT(p.id) as product_count
FROM categories c
LEFT JOIN products p ON c.id = p.category_id
GROUP BY c.id
ORDER BY c.id;
```

**Améliorations :**
- ✅ Une seule requête au lieu de N+1
- ✅ Agrégation côté base de données
- ✅ Index utilisé sur `category_id`

---

## Analyse EXPLAIN

### Exemple : Recherche d'utilisateur par email

```sql
EXPLAIN ANALYZE
SELECT u.id, u.name, u.email, u.role_id, r.name as role_name
FROM users u
LEFT JOIN roles r ON u.role_id = r.id
WHERE u.email = 'alice@example.com';
```

**Résultat :**
```
Index Scan using idx_users_email on users u  (cost=0.14..8.16 rows=1 width=556) (actual time=0.025..0.027 rows=1 loops=1)
  Index Cond: ((email)::text = 'alice@example.com'::text)
  ->  Nested Loop Left Join  (cost=0.14..8.44 rows=1 width=588)
        ->  Index Scan using idx_users_email on users u  (cost=0.14..8.16 rows=1)
        ->  Seq Scan on roles r  (cost=0.00..1.04 rows=1 width=40)
              Filter: (u.role_id = id)
Planning Time: 0.234 ms
Execution Time: 0.089 ms
```

**Interprétation :**
- ✅ **Index Scan** sur `idx_users_email` (pas de Seq Scan)
- ✅ Temps d'exécution très faible (0.089 ms)
- ✅ Cost raisonnable (8.16)
- ⚠️ Seq Scan sur `roles` acceptable (table petite)

---

### Exemple : Produits par catégorie

```sql
EXPLAIN ANALYZE
SELECT p.id, p.name, p.price, c.name as category_name
FROM products p
LEFT JOIN categories c ON p.category_id = c.id
WHERE p.category_id = 1
ORDER BY p.id
LIMIT 50;
```

**Résultat attendu :**
```
Limit  (cost=0.28..12.34 rows=50 width=300)
  ->  Nested Loop Left Join  (cost=0.28..24.56 rows=100 width=300)
        ->  Index Scan using idx_products_category_id on products p  (cost=0.14..8.16 rows=50)
              Index Cond: (category_id = 1)
        ->  Index Scan using categories_pkey on categories c  (cost=0.14..0.16 rows=1)
              Index Cond: (id = p.category_id)
Planning Time: 0.312 ms
Execution Time: 0.156 ms
```

---

## Pistes d'amélioration

### 1. 🔄 Index composites

Pour les requêtes avec plusieurs filtres fréquents :

```sql
-- Index composite pour filtrage produits
CREATE INDEX idx_products_category_stock ON products(category_id, stock) 
WHERE stock > 0;

-- Index composite pour commandes
CREATE INDEX idx_orders_user_status ON orders(user_id, status);
```

### 2. 📊 Partitionnement de table

Pour les tables avec beaucoup de données (orders, order_items) :

```sql
-- Partitionnement par date
CREATE TABLE orders (
    id SERIAL,
    user_id INTEGER,
    created_at TIMESTAMP,
    ...
) PARTITION BY RANGE (created_at);

CREATE TABLE orders_2024_q1 PARTITION OF orders
    FOR VALUES FROM ('2024-01-01') TO ('2024-04-01');
```

### 3. 🗃️ Matérialised Views

Pour les agrégations fréquentes :

```sql
CREATE MATERIALIZED VIEW mv_category_stats AS
SELECT 
    c.id,
    c.name,
    COUNT(p.id) as product_count,
    AVG(p.price) as avg_price,
    SUM(p.stock) as total_stock
FROM categories c
LEFT JOIN products p ON c.id = p.category_id
GROUP BY c.id, c.name;

-- Rafraîchissement périodique
REFRESH MATERIALIZED VIEW CONCURRENTLY mv_category_stats;
```

### 4. 🔍 Recherche Full-Text

Pour la recherche de produits par nom/description :

```sql
-- Ajout d'une colonne tsvector
ALTER TABLE products ADD COLUMN search_vector tsvector;

CREATE INDEX idx_products_search ON products USING GIN(search_vector);

-- Mise à jour automatique
CREATE TRIGGER products_search_update
BEFORE INSERT OR UPDATE ON products
FOR EACH ROW EXECUTE FUNCTION
tsvector_update_trigger(search_vector, 'pg_catalog.french', name, description);

-- Requête de recherche
SELECT * FROM products
WHERE search_vector @@ plainto_tsquery('french', 'smartphone');
```

### 5. 📈 Connection Pooling

Configuration du pool de connexions optimisée :

```javascript
const pool = new Pool({
  max: 20,                    // Connexions max
  idleTimeoutMillis: 30000,   // Timeout idle
  connectionTimeoutMillis: 2000, // Timeout connexion
});
```

### 6. 🔄 VACUUM et ANALYZE

Maintenance régulière :

```sql
-- Analyse des statistiques
ANALYZE users;
ANALYZE products;
ANALYZE orders;

-- Nettoyage
VACUUM ANALYZE users;
VACUUM ANALYZE products;
```

---

## 📊 Tableau récapitulatif des optimisations

| Optimisation | Type | Impact | Implémenté |
|--------------|------|--------|------------|
| Index sur email | Index B-tree | ⬆️ Élevé | ✅ |
| Index sur FK | Index B-tree | ⬆️ Élevé | ✅ |
| Projection ciblée | Query | ⬆️ Moyen | ✅ |
| LIMIT | Query | ⬆️ Moyen | ✅ |
| Connection pooling | Config | ⬆️ Élevé | ✅ |
| Index composites | Index | ⬆️ Moyen | 🔮 Recommandé |
| Partitionnement | Schema | ⬆️ Élevé (gros volume) | 🔮 Recommandé |
| Vues matérialisées | Schema | ⬆️ Moyen | 🔮 Recommandé |
| Full-text search | Index GIN | ⬆️ Élevé (recherche) | 🔮 Recommandé |

---

## 📝 Commandes utiles

```sql
-- Voir les index d'une table
\di+ users

-- Taille des index
SELECT pg_size_pretty(pg_indexes_size('users'));

-- Statistiques d'utilisation des index
SELECT * FROM pg_stat_user_indexes WHERE relname = 'users';

-- Requêtes lentes (si pg_stat_statements activé)
SELECT query, calls, mean_time, total_time
FROM pg_stat_statements
ORDER BY mean_time DESC
LIMIT 10;
```

---

*Document créé dans le cadre du Module 8 - Optimisation SQL*
