.PHONY: help install build lint docker-up docker-down clean

help:
	@echo "Доступные команды:"
	@echo "  make install      - Установка зависимостей backend и frontend"
	@echo "  make build        - Сборка production-версий backend и frontend"
	@echo "  make lint         - Проверка кода фронтенда линтером"
	@echo "  make docker-up    - Сборка и запуск контейнера в фоне"
	@echo "  make docker-down  - Остановка контейнера проекта"
	@echo "  make clean        - Очистка временных файлов сборки (dist)"

install:
	cd src/backend && npm install && npx prisma generate
	cd src/frontend && npm install

build:
	cd src/backend && npm run build
	cd src/frontend && npm run build-only

lint:
	cd src/frontend && npm run lint

docker-up:
	docker compose up --build -d

docker-down:
	docker compose down

clean:
	rm -rf src/backend/dist src/frontend/dist

