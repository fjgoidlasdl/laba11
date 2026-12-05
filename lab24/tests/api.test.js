import { afterAll, beforeAll, expect, test } from '@jest/globals';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { MongoClient } from 'mongodb';
import request from 'supertest';
import { randomBytes } from 'node:crypto';
import { createApp } from '../src/app.js';
let server, client, db, api, id, adminId, tokens, admin;
const student = {
  name: 'Egor Ivanov',
  email: 'egor@example.test',
  group_name: '477',
  age: 19,
  course: 2,
  password: 'Testovaia123'
};
const bearer = (q, t = tokens) =>
  q.set('Authorization', 'Bearer ' + t.accessToken);
beforeAll(async () => {
  process.env.JWT_SECRET = randomBytes(40).toString('hex');
  server = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  client = new MongoClient(server.getUri());
  await client.connect();
  db = client.db('lab_test');
  api = request((await createApp(db, 5)).callback());
});
afterAll(async () => {
  await client?.close();
  await server?.stop();
});
test('registraciya, validaciya i unikalnost', async () => {
  expect(
    (await api.post('/api/auth/register').send({ name: 'X' })).status
  ).toBe(400);
  const r = await api.post('/api/auth/register').send(student);
  expect(r.status).toBe(201);
  id = r.body.data._id;
  expect(r.body.data.passwordHash).toBeUndefined();
  expect(
    (await db.collection('users').findOne({ email: student.email }))
      .passwordHash
  ).toMatch(/^\$2/);
  expect((await api.post('/api/auth/register').send(student)).status).toBe(409);
});
test('vhod, poisk, statistika, eksport', async () => {
  expect(
    (
      await api
        .post('/api/auth/login')
        .send({ ...student, password: 'nevernyi123' })
    ).status
  ).toBe(400);
  expect(
    (
      await api
        .post('/api/auth/login')
        .send({ email: student.email, password: 'nevernyi123' })
    ).status
  ).toBe(401);
  tokens = (
    await api
      .post('/api/auth/login')
      .send({ email: student.email, password: student.password })
  ).body.data;
  for (const path of [
    '/api/users?age_min=18&age_max=20&sort=-age&group_name=477&course=2',
    '/api/users/search?q=Ivanov',
    '/api/users/stats',
    '/api/users/' + id,
    '/api/users/export',
    '/api/users/export?format=json'
  ])
    expect((await api.get(path)).status).toBe(200);
  expect((await api.get('/api/users?limit=101')).status).toBe(400);
  expect((await api.get('/api/users?age_min=50&age_max=20')).status).toBe(400);
  expect((await api.get('/api/users/unknown')).status).toBe(400);
});
test('roli, izmenenie, avatar, import, soft delete', async () => {
  expect((await api.post('/api/users').send(student)).status).toBe(401);
  expect((await bearer(api.get('/api/admin/users'))).status).toBe(403);
  const r = await bearer(api.post('/api/users')).send({
    ...student,
    email: 'admin@example.test'
  });
  adminId = r.body.data._id;
  await db
    .collection('users')
    .updateOne({ email: 'admin@example.test' }, { $set: { role: 'admin' } });
  admin = (
    await api
      .post('/api/auth/login')
      .send({ email: 'admin@example.test', password: student.password })
  ).body.data;
  expect((await bearer(api.get('/api/admin/users'), admin)).status).toBe(200);
  expect((await bearer(api.delete('/api/users/' + adminId))).status).toBe(403);
  expect(
    (await bearer(api.put('/api/users/' + id)).send({ age: 20 })).body.data.age
  ).toBe(20);
  expect(
    (
      await bearer(api.post('/api/users/' + id + '/avatar')).attach(
        'avatar',
        Buffer.from('89504e470d0a1a0a', 'hex'),
        'a.png'
      )
    ).status
  ).toBe(200);
  expect(
    (
      await bearer(api.post('/api/users/import'), admin).send([
        student,
        { ...student, email: 'third@example.test' }
      ])
    ).status
  ).toBe(207);
  expect((await bearer(api.delete('/api/users/' + id))).status).toBe(200);
  expect((await api.get('/api/users/' + id)).status).toBe(404);
});
test('obnovlenie i vykhod', async () => {
  const r = await api
    .post('/api/auth/refresh')
    .send({ refreshToken: admin.refreshToken });
  expect(r.status).toBe(200);
  expect(
    (
      await api
        .post('/api/auth/refresh')
        .send({ refreshToken: admin.refreshToken })
    ).status
  ).toBe(401);
  expect(
    (
      await api
        .post('/api/auth/logout')
        .send({ refreshToken: r.body.data.refreshToken })
    ).status
  ).toBe(200);
});
test('monitoring, Swagger i ogranichenie chastoty', async () => {
  for (const path of [
    '/health',
    '/ready',
    '/metrics',
    '/api-docs',
    '/api-docs/init.js',
    '/api-docs/assets/swagger-ui.css',
    '/openapi.json'
  ])
    expect((await api.get(path)).status).toBe(200);
  expect((await api.get('/neizvestno')).status).toBe(404);
  let status;
  for (let i = 0; i < 101 && status !== 429; i++)
    status = (await api.get('/health')).status;
  expect(status).toBe(429);
});
