// =====================================================
// USERS MICROSERVICE - Cloud Native Mini-Project
// =====================================================
// Features:
// - REST API for user management (CRUD)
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
const { body, param, validationResult } = require('express-validator');
const morgan = require('morgan');
const promClient = require('prom-client');

const app = express();
const PORT = process.env.USERS_SERVICE_PORT || 3001;

// =====================================================
// PROMETHEUS METRICS (Module 1)
// =====================================================
const collectDefaultMetrics = promClient.collectDefaultMetrics;
collectDefaultMetrics({ prefix: 'users_service_' });

// Custom metrics
const httpRequestsTotal = new promClient.Counter({
  name: 'users_service_http_requests_total',
  help: 'Total number of HTTP requests',
  labelNames: ['method', 'route', 'status_code']
});

const httpRequestDuration = new promClient.Histogram({
  name: 'users_service_http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code'],
  buckets: [0.001, 0.005, 0.015, 0.05, 0.1, 0.5, 1, 5]
});

const activeConnections = new promClient.Gauge({
  name: 'users_service_active_connections',
  help: 'Number of active connections'
});

const cacheHits = new promClient.Counter({
  name: 'users_service_cache_hits_total',
  help: 'Total number of cache hits'
});

const cacheMisses = new promClient.Counter({
  name: 'users_service_cache_misses_total',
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
    service: 'users-service',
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

// GET /users - List all users (with caching)
app.get('/users', async (req, res) => {
  try {
    // Check cache first (Module 5)
    const cacheKey = 'users:all';
    const cachedData = await getFromCache(cacheKey);
    
    if (cachedData) {
      return res.json({
        status: 'success',
        source: 'cache',
        count: cachedData.length,
        data: cachedData
      });
    }
    
    // Query database with role information (Module 7)
    const result = await pool.query(`
      SELECT u.id, u.name, u.email, u.role_id, r.name as role_name, 
             u.created_at, u.updated_at
      FROM users u
      LEFT JOIN roles r ON u.role_id = r.id
      ORDER BY u.id
      LIMIT 100
    `);
    
    // Store in cache
    await setInCache(cacheKey, result.rows);
    
    res.json({
      status: 'success',
      source: 'database',
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch users',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// GET /users/:id - Get user by ID (with caching)
app.get('/users/:id', validateId, handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check cache first
    const cacheKey = `users:${id}`;
    const cachedData = await getFromCache(cacheKey);
    
    if (cachedData) {
      return res.json({
        status: 'success',
        source: 'cache',
        data: cachedData
      });
    }
    
    const result = await pool.query(`
      SELECT u.id, u.name, u.email, u.role_id, r.name as role_name,
             u.created_at, u.updated_at
      FROM users u
      LEFT JOIN roles r ON u.role_id = r.id
      WHERE u.id = $1
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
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
    console.error('Error fetching user:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch user'
    });
  }
});

// POST /users - Create new user
app.post('/users', validateUser, handleValidationErrors, async (req, res) => {
  try {
    const { name, email, role_id } = req.body;
    
    const result = await pool.query(
      `INSERT INTO users (name, email, role_id) 
       VALUES ($1, $2, $3) 
       RETURNING id, name, email, role_id, created_at`,
      [name, email, role_id || 2]
    );
    
    // Invalidate cache
    await invalidateCache('users:*');
    
    res.status(201).json({
      status: 'success',
      message: 'User created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating user:', error);
    
    if (error.code === '23505') { // Unique violation
      return res.status(409).json({
        status: 'error',
        message: 'Email already exists'
      });
    }
    
    res.status(500).json({
      status: 'error',
      message: 'Failed to create user'
    });
  }
});

// PUT /users/:id - Update user
app.put('/users/:id', [...validateId, ...validateUser], handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, role_id } = req.body;
    
    const result = await pool.query(
      `UPDATE users 
       SET name = $1, email = $2, role_id = $3
       WHERE id = $4
       RETURNING id, name, email, role_id, created_at, updated_at`,
      [name, email, role_id || 2, id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }
    
    // Invalidate cache
    await invalidateCache('users:*');
    
    res.json({
      status: 'success',
      message: 'User updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating user:', error);
    
    if (error.code === '23505') {
      return res.status(409).json({
        status: 'error',
        message: 'Email already exists'
      });
    }
    
    res.status(500).json({
      status: 'error',
      message: 'Failed to update user'
    });
  }
});

// DELETE /users/:id - Delete user
app.delete('/users/:id', validateId, handleValidationErrors, async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await pool.query(
      'DELETE FROM users WHERE id = $1 RETURNING id, name, email',
      [id]
    );
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'User not found'
      });
    }
    
    // Invalidate cache
    await invalidateCache('users:*');
    
    res.json({
      status: 'success',
      message: 'User deleted successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to delete user'
    });
  }
});

// GET /roles - List all roles (Module 7)
app.get('/roles', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM roles ORDER BY id');
    res.json({
      status: 'success',
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching roles:', error);
    res.status(500).json({
      status: 'error',
      message: 'Failed to fetch roles'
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
    console.log(`🚀 Users Service running on port ${PORT}`);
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
