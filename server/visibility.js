export function canSeeDoc(doc, user) {
  return user.role === 'dm' || doc.visibleTo === 'todos' || doc.visibleTo === user.name || doc.uploader === user.name;
}

// Cópia do estado que esta pessoa pode ver. Nada escondido sai daqui.
export function viewFor(room, user) {
  const isDm = user.role === 'dm';
  return structuredClone({
    me: { name: user.name, role: user.role },
    maps: room.maps,
    activeMapId: room.activeMapId,
    colors: room.colors ?? {},
    minis: isDm ? room.minis : room.minis.filter((m) => !m.hidden),
    docs: room.docs.filter((d) => canSeeDoc(d, user)),
    diceLog: isDm ? room.diceLog : room.diceLog.filter((r) => !r.secret),
    ...(isDm ? { playerToken: room.tokens.player } : {}),
  });
}
