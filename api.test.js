'use strict';
const { createApp } = require('../../src/app');

let server;
let base;

beforeEach(async () => {
  server = createApp({ seed: [] });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  await new Promise((resolve) => server.close(resolve));
});

test('GET /api/health отвечает HTTP 200', async () => {
  const response = await fetch(`${base}/api/health`);
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: 'ok' });
});

test('POST /api/tickets создает корректную заявку', async () => {
  const response = await fetch(`${base}/api/tickets`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: 'Сбой принтера', description: 'Принтер в аудитории не отвечает',
      category: 'hardware', priority: 'medium'
    })
  });
  const body = await response.json();
  expect(response.status).toBe(201);
  expect(body.ticket.id).toBe(1);
  expect(body.ticket.status).toBe('new');
});

test('I-01: создание заявки через POST и чтение той же записи через GET', async () => {
  // Arrange
  const payload = {
    title: '  Сбой   VPN   в корпусе  ',
    description: 'Не удается подключиться к учебной сети',
    category: 'network',
    priority: 'high'
  };

  // Act
  const postRes = await fetch(`${base}/api/tickets`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const created = await postRes.json();
  const getRes = await fetch(`${base}/api/tickets`);
  const list = await getRes.json();

  // Assert
  expect(postRes.status).toBe(201);
  expect(created.ticket.title).toBe('Сбой VPN в корпусе');
  expect(list.total).toBe(1);
  expect(list.items[0]).toMatchObject({ id: created.ticket.id, status: 'new' });
});

test('I-02: ошибка валидации (HTTP 400) не изменяет состояние хранилища', async () => {
  const res = await fetch(`${base}/api/tickets`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: '   abc   ', description: 'Коротко', category: 'bad', priority: 'high' })
  });
  expect(res.status).toBe(400);
  const check = await (await fetch(`${base}/api/tickets`)).json();
  expect(check.total).toBe(0);
});

test('I-03: комбинированный фильтр search + status + category работает с логическим AND и без учёта регистра', async () => {
  await server.close();
  server = createApp(); // стартовый набор из 4 заявок
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  const res = await fetch(`${base}/api/tickets?search=vpn&status=new&category=network`);
  const body = await res.json();
  expect(res.status).toBe(200);
  expect(body.total).toBe(1);
  expect(body.items[0].title).toBe('VPN недоступен');
});

test('I-04: запрещённый переход статуса new -> resolved возвращает HTTP 409, несуществующий ID — HTTP 404', async () => {
  const { ticket } = await (await fetch(`${base}/api/tickets`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      title: 'Тест статуса',
      description: 'Проверка конечного автомата',
      category: 'software',
      priority: 'low'
    })
  })).json();

  const badPatch = await fetch(`${base}/api/tickets/${ticket.id}/status`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'resolved' })
  });
  expect(badPatch.status).toBe(409);

  const missingPatch = await fetch(`${base}/api/tickets/9999/status`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ status: 'in_progress' })
  });
  expect(missingPatch.status).toBe(404);
});

test('I-05: порядок заявок в ответе GET /api/tickets учитывает приоритет и новизну createdAt', async () => {
  await server.close();
  server = createApp();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  const res = await fetch(`${base}/api/tickets`);
  const body = await res.json();
  expect(res.status).toBe(200);
  expect(body.items.map((t) => t.id)).toEqual([4, 1, 2, 3]);
});

test('T-01: GET /api/tickets?priority=high фильтрует заявки по приоритету (TDD)', async () => {
  await server.close();
  server = createApp();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;

  const res = await fetch(`${base}/api/tickets?priority=high`);
  const body = await res.json();
  expect(res.status).toBe(200);
  expect(body.total).toBe(2);
  expect(body.items.map((t) => t.id)).toEqual([4, 1]);
});
