'use strict';
const { normalizeTitle, validateTicketInput, canChangeStatus, filterAndSort } = require('../../src/core');

describe('Базовые unit-тесты', () => {
  test('удаляет пробелы в начале и конце темы', () => {
    expect(normalizeTitle('  Ошибка принтера  ')).toBe('Ошибка принтера');
  });

  test('отклоняет неизвестную категорию', () => {
    const errors = validateTicketInput({
      title: 'Ошибка печати', description: 'Принтер не печатает документ',
      category: 'unknown', priority: 'low'
    });
    expect(errors).toHaveProperty('category');
  });

  test('запрещает возвращение из закрытого статуса', () => {
    expect(canChangeStatus('resolved', 'new')).toBe(false);
  });
});

describe('Расширенные unit-тесты ядра HelpDesk', () => {
  test('U-01: сжимает повторяющиеся внутренние пробелы и табуляции в теме', () => {
    expect(normalizeTitle('  Сбой   VPN\t\tв   корпусе  ')).toBe('Сбой VPN в корпусе');
  });

  test('U-02: проверяет длину темы после нормализации пробелов', () => {
    const errors = validateTicketInput({
      title: '    abc    ', // до нормализации 11 символов, после — 3 (< 5)
      description: 'Подробное описание проблемы с подключением',
      category: 'network',
      priority: 'high'
    });
    expect(errors).toHaveProperty('title');
  });

  test.each([
    ['abcd', false],            // 4 символа: ниже нижней границы (min - 1)
    ['abcde', true],            // 5 символов: точная нижняя граница (min)
    ['x'.repeat(80), true],     // 80 символов: точная верхняя граница (max)
    ['x'.repeat(81), false]     // 81 символ: выше верхней границы (max + 1)
  ])('U-03: граничная длина темы "%s" -> валидна: %s', (title, expectedValid) => {
    const errors = validateTicketInput({
      title,
      description: 'Корректное описание длиной более десяти символов',
      category: 'software',
      priority: 'medium'
    });
    expect(Boolean(errors.title)).toBe(!expectedValid);
  });

  test('U-04: запрещает пропуск этапа при смене статуса new -> resolved', () => {
    expect(canChangeStatus('new', 'in_progress')).toBe(true);
    expect(canChangeStatus('new', 'resolved')).toBe(false);
    expect(canChangeStatus('in_progress', 'resolved')).toBe(true);
  });

  test('U-05: сортирует заявки high -> medium -> low, внутри приоритета — новее выше', () => {
    const sample = [
      { id: 1, title: 'A', description: 'D', category: 'network', priority: 'low', status: 'new', createdAt: '2026-10-05T10:00:00.000Z' },
      { id: 2, title: 'B', description: 'D', category: 'network', priority: 'high', status: 'new', createdAt: '2026-10-01T10:00:00.000Z' },
      { id: 3, title: 'C', description: 'D', category: 'network', priority: 'medium', status: 'new', createdAt: '2026-10-04T10:00:00.000Z' },
      { id: 4, title: 'D', description: 'D', category: 'network', priority: 'high', status: 'new', createdAt: '2026-10-03T10:00:00.000Z' }
    ];
    const sorted = filterAndSort(sample, {});
    expect(sorted.map((t) => t.id)).toEqual([4, 2, 3, 1]);
  });
});
