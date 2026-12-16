import { TicketsPage } from '../pages/TicketsPage';
import { TicketForm } from '../pages/TicketForm';

const page = new TicketsPage();
const form = new TicketForm();

describe('HelpDesk — пользовательские E2E-сценарии (POM)', () => {
  beforeEach(() => {
    // Сброс доступен только при запуске npm run start:test.
    cy.request('POST', '/api/__reset');
    cy.intercept('GET', '/api/tickets*').as('getTickets');
    page.open();
    cy.wait('@getTickets');
  });

  it('показывает исходные заявки', () => {
    cy.get('[data-testid="page-title"]').should('contain', 'HelpDesk');
    page.items().should('have.length', 4);
    page.count().should('have.text', '4');
  });

  it('E-01: создание заявки через форму с проверкой сообщения и появления в списке', () => {
    form.fill({
      title: 'Не печатает сетевой принтер',
      description: 'В аудитории 402 очередь печати зависла на отправке',
      category: 'hardware',
      priority: 'high'
    });
    form.submit();
    form.message().should('contain', 'Заявка №5 создана');
    page.count().should('have.text', '5');
    page.items().first().should('contain', 'Не печатает сетевой принтер');
  });

  it('E-02: регистронезависимый поиск и комбинированная фильтрация', () => {
    page.searchFor('vpn');
    page.setStatus('new');
    page.setCategory('network');
    page.setPriority('high');
    page.count().should('have.text', '1');
    page.items().should('have.length', 1).and('contain', 'VPN недоступен');
  });

  it('E-03: последовательный перевод заявки в работу и завершение', () => {
    cy.contains('[data-testid="ticket-item"]', 'VPN недоступен').within(() => {
      cy.contains('button', 'В работу').click();
      cy.contains('В работе').should('be.visible');
      cy.contains('button', 'Завершить').click();
      cy.contains('Завершена').should('be.visible');
      cy.get('button').should('not.exist');
    });
  });

  it('E-04: HTML-разметка из пользовательского ввода отображается как текст (XSS-защита)', () => {
    const xssPayload = '<img src=x onerror="window.__xss=true"> Опасная тема';
    form.fill({
      title: xssPayload,
      description: '<b>Жирный текст</b> и <script>alert(1)</script> в описании',
      category: 'software',
      priority: 'low'
    });
    form.submit();
    cy.contains('[data-testid="ticket-item"]', 'Опасная тема')
      .find('.ticket-title')
      .should('have.text', xssPayload);
    cy.contains('[data-testid="ticket-item"]', 'Опасная тема')
      .find('img, script, b')
      .should('not.exist');
  });
});
