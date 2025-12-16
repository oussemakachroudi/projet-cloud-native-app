# =====================================================
# TERRAFORM CONFIGURATION - Cloud Native Mini-Project
# Module 9 - Infrastructure as Code
# =====================================================
#
# This configuration uses the Docker provider to deploy
# the entire cloud-native application infrastructure.
#
# Usage:
#   terraform init
#   terraform plan
#   terraform apply
#   terraform destroy
#
# =====================================================

terraform {
  required_version = ">= 1.0.0"
  
  required_providers {
    docker = {
      source  = "kreuzwerker/docker"
      version = "~> 3.0"
    }
  }
}

# =====================================================
# PROVIDER CONFIGURATION
# =====================================================
provider "docker" {
  # For Windows with Docker Desktop
  # host = "npipe:////./pipe/docker_engine"
  
  # For Linux/Mac
  # host = "unix:///var/run/docker.sock"
}

# =====================================================
# VARIABLES
# =====================================================
variable "postgres_user" {
  description = "PostgreSQL username"
  type        = string
  default     = "postgres"
}

variable "postgres_password" {
  description = "PostgreSQL password"
  type        = string
  default     = "postgres_secure_2024"
  sensitive   = true
}

variable "postgres_db" {
  description = "PostgreSQL database name"
  type        = string
  default     = "cloud_db"
}

variable "app_db_user" {
  description = "Application database user"
  type        = string
  default     = "app_user"
}

variable "app_db_password" {
  description = "Application database password"
  type        = string
  default     = "app_secure_password_2024"
  sensitive   = true
}

variable "grafana_admin_password" {
  description = "Grafana admin password"
  type        = string
  default     = "admin_secure_2024"
  sensitive   = true
}

variable "project_path" {
  description = "Path to the project directory"
  type        = string
  default     = "."
}

# =====================================================
# DOCKER NETWORK
# =====================================================
resource "docker_network" "cloud_network" {
  name   = "cloud-network-tf"
  driver = "bridge"
}

# =====================================================
# DOCKER VOLUMES
# =====================================================
resource "docker_volume" "postgres_data" {
  name = "postgres_data_tf"
}

resource "docker_volume" "redis_data" {
  name = "redis_data_tf"
}

resource "docker_volume" "prometheus_data" {
  name = "prometheus_data_tf"
}

resource "docker_volume" "grafana_data" {
  name = "grafana_data_tf"
}

# =====================================================
# DOCKER IMAGES
# =====================================================
resource "docker_image" "postgres" {
  name         = "postgres:15-alpine"
  keep_locally = true
}

resource "docker_image" "redis" {
  name         = "redis:7-alpine"
  keep_locally = true
}

resource "docker_image" "nginx" {
  name         = "nginx:alpine"
  keep_locally = true
}

resource "docker_image" "prometheus" {
  name         = "prom/prometheus:latest"
  keep_locally = true
}

resource "docker_image" "grafana" {
  name         = "grafana/grafana:latest"
  keep_locally = true
}

# Build users-service image
resource "docker_image" "users_service" {
  name = "users-service:latest"
  build {
    context    = "${var.project_path}/users-service"
    dockerfile = "Dockerfile"
    tag        = ["users-service:latest"]
  }
  triggers = {
    dir_sha1 = sha1(join("", [for f in fileset("${var.project_path}/users-service", "*") : filesha1("${var.project_path}/users-service/${f}")]))
  }
}

# Build products-service image
resource "docker_image" "products_service" {
  name = "products-service:latest"
  build {
    context    = "${var.project_path}/products-service"
    dockerfile = "Dockerfile"
    tag        = ["products-service:latest"]
  }
  triggers = {
    dir_sha1 = sha1(join("", [for f in fileset("${var.project_path}/products-service", "*") : filesha1("${var.project_path}/products-service/${f}")]))
  }
}

