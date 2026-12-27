import { scenario } from '@flagstone-engine/testkit';
import { expect } from 'vitest';
import { type Bot, bots } from './support/hall.ts';

scenario('#98: /help lists the short commands, and the full names still answer the same', async (t) => {
  const world = await t.startGame('.', { seed: 3 });
  const [p1] = (await bots(world, 1)) as [Bot];
  const help = (await p1.command('/help')).output;
  for (const [short, full, args] of [
    ['leave', 'auction-leave', ''],
    ['logbook', 'logbook-open', ''],
    ['title', 'logbook-title', ' Regular'],
  ] as const) {
    expect(help).toContain(`/${short}`);
    const answer = await p1.command(`/${short}${args}`);
    expect(answer.output).not.toContain('Unknown command');
    expect(await p1.command(`/${full}${args}`)).toEqual(answer);
  }
});
