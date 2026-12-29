import { describe, expect, it } from 'vitest';
import { parseClientMessage } from '../sim/protocol.ts';
import { idleInput } from '../sim/world.ts';

const encode = (input: object) => JSON.stringify({ type: 'input', input });

describe('messaggi del client', () => {
  it('un errore del client sta su una riga sola e ha una lunghezza massima', () => {
    const message = parseClientMessage(
      JSON.stringify({ type: 'error', text: `a\nfinta riga\u001b[2J${'b'.repeat(900)}` }),
    );
    if (message?.type !== 'error') throw new Error('Messaggio rifiutato');
    expect(message.text).toMatch(/^a finta riga \[2Jb+$/);
    expect(message.text.length).toBeLessThanOrEqual(600);
  });

  it('accetta un comando valido', () => {
    const input = { ...idleInput(), seq: 7, forward: 1, run: true };
    expect(parseClientMessage(encode(input))).toEqual({ type: 'input', input });
  });

  it('riporta i valori nei limiti: nessuno corre a velocità 1000', () => {
    const message = parseClientMessage(encode({ ...idleInput(), forward: 1000, pitch: -9 }));
    expect(message).toMatchObject({ input: { forward: 1, pitch: -1.55 } });
  });

  it.each([
    'non è json',
    'null',
    '[]',
    '{"type":"boh"}',
    '{"type":"input"}',
    '{"type":"input","input":null}',
    encode({ ...idleInput(), yaw: '1' }),
    encode({ ...idleInput(), forward: null }),
    encode({ seq: 1 }),
  ])('rifiuta %s', (text) => {
    expect(parseClientMessage(text)).toBeNull();
  });
});