# =====================================================
# POSTGRESQL CONTAINER
# =====================================================
resource "docker_container" "postgres" {
  name  = "postgres-tf"
  image = docker_image.postgres.image_id

  restart = "unless-stopped"

  env = [
    "POSTGRES_USER=${var.postgres_user}",
    "POSTGRES_PASSWORD=${var.postgres_password}",
    "POSTGRES_DB=${var.postgres_db}"
  ]

  ports {
    internal = 5432
    external = 5433
  }

  volumes {
    volume_name    = docker_volume.postgres_data.name
    container_path = "/var/lib/postgresql/data"
  }

  volumes {
    host_path      = abspath("${var.project_path}/init.sql")
    container_path = "/docker-entrypoint-initdb.d/init.sql"
    read_only      = true
  }

  networks_advanced {
    name = docker_network.cloud_network.name
  }

  healthcheck {
    test         = ["CMD-SHELL", "pg_isready -U ${var.postgres_user} -d ${var.postgres_db}"]
    interval     = "10s"
    timeout      = "5s"
    retries      = 5
    start_period = "10s"
  }
}

# =====================================================
# REDIS CONTAINER
# =====================================================
resource "docker_container" "redis" {
  name  = "redis-tf"
  image = docker_image.redis.image_id

  restart = "unless-stopped"

  command = ["redis-server", "--appendonly", "yes", "--maxmemory", "256mb", "--maxmemory-policy", "allkeys-lru"]

  ports {
    internal = 6379
    external = 6380
  }

  volumes {
    volume_name    = docker_volume.redis_data.name
    container_path = "/data"
  }

  networks_advanced {
    name = docker_network.cloud_network.name
  }

  healthcheck {
    test     = ["CMD", "redis-cli", "ping"]
    interval = "10s"
    timeout  = "5s"
    retries  = 5
  }
}

# =====================================================
# USERS SERVICE CONTAINER
# =====================================================
resource "docker_container" "users_service" {
  name  = "users-service-tf"
  image = docker_image.users_service.image_id

  restart = "unless-stopped"

  env = [
    "NODE_ENV=production",
    "POSTGRES_HOST=postgres-tf",
    "POSTGRES_PORT=5432",
    "POSTGRES_DB=${var.postgres_db}",
    "APP_DB_USER=${var.app_db_user}",
    "APP_DB_PASSWORD=${var.app_db_password}",
    "REDIS_HOST=redis-tf",
    "REDIS_PORT=6379",
    "REDIS_CACHE_TTL=300",
    "USERS_SERVICE_PORT=3001",
    "RATE_LIMIT_WINDOW_MS=60000",
    "RATE_LIMIT_MAX_REQUESTS=100",
    "CORS_ORIGIN=http://localhost:8081"
  ]

  ports {
    internal = 3001
    external = 3003
  }

  networks_advanced {
    name = docker_network.cloud_network.name
  }

  depends_on = [
    docker_container.postgres,
    docker_container.redis
  ]

  healthcheck {
    test         = ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:3001/health"]
    interval     = "30s"
    timeout      = "10s"
    retries      = 3
    start_period = "10s"
  }
}

# =====================================================
# PRODUCTS SERVICE CONTAINER
# =====================================================
resource "docker_container" "products_service" {
  name  = "products-service-tf"
  image = docker_image.products_service.image_id

  restart = "unless-stopped"

  env = [
    "NODE_ENV=production",
    "POSTGRES_HOST=postgres-tf",
    "POSTGRES_PORT=5432",
    "POSTGRES_DB=${var.postgres_db}",
    "APP_DB_USER=${var.app_db_user}",
    "APP_DB_PASSWORD=${var.app_db_password}",
    "REDIS_HOST=redis-tf",
    "REDIS_PORT=6379",
    "REDIS_CACHE_TTL=300",
    "PRODUCTS_SERVICE_PORT=3002",
    "RATE_LIMIT_WINDOW_MS=60000",
    "RATE_LIMIT_MAX_REQUESTS=100",
    "CORS_ORIGIN=http://localhost:8081"
  ]

  ports {
    internal = 3002
    external = 3004
  }

  networks_advanced {
    name = docker_network.cloud_network.name
  }

  depends_on = [
    docker_container.postgres,
    docker_container.redis
  ]

  healthcheck {
    test         = ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:3002/health"]
    interval     = "30s"
    timeout      = "10s"
    retries      = 3
    start_period = "10s"
  }
}

