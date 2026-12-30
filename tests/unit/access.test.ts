import { beforeEach, describe, expect, it } from 'vitest';
import { emailTypo, mailTip, passwordRules } from '../../src/domain/access';
import { linkWait, markLinkSent } from '../../src/data/linkWait';

const missing = (password: string) =>
  passwordRules(password)
    .filter((r) => !r.ok)
    .map((r) => r.id);

describe('regras da senha', () => {
  it('diz só o que falta', () => {
    expect(missing('')).toEqual(['length', 'lower', 'upper', 'number', 'symbol']);
    expect(missing('abcdefgh')).toEqual(['upper', 'number', 'symbol']);
    expect(missing('Abcdef1!')).toEqual([]);
  });
  it('acento não conta como símbolo nem como letra, igual ao servidor', () => {
    expect(missing('ÁBCDEF1é')).toEqual(['lower', 'symbol']);
  });
});

describe('e-mail digitado errado', () => {
  it('sugere o provedor parecido', () => {
    expect(emailTypo('ana@gmaill.com')).toBe('ana@gmail.com');
    expect(emailTypo('ana@hotmal.com')).toBe('ana@hotmail.com');
    expect(emailTypo('ana@gmail.com.br')).toBe('ana@gmail.com');
  });
  it('não incomoda quem digitou certo ou usa outro domínio', () => {
    for (const email of ['ana@gmail.com', 'ana@teste.com', 'ana@minhaempresa.com.br', 'ana', ''])
      expect(emailTypo(email)).toBe('');
  });
  it('diz em que pasta olhar conforme o provedor', () => {
    expect(mailTip('ana@hotmail.com')).toContain('Lixo Eletrônico');
    expect(mailTip('ana@gmail.com')).toBe('');
  });
});

describe('intervalo entre pedidos de link', () => {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
  };
  beforeEach(() => saved.clear());
  it('segura um minuto, por tipo e por e-mail', () => {
    markLinkSent('recovery', 'Ana@teste.com', 1_000, storage);
    expect(linkWait('recovery', 'ana@teste.com', 11_000, storage)).toBe(50);
    expect(linkWait('signup', 'ana@teste.com', 11_000, storage)).toBe(0);
    expect(linkWait('recovery', 'ana@teste.com', 61_000, storage)).toBe(0);
  });
});
