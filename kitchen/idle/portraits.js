/* ==========================================================================
   BLACK COFFEE BREW · PORTRAITS
   The people of the scenes (story.js › SCENES), drawn as SVG: one still picture
   each, with three faces. A face is a group of brows and a mouth; the styles
   show the one that the line asks for (styles.css › .talk__portrait). The lids
   blink by themselves. Nothing here is a text: no name is written in a picture.

   On purpose they are uneasy to look at: mostly shadow, the eyes too open, the
   colours washed out. Only Hugo Brandt has a vivid colour, the red of his eyes.
   `guise` adds what he wears to pass for somebody else: a moustache, a hat.
   ========================================================================== */

// The parts that change with the face: brows and mouth, one group for each.
const faces = (parts) => Object.entries(parts).map(([face, d]) => `<g class="talk__face" data-face="${face}">${d}</g>`).join('');
const line = (d, w = 3, colour = '#1b130e') => `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}" stroke-linecap="round"/>`;

// An eye: the white, too wide open, the iris, and the lid that comes down to blink.
function eye(x, y, { r = 11, iris = '#3a2b1f', white = '#e6dccb', skin, glow = '' }) {
  return `<g class="talk__eye">
    <ellipse cx="${x}" cy="${y}" rx="${r * 1.15}" ry="${r}" fill="${white}"/>
    <circle cx="${x}" cy="${y + 1}" r="${r * 0.52}" fill="${iris}"${glow}/>
    <circle cx="${x}" cy="${y + 1}" r="${r * 0.2}" fill="#0a0705"/>
    <circle cx="${x - r * 0.25}" cy="${y - r * 0.3}" r="${r * 0.13}" fill="#fff" opacity="0.8"/>
    <ellipse class="talk__lid" cx="${x}" cy="${y}" rx="${r * 1.3}" ry="${r * 1.15}" fill="${skin}" style="transform-origin:${x}px ${y - r}px"/>
  </g>`;
}

const frame = (name, body) => `<svg class="talk__art" data-who="${name}" viewBox="0 0 200 240" role="img" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="talk-light-${name}" cx="0.32" cy="0.28" r="0.9">
      <stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="0.45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.72"/>
    </radialGradient>
    <linearGradient id="talk-side-${name}" x1="0" x2="1"><stop offset="0.45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.6"/></linearGradient>
  </defs>
  ${body}
  <rect class="talk__shade" width="200" height="240" fill="url(#talk-light-${name})"/>
</svg>`;

// Don Anselmo: thin, grey, tired. An apron he has worn for thirty years.
function anselmo() {
  const skin = '#a88f78';
  return frame('anselmo', `
    <rect width="200" height="240" fill="#2a2420"/>
    <path d="M22 240 C26 196 60 180 100 180 C140 180 174 196 178 240 Z" fill="#4b4640"/>
    <path d="M70 240 L76 196 L124 196 L130 240 Z" fill="#8b8271"/>
    ${line('M76 196 C84 176 116 176 124 196', 4, '#8b8271')}
    <path d="M84 150 L84 186 C92 196 108 196 116 186 L116 150 Z" fill="#927a65"/>
    <path d="M58 92 C54 40 146 40 142 92 C144 132 126 168 100 168 C74 168 56 132 58 92 Z" fill="${skin}"/>
    <path d="M56 96 C46 96 46 122 60 122 Z M144 96 C154 96 154 122 140 122 Z" fill="#927a65"/>
    <path d="M56 92 C48 40 82 28 100 30 C120 28 152 40 144 92 C140 64 126 52 100 54 C76 52 60 64 56 92 Z" fill="#b9b4aa"/>
    <path d="M70 108 C76 118 84 118 90 110 M110 110 C116 118 124 118 130 108" fill="none" stroke="#6f5a48" stroke-width="2" opacity="0.8"/>
    ${eye(80, 98, { skin })}${eye(120, 98, { skin })}
    <path d="M100 102 C96 118 94 126 100 130 C106 126 104 118 100 102 Z" fill="#927a65"/>
    <path d="M78 138 C88 130 96 134 100 136 C104 134 112 130 122 138 C112 146 104 142 100 142 C96 142 88 146 78 138 Z" fill="#c9c4ba"/>
    ${line('M66 74 C74 70 84 70 92 74', 2, '#6f5a48')}${line('M108 74 C116 70 126 70 134 74', 2, '#6f5a48')}
    ${faces({
      calm: line('M66 84 C74 80 86 80 94 84', 4, '#8f8a82') + line('M106 84 C114 80 126 80 134 84', 4, '#8f8a82') + line('M88 150 C96 152 104 152 112 150'),
      worried: line('M66 88 C76 78 86 76 94 78', 4, '#8f8a82') + line('M106 78 C114 76 124 78 134 88', 4, '#8f8a82') + line('M88 152 C96 148 104 148 112 152'),
      angry: line('M66 78 C76 80 86 84 94 88', 4, '#8f8a82') + line('M106 88 C114 84 124 80 134 78', 4, '#8f8a82') + line('M86 152 L114 150'),
    })}
    <rect width="200" height="240" fill="url(#talk-side-anselmo)"/>`);
}

