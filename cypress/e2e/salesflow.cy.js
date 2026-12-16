function openSalesflow(role) {
  cy.visit('/salesflow-test/', {
    onBeforeLoad(window) {
      window.localStorage.setItem('salesflow_api', window.location.origin + '/api');
    },
  });
  cy.contains('button', 'Đăng nhập').first().click();
  cy.env([role], { log: false }).then(accounts => {
    const form = cy.get('#authForm');
    form.find('input[name=email]').type(accounts[role].email, { log: false });
    cy.get('#authForm input[name=password]').type(accounts[role].password, { log: false });
    cy.get('#authForm').submit();
  });
  cy.contains('h3', 'Tồn kho cần chú ý').closest('.panel').contains('Hết hàng').should('be.visible');
}

describe('Salesflow frontend regressions', () => {
  it('keeps checkout in place, validates a new customer and saves a paid order', () => {
    openSalesflow('staff');
    cy.get('[data-page=reports]').should('not.exist');
    cy.get('[data-page=customers]').click();
    cy.contains('button', 'Thêm khách hàng').click();
    cy.get('#customerForm input[name=name]').type('Salesflow Customer');
    cy.get('#customerForm input[name=phone]').type('abc');
    cy.get('#customerForm input[name=phone]').should('match', ':invalid').clear().type('0902101234');
    cy.contains('button', 'Tạo khách hàng').click();
    cy.contains('#content td', 'Salesflow Customer').should('be.visible');
    cy.contains('button', 'Thêm khách hàng').click();
    cy.get('#customerForm input[name=name]').type('Another customer');
    cy.get('#customerForm input[name=phone]').type('0902101234');
    cy.contains('button', 'Tạo khách hàng').click();
    cy.get('#phoneDuplicate').should('be.visible').and('contain.text', 'Salesflow Customer');
    cy.get('#customerForm input[name=phone]').should('match', ':invalid').clear().type('0902101235');
    cy.get('#customerForm input[name=phone]').should('match', ':valid');
    cy.contains('#customerForm button', 'Hủy').click();
    cy.get('#newOrder').click();
    cy.get('#orderCustomerSearch').type('Salesflow Customer');
    cy.contains('#orderCustomer option', 'Salesflow Customer').invoke('val').then(id => {
      cy.get('#orderCustomer').select(id);
    });
    cy.get('#orderPaymentMethod').select('bank_transfer');
    cy.get('#orderProductSearch').type('SAMPLE-26');
    cy.contains('#orderProductList .cart-item', 'SAMPLE-26').contains('button', 'Thêm').click();
    cy.get('#checkoutModal').then($modal => {
      const modal = $modal[0];
      const scroll = modal.scrollTop;
      cy.get('#checkoutCart [data-delta="1"]').then($button => {
        $button[0].click();
        expect(modal.isConnected).to.equal(true);
        expect(modal.scrollTop).to.equal(scroll);
      });
    });
    cy.get('#checkoutCart .qty b').should('have.text', '2');
    cy.get('#orderProductSearch').should('have.value', 'SAMPLE-26');
    cy.get('#orderPaymentMethod').should('have.value', 'bank_transfer');
    cy.intercept('POST', '**/api/orders').as('sale');
    cy.get('#submitOrder').click();
    cy.wait('@sale').then(({ request, response }) => {
      expect(response.statusCode).to.equal(201);
      expect(request.body.paymentMethod).to.equal('bank_transfer');
      expect(request.body.items[0].quantity).to.equal(2);
    });
    cy.get('[data-page=orders]').click();
    cy.get('#orderSearch').type('Salesflow Customer');
    cy.get('#content .table-wrap').should('contain.text', 'Salesflow Customer');
    cy.contains('#content .stat-card', 'Doanh thu').find('strong').should('have.text', '—');
    cy.contains('#content tr', 'Salesflow Customer').contains('button', 'Chi tiết').click();
    cy.get('#overlay .modal').should('contain.text', 'Chuyển khoản');
    cy.contains('button', 'In hóa đơn').should('be.visible');
  });

  it('preserves the original controls and renders search results and report periods', () => {
    openSalesflow('owner');
    cy.get('.report-bar-wrap').should('have.length', 7);
    cy.get('.report-bar-wrap').first().should('have.attr', 'title');
    cy.get('.report-bar').then(bars => {
      expect(Math.max(...Array.from(bars, bar => bar.getBoundingClientRect().height))).to.be.greaterThan(3);
    });
    cy.get('[data-page=products]').click();
    cy.get('#productSearch').then($input => {
      const input = $input[0];
      cy.wrap($input).type('SAMPLE-26', { delay: 100 }).then(() => {
        expect(input.isConnected).to.equal(true);
        expect(input.ownerDocument.activeElement).to.equal(input);
      });
    });
    cy.get('#content .table-wrap').should('contain.text', 'SAMPLE-26').and('not.contain.text', 'SAMPLE-25');
    cy.get('#globalSearch').should('not.exist');
    cy.get('[data-page=reports]').click();
    cy.get('.report-summary').should('be.visible');
    cy.intercept('GET', '**/api/reports/revenue?*').as('revenue');
    cy.get('#revenueReportForm select[name=period]').select('month');
    cy.wait('@revenue').its('response.body.period').should('equal', 'month');
    cy.get('#revenueReportForm select[name=period]').should('have.value', 'month');
    const topPeriod = '#topProductsForm select[name=period]';
    const topDates = '#topProductsForm input[type=date]';
    cy.get(topPeriod).should('have.value', '7d');
    cy.get(topDates).should('not.be.visible').and('be.disabled');
    cy.get(topPeriod).select('custom');
    cy.get(topDates).should('be.visible').and('be.enabled');
    cy.get(topPeriod).select('30d');
    cy.get(topDates).should('not.be.visible').and('be.disabled');
  });
});
