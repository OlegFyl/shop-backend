# NAYA.WEDD — Handmade Jewelry Portfolio

Full-stack web application for **NAYA.WEDD**, a handmade jewelry portfolio and product catalog. Visitors can browse jewelry and submit a product inquiry or order request. The seller confirms availability and other details directly with the customer. The application does not process online payments.

## Tech Stack

- Python 3.14
- FastAPI
- PostgreSQL
- SQLAlchemy, Alembic, and Pydantic
- Redis
- React, TypeScript, and Vite
- Docker Compose and Nginx
- Ruff and GitHub Actions

## Features

- Product catalog with search, categories, sorting, and product availability
- Customer registration, authentication, and profile management
- CAPTCHA verification and Redis-based request limits for authentication
- Product inquiry and order request workflow; no online payment processing
- Admin management for products, categories, customers, and orders
- Product images, featured items, discounts, and stock management
- Nova Poshta delivery lookup
- National Bank of Ukraine exchange-rate integration

## Project Structure

- `frontend/` — React and TypeScript application
- `routers/` — FastAPI endpoints
- `schemas/` — Pydantic request and response schemas
- `services/` — application and business logic
- `models/` — SQLAlchemy database models
- `dependencies/` — FastAPI dependencies, including authentication
- `core/` — configuration, security, and shared error handling
- `alembic/` — database migrations
- `integrations/` — external API integrations
- `nginx/` — Nginx configuration
- `.github/workflows/` — automated code-quality workflow

## Running Locally

Docker Compose configuration is provided for the backend services. Copy `.env.example` to `.env` and fill in the required local configuration before starting the backend. The frontend is a Vite application; its available development and build commands are listed in `frontend/package.json`.

## Code Quality

GitHub Actions runs Ruff on pushes and pull requests.
