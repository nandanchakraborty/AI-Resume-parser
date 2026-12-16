.PHONY: dev backend frontend

dev:
	$(MAKE) --jobs=2 backend frontend

backend:
	cd server && npm run start:dev

frontend:
	cd client && npm run dev
