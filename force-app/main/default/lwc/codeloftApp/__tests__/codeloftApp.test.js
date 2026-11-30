import { createElement } from 'lwc';
import CodeloftApp from 'c/codeloftApp';

const make = (mode) => {
  const el = createElement('c-codeloft-app', { is: CodeloftApp });
  el.mode = mode;
  document.body.appendChild(el);
  return el;
};
afterEach(() => {
  while (document.body.firstChild) document.body.removeChild(document.body.firstChild);
});

describe('c-codeloft-app', () => {
  it('shows read-only badge by default (fail closed)', () => {
    const el = make(undefined);
    expect(el.shadowRoot.querySelector('[data-id=env]').textContent).toBe('Read-only');
  });
  it('shows read-write badge in writable mode', () => {
    const el = make('READ_WRITE');
    expect(el.shadowRoot.querySelector('[data-id=env]').textContent).toBe('Read-write');
  });
  it('filters loaded files by search', async () => {
    const el = make('READ_WRITE');
    el.load([
      { id: '1', name: 'AccountService', type: 'ApexClass' },
      { id: '2', name: 'Other', type: 'ApexClass' }
    ]);
    await Promise.resolve();
    expect(el.shadowRoot.querySelectorAll('.row').length).toBe(2);
    const input = el.shadowRoot.querySelector('input');
    input.value = 'acct';
    input.dispatchEvent(new KeyboardEvent('keyup'));
    await Promise.resolve();
    expect(el.shadowRoot.querySelectorAll('.row').length).toBe(1);
  });
});
