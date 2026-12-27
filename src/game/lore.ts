import type { Era } from './types';

export type NpcId = 'elara' | 'vespera' | 'bramble' | 'echoes' | 'orin';

export interface DialogueLine {
  speaker: string;
  text: string;
}

export interface NpcEraRecord {
  displayName: string;
  role: string;
  lines: DialogueLine[];
  journalQuote: string;
}

export interface NpcLoreDef {
  id: NpcId;
  chamberIndex: number;
  baseName: string;
  title: string;
  availableEras: Era[];
  accentHex: string;
  eras: Partial<Record<Era, NpcEraRecord>>;
}

export function loreKey(npcId: NpcId, era: Era): string {
  return `${npcId}:${era}`;
}

export const NPC_LORE: Record<NpcId, NpcLoreDef> = {
  elara: {
    id: 'elara',
    chamberIndex: 0,
    baseName: 'Elara',
    title: 'Ticket-Taker Automaton',
    availableEras: ['present', 'past'],
    accentHex: '#f6d179',
    eras: {
      present: {
        displayName: 'Elara (Rusted)',
        role: 'Automaton · Hall of Pillars',
        lines: [
          {
            speaker: 'Elara',
            text: '...Ticket stub four-zero-four. Still unpunched. How long has the skylight been quiet?',
          },
          {
            speaker: 'Elara',
            text: 'The night the Pendulum cracked, Curator Orin bolted the front doors from the inside.',
          },
          {
            speaker: 'Elara',
            text: 'Try casting your golden bubble over me, Keeper. I think I still remember who I was before the rust.',
          },
        ],
        journalQuote: 'Curator Orin bolted the Meridian Museum from the inside the night the First Pendulum cracked.',
      },
      past: {
        displayName: 'Elara (Opening Night)',
        role: 'Brass Attendant · One Hour Before',
        lines: [
          {
            speaker: 'Elara',
            text: 'Good evening! Please keep off the velvet—the Gala of the First Pendulum begins at midnight.',
          },
          {
            speaker: 'Elara',
            text: 'Wait... why is your lantern glowing like fractured glass? You are not on the guest list.',
          },
          {
            speaker: 'Elara',
            text: 'Curator Orin looked pale when he handed me this spare key. He whispered: "If the sky tears, save the quiet."',
          },
        ],
        journalQuote: 'An hour before the Fracture, Orin whispered: "If the sky tears, save the quiet."',
      },
    },
  },

  vespera: {
    id: 'vespera',
    chamberIndex: 1,
    baseName: 'Vespera',
    title: 'The Blind Horologist',
    availableEras: ['present', 'past'],
    accentHex: '#e2b14d',
    eras: {
      present: {
        displayName: 'Vespera',
        role: 'Horologist · Clockwork Gallery',
        lines: [
          {
            speaker: 'Vespera',
            text: 'I stopped counting gears when the bronze froze. Listen—the museum does not tick anymore. It holds its breath.',
          },
          {
            speaker: 'Vespera',
            text: 'Those rusted turrets ahead are not meant for thieves. They were armed to keep anyone from reaching the Pendulum.',
          },
          {
            speaker: 'Vespera',
            text: 'Freeze the boulder above, drop it in the ruin. Sometimes a clock only runs when you let something fall.',
          },
        ],
        journalQuote: 'The gallery turrets were armed to guard the First Pendulum—not from thieves, but from desperate hands.',
      },
      past: {
        displayName: 'Vespera (Seeing)',
        role: 'Master Clockmaker · The Gilded Hour',
        lines: [
          {
            speaker: 'Vespera',
            text: 'Oh, hear them sing! Brass teeth meshing like rainfall. You brought back the hour we built the Meridian.',
          },
          {
            speaker: 'Vespera',
            text: 'Orin asked me to split the Pendulum heart into five Anchor-Shards—what you call Paradox Relics.',
          },
          {
            speaker: 'Vespera',
            text: 'He hid them high across the wings so no one could restart time without first learning what awaits outside.',
          },
        ],
        journalQuote: 'The five Paradox Relics are actually Anchor-Shards forged to keep the fractured museum from collapsing.',
      },
    },
  },

  bramble: {
    id: 'bramble',
    chamberIndex: 2,
    baseName: 'Bramble',
    title: 'The Moss-Bound Scholar',
    availableEras: ['present', 'past', 'future'],
    accentHex: '#6ee7b7',
    eras: {
      present: {
        displayName: 'Bramble',
        role: 'Caretaker · The Conservatory',
        lines: [
          {
            speaker: 'Bramble',
            text: 'The glass dome stopped raining years ago. My roots only remember cold dust and half-finished notebooks.',
          },
          {
            speaker: 'Bramble',
            text: 'Switch your lens to emerald, Archivist. Let me see what this room becomes when stone forgets its pride.',
          },
        ],
        journalQuote: 'Beneath the dry skylight, the Conservatory waits for an emerald lens to wake its dormant canopy.',
      },
      past: {
        displayName: 'Botanist Hale',
        role: 'Archival Botanist · The Gilded Hour',
        lines: [
          {
            speaker: 'Botanist Hale',
            text: 'Incredible—a temporal bubble inside my own wing! Keep your hands clear of the spore jars, please.',
          },
          {
            speaker: 'Botanist Hale',
            text: 'When Orin showed us readings of the Unraveling outside, I refused to leave this place sterile. I planted for the century after.',
          },
        ],
        journalQuote: 'Botanist Hale planted the Conservatory seeds after seeing readings of the Unraveling beyond the walls.',
      },
      future: {
        displayName: 'Bramble (Awakened)',
        role: 'Verdant Voice · Centuries Ahead',
        lines: [
          {
            speaker: 'Bramble',
            text: 'Ah... sunlight tastes green again. Even broken marble becomes a ladder when roots are patient enough.',
          },
          {
            speaker: 'Bramble',
            text: 'Listen closely, Keeper. Beyond these walls, the world is not ending—it is waiting in silence for a heartbeat.',
          },
          {
            speaker: 'Bramble',
            text: 'The Pendulum shattered to buy you time. Carry the emerald with the gold when you meet the Curator.',
          },
        ],
        journalQuote: 'Beyond the Meridian walls, the world is not ending—it is waiting for someone to restart the heartbeat.',
      },
    },
  },

  echoes: {
    id: 'echoes',
    chamberIndex: 3,
    baseName: 'The Twin Echoes',
    title: 'Fractured Marble Bust',
    availableEras: ['present', 'past', 'future'],
    accentHex: '#a5b4fc',
    eras: {
      present: {
        displayName: 'Cracked Bust',
        role: 'Dual Vessel · Vault of Echoes',
        lines: [
          {
            speaker: 'Twin Voices',
            text: '—One lens remembers what was. —One lens dreams what could be. —Only both can hold the Vault.',
          },
          {
            speaker: 'Twin Voices',
            text: 'You carry two bubbles now, Archivist. Cast gold and emerald together—and hear both halves of us speak.',
          },
        ],
        journalQuote: 'The Vault bust splits in two voices: one anchored in Past gold, one blooming in Future emerald.',
      },
      past: {
        displayName: 'Mara (Architect)',
        role: 'Vault Warden · The Gilded Hour',
        lines: [
          {
            speaker: 'Mara',
            text: 'Orin did not break the clock out of vanity. I helped him weld the Vault shut before the Unraveling crossed the river.',
          },
          {
            speaker: 'Mara',
            text: 'We froze the Meridian to hide the last seed of human memory. If anyone wakes the clock... make sure it is worth the morning.',
          },
        ],
        journalQuote: 'Mara helped seal the Vault so the Unraveling could not erase the museum’s last seed of memory.',
      },
      future: {
        displayName: 'Rowan (Descendant)',
        role: 'Canopy Keeper · Centuries Ahead',
        lines: [
          {
            speaker: 'Rowan',
            text: 'Mara thought she was hiding ashes. Look around—the seed she locked away grew straight through the ceiling.',
          },
          {
            speaker: 'Rowan',
            text: 'When you reach the Grand Atrium, do not rush to undo everything. Mercy is not always turning the hands backward.',
          },
        ],
        journalQuote: 'Rowan urges the Archivist: "Mercy is not always turning the hands backward."',
      },
    },
  },

  orin: {
    id: 'orin',
    chamberIndex: 4,
    baseName: 'Curator Orin',
    title: 'Keeper of the Fracture',
    availableEras: ['present', 'past', 'future'],
    accentHex: '#fff2c2',
    eras: {
      present: {
        displayName: 'Curator Orin (Echo)',
        role: 'The Fracture · Grand Atrium',
        lines: [
          {
            speaker: 'Curator Orin',
            text: 'So you made it to the Atrium. The dust here remembers your footsteps before you ever learned to hold a lens.',
          },
          {
            speaker: 'Curator Orin',
            text: 'Yes—I cracked the First Pendulum. I could not stop the Unraveling outside, so I carved a sanctuary out of borrowed seconds.',
          },
          {
            speaker: 'Curator Orin',
            text: 'Cross the golden arch only when you are ready. Beyond the dome, the morning you choose will become the real exhibit.',
          },
        ],
        journalQuote: 'Orin fractured the First Pendulum to build a sanctuary out of borrowed seconds until a Keeper could finish it.',
      },
      past: {
        displayName: 'Orin (Before Midnight)',
        role: 'Head Curator · One Minute Left',
        lines: [
          {
            speaker: 'Curator Orin',
            text: 'My hands are shaking. Fifty-nine seconds left—and the sky past the dome is turning white as blank parchment.',
          },
          {
            speaker: 'Curator Orin',
            text: 'If you are truly reading this from ahead, then my gambit held. Thank you for gathering the heartbeats we nearly lost.',
          },
        ],
        journalQuote: 'With fifty-nine seconds left before the white silence, Orin gambled everything on a future Archivist.',
      },
      future: {
        displayName: 'Orin (At Dawn)',
        role: 'Fading Memory · Beyond the Ruin',
        lines: [
          {
            speaker: 'Curator Orin',
            text: 'The skylight is finally clearing. Listen—birds, or wind, or something new that has never been catalogued.',
          },
          {
            speaker: 'Curator Orin',
            text: 'Thank you, Archivist. You did not just repair a broken hall. You carried both memory and growth into morning.',
          },
          {
            speaker: 'Curator Orin',
            text: 'Step through the portal. The Meridian Archive is yours to reopen.',
          },
        ],
        journalQuote: 'At dawn beyond the Fracture, the skylight clears. The real exhibit is whatever the Archivist builds next.',
      },
    },
  },
};

export const NPC_LIST: readonly NpcLoreDef[] = [
  NPC_LORE.elara,
  NPC_LORE.vespera,
  NPC_LORE.bramble,
  NPC_LORE.echoes,
  NPC_LORE.orin,
] as const;

export function getTotalLoreMemories(): number {
  return NPC_LIST.reduce((sum, npc) => sum + npc.availableEras.length, 0);
}

export function getDiscoveredLoreCount(discovered: Record<string, true>): number {
  let count = 0;
  for (const npc of NPC_LIST) {
    for (const era of npc.availableEras) {
      if (discovered[loreKey(npc.id, era)]) count++;
    }
  }
  return count;
}

export function resolveNpcEraRecord(npcId: NpcId, era: Era): {
  resolvedEra: Era;
  record: NpcEraRecord;
} {
  const def = NPC_LORE[npcId];
  if (def.eras[era]) {
    return { resolvedEra: era, record: def.eras[era]! };
  }
  // If an NPC has no unique Future dialogue (Chambers 1-2), gracefully fall back to Present
  return { resolvedEra: 'present', record: def.eras.present! };
}
