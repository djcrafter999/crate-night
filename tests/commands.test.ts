import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { type Bot, bots } from './support/hall.ts';

scenario('#98: /help lists the short commands, and the full names still answer the same', async (t) => {
  const world = await t.startGame('.', { seed: 3 });
  const [p1] = (await bots(world, 1)) as [Bot];
  const help = (await p1.command('/help')).output;
  for (const [short, full, args] of [
    ['leave', 'auction-leave', ''],
    ['rules', 'auction-rules', ''],
    ['logbook', 'logbook-open', ''],
    ['title', 'logbook-title', ' Regular'],
  ] as const) {
    expect(help).toContain(`/${short}`);
    const answer = await p1.command(`/${short}${args}`);
    expect(answer.output).not.toContain('Unknown command');
    expect(await p1.command(`/${full}${args}`)).toEqual(answer);
  }
});

scenario('#98: /rules opens the rules card for the player who typed it only', async (t) => {
  const world = await t.startGame('.', { seed: 3 });
  const [p1, p2] = (await bots(world, 2)) as [Bot, Bot];
  const opened = (b: Bot) => b.events().filter((e) => e.name === 'auction:rules').length;
  expect(await p1.command('/rules')).toMatchObject({ ok: true, output: 'You read the rules card.' });
  await world.advance({ ticks: 2 });
  expect(opened(p1)).toBe(1);
  expect(opened(p2)).toBe(0);
});
