# Setup Guide

## Prerequisites

- Node.js 20+
- npm 10+
- PHP 8.2+
- Composer 2+
- Docker + Docker Compose

## 1. Start infra services

Run at repository root:

docker compose up -d

This starts Redis and PostgreSQL.

## 2. Install JavaScript workspace deps

npm install

## 3. Set up Symfony API

cd apps/api
composer install
cp .env.example .env.local
php bin/console doctrine:migrations:migrate
symfony server:start

## 4. Start web app

cd apps/web
npm install
npm run dev

## 5. Start mobile app

cd apps/mobile
npm install
npm run start

## Notes

- Use the shared API contract in packages/contracts
- Keep chunk size fixed to 1 MB in all clients
- Keep chunk index zero-based everywhere
