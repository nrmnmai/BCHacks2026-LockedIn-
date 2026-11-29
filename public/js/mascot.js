// Lockie: LockedIn's mascot, a little padlock with a big heart (an original character, drawn in SVG).
// Moods: happy, cheer, wow, think, sleepy, wink.

let uid = 0;

export function mascot(mood = 'happy', size = 120, extraClass = '') {
  const id = `lk${uid++}`;
  const eyes = {
    sleepy: `<path d="M35 82 Q44 76 53 82" stroke="#0b0d10" stroke-width="4" fill="none" stroke-linecap="round"/>
             <path d="M67 82 Q76 76 85 82" stroke="#0b0d10" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    wink: `<ellipse cx="44" cy="80" rx="9" ry="11" fill="#fff"/><circle cx="46" cy="82" r="5.5" fill="#0b0d10"/><circle cx="48" cy="79" r="1.8" fill="#fff"/>
           <path d="M67 82 Q76 76 85 82" stroke="#0b0d10" stroke-width="4" fill="none" stroke-linecap="round"/>`,
  }[mood] || (() => {
    const py = mood === 'think' ? 76 : 82;
    const px = mood === 'think' ? 4 : 2;
    return `<ellipse cx="44" cy="80" rx="9" ry="11" fill="#fff"/><ellipse cx="76" cy="80" rx="9" ry="11" fill="#fff"/>
      <circle class="pupil" cx="${44 + px}" cy="${py}" r="5.5" fill="#0b0d10"/><circle class="pupil" cx="${76 + px}" cy="${py}" r="5.5" fill="#0b0d10"/>
      <circle cx="${46 + px}" cy="${py - 3}" r="1.8" fill="#fff"/><circle cx="${78 + px}" cy="${py - 3}" r="1.8" fill="#fff"/>`;
  })();

  const mouth = {
    happy: `<path d="M50 98 Q60 108 70 98" stroke="#0b0d10" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    wink: `<path d="M50 98 Q60 108 70 98" stroke="#0b0d10" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    cheer: `<path d="M47 95 Q60 117 73 95 Z" fill="#0b0d10"/><path d="M53 104 Q60 110 67 104 Q60 100 53 104" fill="#ff6b8a"/>`,
    wow: `<ellipse cx="60" cy="102" rx="6" ry="7.5" fill="#0b0d10"/>`,
    think: `<path d="M53 102 Q60 99 68 102" stroke="#0b0d10" stroke-width="4" fill="none" stroke-linecap="round"/>`,
    sleepy: `<ellipse cx="60" cy="102" rx="4" ry="3" fill="#0b0d10"/>`,
  }[mood] || '';

  const arms =
    mood === 'cheer'
      ? `<path d="M18 86 L5 66" stroke="#9fd61f" stroke-width="9" stroke-linecap="round"/><path d="M102 86 L115 66" stroke="#9fd61f" stroke-width="9" stroke-linecap="round"/>`
      : mood === 'think'
      ? `<path d="M18 92 L9 104" stroke="#9fd61f" stroke-width="9" stroke-linecap="round"/><path d="M100 96 Q96 108 84 106" stroke="#9fd61f" stroke-width="9" fill="none" stroke-linecap="round"/>`
      : `<path d="M18 92 L8 104" stroke="#9fd61f" stroke-width="9" stroke-linecap="round"/><path d="M102 92 L112 104" stroke="#9fd61f" stroke-width="9" stroke-linecap="round"/>`;

  return `<svg class="mascot ${mood} ${extraClass}" width="${size}" height="${Math.round(size * 1.12)}" viewBox="0 0 120 134" aria-label="Lockie the LockedIn mascot" role="img">
    <defs>
      <linearGradient id="${id}" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stop-color="#e2ff7a"/><stop offset="1" stop-color="#a6e21b"/></linearGradient>
    </defs>
    <ellipse cx="60" cy="129" rx="34" ry="4" fill="#000" opacity=".35"/>
    <path d="M34 54 V38 a26 26 0 0 1 52 0 V54" stroke="#86b81a" stroke-width="12" fill="none" stroke-linecap="round"/>
    ${arms}
    <rect x="16" y="48" width="88" height="74" rx="27" fill="url(#${id})"/>
    <ellipse cx="36" cy="62" rx="9" ry="5" fill="#fff" opacity=".45" transform="rotate(-25 36 62)"/>
    ${eyes}
    <ellipse cx="31" cy="97" rx="6.5" ry="3.8" fill="#ff7aa8" opacity=".55"/><ellipse cx="89" cy="97" rx="6.5" ry="3.8" fill="#ff7aa8" opacity=".55"/>
    ${mouth}
    <ellipse cx="42" cy="123" rx="10" ry="5" fill="#86b81a"/><ellipse cx="78" cy="123" rx="10" ry="5" fill="#86b81a"/>
    ${mood === 'think' ? '<circle cx="104" cy="40" r="4" fill="#c6ff3d" opacity=".6"/><circle cx="112" cy="28" r="6" fill="#c6ff3d" opacity=".4"/>' : ''}
  </svg>`;
}

/** Lockie with a speech bubble. */
export const lockieSays = (text, mood = 'happy', size = 72) =>
  `<div class="lockie-says">${mascot(mood, size, 'bob')}<div class="bubble">${text}</div></div>`;

const TIPS = [
  'Tiny reps every day beat one giant cram session. Let’s lock in! 🔒',
  'Pro tip: a resume bullet with a number in it gets read twice.',
  'Your streak is looking toasty. Don’t let it go cold! 🔥',
  'Companies on LockedIn reply to everyone. No ghosts here 👻🚫',
  'Finish today’s grind and your match scores go up. That’s the deal.',
];
export const tipOfDay = (day) => TIPS[day % TIPS.length];
