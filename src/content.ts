/**
 * Placeholder copy for the About and Projects drawer.
 * Swap these examples for real details. Nothing in this file is a personal claim.
 */

export type PanelId = 'about' | 'projects';

export type ContentLink = {
  label: string;
  href: string;
};

export const about = {
  note: 'Example bio — edit in src/content.ts',
  paragraphs: [
    'This is placeholder copy for the About Me panel. Replace it with a short note in your own words.',
    'The sample links and the stack below are examples too. They are not a résumé.',
  ],
  stackLabel: 'Example stack',
  stack: ['TypeScript', 'React', 'Node.js', 'Three.js'],
  links: [
    { label: 'GitHub', href: 'https://example.com' },
    { label: 'LinkedIn', href: 'https://example.com' },
    { label: 'Email', href: 'mailto:hello@example.com' },
  ] satisfies ContentLink[],
};

export const projects = {
  note: 'Example projects — edit in src/content.ts',
  items: [
    {
      title: 'Example Project 01',
      summary: 'Placeholder description. Replace this card with a real project.',
      tags: ['TypeScript', 'UI'],
      links: [
        { label: 'Code', href: 'https://example.com' },
        { label: 'Live', href: 'https://example.com' },
      ],
    },
    {
      title: 'Example Project 02',
      summary: 'Placeholder description. A second example card, with no real product behind it.',
      tags: ['Node.js', 'API'],
      links: [
        { label: 'Code', href: 'https://example.com' },
        { label: 'Live', href: 'https://example.com' },
      ],
    },
    {
      title: 'Example Project 03',
      summary: 'Placeholder description. A third example card. Edit the list in src/content.ts.',
      tags: ['Three.js', 'WebGL'],
      links: [
        { label: 'Code', href: 'https://example.com' },
        { label: 'Live', href: 'https://example.com' },
      ],
    },
  ],
};
