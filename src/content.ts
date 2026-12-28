/**
 * Copy for the About and Projects drawer.
 * The About Me panel is real copy drawn from the résumé. Projects come from the public
 * GitHub repos; where the code is private, the link goes to a public write-up.
 */
import alicePhoto320 from './assets/alice-320.webp';
import alicePhoto640 from './assets/alice-640.webp';
import aliceCal480 from './assets/project-alice-calendar-480.webp';
import aliceCal800 from './assets/project-alice-calendar-800.webp';
import logstream480 from './assets/project-logstream-480.webp';
import logstream800 from './assets/project-logstream-800.webp';
import jpNews480 from './assets/project-jp-news-480.webp';
import jpNews800 from './assets/project-jp-news-800.webp';
import copilot480 from './assets/project-calendar-copilot-480.webp';
import copilot800 from './assets/project-calendar-copilot-800.webp';
import f1480 from './assets/project-f1-480.webp';
import f1800 from './assets/project-f1-800.webp';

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
        { label: 'Building', text: 'new features and services, modernizing legacy services, and migrating live systems to new infrastructure.' },
        { label: 'Keeping it running', text: 'production support with Dynatrace and Splunk, from triaging alerts to fixing incidents.' },
        { label: 'Making the team faster', text: 'regression automation and an AI pipeline that triages security findings.' },
      ],
    },
    "Outside work I build things to learn how systems behave: a photo backup, sync and catalog system that verifies every copy by hash, a Kafka log-streaming pipeline, and an NLP pipeline that reads 300K+ Yahoo! Japan news comments for sentiment. I'm also learning Go by working toward a Raft key-value store.",
    'I studied Software Engineering and Business Economics at UC Irvine.',
  ],
  interestsLabel: "What I'm interested in",
  interests: ['Fintech', 'Data infrastructure', 'Storage and data protection', 'Infrastructure and platform engineering'],
  stackLabel: 'What I work with',
  stack: [
    { label: 'Languages', items: ['Java', 'Python', 'JavaScript', 'SQL'] },
    { label: 'Frameworks', items: ['Spring Boot', 'Spring', 'FastAPI', 'Vue.js', 'Cucumber (BDD)'] },
    { label: 'Build tools', items: ['Maven', 'Gradle', 'Ant'] },
    { label: 'Cloud & DevOps', items: ['AWS', 'AWS AI-DLC', 'Kubernetes (EKS)', 'Istio', 'Docker', 'Jenkins', 'Dynatrace', 'Splunk'] },
    { label: 'Data & streaming', items: ['PostgreSQL', 'Oracle', 'DB2', 'MongoDB', 'SQLite', 'Kafka', 'OpenSearch'] },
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

/** A project screenshot: two WebP widths, picked by srcset. width/height are the 800w size. */
export type ProjectImage = { src480: string; src800: string; width: number; height: number; alt: string };

export type Project = {
  title: string;
  summary: string;
  tags: string[];
  image: ProjectImage;
  links: ContentLink[];
  /** Shown where links would be, e.g. for a private repo. */
  linkNote?: string;
};

const gh = (repo: string): ContentLink => ({ label: 'GitHub', href: `https://github.com/alexYamaoka/${repo}` });
/** A public repo that holds only a README and images; the code is private. */
const writeUp = (repo: string): ContentLink => ({ ...gh(repo), label: 'Write-up (code private)' });

export const projects = {
  note: "Things I've built outside work",
  items: <Project[]>[
    {
      title: 'Alice Calendar',
      summary:
        "A photo backup and catalog system for 7,700+ photos of my dog, Alice. It copies each photo from my camera's SD card to two drives, verifies every copy with SHA-256, and only marks the card safe to erase after a full check. I don't want to find out in a disaster that a backup doesn't work, so it tests itself: a small practice restore after each backup, and a weekly check that re-reads the stored photos for damage. An incremental pipeline indexes photos by date in SQLite and scores them with Apple Vision, and you can still browse the calendar with the photo drive unplugged.",
      tags: ['Python', 'FastAPI', 'SQLite', 'React', 'TypeScript', 'Swift', 'Apple Vision', 'ffmpeg'],
      image: { src480: aliceCal480, src800: aliceCal800, width: 800, height: 552,
        alt: 'Alice Calendar month view for August 2026: each day shows a cover photo of Alice and a photo count' },
      links: [writeUp('photo-backup-sync-catalog')],
    },
    {
      title: 'LogStream Pipeline',
      summary:
        'A local log pipeline built to learn Kafka. A Spring Boot service publishes log events, and a Python worker batches them into OpenSearch, with at-least-once delivery, a dead-letter queue and consumer-group scaling.',
      tags: ['Java', 'Spring Boot', 'Kafka', 'Python', 'OpenSearch', 'Docker'],
      image: { src480: logstream480, src800: logstream800, width: 800, height: 420,
        alt: 'Architecture diagram: Java producer to Apache Kafka to Python consumer to OpenSearch, with a dead-letter queue' },
      links: [{ ...gh('log_stream_pipeline'), label: 'Write-up (GitHub)' }],
    },
    {
      title: 'Japan News Sentiment Pipeline',
      summary:
        'Scrapes Yahoo! Japan News every 4 hours and analyzes 700+ articles and 300K+ reader comments: a Japanese BERT model for comment sentiment, NLLB and BART to translate and summarize articles, and a local LLM to sort them into 10 topics. A Streamlit dashboard shows sentiment by category.',
      tags: ['Python', 'Selenium', 'MongoDB', 'Hugging Face', 'Ollama', 'Streamlit'],
      image: { src480: jpNews480, src800: jpNews800, width: 800, height: 503,
        alt: 'Pipeline diagram: Yahoo! Japan News scraper into MongoDB, NLP processing for sentiment, translation, summaries and topics, then a Streamlit dashboard' },
      links: [writeUp('jp-news-user-sentiment-pipeline')],
    },
    {
      title: 'Calendar Copilot',
      summary:
        'A calendar assistant that lives in Discord. Five n8n workflows send a morning briefing, check in when an event ends to ask if it got done, and add, move or delete events from plain-English messages, with Claude reading the intent and Google Sheets keeping state.',
      tags: ['n8n', 'Claude API', 'Google Calendar', 'Google Sheets', 'Discord', 'Docker'],
      image: { src480: copilot480, src800: copilot800, width: 800, height: 463,
        alt: 'Architecture diagram: Discord talks to five n8n workflows, which use Claude, Google Calendar and Google Sheets' },
      links: [writeUp('calendar_copilot_n8n')],
    },
    {
      title: 'F1 Telemetry Dashboard',
      summary:
        'A Streamlit dashboard for Formula 1 race data from the FastF1 API: a live race replay on the track map, speed, throttle and gear traces synced across drivers, tire strategy, and lap-time analysis.',
      tags: ['Python', 'Streamlit', 'Pandas', 'Plotly', 'FastF1'],
      image: { src480: f1480, src800: f1800, width: 800, height: 410,
        alt: 'Live race replay of the 2024 Australian Grand Prix: drivers on the track map with a live standings tower' },
      links: [writeUp('formula1_telemetry')],
    },
  ],
};
