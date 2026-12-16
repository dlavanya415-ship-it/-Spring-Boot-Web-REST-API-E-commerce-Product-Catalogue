#!/usr/bin/env bash
set -euo pipefail

if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  echo "Building and starting E-Commerce Product Catalogue REST API via Docker Compose..."
  docker compose up --build
elif command -v mvn >/dev/null 2>&1; then
  echo "Running tests, packaging Spring Boot JAR, and launching on port ${SERVER_PORT:-8080}..."
  mvn -B test package
  java -jar target/product-catalogue-api-1.0.0.jar
else
  echo "Neither Docker Compose nor Maven (mvn) is installed on this host."
  echo "Install JDK 21 + Maven 3.9+ or Docker Compose to run the Spring Boot API."
  exit 1
fi
