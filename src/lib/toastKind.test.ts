import assert from 'node:assert/strict';
import test from 'node:test';
import { classifyToastKind } from './toastKind';

test('classifyToastKind maps logout, error, gamepad, success, and info messages', () => {
  assert.equal(classifyToastKind('Você saiu da conta'), 'logout');
  assert.equal(classifyToastKind('Voltando para a tela de conta'), 'logout');
  assert.equal(classifyToastKind('Erro ao sair da conta'), 'error');
  assert.equal(classifyToastKind('Não foi possível ler essa imagem'), 'error');
  assert.equal(classifyToastKind('Troca de nome bloqueada: 6 dias'), 'error');
  assert.equal(classifyToastKind('Controle conectado'), 'gamepad');
  assert.equal(classifyToastKind('Nome atualizado! Próxima troca liberada em 7 dias.'), 'success');
  assert.equal(classifyToastKind('Configurações restauradas'), 'success');
  assert.equal(classifyToastKind('Pasta "Favoritos" criada no menu'), 'success');
  assert.equal(classifyToastKind('Agora escolha uma imagem em "Foto de fundo"'), 'info');
  assert.equal(classifyToastKind(''), 'info');
});