// Hugo Brandt: very fat, red eyes from the coffee, years without sleep. On the phone he
// is not seen: the styles leave only the eyes, and what he wears as an outline.
function brandt(guise) {
  const skin = '#b08a7c', glow = ' class="talk__glow"';
  const red = { skin, iris: '#d1201a', white: '#e9b9a8', r: 12, glow };
  return frame('brandt', `
    <rect width="200" height="240" fill="#1d1614"/>
    <path d="M0 240 C4 190 40 176 100 176 C160 176 196 190 200 240 Z" fill="#23232b"/>
    <path d="M84 240 L92 190 L108 190 L116 240 Z" fill="#d9d2c6"/>
    <path d="M96 192 L104 192 L108 236 L100 240 L92 236 Z" fill="#7a1512"/>
    <path d="M36 104 C30 34 170 34 164 104 C170 150 146 190 100 190 C54 190 30 150 36 104 Z" fill="${skin}"/>
    <path d="M44 140 C52 176 78 196 100 196 C122 196 148 176 156 140 C150 170 126 182 100 182 C74 182 50 170 44 140 Z" fill="#9a7568"/>
    <path d="M40 92 C40 44 70 34 100 34 C130 34 160 44 160 92 C150 60 130 52 100 52 C70 52 50 60 40 92 Z" fill="#2a211d"/>
    <path d="M62 104 C68 122 86 122 94 108 M106 108 C114 122 132 122 138 104" fill="none" stroke="#5e3b33" stroke-width="5" opacity="0.75"/>
    ${eye(78, 96, red)}${eye(122, 96, red)}
    <path d="M100 100 C92 118 90 128 100 134 C110 128 108 118 100 100 Z" fill="#9a7568"/>
    ${faces({
      calm: line('M60 78 C70 72 86 72 96 78', 5) + line('M104 78 C114 72 130 72 140 78', 5) + line('M80 154 C92 162 108 162 120 154', 4),
      worried: line('M60 82 C72 72 86 72 96 76', 5) + line('M104 76 C114 72 128 72 140 82', 5) + line('M82 158 C92 152 108 152 118 158', 4),
      angry: line('M58 70 C72 74 86 80 96 86', 6) + line('M104 86 C114 80 128 74 142 70', 6)
        + '<path d="M78 152 C90 146 110 146 122 152 C112 164 88 164 78 152 Z" fill="#1b130e"/><path d="M84 152 L116 152" stroke="#e6dccb" stroke-width="3"/>',
    })}
    ${guise === 'moustache' ? '<path class="talk__guise" d="M64 140 C78 128 94 136 100 140 C106 136 122 128 136 140 C124 152 108 146 100 144 C92 146 76 152 64 140 Z" fill="#17100c"/>' : ''}
    ${guise === 'hat' ? '<g class="talk__guise"><ellipse cx="100" cy="52" rx="92" ry="14" fill="#17100c"/><path d="M48 52 C46 4 154 4 152 52 Z" fill="#17100c"/><path d="M48 44 L152 44 L152 52 L48 52 Z" fill="#5a1a14"/></g>' : ''}
    <rect width="200" height="240" fill="url(#talk-side-brandt)"/>`);
}

// Beto, logistics: broad, a cap pulled low, a thick moustache, a delivery jacket. The one
// face here that is easy to look at.
function beto() {
  const skin = '#a9754f';
  return frame('beto', `
    <rect width="200" height="240" fill="#26201a"/>
    <path d="M8 240 C12 192 48 178 100 178 C152 178 188 192 192 240 Z" fill="#6b4420"/>
    <path d="M8 222 L192 222 L192 232 L8 232 Z" fill="#d8cba8" opacity="0.85"/>
    <path d="M98 184 L102 184 L102 240 L98 240 Z" fill="#b9b4aa"/>
    <path d="M82 150 L82 186 C92 196 108 196 118 186 L118 150 Z" fill="#8f6040"/>
    <path d="M52 96 C48 50 152 50 148 96 C150 138 130 172 100 172 C70 172 50 138 52 96 Z" fill="${skin}"/>
    <path d="M50 98 C40 98 40 124 54 124 Z M150 98 C160 98 160 124 146 124 Z" fill="#8f6040"/>
    <path d="M46 82 C44 30 156 30 154 82 C130 70 70 70 46 82 Z" fill="#8a5a22"/>
    <path d="M40 84 C70 66 130 66 176 90 C140 84 80 82 40 92 Z" fill="#6b4420"/>
    ${eye(80, 104, { skin, r: 9 })}${eye(120, 104, { skin, r: 9 })}
    <path d="M100 106 C95 122 93 130 100 134 C107 130 105 122 100 106 Z" fill="#8f6040"/>
    <path d="M68 142 C80 130 94 136 100 140 C106 136 120 130 132 142 C120 152 106 147 100 146 C94 147 80 152 68 142 Z" fill="#1b130e"/>
    ${faces({
      calm: line('M68 92 C76 88 86 88 93 92', 5) + line('M107 92 C114 88 124 88 132 92', 5) + line('M88 156 C96 160 104 160 112 156'),
      worried: line('M68 94 C76 86 86 86 93 88', 5) + line('M107 88 C114 86 124 86 132 94', 5) + line('M88 158 C96 155 104 155 112 158'),
      angry: line('M68 88 C76 90 86 92 93 95', 5) + line('M107 95 C114 92 124 90 132 88', 5) + line('M88 157 L112 156'),
    })}
    <rect width="200" height="240" fill="url(#talk-side-beto)"/>`);
}

const PEOPLE = { anselmo, brandt, beto };
// The names are the same in every language.
export const NAMES = { anselmo: 'Don Anselmo', brandt: 'Hugo Brandt', beto: 'Beto', envoy: 'Vidal', lucho: 'Don Lucho', carmen: 'Doña Carmen', tomas: 'Tomás', rosa: 'Rosa', ines: 'Inés', ofelia: 'Ofelia' };

// The picture of `who` as SVG text, or nothing for somebody with no picture.
export const portrait = (who, guise) => PEOPLE[who]?.(guise) ?? '';
