/**
 * Copy for the About and Projects drawer.
 * The About Me panel is real copy drawn from the résumé. Projects are still placeholders.
 */
import alicePhoto320 from './assets/alice-320.webp';
import alicePhoto640 from './assets/alice-640.webp';

export type PanelId = 'about' | 'projects';

export type ContentLink = {
  label: string;
  href: string;
};

/** A plain paragraph, or a lead-in sentence followed by a short labeled list. */
export type AboutBlock = string | { intro: string; list: { label: string; text: string }[] };

export const about = {
  note: 'Software Engineer II · San Jose, CA',
  paragraphs: <AboutBlock[]>[
    'Most of my career has been in fraud prevention and identity verification: the systems that decide whether a transaction looks risky and whether a new customer is really who they say they are. The platform I work on combines credit and identity data from many services into a single risk decision in real time, so latency matters as much as accuracy. Because that data is sensitive, security and compliance are part of the everyday work.',
    {
      intro: "I like backend work where reliability matters, and Java and Spring Boot are where I'm most at home. My work falls into three parts:",
      list: [
        { label: 'Building', text: 'new features and services, and migrating live systems to new infrastructure.' },
        { label: 'Keeping it running', text: 'production support with Dynatrace and Splunk, from triaging alerts to fixing incidents.' },
        { label: 'Making the team faster', text: 'test automation and, lately, an AI pipeline that triages security findings.' },
      ],
    },
    "Outside work I build things to learn how systems behave: a Kafka log-streaming pipeline, an NLP pipeline that reads 300K+ Yahoo! Japan news comments for sentiment, and a Raft key-value store in Go that I'm writing now.",
    'I studied Software Engineering and Business Economics at UC Irvine.',
  ],
  interestsLabel: "What I'm interested in",
  interests: ['Fintech', 'Data infrastructure', 'Infrastructure and platform engineering'],
  stackLabel: 'What I work with',
  stack: [
    { label: 'Languages', items: ['Java', 'Python', 'JavaScript', 'SQL'] },
    { label: 'Frameworks', items: ['Spring Boot', 'Spring', 'Vue.js', 'Cucumber (BDD)'] },
    { label: 'Build tools', items: ['Maven', 'Gradle', 'Ant'] },
    { label: 'Cloud & DevOps', items: ['AWS', 'AWS AI-DLC', 'Kubernetes (EKS)', 'Istio', 'Docker', 'Jenkins', 'Dynatrace', 'Splunk'] },
    { label: 'Data & streaming', items: ['PostgreSQL', 'Oracle', 'DB2', 'MongoDB', 'Kafka', 'OpenSearch'] },
    { label: 'ML & NLP', items: ['Hugging Face Transformers', 'BERT', 'Ollama'] },
  ],
  dog: {
    name: 'Alice',
    photo: alicePhoto640,
    srcset: `${alicePhoto320} 320w, ${alicePhoto640} 640w`,
    sizes: '9rem',
    photoWidth: 640,
    photoHeight: 800,
    alt: 'Alice, a sable-and-white sheltie puppy in a fleece vest, sitting on the grass by the bay on a sunny day',
    text: [
      'Alice is my sable-and-white sheltie, born in June 2026.',
      'She loves walks and visiting new places, where she can take her time sniffing around and exploring.',
    ],
  },
  links: [
    { label: 'GitHub', href: 'https://github.com/alexYamaoka' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/alexyamaoka222' },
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
