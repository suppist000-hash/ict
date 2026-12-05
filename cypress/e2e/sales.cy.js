function login(account) {
  cy.get('input[name=email]').type(account.email, { log: false });
  cy.get('input[name=password]').type(account.password, { log: false });
  cy.contains('button', 'Đăng nhập').click();
}

function loginAs(role) {
  cy.env([role], { log: false }).then(accounts => login(accounts[role]));
}

describe('ICT sales acceptance', () => {
  it('completes a paid sale as Staff and verifies the order and stock as Owner', () => {
    cy.visit('/ict/');
    loginAs('staff');
    cy.contains('button', 'Nhân viên').should('not.exist');
    cy.contains('Tổng doanh thu').should('not.exist');
    cy.contains('button', 'Bán hàng').click();
    cy.get('input[name=search]').type('Cypress Customer');
    cy.contains('Không tìm thấy khách.').should('be.visible');
    cy.contains('button', 'Thêm khách hàng').click();
    cy.get('input[name=phone]').type('0900000111');
    cy.contains('button', 'Lưu khách hàng').click();
    cy.contains('Khách: Cypress Customer').should('be.visible');
    cy.get('select[name=product] option').contains('Cypress Keyboard').invoke('val').then(id => {
      cy.get('select[name=product]').select(id);
    });
    cy.contains('button', 'Thêm sản phẩm vào đơn').click();
    cy.get('input[name=quantity]').clear().type('2');
    cy.get('select[name=paymentMethod]').select('bank_transfer');
    cy.contains('button', 'Hoàn tất đơn').click();
    cy.get('#saved-order').should('contain.text', '50.000').and('contain.text', 'Chuyển khoản');
    cy.get('#saved-order').invoke('text').then(text => {
      const orderNumber = text.match(/SO-[0-9A-F]{24}/)[0];
      cy.contains('button', 'Đơn hàng').click();
      cy.get('input[name=number]').type(orderNumber);
      cy.contains('button', 'Tìm đơn').click();
      cy.contains('button', orderNumber).click();
      cy.get('#order-details').should('contain.text', 'Cypress Customer').and('contain.text', 'Chuyển khoản');
      cy.window().then(win => {
        cy.stub(win, 'print').callsFake(() => {
          const area = win.document.getElementById('print-area');
          expect(area.hidden).to.equal(false);
          expect(area.textContent).to.contain('Cửa hàng ICT');
          expect(area.textContent).to.contain(orderNumber);
          expect(area.textContent).to.contain('Chuyển khoản');
          expect(area.textContent).to.contain('50.000');
          if (area.classList.contains('receipt')) {
            expect(area.getBoundingClientRect().width).to.be.lessThan(305);
            expect(area.querySelector('table').scrollWidth).to.be.at.most(area.clientWidth + 1);
          }
        }).as('print');
      });
      cy.contains('button', 'In A4').click();
      cy.get('@print').should('have.been.calledOnce');
      cy.contains('button', 'In khổ 80 mm').click();
      cy.get('@print').should('have.been.calledTwice');
    });

    cy.contains('button', 'Đăng xuất').click();
    loginAs('owner');
    cy.contains('Tổng doanh thu').should('be.visible');
    cy.contains('button', 'Sản phẩm và kho').click();
    cy.get('input[name=search]').type('Cypress Keyboard');
    cy.get('select[name=status]').select('Low');
    cy.contains('button', 'Lọc sản phẩm').click();
    cy.contains('tr', 'Cypress Keyboard').should('have.class', 'low').and('contain.text', 'Sắp hết');
    cy.contains('button', 'Xem kho').click();
    cy.contains('Tồn hiện tại: 3').should('be.visible');
    cy.contains('tr', 'Bán hàng').should('contain.text', '-2');
    cy.contains('button', 'Khách hàng').click();
    cy.get('input[name=search]').type('Cypress Customer');
    cy.contains('button', 'Tìm khách').click();
    cy.contains('button', 'Lịch sử mua hàng').click();
    cy.contains('Lịch sử · Cypress Customer').should('be.visible');
    cy.contains('Cypress Keyboard × 2').should('be.visible');
  });

  it('loads the dashboard and reports within 3 seconds on the seeded dataset', () => {
    cy.visit('/ict/');
    loginAs('owner');
    cy.contains('Tổng doanh thu').should('be.visible');
    cy.get('.dot').should('have.length', 7);
    cy.get('.dot').first().focus();
    cy.get('.tooltip').should('contain.text', ' · ');
    cy.get('.donut').should('be.visible');
    for (const [button, marker] of [['Tổng quan', '.donut'], ['Báo cáo', '#revenue-result table']]) {
      let start;
      cy.window().then(win => { start = win.performance.now(); });
      cy.get('nav').contains('button', button).click();
      cy.get(marker).should('be.visible');
      if (button === 'Báo cáo') cy.get('#top-result table').should('be.visible');
      cy.window().then(win => {
        const elapsed = Math.round(win.performance.now() - start);
        cy.task('logTiming', { screen: button, milliseconds: elapsed });
        expect(elapsed, button + ' render in ms').to.be.lessThan(3000);
      });
    }
    cy.viewport(390, 844);
    cy.get('nav').contains('button', 'Tổng quan').click();
    cy.get('.donut').should('be.visible');
    cy.document().then(doc => expect(doc.documentElement.scrollWidth).to.be.at.most(390));
    cy.screenshot('ict-dashboard-mobile');
  });
});
