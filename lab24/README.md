# Laboratornaya rabota 24

Egor Timoshenko, gruppa 477, variant 23.

Node.js 24, MongoDB 7. `npm ci`, skopiruite `.env.example` v `.env`, zadaite MONGO_URI i sluchainyi JWT_SECRET (minimum 32 simvola). `npm run task1` ... `npm run task5`. Dlya zadanii 1-3 ispolzuite otdelnuyu uchebnuyu bazu. Testy: `npm run lint`, `npm run test:coverage`. `docker compose up --build` zapuskaet API na 127.0.0.1:3024. Swagger: `/api-docs`, proverka gotovnosti: `/ready`, sobytiya: `/ws`. Dlya produkcionnogo HTTPS nastavte TLS_CERT i TLS_KEY. Konfiguraciya GitHub Actions hranitsya v `.github/workflows/lab24.yml` etoi papki. Dlya zapuska GitHub ishchet ee v korne vetki `ci/lab24`.
