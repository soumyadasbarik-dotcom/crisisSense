export interface GazetteerEntry {
  canonical: string;
  aliases: string[];
  district: string;
  lat: number;
  lng: number;
  zone: 'coastal' | 'riverine' | 'urban' | 'suburban';
}

/**
 * Verified disaster sector gazetteer (Lower Bengal / Sundarbans / Kolkata / Howrah + major hubs).
 * Coordinates are only assigned when a message explicitly matches a known locality.
 * Unknown/vague locations NEVER get guessed coordinates.
 */
export const GAZETTEER: GazetteerEntry[] = [
  {
    canonical: 'Gosaba, South 24 Parganas',
    aliases: ['gosaba', 'gosaba jetty', 'gosaba bazar', 'gosaba island'],
    district: 'South 24 Parganas',
    lat: 22.1647,
    lng: 88.8035,
    zone: 'coastal',
  },
  {
    canonical: 'Kakdwip, South 24 Parganas',
    aliases: ['kakdwip', 'kakdwip station', 'kakdwip hospital', 'kakdwip ghat'],
    district: 'South 24 Parganas',
    lat: 21.8764,
    lng: 88.1856,
    zone: 'coastal',
  },
  {
    canonical: 'Namkhana, South 24 Parganas',
    aliases: ['namkhana', 'namkhana bridge', 'namkhana ghat'],
    district: 'South 24 Parganas',
    lat: 21.7681,
    lng: 88.2314,
    zone: 'coastal',
  },
  {
    canonical: 'Sagar Island, South 24 Parganas',
    aliases: ['sagar island', 'gangasagar', 'sagar dwip', 'kachuberia'],
    district: 'South 24 Parganas',
    lat: 21.6531,
    lng: 88.0753,
    zone: 'coastal',
  },
  {
    canonical: 'Canning, South 24 Parganas',
    aliases: ['canning', 'canning town', 'canning station', 'matla'],
    district: 'South 24 Parganas',
    lat: 22.3125,
    lng: 88.6596,
    zone: 'riverine',
  },
  {
    canonical: 'Diamond Harbour, South 24 Parganas',
    aliases: ['diamond harbour', 'diamond harbor', 'dh jetty'],
    district: 'South 24 Parganas',
    lat: 22.1927,
    lng: 88.1895,
    zone: 'riverine',
  },
  {
    canonical: 'Haldia, Purba Medinipur',
    aliases: ['haldia', 'haldia dock', 'haldia township', 'durgachak'],
    district: 'Purba Medinipur',
    lat: 22.0667,
    lng: 88.0698,
    zone: 'coastal',
  },
  {
    canonical: 'Digha, Purba Medinipur',
    aliases: ['digha', 'new digha', 'old digha', 'digha mohana'],
    district: 'Purba Medinipur',
    lat: 21.6266,
    lng: 87.5074,
    zone: 'coastal',
  },
  {
    canonical: 'Contai (Kanthi), Purba Medinipur',
    aliases: ['contai', 'kanthi', 'contai hospital'],
    district: 'Purba Medinipur',
    lat: 21.7781,
    lng: 87.7517,
    zone: 'coastal',
  },
  {
    canonical: 'Sandeshkhali, North 24 Parganas',
    aliases: ['sandeshkhali', 'dhamakhali', 'nyajat'],
    district: 'North 24 Parganas',
    lat: 22.3623,
    lng: 88.8841,
    zone: 'riverine',
  },
  {
    canonical: 'Basirhat, North 24 Parganas',
    aliases: ['basirhat', 'hasnabad', 'hingalganj'],
    district: 'North 24 Parganas',
    lat: 22.6574,
    lng: 88.8942,
    zone: 'riverine',
  },
  {
    canonical: 'Salt Lake Sector V, Kolkata',
    aliases: ['salt lake', 'sector v', 'sector 5', 'bidhannagar', 'karunamoyee'],
    district: 'Kolkata',
    lat: 22.5735,
    lng: 88.4331,
    zone: 'urban',
  },
  {
    canonical: 'Behala, Kolkata',
    aliases: ['behala', 'behala chowrasta', 'sakher bazar', 'thakurpukur'],
    district: 'Kolkata',
    lat: 22.4998,
    lng: 88.3189,
    zone: 'urban',
  },
  {
    canonical: 'Ballygunge, Kolkata',
    aliases: ['ballygunge', 'gariahat', 'park circus'],
    district: 'Kolkata',
    lat: 22.528,
    lng: 88.3659,
    zone: 'urban',
  },
  {
    canonical: 'Howrah Station Sector, Howrah',
    aliases: ['howrah', 'howrah station', 'shibpur', 'santragachi'],
    district: 'Howrah',
    lat: 22.5839,
    lng: 88.3426,
    zone: 'urban',
  },
  {
    canonical: 'Baruipur, South 24 Parganas',
    aliases: ['baruipur', 'sonarpur', 'narendrapur'],
    district: 'South 24 Parganas',
    lat: 22.3653,
    lng: 88.4316,
    zone: 'suburban',
  },
  {
    canonical: 'Dum Dum, North 24 Parganas',
    aliases: ['dum dum', 'dumdum', 'nagerbazar', 'airport gate'],
    district: 'North 24 Parganas',
    lat: 22.6295,
    lng: 88.419,
    zone: 'urban',
  },
  {
    canonical: 'Puri Coastline, Odisha',
    aliases: ['puri', 'puri beach', 'chakratirtha'],
    district: 'Puri',
    lat: 19.8135,
    lng: 85.8312,
    zone: 'coastal',
  },
  {
    canonical: 'Patna Kankarbagh, Bihar',
    aliases: ['kankarbagh', 'patna', 'rajendra nagar patna'],
    district: 'Patna',
    lat: 25.5941,
    lng: 85.1588,
    zone: 'riverine',
  },
  {
    canonical: 'Silchar, Cachar',
    aliases: ['silchar', 'cachar', 'tarapur silchar'],
    district: 'Cachar',
    lat: 24.8333,
    lng: 92.7789,
    zone: 'riverine',
  },
];

export function matchGazetteer(text: string): {
  entry: GazetteerEntry;
  matchedAlias: string;
} | null {
  const lower = text.toLowerCase();
  // Sort aliases longest-first to avoid partial short matches overriding specific ones
  let best: { entry: GazetteerEntry; matchedAlias: string; len: number } | null = null;

  for (const entry of GAZETTEER) {
    for (const alias of entry.aliases) {
      const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i');
      if (regex.test(lower)) {
        if (!best || alias.length > best.len) {
          best = { entry, matchedAlias: alias, len: alias.length };
        }
      }
    }
  }
  return best ? { entry: best.entry, matchedAlias: best.matchedAlias } : null;
}

export function extractLiteralMatch(rawText: string, alias: string): string {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(escaped, 'i');
  const match = rawText.match(regex);
  return match ? match[0] : alias;
}
