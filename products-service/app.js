// =====================================================
// PRODUCTS MICROSERVICE - Cloud Native Mini-Project
// =====================================================
// Features:
// - REST API for product management (CRUD)
// - PostgreSQL connection with pool
// - Redis caching (Module 5)
// - Prometheus metrics (Module 1)
// - Security: Helmet, CORS, Rate Limiting, Input Validation (Module 6)
// =====================================================

require('dotenv').config();
const express = require('express');
const { Pool } = require('pg');
const redis = require('redis');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { body, param, query, validationResult } = require('express-validator');
const morgan = require('morgan');
const promClient = require('prom-client');

const app = express();
const PORT = process.env.PRODUCTS_SERVICE_PORT || 3002;

// =====================================================
// PROMETHEUS METRICS (Module 1)
// =====================================================
const collectDefaultMetrics = promClient.collectDefaultMetrics;
collectDefaultMetrics({ prefix: 'products_service_' });

// Custom metrics
const httpRequestsTotal = new promClient.Counter({
  name: 'products_service_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

const httpRequestDuration = new promClient.Histogram({
  name: 'products_service_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.001, 0.005, 0.015, 0.05, 0.1, 0.5, 1, 5]
});

const activeConnections = new promClient.Gauge({
  name: 'products_service_active_connections',
  help: 'Number of active connections'
});

const cacheHits = new promClient.Counter({
  name: 'products_service_cache_hits_total',
  help: 'Total number of cache hits'
});

const cacheMisses = new promClient.Counter({
  name: 'products_service_cache_misses_total',
  help: 'Total number of cache misses'
});

// =====================================================
// DATABASE CONNECTION
// =====================================================
const pool = new Pool({
  host: process.env.POSTGRES_HOST || 'localhost',
  port: process.env.POSTGRES_PORT || 5432,
  database: process.env.POSTGRES_DB || 'cloud_db',
  user: process.env.APP_DB_USER || 'app_user',
  password: process.env.APP_DB_PASSWORD || 'app_secure_password_2024',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

pool.on('connect', () => {
  activeConnections.inc();
  console.log('📦 New database connection established');
});

pool.on('remove', () => {
  activeConnections.dec();
});

// =====================================================
// REDIS CONNECTION (Module 5)
// =====================================================
let redisClient;
const CACHE_TTL = parseInt(process.env.REDIS_CACHE_TTL) || 300;

async function initRedis() {
  try {
    redisClient = redis.createClient({
      socket: {
        host: process.env.REDIS_HOST || 'redis',
        port: process.env.REDIS_PORT || 6379
      }
    });

    redisClient.on('error', (err) => {
      console.error('❌ Redis error:', err.message);
    });

    redisClient.on('connect', () => {
      console.log('🔴 Redis connected successfully');
    });

    await redisClient.connect();
  } catch (error) {
    console.error('❌ Failed to connect to Redis:', error.message);
    redisClient = null;
  }
}

// =====================================================
// MIDDLEWARE CONFIGURATION
// =====================================================

// Security headers (Module 6)
app.use(helmet());

// CORS configuration (Module 6)
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:8080',
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
}));

// Rate limiting (Module 6)
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: {
    status: 429,
    error: 'Too many requests, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Security logging middleware (Module 6)
app.use(morgan(':method :url :status :res[content-length] - :response-time ms'));

// Metrics middleware
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    const route = req.route ? req.route.path : req.path;
    
    httpRequestsTotal.inc({
      method: req.method,
      route: route,
      status_code: res.statusCode
    });
    
    httpRequestDuration.observe({
      method: req.method,
      route: route,
      status_code: res.statusCode
    }, duration);
  });
  
  next();
});

// =====================================================
// VALIDATION MIDDLEWARE (Module 6)
// =====================================================
const validateProduct = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 200 }).withMessage('Name must be between 2 and 200 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 }).withMessage('Description must not exceed 1000 characters'),
  body('price')
    .notEmpty().withMessage('Price is required')
    .isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('stock')
    .optional()
    .isInt({ min: 0 }).withMessage('Stock must be a non-negative integer'),
  body('category_id')
    .optional()
    .isInt({ min: 1 }).withMessage('Category ID must be a positive integer')
];

const validateId = [
  param('id')
    .isInt({ min: 1 }).withMessage('ID must be a positive integer')
];

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      status: 'error',
      message: 'Validation failed',
      errors: errors.array()
    });
  }
  next();
};

// =====================================================
// CACHE HELPER FUNCTIONS (Module 5)
// =====================================================
async function getFromCache(key) {
  if (!redisClient) return null;
  try {
    const data = await redisClient.get(key);
    if (data) {
      cacheHits.inc();
      return JSON.parse(data);
    }
    cacheMisses.inc();
    return null;
  } catch (error) {
    console.error('Cache get error:', error.message);
    return null;
  }
}

async function setInCache(key, data, ttl = CACHE_TTL) {
  if (!redisClient) return;
  try {
    await redisClient.setEx(key, ttl, JSON.stringify(data));
  } catch (error) {
    console.error('Cache set error:', error.message);
  }
}

async function invalidateCache(pattern) {
  if (!redisClient) return;
  try {
    const keys = await redisClient.keys(pattern);
    if (keys.length > 0) {
      await redisClient.del(keys);
    }
  } catch (error) {
    console.error('Cache invalidation error:', error.message);
  }
}

// =====================================================
// ROUTES
// =====================================================

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'products-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Prometheus metrics endpoint (Module 1)
app.get('/metrics', async (req, res) => {
  try {
    res.set('Content-Type', promClient.register.contentType);
    res.end(await promClient.register.metrics());
  } catch (error) {
    res.status(500).json({ error: 'Failed to get metrics' });
  }
});

