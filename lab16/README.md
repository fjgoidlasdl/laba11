# Лабораторная работа 16

Тимошенко Егор Иванович, группа 477, вариант 23. Express, пять последовательно расширяемых заданий.

Требуется Node.js 22 или новее. Команды выполняются из `lab16`:

```bash
npm install --ignore-scripts
node task1.js
```

Для воспроизводимой установки по `pnpm-lock.yaml`: `pnpm install --frozen-lockfile --ignore-scripts`. Скрипт телеметрии необязательной зависимости `@scarf/scarf` для работы приложения не нужен.

Каждое задание запускается через `node task1.js` — `node task5.js` либо `npm run task1` — `npm run task5`. Запускайте одно задание за раз. Порт по умолчанию 3000; Ctrl+C останавливает сервер.

| Задание | Возможности |
| --- | --- |
| 1 | Страницы `/`, `/about`, `/contacts` |
| 2 | CRUD `/api/books`, чтение по ID, поиск `/api/books/search?author=Tolstoy`, ошибки 400/404 |
| 3 | Логирование, gzip/deflate, 100 запросов в минуту с IP, заголовки лимита, `/error`, `/async-error` |
| 4 | Фильтры `author`, `year`, `yearFrom`, `yearTo`, пагинация `limit/page`, сортировка `title/-title/year/-year`, поиск `search`, статистика, дубликаты, журнал `output/operations.log` |
| 5 | 100 книг с ISBN-13, JWT, роли, отзывы, импорт/экспорт CSV, рекомендации, наличие, Joi, Swagger, кэш списка книг на 5 минут |

Для задания 5 скопируйте `.env.example` в `.env`, замените `JWT_SECRET` случайной строкой не короче 32 символов и задайте `ADMIN_PASSWORD`. `ADMIN_EMAIL` определяет логин администратора. Без `ADMIN_PASSWORD` администратор не создаётся; без `JWT_SECRET` используется временный случайный ключ до перезапуска. Регистрация всегда создаёт роль `user`, пароли хранятся в виде scrypt-хешей с солью.

1. `POST /auth/register`: JSON `email`, `password` (от 10 символов), `name`.
2. `POST /auth/login`: JSON `email`, `password`; в ответе JWT на 2 часа.
3. Передавайте `Authorization: Bearer <token>` во все `/api/books...` и `/api/admin...`.
4. Создавать и удалять книги, импортировать CSV и обращаться к `/api/admin/status` может только администратор. Обновлять книги и писать отзывы могут вошедшие пользователи.
5. `POST /api/books/:id/reviews`: `rating` от 1 до 5 и непустой `comment`.

`GET /api/books/export?format=csv` или `format=json` экспортирует библиотеку. `POST /api/books/import` принимает CSV-файл в multipart-поле `file` либо тело `text/csv`, максимум 1 МБ / 1000 записей. Заголовки CSV: `title,author,year,genre,isbn,available,copies`. Последние два поля необязательны. Проверяются все строки до изменения библиотеки; дубликаты отклоняются с 409. ISBN должен содержать 13 цифр и правильную контрольную цифру.

`GET /api/books/recommendations?genre=fantastika` возвращает до пяти рекомендаций. `GET /api/books/available` возвращает доступные экземпляры. Допустимые жанры: `roman`, `fantastika`, `povest`, `detskaya literatura`, `detektiv`.

Swagger UI: `/api-docs`; спецификация: `/api-docs.json`. Документация формируется при регистрации маршрутов, содержит параметры, тела запросов и статусы ответов. Кнопка Authorize позволяет передать JWT для тестирования.

Данные находятся в памяти. Кэш списка книг отмечается `X-Cache: HIT/MISS`, сбрасывается при изменениях и ограничен 100 ключами. Журнал и `.env` исключены из Git.

Проверены все пять серверов через `node`, CRUD, фильтрация, сортировка, пагинация, gzip/deflate, ответ 429 после сотого запроса, синхронные и асинхронные ошибки, роли 401/403, JWT, сcrypt, ISBN, отзывы, реальная загрузка CSV через multipart, экспорт, наличие, рекомендации, Swagger и сброс кэша.
