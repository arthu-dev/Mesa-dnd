// Cor de quem é dono da peça. Sem dono (ou mestre) = dourado.
export const DM_COLOR = '#e0a84f';
export const ownerColor = (state, mini) => (mini?.ownerName && state.colors?.[mini.ownerName]) || DM_COLOR;
export const personColor = (state, person) => (person.role === 'dm' ? DM_COLOR : state.colors?.[person.name] ?? '#888888');