// GET /products - List all products (with caching and filtering)
app.get('/products', async (req, res) => {
  try {
    const { category_id, min_price, max_price, in_stock } = req.query;
    
    // Build cache key based on filters
    const cacheKey = `products:${category_id || 'all'}:${min_price || '0'}:${max_price || 'inf'}:${in_stock || 'any'}`;
    const cachedData = await getFromCache(cacheKey);
    
    if (cachedData) {
      return res.json({
        status: 'success',
        source: 'cache',
        count: cachedData.length,
        data: cachedData
      });
    }
    
    // Build dynamic query with filters (Module 7 & 8)
    let query = `
      SELECT p.id, p.name, p.description, p.price, p.stock, 
             p.category_id, c.name as category_name,
             p.created_at, p.updated_at
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE 1=1
    `;
    const params = [];
    let paramIndex = 1;
    
    if (category_id) {
      query += ` AND p.category_id = $${paramIndex++}`;
      params.push(category_id);
    }
    if (min_price) {
      query += ` AND p.price >= $${paramIndex++}`;
      params.push(min_price);
    }
    if (max_price) {
      query += ` AND p.price <= $${paramIndex++}`;
      params.push(max_price);
    }
    if (in_stock === 'true') {
      query += ` AND p.stock > 0`;
    }
    
    query += ` ORDER BY p.id LIMIT 100`;
    
    const result = await pool.query(query, params);
    
    // Store in cache
    await setInCache(cacheKey, result.rows);
    
    res.json({
      status: 'success',
      source: 'database',
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch products',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// GET /products/:id - Get product by ID (with caching)
app.get('/products/:id', validateId, handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check cache first
    const cacheKey = `products:${id}`;
    const cachedData = await getFromCache(cacheKey);
    
    if (cachedData) {
      return res.json({
        status: 'success',
        source: 'cache',
        data: cachedData
      });
    }
    
    const result = await pool.query(`
      SELECT p.id, p.name, p.description, p.price, p.stock,
             p.category_id, c.name as category_name,
             p.created_at, p.updated_at
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE p.id = $1
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Product not found'
      });
    }
    
    // Store in cache
    await setInCache(cacheKey, result.rows[0]);
    
    res.json({
      status: 'success',
      source: 'database',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch product'
    });
  }
});

// POST /products - Create new product
app.post('/products', validateProduct, handleValidationErrors, async (req, res) => {
  try {
    const { name, description, price, stock, category_id } = req.body;
    
    const result = await pool.query(
      `INSERT INTO products (name, description, price, stock, category_id) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING id, name, description, price, stock, category_id, created_at`,
      [name, description || null, price, stock || 0, category_id || null]
    );
    
    // Invalidate cache
    await invalidateCache('products:*');
    
    res.status(201).json({
      status: 'success',
      message: 'Product created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating product:', error);
    
    if (error.code === '23503') { // Foreign key violation
      return res.status(400).json({
        status: 'error',
        message: 'Invalid category ID'
      });
    }
    
    res.status(500).json({
      status: 'error',
      message: 'Failed to create product'
    });
  }
});

// PUT /products/:id - Update product
app.put('/products/:id', [...validateId, ...validateProduct], handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, price, stock, category_id } = req.body;
    
    const result = await pool.query(
      `UPDATE products 
       SET name = $1, description = $2, price = $3, stock = $4, category_id = $5
       WHERE id = $6
       RETURNING id, name, description, price, stock, category_id, created_at, updated_at`,
      [name, description || null, price, stock || 0, category_id || null, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Product not found'
      });
    }
    
    // Invalidate cache
    await invalidateCache('products:*');
    
    res.json({
      status: 'success',
      message: 'Product updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating product:', error);
    
    if (error.code === '23503') {
      return res.status(400).json({
        status: 'error',
        message: 'Invalid category ID'
      });
    }
    
    res.status(500).json({
      status: 'error',
      message: 'Failed to update product'
    });
  }
});

// DELETE /products/:id - Delete product
app.delete('/products/:id', validateId, handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await pool.query(
      'DELETE FROM products WHERE id = $1 RETURNING id, name',
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'Product not found'
      });
    }
    
    // Invalidate cache
    await invalidateCache('products:*');
    
    res.json({
      status: 'success',
      message: 'Product deleted successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete product'
    });
  }
});

// GET /categories - List all categories (Module 7)
app.get('/categories', async (req, res) => {
  try {
    const cacheKey = 'categories:all';
    const cachedData = await getFromCache(cacheKey);
    
    if (cachedData) {
      return res.json({
        status: 'success',
        source: 'cache',
        count: cachedData.length,
        data: cachedData
      });
    }
    
    const result = await pool.query(`
      SELECT c.*, COUNT(p.id) as product_count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id
      GROUP BY c.id
      ORDER BY c.id
    `);
    
    await setInCache(cacheKey, result.rows);
    
    res.json({
      status: 'success',
      source: 'database',
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch categories'
    });
  }
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: 'Route not found'
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    status: 'error',
    message: 'Internal server error'
  });
});

// =====================================================
// START SERVER
// =====================================================
async function startServer() {
  // Initialize Redis
  await initRedis();
  
  // Test database connection
  try {
    const client = await pool.connect();
    console.log('✅ PostgreSQL connected successfully');
    client.release();
  } catch (error) {
    console.error('❌ Failed to connect to PostgreSQL:', error.message);
  }
  
  app.listen(PORT, '0.0.0.0', () => {
    console.log('=====================================================');
    console.log(`🚀 Products Service running on port ${PORT}`);
    console.log(`📊 Metrics available at /metrics`);
    console.log(`❤️  Health check at /health`);
    console.log('=====================================================');
  });
}

startServer();

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  await pool.end();
  if (redisClient) await redisClient.quit();
  process.exit(0);
});
