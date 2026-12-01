import type { GameView } from './api.ts';

type PlayerTarget = GameView['targets'][number];

export function playerLabel(player: PlayerTarget): string {
  return player.roleName ? `${player.roleName} (${player.name})` : player.name;
}

export function orderedTargets(view: GameView): PlayerTarget[] {
  return view.game.publicRoleNames
    ? [...view.targets].sort((a,b) => playerLabel(a).localeCompare(playerLabel(b),'sv'))
    : view.targets;
}