# =====================================================
# NGINX API GATEWAY CONTAINER
# =====================================================
resource "docker_container" "nginx" {
  name  = "api-gateway-tf"
  image = docker_image.nginx.image_id

  restart = "unless-stopped"

  ports {
    internal = 8080
    external = 8081
  }

  volumes {
    host_path      = abspath("${var.project_path}/nginx/gateway-terraform.conf")
    container_path = "/etc/nginx/conf.d/default.conf"
    read_only      = true
  }

  networks_advanced {
    name = docker_network.cloud_network.name
  }

  depends_on = [
    docker_container.users_service,
    docker_container.products_service
  ]
}

# =====================================================
# PROMETHEUS CONTAINER
# =====================================================
resource "docker_container" "prometheus" {
  name  = "prometheus-tf"
  image = docker_image.prometheus.image_id

  restart = "unless-stopped"

  ports {
    internal = 9090
    external = 9091
  }

  volumes {
    host_path      = abspath("${var.project_path}/prometheus/prometheus-terraform.yml")
    container_path = "/etc/prometheus/prometheus.yml"
    read_only      = true
  }

  volumes {
    volume_name    = docker_volume.prometheus_data.name
    container_path = "/prometheus"
  }

  command = [
    "--config.file=/etc/prometheus/prometheus.yml",
    "--storage.tsdb.path=/prometheus",
    "--web.console.libraries=/usr/share/prometheus/console_libraries",
    "--web.console.templates=/usr/share/prometheus/consoles",
    "--web.enable-lifecycle"
  ]

  networks_advanced {
    name = docker_network.cloud_network.name
  }

  depends_on = [
    docker_container.users_service,
    docker_container.products_service
  ]
}

# =====================================================
# GRAFANA CONTAINER
# =====================================================
resource "docker_container" "grafana" {
  name  = "grafana-tf"
  image = docker_image.grafana.image_id

  restart = "unless-stopped"

  ports {
    internal = 3000
    external = 3001
  }

  env = [
    "GF_SECURITY_ADMIN_USER=admin",
    "GF_SECURITY_ADMIN_PASSWORD=${var.grafana_admin_password}",
    "GF_USERS_ALLOW_SIGN_UP=false",
    "GF_SERVER_ROOT_URL=http://localhost:3001"
  ]

  volumes {
    volume_name    = docker_volume.grafana_data.name
    container_path = "/var/lib/grafana"
  }

  volumes {
    host_path      = abspath("${var.project_path}/grafana/provisioning/datasources")
    container_path = "/etc/grafana/provisioning/datasources"
    read_only      = true
  }

  volumes {
    host_path      = abspath("${var.project_path}/grafana/provisioning/dashboards")
    container_path = "/etc/grafana/provisioning/dashboards"
    read_only      = true
  }

  networks_advanced {
    name = docker_network.cloud_network.name
  }

  depends_on = [
    docker_container.prometheus
  ]
}

# =====================================================
# OUTPUTS
# =====================================================
output "api_gateway_url" {
  description = "API Gateway URL"
  value       = "http://localhost:8081"
}

output "users_service_url" {
  description = "Users Service direct URL"
  value       = "http://localhost:3003"
}

output "products_service_url" {
  description = "Products Service direct URL"
  value       = "http://localhost:3004"
}

output "prometheus_url" {
  description = "Prometheus URL"
  value       = "http://localhost:9091"
}

output "grafana_url" {
  description = "Grafana URL"
  value       = "http://localhost:3001"
}

output "grafana_credentials" {
  description = "Grafana admin credentials"
  value       = "admin / ${var.grafana_admin_password}"
  sensitive   = true
}
